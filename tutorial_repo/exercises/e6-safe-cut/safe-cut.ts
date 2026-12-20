// Exercise 6 (after lesson 10): where may a long conversation be cut?
import type { Message } from "../../steps/10-context/src/agent/llm";

/** A rule that a server checks: every tool call has its result, and every result
 *  has its call. Returns true if the conversation may be sent. */
export function isValidHistory(history: Message[]): boolean {
  // TODO: go through the messages and remember the ids that still wait for a result.
  // - assistant: its tool_calls are now waiting. Nothing else may be waiting.
  // - tool: its tool_call_id must be waiting. Then it is no longer waiting.
  // - user: nothing may be waiting.
  // - At the end nothing may be waiting.
  throw new Error("not written yet");
}

/** All positions where cutting leaves a valid rest. 0 means: keep everything. */
export function safeCuts(history: Message[]): number[] {
  // TODO: use isValidHistory.
  throw new Error("not written yet");
}
