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

  // Each request comes from its own visitor unless a test passes its own headers, so the
  // per-client limit only applies where a test is about it. As behind Firebase Hosting, the
  // last X-Forwarded-For entry is Hosting's proxy (the same for everyone) and the visitor is
  // the entry before it.
  const proxy = "192.0.2.200";
  let visitor = 0;
  async function call(override = {}) {
    visitor += 1;
    const req = {
      method: "POST", path: "/api/contact", body: valid,
      headers: { "x-forwarded-for": "2001:db8::" + visitor.toString(16) + ", " + proxy },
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

  // One client flooding with junk tokens is stopped before Cloudflare after PER_CLIENT tries a minute...
  const { PER_CLIENT } = require("../client-limit");
  assert.ok(Number.isInteger(PER_CLIENT) && PER_CLIENT >= 1 && PER_CLIENT <= 20, "PER_CLIENT is " + PER_CLIENT);
  result = { success: false, "error-codes": ["invalid-input-response"] };
  const flooder = { "x-forwarded-for": "203.0.113.66, " + proxy };
  const before = verificationCalls;
  for (let index = 0; index < PER_CLIENT; index++) {
    assert.equal((await call({ headers: flooder, body: { ...valid, turnstileToken: "junk-" + index } })).statusCode, 403);
  }
  for (let index = 0; index < 5; index++) {
    const throttled = await call({ headers: flooder, body: { ...valid, turnstileToken: "more-junk-" + index } });
    assert.equal(throttled.statusCode, 429);
    assert.deepEqual(throttled.payload, { sent: false });
    assert.ok(Number(throttled.headers["Retry-After"]) > 0);
    assert.ok(Number(throttled.headers["Retry-After"]) <= 60);
  }
  assert.equal(verificationCalls, before + PER_CLIENT, "throttled requests never reach Cloudflare");
  // ...even when it fakes a leading X-Forwarded-For entry (Hosting adds the real address and
  // its own proxy after it, and the entry before the proxy is the one used).
  const spoofed = await call({ headers: { "x-forwarded-for": "198.51.100.1, 203.0.113.66, " + proxy } });
  assert.equal(spoofed.statusCode, 429);
  assert.equal(verificationCalls, before + PER_CLIENT);

  // A real visitor on another address, behind the same Hosting proxy, still reaches Cloudflare
  // and gets the message through (live, every visitor once shared the proxy's allowance).
  store = memoryStore();
  result = { success: true, hostname: "karnalisurkhetfc.com", action: "contact_submit" };
  const visitorMessage = { ...valid, email: "other.visitor@example.test", subject: "Ticket question", turnstileToken: "real-visitor-token" };
  const real = await call({ headers: { "x-forwarded-for": "198.51.100.23, " + proxy }, body: visitorMessage });
  assert.equal(real.statusCode, 200);
  assert.deepEqual(real.payload, { sent: true });
  assert.equal(verificationCalls, before + PER_CLIENT + 1);
  assert.equal(smtpCalls, 2);
  assert.equal(used[1].replyTo.address, "other.visitor@example.test");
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

// TEMPORARY (6 Dec 2026): remove together with the ?headers=1 diagnostic in index.js once
// client-limit.js knows where the visitor's address sits behind Firebase Hosting.
test("TEMPORARY: config?headers=1 echoes only the caller's own forwarding headers and touches nothing else", async t => {
  let outsideCalls = 0;
  t.mock.method(firestore, "getFirestore", () => { outsideCalls++; throw new Error("Firestore must not be used"); });
  t.mock.method(nodemailer, "createTransport", () => { outsideCalls++; throw new Error("SMTP must not be used"); });
  t.mock.method(globalThis, "fetch", async () => { outsideCalls++; throw new Error("Cloudflare must not be called"); });
  const logged = [];
  for (const level of ["log", "info", "warn", "error", "debug"]) {
    t.mock.method(console, level, (...args) => { logged.push(args); });
  }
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

  // A request shaped like Express's: headers are lower-case and req.get() is case-insensitive.
  function request({ method = "GET", query = {}, headers = {}, ip } = {}) {
    return {
      method, path: "/api/contact/config", query, headers, ip,
      get(name) { return headers[name.toLowerCase()]; },
      body: method === "POST" ? { turnstileToken: "should-not-be-read" } : undefined,
      rawBody: method === "POST" ? Buffer.from("{}") : undefined, is: () => true,
    };
  }
  async function call(options) {
    const res = response();
    await sendContactMessage(request(options), res);
    return res;
  }

  const headers = {
    "x-forwarded-for": "203.0.113.7, 2001:db8::7, 192.0.2.200",
    forwarded: "for=192.0.2.200;proto=https",
    "user-agent": "test-agent",
    cookie: "__session=should-not-be-echoed",
    host: "karnalisurkhetfc.com",
  };
  const diagnostic = await call({ query: { headers: "1" }, headers, ip: "192.0.2.200" });
  assert.equal(diagnostic.statusCode, 200);
  assert.equal(diagnostic.headers["Cache-Control"], "no-store");
  assert.deepEqual(diagnostic.payload, {
    xForwardedFor: "203.0.113.7, 2001:db8::7, 192.0.2.200",
    forwarded: "for=192.0.2.200;proto=https",
    ip: "192.0.2.200",
    headerNames: ["cookie", "forwarded", "host", "user-agent", "x-forwarded-for"],
  });
  const body = JSON.stringify(diagnostic.payload);
  for (const value of ["should-not-be-echoed", "test-agent", "test-public-site-key", turnstileSecret, "test-smtp-value"]) {
    assert.equal(body.includes(value), false, "only header names are listed, never other values or secrets: " + value);
  }

  // Missing headers come back as null, never as another request's values.
  const bare = await call({ query: { headers: "1" } });
  assert.deepEqual(bare.payload, { xForwardedFor: null, forwarded: null, ip: null, headerNames: [] });

  // Plain config (and any other value of headers=) is unchanged: only the site key.
  for (const query of [{}, { headers: "0" }, { headers: "true" }]) {
    const config = await call({ query, headers, ip: "192.0.2.200" });
    assert.equal(config.statusCode, 200);
    assert.deepEqual(config.payload, { siteKey: "test-public-site-key" }, JSON.stringify(query));
    for (const field of ["xForwardedFor", "forwarded", "ip", "headerNames"]) assert.equal(field in config.payload, false);
  }

  // Posting to the config URL is still refused, with or without the diagnostic switch.
  for (const query of [{}, { headers: "1" }]) {
    const posted = await call({ method: "POST", query, headers });
    assert.equal(posted.statusCode, 405);
    assert.equal(posted.headers.Allow, "GET");
    assert.deepEqual(posted.payload, { sent: false });
  }

  assert.equal(outsideCalls, 0, "no Firestore, Cloudflare or SMTP");
  assert.equal(JSON.stringify(logged).includes("203.0.113.7"), false, "addresses are never logged");
  assert.deepEqual(logged, [], "nothing is logged");
});
