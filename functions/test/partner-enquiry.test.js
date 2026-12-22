// Become a Partner enquiries (/api/partner): input checks, the Cloudflare action,
// the club email, the sponsor's acknowledgement, and that the contact form is unchanged.
// Cloudflare, Firestore and the mail server are all fakes: no real emails are sent.
const assert = require("node:assert/strict");
const { test } = require("node:test");
const firestore = require("firebase-admin/firestore");
const nodemailer = require("nodemailer");
const { verifyTurnstile } = require("../contact-protection");
const partner = require("../partner-enquiry");

const valid = {
  company: "Test Trading Pvt Ltd",
  name: "Test Sponsor",
  email: "sponsor@example.test",
  phone: "+61 400 111 222",
  country: "AU",
  industry: "Test Industry",
  interest: "premium-sponsor",
  budget: "band2",
  objectives: "Reach supporters in Sydney.\r\nTest objectives line two.",
  prospectus: true,
  consent: true,
  website: "",
  turnstileToken: "valid-partner-token",
};
const contactValid = {
  name: "Test Supporter",
  email: "supporter@example.test",
  type: "media",
  subject: "Club enquiry",
  message: "Can I get more information?",
  website: "",
  turnstileToken: "valid-contact-token",
};
const turnstileSecret = "test-secret-not-a-credential";

// ---- Input checks (no server needed) ---------------------------------------------------------

test("a complete partner enquiry is accepted and cleaned up", () => {
  const s = partner.readPartnerSubmission(valid);
  assert.deepEqual(s, {
    company: valid.company, name: valid.name, email: valid.email, phone: valid.phone,
    country: "AU", industry: valid.industry, interest: "premium-sponsor", budget: "band2", currency: "AUD",
    objectives: "Reach supporters in Sydney.\nTest objectives line two.", prospectus: true,
  });
  // Optional fields can be left out; budget defaults to "to be discussed".
  const minimal = partner.readPartnerSubmission({
    company: " Co ", name: " N ", email: " a@b.test ", phone: "9800000000", country: "NP", interest: "unsure", consent: true,
  });
  assert.deepEqual(minimal, {
    company: "Co", name: "N", email: "a@b.test", phone: "9800000000", country: "NP", industry: "",
    interest: "unsure", budget: "tbd", currency: "NPR", objectives: "", prospectus: false,
  });
});

test("each country gets the right budget currency, and only that currency's bands are accepted", () => {
  assert.equal(partner.currencyFor("NP"), "NPR");
  assert.equal(partner.currencyFor("AU"), "AUD");
  for (const code of ["GB", "US", "CA", "NZ", "JP", "KR", "QA", "AE", "SA", "KW", "MY", "HK", "IN", "OTHER"]) assert.equal(partner.currencyFor(code), "USD", code);
  assert.deepEqual([...partner.COUNTRIES.keys()], ["NP", "AU", "GB", "US", "CA", "NZ", "JP", "KR", "QA", "AE", "SA", "KW", "MY", "HK", "IN", "OTHER"]);
  assert.deepEqual([...partner.INTERESTS.keys()], ["unsure", "title-sponsor", "co-sponsor", "premium-sponsor", "official-sponsor", "associate-sponsor"]);
  for (const country of ["NP", "AU", "US"]) for (const budget of ["tbd", "band1", "band2", "band3", "band4"]) {
    assert.ok(partner.readPartnerSubmission({ ...valid, country, budget }), `${country} ${budget}`);
  }
  for (const budget of ["band0", "band5", "", "BAND1", "toString", "__proto__", "hasOwnProperty"]) {
    assert.equal(partner.readPartnerSubmission({ ...valid, budget }), null, budget);
  }
});

