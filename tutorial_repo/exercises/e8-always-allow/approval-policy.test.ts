import assert from "node:assert/strict";
import { test } from "node:test";
import { load } from "../load";

const { ApprovalPolicy } = await load<typeof import("./approval-policy")>(
  import.meta.dirname,
  "approval-policy.ts",
);

const write = (path: string) => ({
  id: "1",
  name: "write_file",
  args: { path },
});
const run = (command: string) => ({
  id: "2",
  name: "run_command",
  args: { command },
});

test("asks the first time", () => {
  const policy = new ApprovalPolicy();
  assert.equal(policy.mustAsk(write("a.txt")), true);
  assert.equal(policy.mustAsk(run("node report.js")), true);
});

test("once is only once, and deny is no", () => {
  const policy = new ApprovalPolicy();
  assert.equal(policy.record(write("a.txt"), "once"), true);
  assert.equal(policy.mustAsk(write("a.txt")), true);
  assert.equal(policy.record(write("a.txt"), "deny"), false);
  assert.equal(policy.mustAsk(write("a.txt")), true);
});

test("always covers the tool, but not other tools", () => {
  const policy = new ApprovalPolicy();
  assert.equal(policy.record(write("a.txt"), "always"), true);
  assert.equal(policy.mustAsk(write("b.txt")), false);
  assert.equal(policy.mustAsk(run("node report.js")), true);
});

test("always for a command covers only that command", () => {
  const policy = new ApprovalPolicy();
  policy.record(run("node report.js"), "always");
  assert.equal(policy.mustAsk(run("node report.js")), false);
  assert.equal(policy.mustAsk(run("node report.js && node other.js")), true);
});

test("dangerous commands are asked about every time", () => {
  const policy = new ApprovalPolicy();
  for (const command of [
    "del notes.txt",
    "node a.js & RMDIR /s x",
    "rm -rf .",
  ]) {
    policy.record(run(command), "always");
    assert.equal(policy.mustAsk(run(command)), true, command);
  }
  policy.record(run("node format-report.js x"), "always");
});

test("two policies do not share their memory", () => {
  new ApprovalPolicy().record(write("a.txt"), "always");
  assert.equal(new ApprovalPolicy().mustAsk(write("a.txt")), true);
});
