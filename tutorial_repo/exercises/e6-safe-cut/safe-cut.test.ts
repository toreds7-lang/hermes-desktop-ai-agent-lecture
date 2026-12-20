import assert from "node:assert/strict";
import { test } from "node:test";
import { findCut } from "../../steps/10-context/src/agent/context";
import type { Message } from "../../steps/10-context/src/agent/llm";
import { load } from "../load";

const { isValidHistory, safeCuts } = await load<typeof import("./safe-cut")>(
  import.meta.dirname,
  "safe-cut.ts",
);

const user: Message = { role: "user", content: "hi" };
const answer: Message = { role: "assistant", content: "ok" };
const asks = (...ids: string[]): Message => ({
  role: "assistant",
  content: null,
  tool_calls: ids.map((id) => ({
    id,
    type: "function",
    function: { name: "read_file", arguments: "{}" },
  })),
});
const result = (id: string): Message => ({
  role: "tool",
  tool_call_id: id,
  content: "x".repeat(200),
});

test("accepts complete conversations", () => {
  assert.equal(isValidHistory([]), true);
  assert.equal(isValidHistory([user, answer, user]), true);
  assert.equal(
    isValidHistory([user, asks("a", "b"), result("b"), result("a"), answer]),
    true,
  );
});

test("rejects a result without its call", () => {
  assert.equal(isValidHistory([result("a"), answer]), false);
  assert.equal(isValidHistory([asks("a"), result("a"), result("a")]), false);
});

test("rejects a call without its result", () => {
  assert.equal(isValidHistory([user, asks("a")]), false);
  assert.equal(isValidHistory([asks("a", "b"), result("a"), answer]), false);
  assert.equal(isValidHistory([asks("a"), user, result("a")]), false);
});

//                0     1               2            3            4       5     6          7
const history = [
  user,
  asks("a", "b"),
  result("a"),
  result("b"),
  answer,
  user,
  asks("c"),
  result("c"),
];

test("finds the positions where the rest stays valid", () => {
  assert.deepEqual(safeCuts(history), [0, 1, 4, 5, 6]);
});

test("findCut from lesson 10 only uses safe positions", () => {
  const safe = safeCuts(history);
  for (let keep = 0; keep < 600; keep += 5) {
    const cut = findCut(history, keep);
    assert.ok(safe.includes(cut), `findCut(history, ${keep}) is ${cut}`);
  }
});