test("bad, incomplete or automated partner enquiries are refused", () => {
  const bad = [
    null, [], "text",
    { ...valid, consent: false }, { ...valid, consent: "yes" }, { ...valid, consent: undefined },
    { ...valid, prospectus: "yes" }, { ...valid, prospectus: 1 },
    { ...valid, website: "bot-owned field" },
    { ...valid, company: "" }, { ...valid, company: "   " }, { ...valid, company: "x".repeat(121) },
    { ...valid, name: "  " }, { ...valid, name: "x".repeat(101) },
    { ...valid, email: "not-an-email" }, { ...valid, email: "a@b" }, { ...valid, email: "x".repeat(250) + "@b.test" },
    { ...valid, phone: "12345" }, { ...valid, phone: "phone me" }, { ...valid, phone: "+ - ( ) 12 34 5" }, { ...valid, phone: "1".repeat(31) },
    { ...valid, industry: "x".repeat(81) }, { ...valid, objectives: "x".repeat(3001) },
    { ...valid, country: "FR" }, { ...valid, country: "np" }, { ...valid, country: "" },
    { ...valid, interest: "platinum" }, { ...valid, interest: "" },
    { ...valid, company: "Attack\r\nBcc: other@example.test" }, { ...valid, name: "a\nb" }, { ...valid, email: "a@b.test\r\nBcc: c@d.test" },
    { ...valid, phone: "+61 400 111\n222" }, { ...valid, industry: "tab\there" }, { ...valid, objectives: "invalid\u0000text" },
    { ...valid, company: 5 }, { ...valid, phone: 61400111222 }, { ...valid, objectives: ["x"] },
  ];
  for (const body of bad) assert.equal(partner.readPartnerSubmission(body), null, JSON.stringify(body)?.slice(0, 120));
  // Line breaks are fine in the message itself.
  assert.ok(partner.readPartnerSubmission({ ...valid, objectives: "line one\nline two\ttabbed" }));
});

test("the club email lists every detail; the acknowledgement is fixed bilingual text", () => {
  const email = partner.clubEmail(partner.readPartnerSubmission(valid));
  assert.equal(email.subject, "[Partnership enquiry] Test Trading Pvt Ltd");
  for (const line of ["Company / organisation: Test Trading Pvt Ltd", "Contact person: Test Sponsor", "Email: sponsor@example.test",
    "Contact number: +61 400 111 222", "Country: Australia", "Industry: Test Industry", "Partnership interest: Premium Sponsor",
    "Indicative budget: AUD 5,000–10,000", "Prospectus requested: Yes", "Agreed to be contacted: Yes"]) {
    assert.ok(email.text.split("\n").includes(line), line);
  }
  assert.ok(email.text.includes("Reach supporters in Sydney.\nTest objectives line two."));
  assert.equal(email.text.includes("\r"), false);
  const empty = partner.clubEmail(partner.readPartnerSubmission({ ...valid, country: "NP", budget: "tbd", industry: "", objectives: "", prospectus: false }));
  for (const line of ["Country: Nepal", "Indicative budget: To be discussed", "Industry: Not given", "Prospectus requested: No"]) {
    assert.ok(empty.text.split("\n").includes(line), line);
  }
  assert.match(partner.ACKNOWLEDGEMENT.subject, /partnership enquiry/i);
  assert.match(partner.ACKNOWLEDGEMENT.text, /Thank you for registering your interest/);
  assert.match(partner.ACKNOWLEDGEMENT.text, /धन्यवाद/);
});

test("the Cloudflare check only passes for the action the form asked for", async t => {
  let result;
  t.mock.method(globalThis, "fetch", async () => ({ ok: true, json: async () => result }));
  const hosts = new Set(["karnalisurkhetfc.com"]);
  result = { success: true, hostname: "karnalisurkhetfc.com", action: "partner_submit" };
  assert.equal(await verifyTurnstile("token", "secret", hosts, "partner_submit"), true);
  assert.equal(await verifyTurnstile("token", "secret", hosts), false, "the default action is still contact_submit");
  result = { success: true, hostname: "karnalisurkhetfc.com", action: "contact_submit" };
  assert.equal(await verifyTurnstile("token", "secret", hosts), true);
  assert.equal(await verifyTurnstile("token", "secret", hosts, "partner_submit"), false);
});

// ---- The server handler -----------------------------------------------------------------------

// A fake Firestore with the two rate-limit documents: "submissions" (the shared contact and
// partner limits) and "acknowledgements" (the daily cap on sponsor confirmation emails).
// `failing` lists documents whose reads throw (to test what happens when Firestore is down).
function memoryStore() {
  const saved = {};
  const failing = new Set();
  let pending = Promise.resolve();
  const db = {
    collection(name) {
      assert.equal(name, "contactRateLimits");
      return { doc(id) { assert.ok(["submissions", "acknowledgements"].includes(id), id); return id; } };
    },
    runTransaction(handler) {
      const execution = pending.then(async () => {
        const writes = {};
        const result = await handler({
          async get(ref) {
            if (failing.has(ref)) throw new Error(`Firestore unavailable (${ref})`);
            return { get: name => structuredClone(saved[ref]?.[name]) };
          },
          set(ref, value) { writes[ref] = value; },
        });
        for (const [ref, value] of Object.entries(writes)) saved[ref] = structuredClone(value);
        return result;
      });
      pending = execution.catch(() => {});
      return execution;
    },
  };
  return {
    db, failing,
    data: () => saved.submissions,
    acknowledgements: () => saved.acknowledgements,
    setAcknowledgements: value => { saved.acknowledgements = structuredClone(value); },
  };
}

