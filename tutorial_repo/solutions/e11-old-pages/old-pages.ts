// Exercise 11 (after lesson 19): forget the pages that nobody needs any more.
// Every browser action returns the whole page. After ten clicks the conversation contains
// ten pages, and only the last one is still true.
import type { Message } from "../../steps/19-browser/src/agent/llm";

export const REMOVED = "(an older page, removed to save space)";

/**
 * A copy of the history in which only the newest `keep` results of browser tools have
 * their text. In the older ones the text is replaced with REMOVED.
 *
 * - A browser tool is a tool whose name starts with "browser_". The name is in the call,
 *   not in the result.
 * - No message may disappear: the server wants a result for every call.
 * - Errors stay as they are. They are short, and the model should remember them.
 * - The original messages must not change: the saved conversation stays complete.
 */
export function dropOldPages(history: Message[], keep = 1): Message[] {
  const browserCalls = new Set(
    history
      .flatMap((message) => message.tool_calls ?? [])
      .filter((call) => call.function.name.startsWith("browser_"))
      .map((call) => call.id),
  );
  let seen = 0;
  const copy = [...history];
  for (let i = copy.length - 1; i >= 0; i--) {
    const message = copy[i]!;
    if (!browserCalls.has(message.tool_call_id ?? "")) continue;
    if (message.content?.startsWith("Error")) continue;
    if (++seen > keep) copy[i] = { ...message, content: REMOVED };
  }
  return copy;
}
