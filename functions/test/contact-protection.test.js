const assert = require("node:assert/strict");
const { test } = require("node:test");
const firestore = require("firebase-admin/firestore");
const nodemailer = require("nodemailer");
const { reserveContactAttempt } = require("../contact-protection");

const valid = {
  name: "Test Supporter",
  email: "supporter@example.test",
  type: "media",
  subject: "Club enquiry",
  message: "Can I get more information?\r\nThank you.",
  website: "",
  turnstileToken: "valid-one-time-token",
};
const turnstileSecret = "test-secret-not-a-credential";

function memoryStore() {
  let saved;
  let pending = Promise.resolve();
  const db = {
    collection(name) {
      assert.equal(name, "contactRateLimits");
      return {
        doc(id) { assert.equal(id, "submissions"); return id; },
      };
    },
    runTransaction(handler) {
      const execution = pending.then(async () => {
        let write;
        const result = await handler({
          async get() { return { get: name => structuredClone(saved?.[name]) }; },
          set(ref, value) { write = value; },
        });
        if (write) saved = structuredClone(write);
        return result;
      });
      pending = execution.catch(() => {});
      return execution;
    },
  };
  return { db, data: () => saved };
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

test("contact handler accepts a valid browser submission and rejects automated or invalid requests", async t => {
  let store = memoryStore();
  let result;
  let verificationCalls = 0;
  let smtpCalls = 0;
  const used = [];
  t.mock.method(firestore, "getFirestore", () => store.db);
  t.mock.method(nodemailer, "createTransport", () => ({
    async sendMail(message) {
      smtpCalls++;
      used.push(message);
      return { accepted: [message.to] };
    },
  }));
  t.mock.method(globalThis, "fetch", async (url, options) => {
    verificationCalls++;
    assert.equal(url, "https://challenges.cloudflare.com/turnstile/v0/siteverify");
    assert.equal(options.method, "POST");
    assert.equal(JSON.parse(options.body).secret, turnstileSecret);
    if (result instanceof Error) throw result;
    return { ok: true, json: async () => result };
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

  async function call(override = {}) {
    const req = {
      method: "POST", path: "/api/contact", body: valid, headers: {},
      rawBody: Buffer.from(JSON.stringify(valid)), is: () => true, ...override,
    };
    const res = response();
    await sendContactMessage(req, res);
    return res;
  }

  const config = await call({ method: "GET", path: "/api/contact/config" });
  assert.deepEqual(config.payload, { siteKey: "test-public-site-key" });
  assert.equal(config.headers["Cache-Control"], "no-store");
  assert.equal((await call({ method: "GET" })).statusCode, 405);
  assert.equal((await call({ path: "/api/contact/config" })).statusCode, 405);
  assert.equal((await call({ is: () => false })).statusCode, 415);
  assert.equal((await call({ rawBody: Buffer.alloc(17 * 1024) })).statusCode, 413);

  for (const changes of [
    { website: "bot-owned field" }, { subject: "attack\r\nBcc: other@example.test" },
    { message: "invalid\u0000text" }, { type: "arbitrary" }, { message: "  " },
  ]) {
    assert.equal((await call({ body: { ...valid, ...changes } })).statusCode, 400);
  }
  for (const turnstileToken of [undefined, "", "token with spaces", "x".repeat(2049)]) {
    assert.equal((await call({ body: { ...valid, turnstileToken } })).statusCode, 403);
  }
  assert.equal(verificationCalls, 0);
  assert.equal(smtpCalls, 0);

  result = { success: false, "error-codes": ["invalid-input-response"] };
  assert.equal((await call()).statusCode, 403);
  result = { success: false, "error-codes": ["timeout-or-duplicate"] };
  assert.equal((await call()).statusCode, 403);
  result = { success: true, hostname: "karnalisurkhetfc.com", action: "different_action" };
  assert.equal((await call()).statusCode, 403);
  result = { success: true, hostname: "untrusted.example.test", action: "contact_submit" };
  assert.equal((await call()).statusCode, 403);
  assert.equal(smtpCalls, 0);
  assert.equal(store.data(), undefined);

  result = { success: true, hostname: "karnalisurkhetfc.com", action: "contact_submit" };
  const accepted = await call({ body: { ...valid, to: "wrong@example.test" } });
  assert.deepEqual(accepted.payload, { sent: true });
  assert.equal(smtpCalls, 1);
  assert.equal(used[0].to, "admin@karnalisurkhetfc.com");
  assert.equal(used[0].replyTo.address, valid.email);
  assert.match(used[0].text, /Enquiry type: Media/);
  assert.equal(used[0].text.includes("\r"), false);

  const replay = await call({ body: { ...valid, subject: "Different subject" } });
  assert.equal(replay.statusCode, 409);
  assert.equal((await call({ body: { ...valid, turnstileToken: "different-token" } })).statusCode, 409);
  assert.equal(smtpCalls, 1);
  const stored = JSON.stringify(store.data());
  for (const identifier of [valid.name, valid.email, valid.subject, valid.turnstileToken]) {
    assert.equal(stored.includes(identifier), false);
  }

  result = new Error("network timeout");
  assert.equal((await call()).statusCode, 503);
  result = { success: false, "error-codes": ["invalid-input-secret"] };
  assert.equal((await call()).statusCode, 503);
  result = { success: true, hostname: "karnali-surkhet-fc-dbd7c.web.app", action: "contact_submit" };
  store = { db: { collection() { throw new Error("Firestore unavailable"); } } };
  assert.equal((await call()).statusCode, 503);
  assert.equal(smtpCalls, 1);

  result = { success: false, "error-codes": ["invalid-input-response"] };
  while (verificationCalls < 20) assert.equal((await call()).statusCode, 403);
  const throttled = await call();
  assert.equal(throttled.statusCode, 429);
  assert.ok(Number(throttled.headers["Retry-After"]) > 0);
  assert.equal(verificationCalls, 20);
});

test("shared limiter serializes duplicates and enforces per-sender and site-wide rolling limits", async () => {
  const { db } = memoryStore();
  const start = Date.UTC(2026, 11, 2);
  const window = 600_000;
  const reserve = (form, token, at = start) => reserveContactAttempt(db, turnstileSecret, form, token, at);
  const pair = await Promise.all([
    reserve(valid, "one"),
    reserve({ ...valid, subject: "same-token replay" }, "one"),
  ]);
  assert.deepEqual(pair.map(item => item.status).sort(), ["accepted", "duplicate"]);
  assert.equal((await reserve({ ...valid, subject: "Another enquiry" }, "two")).status, "accepted");
  assert.equal((await reserve({ ...valid, subject: "Third enquiry" }, "three")).status, "accepted");
  const limited = await reserve({ ...valid, email: "Supporter@EXAMPLE.test", subject: "Fourth enquiry" }, "four");
  assert.deepEqual(limited, { status: "limited", retryAfter: 600 });

  for (let index = 0; index < 57; index++) {
    const form = { ...valid, email: "different" + index + "@example.test" };
    assert.equal((await reserve(form, "unique-" + index)).status, "accepted");
  }
  assert.equal((await reserve({ ...valid, email: "overflow@example.test" }, "overflow")).status, "limited");
  assert.equal((await reserve(valid, "fresh-token", start + window)).status, "accepted");
});