function response() {
  return {
    statusCode: 200,
    headers: {},
    status(code) { this.statusCode = code; return this; },
    set(name, value) { this.headers[name] = value; return this; },
    json(payload) { this.payload = payload; return this; },
  };
}

test("partner handler: sends the club email and the acknowledgement, refuses bad requests, and the contact form is unchanged", async t => {
  const store = memoryStore();
  let verification;
  let verificationCalls = 0;
  const mail = [];
  // How the fake mail server answers each message (default: accepted).
  let mailReply = message => ({ accepted: [message.to] });
  t.mock.method(firestore, "getFirestore", () => store.db);
  t.mock.method(nodemailer, "createTransport", () => ({
    async sendMail(message) {
      mail.push(message);
      const reply = mailReply(message);
      if (reply instanceof Error) throw reply;
      return reply;
    },
  }));
  t.mock.method(globalThis, "fetch", async (url, options) => {
    verificationCalls++;
    assert.equal(url, "https://challenges.cloudflare.com/turnstile/v0/siteverify");
    assert.equal(JSON.parse(options.body).secret, turnstileSecret);
    return { ok: true, json: async () => verification };
  });
  const names = ["CONTACT_TURNSTILE_SECRET", "CONTACT_TURNSTILE_SITE_KEY", "CONTACT_SMTP"];
  const saved = names.map(name => process.env[name]);
  t.after(() => names.forEach((name, index) => {
    if (saved[index] === undefined) delete process.env[name];
    else process.env[name] = saved[index];
  }));
  process.env.CONTACT_TURNSTILE_SECRET = turnstileSecret;
  process.env.CONTACT_TURNSTILE_SITE_KEY = "test-public-site-key";
  process.env.CONTACT_SMTP = JSON.stringify({
    host: "smtp.example.test", port: 587, user: "sender@example.test",
    pass: "test-smtp-value", from: "sender@example.test",
  });
  const { sendContactMessage } = require("../index");

  // Each request comes from its own visitor, so the per-client limit checked before Cloudflare
  // doesn't affect these tests. As measured behind Firebase Hosting, X-Forwarded-For is
  // "<visitor>,<Google proxy>": the visitor is the entry before the proxy.
  const proxy = "192.0.2.200";
  let visitor = 0;
  async function call(body, override = {}) {
    visitor += 1;
    const req = {
      method: "POST", path: "/api/partner", body,
      headers: { "x-forwarded-for": "2001:db8::" + visitor.toString(16) + "," + proxy },
      rawBody: Buffer.from(JSON.stringify(body)), is: () => true, ...override,
    };
    const res = response();
    await sendContactMessage(req, res);
    return res;
  }

  // Wrong method / type / size, and invalid input: refused before Cloudflare or email.
  assert.equal((await call(valid, { method: "GET" })).statusCode, 405);
  assert.equal((await call(valid, { is: () => false })).statusCode, 415);
  assert.equal((await call(valid, { rawBody: Buffer.alloc(17 * 1024) })).statusCode, 413);
  for (const changes of [{ consent: false }, { website: "bot" }, { country: "FR" }, { budget: "band9" }, { phone: "123" }, { company: "a\r\nBcc: x@y.test" }]) {
    assert.equal((await call({ ...valid, ...changes })).statusCode, 400, JSON.stringify(changes));
  }
  // A contact-form body sent to /api/partner is not a partner enquiry.
  assert.equal((await call(contactValid)).statusCode, 400);
  assert.equal((await call({ ...valid, turnstileToken: "token with spaces" })).statusCode, 403);
  assert.equal(verificationCalls, 0);

  // A Cloudflare token made for the contact form can't be used for a partner enquiry.
  verification = { success: true, hostname: "karnalisurkhetfc.com", action: "contact_submit" };
  const wrongAction = await call(valid);
  assert.equal(wrongAction.statusCode, 403);
  assert.deepEqual(wrongAction.payload, { sent: false, code: "verification" });
  verification = { success: true, hostname: "untrusted.example.test", action: "partner_submit" };
  assert.equal((await call(valid)).statusCode, 403);
  assert.equal(mail.length, 0);
  assert.equal(store.data(), undefined);

  // A valid enquiry: club email first, then the acknowledgement.
  verification = { success: true, hostname: "karnalisurkhetfc.com", action: "partner_submit" };
  const sent = await call({ ...valid, to: "wrong@example.test", bcc: "other@example.test" });
  assert.equal(sent.statusCode, 200);
  assert.deepEqual(sent.payload, { sent: true, acknowledged: true });
  assert.equal(mail.length, 2);
  const [club, ack] = mail;
  assert.equal(club.to, "admin@karnalisurkhetfc.com");
  assert.deepEqual(club.replyTo, { address: valid.email });
  assert.equal(club.bcc, undefined);
  assert.deepEqual(club.from, { name: "Surkhet Karnali FC website", address: "sender@example.test" });
  assert.deepEqual({ subject: club.subject, text: club.text }, partner.clubEmail(partner.readPartnerSubmission(valid)));
  assert.equal(ack.to, valid.email);
  assert.deepEqual(ack.replyTo, { address: "admin@karnalisurkhetfc.com" });
  assert.equal(ack.bcc, undefined);
  assert.equal(ack.subject, partner.ACKNOWLEDGEMENT.subject);
  assert.equal(ack.text, partner.ACKNOWLEDGEMENT.text);
  // The acknowledgement repeats nothing the visitor typed (so it can't be used to send spam).
  const ackAll = JSON.stringify({ subject: ack.subject, text: ack.text, html: ack.html, from: ack.from });
  for (const value of [valid.company, valid.name, valid.email, valid.phone, valid.industry, "Reach supporters", "Test objectives", "Australia", "Digital Partner", "AUD 5,000"]) {
    assert.equal(ackAll.includes(value), false, value);
  }
  // The acknowledgement was counted against today's cap (UTC day, a number only).
  assert.deepEqual(store.acknowledgements(), { day: new Date().toISOString().slice(0, 10), count: 1 });
  // Nothing personal is kept in the rate-limit store.
  const stored = JSON.stringify(store.data()) + JSON.stringify(store.acknowledgements());
  for (const value of [valid.company, valid.name, valid.email, valid.phone, valid.turnstileToken]) assert.equal(stored.includes(value), false, value);

  // Same token or same enquiry again: duplicate, no email.
  assert.equal((await call(valid)).statusCode, 409);
  assert.equal((await call({ ...valid, turnstileToken: "another-token" })).statusCode, 409);
  assert.equal(mail.length, 2);

  // The acknowledgement fails (declined or error): the club still has the enquiry, so it's a success without confirmation.
  mailReply = message => (message.to === "admin@karnalisurkhetfc.com" ? { accepted: [message.to] } : { accepted: [] });
  const declined = await call({ ...valid, email: "declined@example.test", turnstileToken: "token-declined" });
  assert.equal(declined.statusCode, 200);
  assert.deepEqual(declined.payload, { sent: true, acknowledged: false });
  mailReply = message => (message.to === "admin@karnalisurkhetfc.com" ? { accepted: [message.to] } : new Error("mailbox unavailable"));
  const failed = await call({ ...valid, email: "failed@example.test", turnstileToken: "token-failed" });
  assert.deepEqual(failed.payload, { sent: true, acknowledged: false });
  assert.equal(mail.length, 6);

  // The club email fails: nothing is sent to the sponsor and the visitor sees an error.
  mailReply = message => (message.to === "admin@karnalisurkhetfc.com" ? new Error("smtp down") : { accepted: [message.to] });
  const down = await call({ ...valid, email: "down@example.test", turnstileToken: "token-down" });
  assert.equal(down.statusCode, 503);
  assert.deepEqual(down.payload, { sent: false });
  assert.equal(mail.length, 7);
  assert.equal(mail.at(-1).to, "admin@karnalisurkhetfc.com");
  mailReply = message => ({ accepted: [message.to] });

  // Today's acknowledgement cap is used up: the club still gets the enquiry, the sponsor gets no confirmation.
  const { ACK_DAILY_LIMIT } = require("../contact-protection");
  const today = new Date().toISOString().slice(0, 10);
  store.setAcknowledgements({ day: today, count: ACK_DAILY_LIMIT });
  const capped = await call({ ...valid, email: "capped@example.test", turnstileToken: "token-capped" });
  assert.equal(capped.statusCode, 200);
  assert.deepEqual(capped.payload, { sent: true, acknowledged: false });
  assert.equal(mail.length, 8, "only the club email is sent");
  assert.equal(mail.at(-1).to, "admin@karnalisurkhetfc.com");
  assert.deepEqual(mail.at(-1).replyTo, { address: "capped@example.test" });
  assert.equal(mail.some(m => m.to === "capped@example.test"), false);
  assert.deepEqual(store.acknowledgements(), { day: today, count: ACK_DAILY_LIMIT }, "a refused acknowledgement isn't counted");

  // Yesterday's full count doesn't block today's acknowledgements.
  store.setAcknowledgements({ day: "2000-01-01", count: ACK_DAILY_LIMIT });
  const newDay = await call({ ...valid, email: "newday@example.test", turnstileToken: "token-newday" });
  assert.deepEqual(newDay.payload, { sent: true, acknowledged: true });
  assert.deepEqual(mail.slice(-2).map(m => m.to), ["admin@karnalisurkhetfc.com", "newday@example.test"]);
  assert.deepEqual(store.acknowledgements(), { day: today, count: 1 });

  // The cap can't be checked (Firestore error): still a success for the visitor, only the club email, no confirmation.
  store.failing.add("acknowledgements");
  const beforeUnchecked = mail.length;
  const unchecked = await call({ ...valid, email: "unchecked@example.test", turnstileToken: "token-unchecked" });
  assert.equal(unchecked.statusCode, 200);
  assert.deepEqual(unchecked.payload, { sent: true, acknowledged: false });
  assert.equal(mail.length, beforeUnchecked + 1, "only the club email is sent");
  assert.equal(mail.at(-1).to, "admin@karnalisurkhetfc.com");
  assert.equal(mail.some(m => m.to === "unchecked@example.test"), false);
  store.failing.delete("acknowledgements");

  // The contact form still behaves exactly as before: its own action, one email, { sent: true }.
  const contactCall = body => call(body, { path: "/api/contact" });
  verification = { success: true, hostname: "karnalisurkhetfc.com", action: "partner_submit" };
  assert.equal((await contactCall(contactValid)).statusCode, 403, "a partner token can't be used on the contact form");
  assert.equal((await contactCall(valid)).statusCode, 400, "a partner body isn't a contact message");
  verification = { success: true, hostname: "karnalisurkhetfc.com", action: "contact_submit" };
  const before = mail.length;
  const contact = await contactCall(contactValid);
  assert.equal(contact.statusCode, 200);
  assert.deepEqual(contact.payload, { sent: true });
  assert.equal(mail.length, before + 1);
  assert.equal(mail.at(-1).to, "admin@karnalisurkhetfc.com");
  assert.deepEqual(mail.at(-1).replyTo, { address: contactValid.email });
  assert.equal(mail.at(-1).subject, "[Website enquiry] Club enquiry");
  assert.match(mail.at(-1).text, /Enquiry type: Media/);
  // The config endpoint is unchanged too.
  const config = await call({}, { method: "GET", path: "/api/contact/config" });
  assert.deepEqual(config.payload, { siteKey: "test-public-site-key" });
});

