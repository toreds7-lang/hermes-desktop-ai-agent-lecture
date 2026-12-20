import assert from "node:assert/strict";
import { test } from "node:test";
import { load } from "../load";
import type { AskModel, Message, ToolCall } from "./loop";

const { runLoop } = await load<typeof import("./loop")>(
  import.meta.dirname,
  "loop.ts",
);

const call = (id: string, name: string, args = "{}"): ToolCall => ({
  id,
  function: { name, arguments: args },
});
const asks = (...tool_calls: ToolCall[]): Message => ({
  role: "assistant",
  content: null,
  tool_calls,
});
const says = (content: string): Message => ({ role: "assistant", content });

/** A pretend model that plays back prepared replies and records what it was sent. */
function script(...replies: Message[]) {
  const seen: Message[][] = [];
  const askModel: AskModel = async (history) => {
    seen.push(structuredClone(history));
    return replies[seen.length - 1] ?? says("the script is over");
  };
  return { askModel, seen };
}
const start = (): Message[] => [{ role: "user", content: "go" }];
const tools = {
  add: async ({ a, b }: { a: number; b: number }) => String(a + b),
  broken: async () => {
    throw new Error("disk full");
  },
};

test("returns the answer when no tool is needed", async () => {
  const { askModel, seen } = script(says("hi"));
  const history = start();
  assert.equal(await runLoop(askModel, tools, history), "hi");
  assert.equal(seen.length, 1);
  assert.deepEqual(history.at(-1), says("hi"));
});

test("runs a tool and shows the result to the model", async () => {
  const { askModel, seen } = script(
    asks(call("c1", "add", '{"a":2,"b":3}')),
    says("It is 5"),
  );
  assert.equal(await runLoop(askModel, tools, start()), "It is 5");
  assert.deepEqual(seen[1]?.at(-1), {
    role: "tool",
    tool_call_id: "c1",
    content: "5",
  });
});

test("answers every call when the model asks for several at once", async () => {
  const { askModel, seen } = script(
    asks(call("x", "add", '{"a":1,"b":1}'), call("y", "add", '{"a":2,"b":2}')),
    says("done"),
  );
  await runLoop(askModel, tools, start());
  assert.deepEqual(
    seen[1]?.slice(-2).map((m) => [m.tool_call_id, m.content]),
    [
      ["x", "2"],
      ["y", "4"],
    ],
  );
});

test("turns every kind of problem into a result for the model", async () => {
  const { askModel, seen } = script(
    asks(
      call("1", "no_such_tool"),
      call("2", "add", "{broken"),
      call("3", "broken"),
    ),
    says("sorry"),
  );
  assert.equal(await runLoop(askModel, tools, start()), "sorry");
  const results = seen[1]?.slice(-3) ?? [];
  assert.deepEqual(
    results.map((m) => m.tool_call_id),
    ["1", "2", "3"],
  );
  for (const { content } of results) assert.match(content ?? "", /^Error/);
  assert.match(results[2]?.content ?? "", /disk full/);
});

test("stops after maxSteps", async () => {
  let count = 0;
  const askModel: AskModel = async () =>
    asks(call(String(++count), "add", '{"a":1,"b":1}'));
  const answer = await runLoop(askModel, tools, start(), 3);
  assert.equal(answer, "Stopped: too many steps");
  assert.equal(count, 3);
});
