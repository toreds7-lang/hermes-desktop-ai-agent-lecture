import assert from "node:assert/strict";
import { test } from "node:test";
import type { Message } from "../../steps/19-browser/src/agent/llm";
import { load } from "../load";

const { dropOldPages, REMOVED } = await load<typeof import("./old-pages")>(
  import.meta.dirname,
  "old-pages.ts",
);

let id = 0;
const used = (name: string, result: string): Message[] => [
  {
    role: "assistant",
    content: null,
    reasoning_content: "hm",
    tool_calls: [
      {
        id: `call_${++id}`,
        type: "function",
        function: { name, arguments: "{}" },
      },
    ],
  },
  { role: "tool", tool_call_id: `call_${id}`, content: result },
];
const results = (history: Message[]) =>
  history.filter((m) => m.role === "tool").map((m) => m.content);

const history: Message[] = [
  { role: "user", content: "Buy a mug" },
  ...used("browser_open", "page 1"),
  ...used("read_file", "my address"),
  ...used("browser_click", "page 2"),
  ...used("browser_click", "Error: There is no [7] on the page."),
  ...used("browser_type", "page 3"),
  ...used("read_file", "browser_open is only a word here"),
];

test("keeps only the newest page", () => {
  assert.deepEqual(results(dropOldPages(history)), [
    REMOVED,
    "my address",
    REMOVED,
    "Error: There is no [7] on the page.",
    "page 3",
    "browser_open is only a word here",
  ]);
});

test("can keep more than one", () => {
  const kept = results(dropOldPages(history, 2));
  assert.equal(kept[0], REMOVED);
  assert.equal(kept[2], "page 2");
  assert.deepEqual(dropOldPages(history, 3), history);
});

test("keeps every message and its place", () => {
  const short = dropOldPages(history);
  assert.equal(short.length, history.length);
  short.forEach((message, i) => {
    assert.equal(message.role, history[i]!.role);
    assert.equal(message.tool_call_id, history[i]!.tool_call_id);
    assert.deepEqual(message.tool_calls, history[i]!.tool_calls);
    assert.equal(message.reasoning_content, history[i]!.reasoning_content);
  });
});

test("does not change the original conversation", () => {
  const before = structuredClone(history);
  dropOldPages(history);
  assert.deepEqual(history, before);
});

test("works without any browser", () => {
  const chat: Message[] = [{ role: "user", content: "hi" }];
  assert.deepEqual(dropOldPages(chat), chat);
  assert.deepEqual(dropOldPages([]), []);
});