test("partner enquiries share the contact form's per-sender limit", async () => {
  // Same limiter as the contact form: a sender gets 3 enquiries per 10 minutes, across both forms.
  const { reserveContactAttempt } = require("../contact-protection");
  const { db } = memoryStore();
  const at = Date.UTC(2026, 11, 6);
  const asLimited = (s, n) => ({ email: s.email, type: "partner", subject: s.company + n, message: "m" + n });
  const s = partner.readPartnerSubmission(valid);
  assert.equal((await reserveContactAttempt(db, turnstileSecret, asLimited(s, 1), "t1", at)).status, "accepted");
  assert.equal((await reserveContactAttempt(db, turnstileSecret, { ...contactValid, email: valid.email }, "t2", at)).status, "accepted");
  assert.equal((await reserveContactAttempt(db, turnstileSecret, asLimited(s, 3), "t3", at)).status, "accepted");
  assert.equal((await reserveContactAttempt(db, turnstileSecret, asLimited(s, 4), "t4", at)).status, "limited");
});

test("sponsor acknowledgements are capped per day; the cap resets the next day and stores no personal data", async () => {
  const { reserveAcknowledgement, ACK_DAILY_LIMIT } = require("../contact-protection");
  assert.equal(ACK_DAILY_LIMIT, 50);
  const store = memoryStore();
  const day1 = Date.UTC(2026, 11, 6, 10);
  for (let i = 0; i < 3; i += 1) assert.equal(await reserveAcknowledgement(store.db, day1, 3), true);
  assert.equal(await reserveAcknowledgement(store.db, day1, 3), false);
  assert.equal(await reserveAcknowledgement(store.db, day1 + 60_000, 3), false);
  assert.deepStrictEqual(store.acknowledgements(), { day: "2026-12-06", count: 3 });
  const day2 = Date.UTC(2026, 11, 7, 0, 1);
  assert.equal(await reserveAcknowledgement(store.db, day2, 3), true);
  assert.deepStrictEqual(store.acknowledgements(), { day: "2026-12-07", count: 1 });
});
