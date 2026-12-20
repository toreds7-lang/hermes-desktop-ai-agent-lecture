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
  const parts = items.flatMap((item) => {
    switch (item.kind) {
      case "user":
        return ["## You", item.text];
      case "assistant":
        return ["## Mini Hermes", item.text];
      case "tool":
        return [`> ${item.name} ${JSON.stringify(item.args)}`];
      default:
        return [];
    }
  });
  return parts.length ? `${parts.join("\n\n")}\n` : "";
}
