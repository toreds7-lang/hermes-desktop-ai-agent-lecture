import assert from "node:assert/strict";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { beforeEach, test } from "node:test";
import { load } from "../load";

const { editFile } = await load<typeof import("./edit-tool")>(
  import.meta.dirname,
  "edit-tool.ts",
);

let workspace = "";
beforeEach(async () => {
  workspace = await mkdtemp(path.join(os.tmpdir(), "e3-"));
  await writeFile(path.join(workspace, "a.txt"), "red\ngreen\nred\n");
});
const edit = (file: string, old_text: string, new_text: string) =>
  editFile.run({ path: file, old_text, new_text }, { workspace });
const content = () => readFile(path.join(workspace, "a.txt"), "utf8");

test("needs approval, because it changes files", () => {
  assert.equal(editFile.needsApproval, true);
});

test("replaces text that occurs once", async () => {
  await edit("a.txt", "green", "blue");
  assert.equal(await content(), "red\nblue\nred\n");
});

test("refuses text that occurs twice and changes nothing", async () => {
  await assert.rejects(edit("a.txt", "red", "blue"), /2|more|once|twice/i);
  assert.equal(await content(), "red\ngreen\nred\n");
});

test("refuses text that does not occur, or is empty", async () => {
  await assert.rejects(edit("a.txt", "yellow", "blue"));
  await assert.rejects(edit("a.txt", "", "blue"));
  assert.equal(await content(), "red\ngreen\nred\n");
});

test("inserts special characters exactly as given", async () => {
  await edit("a.txt", "green", "$& costs $1");
  assert.equal(await content(), "red\n$& costs $1\nred\n");
});

test("stays inside the workspace", async () => {
  await assert.rejects(edit("../a.txt", "a", "b"), /outside/);
});
