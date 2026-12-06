const { onRequest } = require("firebase-functions/v2/https");
const { defineJsonSecret, defineSecret, defineString } = require("firebase-functions/params");
const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
const nodemailer = require("nodemailer");
const { isTurnstileToken, verifyTurnstile, reserveContactAttempt, reserveAcknowledgement } = require("./contact-protection");
const { readPartnerSubmission, clubEmail, ACKNOWLEDGEMENT } = require("./partner-enquiry");
const { createClientLimiter } = require("./client-limit");

initializeApp();

const CONTACT_SMTP = defineJsonSecret("CONTACT_SMTP");
const TURNSTILE_SECRET = defineSecret("CONTACT_TURNSTILE_SECRET");
const TURNSTILE_SITE_KEY = defineString("CONTACT_TURNSTILE_SITE_KEY");
const TURNSTILE_HOSTNAMES = new Set([
  "karnalisurkhetfc.com",
  "www.karnalisurkhetfc.com",
  "karnali-surkhet-fc-dbd7c.web.app",
  "karnali-surkhet-fc-dbd7c.firebaseapp.com",
]);
const RECIPIENT = "admin@karnalisurkhetfc.com";
const ENQUIRY_TYPES = new Map([
  ["general", "General enquiries"],
  ["supporter", "Supporter enquiries"],
  ["media", "Media"],
  ["partnership", "Partnerships"],
  ["community", "Community"],
]);
const EMAIL = /^[^\s<>,;:@()\\"]+@[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?\.[a-z]{2,}$/i;
const HEADER_CONTROL = /[\x00-\x1f\x7f]/;
const MESSAGE_CONTROL = /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/;
const MAX_BODY_BYTES = 16 * 1024;

// Bound Siteverify traffic per client and per warm instance before the shared mail limits.
const checkClient = createClientLimiter();
let mailer;

function readSubmission(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;
  const { name, email, type, subject, message, website } = body;
  if (![name, email, type, subject, message].every(value => typeof value === "string")) return null;
  if (website !== undefined && website !== "") return null;
  if (name.length > 100 || email.length > 254 || subject.length > 120 || message.length > 3000) return null;
  if ([name, email, subject].some(value => HEADER_CONTROL.test(value)) || MESSAGE_CONTROL.test(message)) return null;
  if (!name.trim() || !EMAIL.test(email.trim()) || !ENQUIRY_TYPES.has(type) || !subject.trim() || !message.trim()) return null;
  return {
    name: name.trim().normalize("NFC"),
    email: email.trim(),
    type,
    subject: subject.trim().normalize("NFC"),
    message: message.trim().replace(/\r\n?/g, "\n").normalize("NFC"),
  };
}

function getMailer() {
  if (mailer) return mailer;
  const { host, port, user, pass, from } = CONTACT_SMTP.value();
  if (!host || ![465, 587, 2525].includes(port) || !user || !pass || !EMAIL.test(from || "")) {
    throw new Error("Invalid contact SMTP configuration");
  }
  mailer = {
    from,
    smtp: nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      requireTLS: port !== 465,
      auth: { user, pass },
      connectionTimeout: 8_000,
      greetingTimeout: 8_000,
      socketTimeout: 10_000,
      disableFileAccess: true,
      disableUrlAccess: true,
    }),
  };
  return mailer;
}

