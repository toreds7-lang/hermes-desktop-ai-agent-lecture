// Exercise 7 (after lesson 13): turn a chat into a Markdown document.
import type { Item } from "../../steps/13-tool-cards/src/renderer/src/chat";

/**
 * For this chat: user "Hi", thinking, tool read_file {"path":"a.txt"}, assistant "Done"
 * the result is:
 *
 *   ## You
 *
 *   Hi
 *
 *   > read_file {"path":"a.txt"}
 *
 *   ## Mini Hermes
 *
 *   Done
 *
 * followed by one line break.
 */
export function exportChat(items: Item[]): string {
  // TODO
  // - Leave out "thinking" and "notice" items.
  // - If the assistant speaks again after a tool, the heading comes again.
  // - Parts are separated by one empty line. An empty chat gives an empty string.
  throw new Error("not written yet");
}
