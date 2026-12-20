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
  // TODO
  // Idea: first find the ids of all calls of browser tools. Then go through the history
  // from the end to the beginning and count.
  throw new Error("not written yet");
}
