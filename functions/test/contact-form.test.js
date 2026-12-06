const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { test } = require("node:test");

const source = fs.readFileSync(path.join(__dirname, "../../public/contact-form.js"), "utf8");

async function browser({configOK = true} = {}) {
  const button = { disabled: true };
  const status = { dataset: {} };
  const widget = { clientWidth: 250 };
  const labels = {};
  const messages = { querySelector(selector) {
    const name = selector.split('"')[1];
    return { textContent: labels[name] ?? name };
  } };
  let languageChanged;
  let callbacks;
  let submit;
  const posts = [];
  let resets = 0;
  let rendered = 0;
  let challengeResets = 0;
  let reply = { ok: true, status: 200, json: async () => ({ sent: true }) };
  const form = {
    action: "https://karnalisurkhetfc.com/api/contact",
    querySelector: () => button,
    addEventListener: (_, handler) => { submit = handler; },
    setAttribute() {},
    removeAttribute() {},
    reset() { resets++; },
  };
  const document = {
    getElementById: id => ({
      "club-contact-form": form, "contact-form-status": status,
      "contact-form-messages": messages, "contact-verification": widget,
    })[id],
    addEventListener: (event, handler) => {
      assert.equal(event, "ksfc:lang-applied");
      languageChanged = handler;
    },
    createElement: () => ({}),
    head: {
      appendChild(script) {
        assert.equal(script.src, "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit");
        script.onload();
      },
    },
  };
  vm.runInNewContext(source, {
    document,
    window: { turnstile: {
      render(node, params) {
        rendered++;
        assert.equal(node, widget);
        assert.equal(params.sitekey, "public-site-key");
        assert.equal(params.action, "contact_submit");
        assert.equal(params.size, "compact");
        callbacks = params;
        return "widget-id";
      },
      reset(id) { assert.equal(id, "widget-id"); challengeResets++; },
    }},
    AbortSignal,
    FormData: function () { return [["name", "Supporter"], ["website", ""]]; },
    fetch: async (url, options) => {
      if (url === "/api/contact/config") {
        return { ok: configOK, json: async () => ({ siteKey: "public-site-key" }) };
      }
      assert.equal(url, form.action);
      assert.equal(options.method, "POST");
      posts.push(JSON.parse(options.body));
      return reply;
    },
  });
  await new Promise(resolve => setImmediate(resolve));
  return {
    button, status, posts, callbacks, rendered, setReply: value => { reply = value; },
    submit: () => submit({ preventDefault() {} }),
    formResets: () => resets, challengeResets: () => challengeResets,
    translate(state, label) { labels[state] = label; languageChanged(); },
  };
}

test("browser submits exactly once with a solved challenge and resets the token", async () => {
  const b = await browser();
  assert.equal(b.button.disabled, true);
  await b.submit();
  assert.equal(b.posts.length, 0);

  b.callbacks.callback("token-one");
  assert.equal(b.button.disabled, false);
  const first = b.submit();
  assert.equal(b.button.disabled, true);
  await b.submit();
  await first;
  assert.deepEqual(b.posts, [{ name: "Supporter", website: "", turnstileToken: "token-one" }]);
  assert.equal(b.status.dataset.state, "sent");
  b.translate("sent", "translated confirmation");
  assert.equal(b.status.textContent, "translated confirmation");
  assert.equal(b.formResets(), 1);
  assert.equal(b.challengeResets(), 1);
  assert.equal(b.button.disabled, true);
});

test("browser holds submissions after an expired challenge and retains inputs on rejections", async () => {
  const b = await browser();
  b.callbacks.callback("expired");
  b.callbacks["expired-callback"]();
  await b.submit();
  assert.equal(b.posts.length, 0);
  assert.equal(b.status.dataset.state, "challenge");
  for (const [status, message] of [[403, "challenge"], [409, "duplicate"], [429, "limited"]]) {
    b.callbacks.callback("fresh-" + status);
    b.setReply({ ok: false, status });
    await b.submit();
    assert.equal(b.status.dataset.state, message);
    assert.equal(b.button.disabled, true);
  }
  assert.equal(b.formResets(), 0);
  assert.equal(b.challengeResets(), 3);

  const unavailable = await browser({ configOK: false });
  assert.equal(unavailable.status.dataset.state, "unavailable");
  assert.equal(unavailable.rendered, 0);
  assert.equal(unavailable.button.disabled, true);
});
