#!/usr/bin/env node
// Code review gate.
//
//   node scripts/review-gate.js approve   Record that the code, exactly as it is
//                                          now, passed code review.
//   node scripts/review-gate.js status    Say whether the current code is approved.
//   (no argument, JSON on stdin)          Claude Code hook: block `git push` and
//                                          `firebase deploy` unless approved.
//
// The approval is a fingerprint of every file in the repo (committed or not,
// excluding git-ignored files). Any change after the review, even one
// character, means it needs reviewing again. Committing doesn't change files,
// so review -> commit -> push works without a second review.
const { execFileSync } = require("node:child_process");
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..");
const STAMP = path.join(ROOT, ".claude", "review-approved.json");

function fingerprint() {
  const files = execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], { cwd: ROOT })
    .toString().split("\0").filter(Boolean).sort();
  const hash = crypto.createHash("sha256");
  for (const f of files) {
    const full = path.join(ROOT, f);
    if (!fs.existsSync(full)) continue; // deleted but not yet committed
    hash.update(f + "\0");
    // Normalise line endings so Windows/Mac checkouts give the same result.
    hash.update(fs.readFileSync(full).toString("binary").replace(/\r\n/g, "\n"));
    hash.update("\0");
  }
  return hash.digest("hex");
}

function approved() {
  try { return JSON.parse(fs.readFileSync(STAMP, "utf8")).fingerprint === fingerprint(); } catch { return false; }
}

// Only real `git push` (optionally with git options like -C dir / -c x=y
// before it) and `firebase deploy`, not commands that merely mention them.
function classify(command) {
  const isPush = /(^|[\s;&|(])git(\s+-[cC]\s+\S+|\s+--?[\w-]+(=\S+)?)*\s+push\b/.test(command);
  const isDeploy = /(^|[\s;&|(/])firebase(-tools)?(@[\w.-]+)?(\s+--?[\w-]+(=\S+|\s+[^-\s]\S*)?)*\s+deploy\b/.test(command);
  return { isPush, isDeploy };
}
module.exports = { classify };

// When loaded with require() (by tests), only export classify; don't run the CLI.
const mode = require.main === module ? process.argv[2] : "library";
if (mode === "library") {
  // nothing to do
} else if (mode === "approve") {
  fs.mkdirSync(path.dirname(STAMP), { recursive: true });
  fs.writeFileSync(STAMP, JSON.stringify({ fingerprint: fingerprint(), approvedAt: new Date().toISOString() }, null, 2) + "\n");
  console.log("Code review approval recorded for the current code.");
} else if (mode === "status") {
  console.log(approved() ? "Approved: the current code has passed code review." : "Not approved: the code has changed since the last review (or was never reviewed).");
  process.exit(approved() ? 0 : 1);
} else {
  // Claude Code PreToolUse hook: input is JSON describing the command.
  let input = "";
  process.stdin.on("data", c => (input += c)).on("end", () => {
    let command = "";
    try { command = JSON.parse(input).tool_input?.command || ""; } catch { process.exit(0); }
    const { isPush, isDeploy } = classify(command);
    if (!isPush && !isDeploy) process.exit(0);
    if (approved()) process.exit(0);
    process.stderr.write(
      `Blocked: ${isPush ? "pushing to GitHub" : "deploying"} needs a code review of the current code first.\n` +
      "Run the code-reviewer agent on the changes. When it approves, it records the approval with " +
      "`node scripts/review-gate.js approve`, then try again. Any change after a review needs a new review.\n"
    );
    process.exit(2);
  });
}
