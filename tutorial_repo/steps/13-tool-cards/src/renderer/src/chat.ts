// chat.ts: what the chat shows, as plain data. No React here.
import type { AgentEvent } from "../../agent/loop";
import type { ToolArgs } from "../../agent/tools";

export interface ToolItem {
  kind: "tool";
  id: string;
  name: string;
  args: ToolArgs;
  result?: string; // missing while the tool is running
}

export type Item =
  | { kind: "user"; text: string }
  | { kind: "assistant"; text: string }
  | { kind: "thinking"; text: string }
  | ToolItem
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

/** Change the newest tool card with this id. (Some servers use an id twice.) */
function updateTool(
  items: Item[],
  id: string,
  change: Partial<ToolItem>,
): Item[] {
  const index = items.findLastIndex(
    (item) => item.kind === "tool" && item.id === id,
  );
  if (index === -1) return items;
  return items.with(index, { ...(items[index] as ToolItem), ...change });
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
    case "tool_start":
      return [
        ...items,
        { kind: "tool", id: event.id, name: event.name, args: event.args },
      ];
    case "tool_end":
      return updateTool(items, event.id, { result: event.result });
    default:
      return items;
  }
}
