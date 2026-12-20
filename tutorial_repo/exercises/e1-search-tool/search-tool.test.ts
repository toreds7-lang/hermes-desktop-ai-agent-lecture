import assert from "node:assert/strict";
import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { load } from "../load";

const { searchText } = await load<typeof import("./search-tool")>(
  import.meta.dirname,
  "search-tool.ts",
);

const workspace = await mkdtemp(path.join(os.tmpdir(), "e1-"));
await mkdir(path.join(workspace, "docs"));
await mkdir(path.join(workspace, "node_modules"));
await writeFile(path.join(workspace, "a.txt"), "one\nThe Meeting is here\n");
await writeFile(path.join(workspace, "docs/b.txt"), "meeting\n회의 메모\n");
await writeFile(path.join(workspace, "node_modules/c.txt"), "meeting\n");
await writeFile(path.join(workspace, "many.txt"), "same\n".repeat(200));
const run = (query: unknown) => searchText.run({ query }, { workspace });

test("has a name, a description and a schema with a required query", () => {
  assert.match(searchText.name, /^[a-z_]+$/);
  assert.ok(
    searchText.description.length > 20,
    "describe the tool for the model",
  );
  assert.doesNotMatch(searchText.description, /TODO/);
  const schema = searchText.parameters as {
    properties: Record<string, { type: string }>;
    required: string[];
  };
  assert.equal(schema.properties.query?.type, "string");
  assert.deepEqual(schema.required, ["query"]);
});

test("finds text in all folders, in any case, with line numbers", async () => {
  const lines = (await run("MEETING")).replaceAll("\\", "/").split("\n").sort();
  assert.deepEqual(lines, [
    "a.txt:2: The Meeting is here",
    "docs/b.txt:1: meeting",
  ]);
});

test("finds Korean text", async () => {
  assert.match(await run("회의"), /b\.txt:2: 회의 메모/);
});

test("says so when there is no match", async () => {
  assert.equal(await run("nothing like this"), "No matches.");
});

test("returns at most 50 lines", async () => {
  assert.equal((await run("same")).split("\n").length, 50);
});

test("refuses a query that is not text", async () => {
  await assert.rejects(run(42));
});