exports.sendContactMessage = onRequest({
  region: "us-central1",
  // Public access is configured on the Cloud Run service for this function.
  invoker: "private",
  secrets: [CONTACT_SMTP, TURNSTILE_SECRET],
  timeoutSeconds: 30,
  maxInstances: 2,
  concurrency: 4,
}, async (req, res) => {
  res.set("Cache-Control", "no-store");
  if (req.path === "/api/contact/config") {
    if (req.method !== "GET") {
      res.set("Allow", "GET");
      return res.status(405).json({ sent: false });
    }
    // TEMPORARY (6 Dec 2026): shows the caller its own forwarding headers so the visitor's
    // position in X-Forwarded-For behind Hosting can be measured. Echoed to the caller only,
    // never logged or stored. Remove once client-limit.js is fixed.
    if (req.query?.headers === "1") {
      return res.json({ xForwardedFor: req.get("x-forwarded-for") ?? null, forwarded: req.get("forwarded") ?? null, ip: req.ip ?? null, headerNames: Object.keys(req.headers).sort() });
    }
    const siteKey = TURNSTILE_SITE_KEY.value();
    if (!siteKey) return res.status(503).json({ sent: false });
    return res.json({ siteKey });
  }
  if (req.method !== "POST") {
    res.set("Allow", "POST");
    return res.status(405).json({ sent: false });
  }
  if (!req.is("application/json")) return res.status(415).json({ sent: false });
  if (req.rawBody?.length > MAX_BODY_BYTES) return res.status(413).json({ sent: false });

  const partner = req.path === "/api/partner";
  const submission = partner ? readPartnerSubmission(req.body) : readSubmission(req.body);
  if (!submission) return res.status(400).json({ sent: false });

  const { turnstileToken } = req.body;
  if (!isTurnstileToken(turnstileToken)) return res.status(403).json({ sent: false, code: "verification" });

  const gate = checkClient(req);
  if (!gate.allowed) {
    res.set("Retry-After", String(gate.retryAfter));
    return res.status(429).json({ sent: false });
  }

  try {
    const secret = TURNSTILE_SECRET.value();
    if (!secret) throw new Error("Turnstile secret is unavailable");
    const action = partner ? "partner_submit" : "contact_submit";
    if (!await verifyTurnstile(turnstileToken, secret, TURNSTILE_HOSTNAMES, action)) {
      return res.status(403).json({ sent: false, code: "verification" });
    }

    // Partner enquiries share the contact form's limits (per sender and site-wide).
    const limited = partner ? {
      email: submission.email,
      type: "partner",
      subject: submission.company,
      message: JSON.stringify([submission.name, submission.phone, submission.country, submission.interest, submission.budget, submission.objectives]),
    } : submission;
    const reservation = await reserveContactAttempt(getFirestore(), secret, limited, turnstileToken);
    if (reservation.status === "duplicate") {
      return res.status(409).json({ sent: false, code: "duplicate" });
    }
    if (reservation.status === "limited") {
      res.set("Retry-After", String(reservation.retryAfter));
      return res.status(429).json({ sent: false });
    }
  } catch {
    console.error("Website contact verification or rate limiter unavailable");
    return res.status(503).json({ sent: false });
  }

  let from;
  let smtp;
  try {
    ({ from, smtp } = getMailer());
    const email = partner ? clubEmail(submission) : {
      subject: "[Website enquiry] " + submission.subject,
      text: ["Name: " + submission.name, "Email: " + submission.email, "Enquiry type: " + ENQUIRY_TYPES.get(submission.type), "", submission.message].join("\n"),
    };
    const result = await smtp.sendMail({
      from: { name: "Karnali Surkhet FC website", address: from },
      to: RECIPIENT,
      replyTo: { address: submission.email },
      subject: email.subject,
      text: email.text,
    });
    if (!result.accepted.includes(RECIPIENT)) throw new Error("Contact recipient declined");
  } catch {
    // Never log visitors' messages, addresses, or SMTP configuration.
    console.error(partner ? "Website partnership email failed" : "Website contact email failed");
    return res.status(503).json({ sent: false });
  }
  if (!partner) return res.status(200).json({ sent: true });

  // The club already has the enquiry; a failed or capped acknowledgement only changes the thank-you text.
  try {
    if (!await reserveAcknowledgement(getFirestore())) return res.status(200).json({ sent: true, acknowledged: false });
    const result = await smtp.sendMail({
      from: { name: "Karnali Surkhet FC", address: from },
      to: submission.email,
      replyTo: { address: RECIPIENT },
      subject: ACKNOWLEDGEMENT.subject,
      text: ACKNOWLEDGEMENT.text,
    });
    if (!result.accepted.includes(submission.email)) throw new Error("Acknowledgement declined");
    return res.status(200).json({ sent: true, acknowledged: true });
  } catch {
    console.error("Website partnership acknowledgement failed");
    return res.status(200).json({ sent: true, acknowledged: false });
  }
});
