// chat.ts: what the chat shows, as plain data. No React here.
import type { Message, ToolCall } from "../../agent/llm";
import type { ApprovalRequest } from "../../agent/loop";
import type { ToolArgs } from "../../agent/tools";
import type { WindowEvent } from "../../main/chat";

export interface ToolItem {
  kind: "tool";
  id: string;
  name: string;
  args: ToolArgs;
  notes: string[]; // progress, for example the steps of a helper
  result?: string; // missing while the tool is running
  approval?: ApprovalRequest; // set while we wait for the user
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
  change: (card: ToolItem) => Partial<ToolItem>,
): Item[] {
  const index = items.findLastIndex(
    (item) => item.kind === "tool" && item.id === id,
  );
  if (index === -1) return items;
  const card = items[index] as ToolItem;
  return items.with(index, { ...card, ...change(card) });
}

/** The items after one more event. Returns a new array, as React expects. */
export function addEvent(items: Item[], event: WindowEvent): Item[] {
  switch (event.type) {
    case "text":
      return appendText(items, "assistant", event.text);
    case "thinking":
      return appendText(items, "thinking", event.text);
    case "notice":
      return [...items, { kind: "notice", text: event.text }];
    case "tool_start": {
      const { id, name, args } = event;
      return [...items, { kind: "tool", id, name, args, notes: [] }];
    }
    case "tool_note": {
      const { id, text } = event;
      return updateTool(items, id, (card) => ({
        notes: [...card.notes, text],
      }));
    }
    case "approval":
      return updateTool(items, event.request.id, () => ({
        approval: event.request,
      }));
    case "tool_end":
      return updateTool(items, event.id, () => ({ result: event.result }));
    default:
      return items;
  }
}

function readArgs(call: ToolCall): ToolArgs {
  try {
    return JSON.parse(call.function.arguments);
  } catch {
    return {};
  }
}

/** Draw a saved conversation by replaying it as events. */
export function itemsFromMessages(messages: Message[]): Item[] {
  let items: Item[] = [];
  const add = (event: WindowEvent) => (items = addEvent(items, event));

  for (const message of messages) {
    const text = message.content ?? "";
    if (message.role === "user") {
      const kind = text.startsWith("(Summary") ? "notice" : "user";
      items = [...items, { kind, text }];
    }
    if (message.role === "assistant") {
      const thinking = message.reasoning_content;
      if (thinking) add({ type: "thinking", text: thinking });
      if (text) add({ type: "text", text });
      for (const call of message.tool_calls ?? []) {
        const { name } = call.function;
        add({ type: "tool_start", id: call.id, name, args: readArgs(call) });
      }
    }
    if (message.role === "tool") {
      add({ type: "tool_end", id: message.tool_call_id ?? "", result: text });
    }
  }
  return items;
}
