import assert from "node:assert/strict";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { beforeEach, test } from "node:test";
import { rememberTool } from "../../steps/08-memory/src/agent/memory";
import { load } from "../load";

const { forgetTool } = await load<typeof import("./forget-tool")>(
  import.meta.dirname,
  "forget-tool.ts",
);

const START =
  "- The user's name is Mina\n- Likes short answers\n- 이름은 민아\n";
let home = "";
beforeEach(async () => {
  home = await mkdtemp(path.join(os.tmpdir(), "e4-"));
  await writeFile(path.join(home, "MEMORY.md"), START);
});
const forget = (text: string) =>
  forgetTool(home).run({ text }, { workspace: "" });
const memory = () => readFile(path.join(home, "MEMORY.md"), "utf8");

test("deletes matching lines in any case and reports them", async () => {
  assert.match(await forget("mina"), /name is Mina/);
  assert.equal(await memory(), "- Likes short answers\n- 이름은 민아\n");
});

test("changes nothing without a match", async () => {
  assert.equal(await forget("football"), "Nothing in memory matches.");
  assert.equal(await memory(), START);
});

test("does not delete everything for an empty text", async () => {
  await forget("  ").catch(() => {});
  assert.equal(await memory(), START);
});

test("remember still works afterwards", async () => {
  await forget("short");
  await rememberTool(home).run({ fact: "Works in Seoul" }, { workspace: "" });
  assert.equal(
    await memory(),
    "- The user's name is Mina\n- 이름은 민아\n- Works in Seoul\n",
  );
});

test("can empty the memory", async () => {
  await forget("-");
  assert.equal((await memory()).trim(), "");
});
