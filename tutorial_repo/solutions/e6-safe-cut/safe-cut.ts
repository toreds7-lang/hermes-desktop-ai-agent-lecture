// Exercise 6 (after lesson 10): where may a long conversation be cut?
import type { Message } from "../../steps/10-context/src/agent/llm";

/** A rule that a server checks: every tool call has its result, and every result
 *  has its call. Returns true if the conversation may be sent. */
export function isValidHistory(history: Message[]): boolean {
  const waiting = new Set<string>();
  for (const message of history) {
    if (message.role === "tool") {
      if (!waiting.delete(message.tool_call_id ?? "")) return false;
      continue;
    }
    if (waiting.size) return false;
    for (const call of message.tool_calls ?? []) waiting.add(call.id);
  }
  return waiting.size === 0;
}

/** All positions where cutting leaves a valid rest. 0 means: keep everything. */
export function safeCuts(history: Message[]): number[] {
  return history
    .map((_, index) => index)
    .filter((index) => isValidHistory(history.slice(index)));
}
