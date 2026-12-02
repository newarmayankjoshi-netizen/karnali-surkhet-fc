// Code review gate (scripts/review-gate.js): which commands the Claude Code
// hook treats as a push or deploy. Plain Node test, run by `npm test`
// (node --test tests/review-gate.test.js).
const { test } = require("node:test");
const assert = require("node:assert");
const { execFileSync } = require("node:child_process");
const path = require("node:path");
const { classify } = require("../scripts/review-gate.js");

const GATE = path.join(__dirname, "..", "scripts", "review-gate.js");

const PUSHES = [
  "git push",
  "git push origin main",
  "git push --force-with-lease",
  "git -C ../site push",
  "git -c http.extraHeader=x push origin main",
  "git --no-pager push",
  "cd site && git push",
  "npm test; git push",
  "(git push)",
];
const DEPLOYS = [
  "firebase deploy",
  "firebase deploy --only hosting",
  "npx firebase-tools@latest deploy",
  "npx --yes firebase-tools@latest deploy --only functions",
  "npx firebase-tools@14.1.0 --project karnali-surkhet-fc-dbd7c deploy",
  "npx firebase-tools --non-interactive deploy",
  "node_modules/.bin/firebase deploy",
];
const HARMLESS = [
  "git status",
  "git stash push -m wip",
  "git stash push",
  'git commit -m "Block push without review"',
  "git log --grep=push",
  'grep -rn "git push" scripts',
  "grep -rn 'firebase deploy' CLAUDE.md",
  'echo "firebase deploy"',
  "npx firebase-tools@latest hosting:channel:list",
  "npm test",
  "",
];

test("real pushes are recognised as pushes", () => {
  for (const c of PUSHES) assert.deepStrictEqual(classify(c), { isPush: true, isDeploy: false }, c);
});

test("real deploys are recognised as deploys", () => {
  for (const c of DEPLOYS) assert.deepStrictEqual(classify(c), { isPush: false, isDeploy: true }, c);
});

test("commands that only mention push or deploy are not blocked", () => {
  for (const c of HARMLESS) assert.deepStrictEqual(classify(c), { isPush: false, isDeploy: false }, JSON.stringify(c));
});

// Known limitation: the gate can't see quotes, so quoted text that contains
// the exact words "git push" / "firebase deploy" after a space is still
// treated as a push/deploy. That errs on the safe side (blocked, not let
// through); reword the text if it happens.
test('quoted text containing the words "git push" or "firebase deploy" mid-sentence is still blocked (safe side)', () => {
  assert.strictEqual(classify('git commit -m "fix: git push hook"').isPush, true);
  assert.strictEqual(classify('echo "run firebase deploy later"').isDeploy, true);
});

// Exit code 0 = allowed, 2 = blocked. Harmless commands must be allowed
// whether or not the current code has been approved.
function runHook(stdin) {
  try {
    execFileSync(process.execPath, [GATE], { input: stdin, stdio: ["pipe", "pipe", "pipe"] });
    return 0;
  } catch (e) {
    return e.status;
  }
}

test("hook lets harmless commands through", () => {
  for (const c of HARMLESS) assert.strictEqual(runHook(JSON.stringify({ tool_input: { command: c } })), 0, c);
});

test("hook lets the command through if the hook input isn't valid JSON", () => {
  assert.strictEqual(runHook("not json"), 0);
});

test("loading the gate as a module does not run the command-line hook", () => {
  const out = execFileSync(process.execPath, ["-e", `require(${JSON.stringify(GATE)}); console.log("ok")`], { input: "" }).toString();
  assert.strictEqual(out.trim(), "ok");
});
