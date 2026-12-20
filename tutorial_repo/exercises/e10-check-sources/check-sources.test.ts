import assert from "node:assert/strict";
import { test } from "node:test";
import type { Message } from "../../steps/18-web/src/agent/llm";
import { load } from "../load";

const { unreadSources } = await load<typeof import("./check-sources")>(
  import.meta.dirname,
  "check-sources.ts",
);

let id = 0;
/** One tool call with its result. */
const used = (name: string, args: object, result: string): Message[] => [
  {
    role: "assistant",
    content: null,
    tool_calls: [
      {
        id: `call_${++id}`,
        type: "function",
        function: { name, arguments: JSON.stringify(args) },
      },
    ],
  },
  { role: "tool", tool_call_id: `call_${id}`, content: result },
];
const read = (url: string, result = "Title: A page") =>
  used("read_page", { url }, result);

test("finds an address that was never opened", () => {
  const history = read("https://news.example/bridge");
  const answer =
    "812 m (https://news.example/bridge, https://city.example/facts).";
  assert.deepEqual(unreadSources(answer, history), [
    "https://city.example/facts",
  ]);
});

test("is content when everything was read", () => {
  const history = [
    ...read("https://a.example/"),
    ...used("browser_open", { url: "https://b.example/shop" }, "Address: ..."),
  ];
  const answer =
    "See https://a.example and [the shop](https://b.example/shop).";
  assert.deepEqual(unreadSources(answer, history), []);
  assert.deepEqual(unreadSources("No addresses here.", []), []);
});

test("a search result is not a read page", () => {
  const url = "https://a.example/x";
  const history = used("web_search", { query: "x" }, `1. Title\n${url}`);
  assert.deepEqual(unreadSources(`Source: ${url}`, history), [url]);
});

test("a failed or denied call does not count", () => {
  const history = [
    ...read("https://a.example/1", "Error: a.example answered HTTP 404"),
    ...read("https://a.example/2", "The user denied this action."),
  ];
  const answer = "https://a.example/1 and https://a.example/2";
  assert.equal(unreadSources(answer, history).length, 2);
});

test("works when several pages are read at the same time", () => {
  const [askA, answerA] = read("https://a.example/a", "Error: no server");
  const [askB, answerB] = read("https://a.example/b");
  const both: Message = {
    role: "assistant",
    content: null,
    tool_calls: [...askA!.tool_calls!, ...askB!.tool_calls!],
  };
  const answer = "https://a.example/a https://a.example/b https://a.example/a";
  assert.deepEqual(unreadSources(answer, [both, answerB!, answerA!]), [
    "https://a.example/a",
  ]);
});
