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
  const results = new Map(
    history.map((message) => [message.tool_call_id, message.content ?? ""]),
  );
  const read = new Set<string>();
  for (const call of history.flatMap((message) => message.tool_calls ?? [])) {
    const { name, arguments: json } = call.function;
    if (name !== "read_page" && name !== "browser_open") continue;
    const result = results.get(call.id) ?? "Error: no result";
    if (/^(Error|The user denied|Not run)/.test(result)) continue;
    read.add(normal(JSON.parse(json).url));
  }
  return addressesIn(answer).filter((url) => !read.has(normal(url)));
}

const normal = (url: string) =>
  URL.canParse(url) ? new URL(url).href.replace(/#.*$/, "") : url;
