const { createHmac } = require("node:crypto");

const ACTION = "contact_submit";
const TOKEN_MAX_LENGTH = 2048;
const LIMIT_WINDOW_MS = 10 * 60_000;
const SENDER_LIMIT = 3;
const SITE_LIMIT = 60;
// Partnership acknowledgements go to outside addresses; cap them per UTC day so abuse
// can't use up the club mailbox's sending limit. The club still gets every enquiry.
const ACK_DAILY_LIMIT = 50;

function isTurnstileToken(token) {
  return typeof token === "string" && /^[!-~]+$/.test(token) && token.length <= TOKEN_MAX_LENGTH;
}

async function verifyTurnstile(token, secret, allowedHostnames, action = ACTION) {
  const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "POST",
    redirect: "error",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ secret, response: token }),
    signal: AbortSignal.timeout(5_000),
  });
  if (!response.ok) throw new Error("Turnstile verification unavailable");

  const result = await response.json();
  if (typeof result?.success !== "boolean") throw new Error("Invalid Turnstile response");
  if (result.success === false) {
    const errors = result["error-codes"];
    if (Array.isArray(errors) && errors.some(code =>
      ["internal-error", "missing-input-secret", "invalid-input-secret"].includes(code)
    )) throw new Error("Turnstile service or credential error");
    return false;
  }

  return result.action === action && allowedHostnames.has(result.hostname);
}

function hash(secret, purpose, value) {
  return createHmac("sha256", secret).update(purpose).update("\0").update(value).digest("base64url");
}

async function reserveContactAttempt(db, secret, submission, token, now = Date.now()) {
  const limit = db.collection("contactRateLimits").doc("submissions");
  const sender = hash(secret, "sender", submission.email.toLowerCase());
  const digest = hash(secret, "message", JSON.stringify([
    sender, submission.type, submission.subject, submission.message,
  ]));
  const proof = hash(secret, "turnstile", token);

  return db.runTransaction(async transaction => {
    const snapshot = await transaction.get(limit);
    const entries = (snapshot.get("entries") ?? []).filter(entry => entry.at > now - LIMIT_WINDOW_MS);

    // Siteverify can accept concurrent redemptions before they converge globally.
    if (entries.some(entry => entry.proof === proof || entry.digest === digest)) {
      return { status: "duplicate" };
    }

    const senderEntries = entries.filter(entry => entry.sender === sender);
    if (entries.length >= SITE_LIMIT || senderEntries.length >= SENDER_LIMIT) {
      const earliestSite = entries.length >= SITE_LIMIT ? entries[0].at : 0;
      const earliestSender = senderEntries.length >= SENDER_LIMIT ? senderEntries[0].at : 0;
      const retryAfter = Math.ceil((Math.max(earliestSite, earliestSender) + LIMIT_WINDOW_MS - now) / 1000);
      return { status: "limited", retryAfter };
    }

    // One bounded document coordinates the limits across all function instances.
    transaction.set(limit, {
      entries: [...entries, { at: now, sender, digest, proof }].sort((left, right) => left.at - right.at),
    });
    return { status: "accepted" };
  });
}

async function reserveAcknowledgement(db, now = Date.now(), limit = ACK_DAILY_LIMIT) {
  const doc = db.collection("contactRateLimits").doc("acknowledgements");
  const day = new Date(now).toISOString().slice(0, 10);
  return db.runTransaction(async transaction => {
    const snapshot = await transaction.get(doc);
    const count = snapshot.get("day") === day ? snapshot.get("count") ?? 0 : 0;
    if (count >= limit) return false;
    transaction.set(doc, { day, count: count + 1 });
    return true;
  });
}

module.exports = { isTurnstileToken, verifyTurnstile, reserveContactAttempt, reserveAcknowledgement, ACK_DAILY_LIMIT };
