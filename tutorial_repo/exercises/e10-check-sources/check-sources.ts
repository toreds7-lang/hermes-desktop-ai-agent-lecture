// Exercise 10 (after lesson 18): does the agent really know its sources?
// Models sometimes name an address that they never opened. Code can find that out.
import type { Message } from "../../steps/18-web/src/agent/llm";

/** All addresses in a text, each one once, without the "." or ")" that follows them. */
function addressesIn(text: string): string[] {
  const found = text.match(/https?:\/\/[^\s<>"`]+/g) ?? [];
  return [...new Set(found.map((url) => url.replace(/[).,;:!?*\]]+$/, "")))];
}

/**
 * The addresses that `answer` names although the agent did not read them.
 *
 * A page counts as read if there is a call of "read_page" or "browser_open" for it,
 * and the result of that call is not an error ("Error: ...") and was not denied
 * ("The user denied ..."). "https://a.example" and "https://a.example/" are the same.
 * A search result is not enough: the agent has only seen an excerpt of that page.
 */
export function unreadSources(answer: string, history: Message[]): string[] {
  // TODO
  // 1. For every tool call in the assistant messages, find its result: the tool message
  //    with the same tool_call_id.
  // 2. Collect the addresses that were read. new URL(text).href makes them comparable.
  // 3. Return the addresses of the answer that are not among them.
  void addressesIn;
  throw new Error("not written yet");
}
