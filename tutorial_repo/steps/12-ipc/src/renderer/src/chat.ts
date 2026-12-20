// chat.ts: what the chat shows, as plain data. No React here.
import type { AgentEvent } from "../../agent/loop";

export type Item =
  | { kind: "user"; text: string }
  | { kind: "assistant"; text: string }
  | { kind: "thinking"; text: string }
  | { kind: "notice"; text: string };

/** Streamed text continues the last item if it is of the same kind. */
function appendText(
  items: Item[],
  kind: "assistant" | "thinking",
  text: string,
): Item[] {
  const last = items.at(-1);
  if (last?.kind !== kind) return [...items, { kind, text }];
  return [...items.slice(0, -1), { kind, text: last.text + text }];
}

/** The items after one more event. Returns a new array, as React expects. */
export function addEvent(items: Item[], event: AgentEvent): Item[] {
  switch (event.type) {
    case "text":
      return appendText(items, "assistant", event.text);
    case "thinking":
      return appendText(items, "thinking", event.text);
    case "notice":
      return [...items, { kind: "notice", text: event.text }];
    default:
      return items; // tools come in lesson 13
  }
}
