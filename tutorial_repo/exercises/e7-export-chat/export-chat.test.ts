import assert from "node:assert/strict";
import { test } from "node:test";
import { load } from "../load";

const { exportChat } = await load<typeof import("./export-chat")>(
  import.meta.dirname,
  "export-chat.ts",
);

test("writes headings, text and tools", () => {
  const text = exportChat([
    { kind: "user", text: "Hi" },
    { kind: "thinking", text: "secret thoughts" },
    {
      kind: "tool",
      id: "1",
      name: "read_file",
      args: { path: "a.txt" },
      result: "x",
    },
    { kind: "assistant", text: "Done" },
  ]);
  assert.equal(
    text,
    '## You\n\nHi\n\n> read_file {"path":"a.txt"}\n\n## Mini Hermes\n\nDone\n',
  );
});

test("leaves out notices", () => {
  assert.equal(
    exportChat([
      { kind: "user", text: "Go" },
      { kind: "notice", text: "Stopped" },
    ]),
    "## You\n\nGo\n",
  );
});

test("an empty chat is an empty document", () => {
  assert.equal(exportChat([]), "");
});
