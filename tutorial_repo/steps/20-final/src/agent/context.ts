// context.ts: when a conversation gets too long, replace its oldest part with a summary.
import type { Config } from "./config";
import { streamChat, type Message } from "./llm";

/** A rough count: about 4 characters per token in English, fewer in Korean. */
export const estimateTokens = (messages: Message[]) =>
  Math.ceil(JSON.stringify(messages).length / 4);

/**
 * The index of the first message to keep. Keeps about `keepTokens` of the newest
 * messages, and never separates a tool result from the call it answers.
 */
export function findCut(history: Message[], keepTokens: number): number {
  let cut = history.length;
  let kept = 0;
  while (cut > 0) {
    kept += estimateTokens([history[cut - 1]]);
    if (kept > keepTokens) break;
    cut--;
  }
  while (history[cut]?.role === "tool") cut++;
  // Whatever its size, keep the last message and the tool results that follow it.
  const last = history.findLastIndex((m) => m.role !== "tool");
  return Math.min(cut, last);
}

const SUMMARY_PROMPT = `You summarize a conversation between a user and an agent,
so the agent can continue with only your summary. Keep: what the user wants (quote
the latest request), decisions, names, file paths, what is done and what is not.
Write short bullet points and nothing else.`;

/** Shortens `history` in place. Returns how many messages were summarized. */
export async function compact(
  config: Config,
  history: Message[],
  keepTokens: number,
  signal?: AbortSignal,
): Promise<number> {
  const cut = findCut(history, keepTokens);
  if (cut < 2) return 0; // nothing to gain

  const transcript = history
    .slice(0, cut)
    .map(({ role, content, tool_calls }) => {
      const calls = tool_calls ? JSON.stringify(tool_calls) : "";
      return `${role}: ${(content ?? "").slice(0, 4000)} ${calls}`;
    })
    .join("\n\n");

  const messages: Message[] = [
    { role: "system", content: SUMMARY_PROMPT },
    { role: "user", content: transcript },
  ];
  const summary = await streamChat(config, messages, [], { signal });
  history.splice(0, cut, {
    role: "user",
    content: `(Summary of the conversation so far)\n${summary.message.content}`,
  });
  return cut;
}
