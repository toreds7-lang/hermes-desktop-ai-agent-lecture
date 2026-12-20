// llm.ts: send a conversation to Kimi and stream the reply.
// This is the only file that knows the HTTP details.
import { setTimeout as sleep } from "node:timers/promises";
import type { Config } from "./config";
import { createSseParser } from "./sse";

export interface ToolCall {
  id: string;
  type: "function";
  function: { name: string; arguments: string }; // arguments is JSON text
}

export interface Message {
  role: "system" | "user" | "assistant" | "tool";
  content: string | null;
  reasoning_content?: string; // the model's thinking; Kimi K3 wants it sent back
  tool_calls?: ToolCall[]; // assistant messages: the tools it wants us to run
  tool_call_id?: string; // tool messages: which call this result answers
}

export interface StreamOptions {
  // Called with each piece of the reply as it arrives.
  onText?: (text: string) => void;
  onThinking?: (text: string) => void;
  signal?: AbortSignal; // lets the user stop the request
}

/** POST, and try again if the server is busy (429) or has a problem (5xx). */
async function post(url: string, init: RequestInit): Promise<Response> {
  for (let attempt = 1; ; attempt++) {
    const response = await fetch(url, init);
    const busy = response.status === 429 || response.status >= 500;
    if (!busy || attempt === 3) return response;
    const signal = init.signal ?? undefined;
    await sleep(1000 * 2 ** attempt, null, { signal });
  }
}

export interface Reply {
  message: Message;
  totalTokens?: number; // request and reply together, as counted by the server
}

export async function streamChat(
  config: Config,
  messages: Message[],
  toolSpecs: object[] = [],
  options: StreamOptions = {},
): Promise<Reply> {
  const response = await post(`${config.baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${config.apiKey}`,
    },
    // No temperature here: Kimi K3 fixes it, and some servers reject other values.
    body: JSON.stringify({
      model: config.model,
      messages,
      tools: toolSpecs.length ? toolSpecs : undefined,
      reasoning_effort: config.reasoningEffort,
      stream: true,
      stream_options: { include_usage: true },
    }),
    signal: options.signal,
  });
  if (!response.ok || !response.body) {
    throw new Error(`HTTP ${response.status}: ${await response.text()}`);
  }

  let content = "";
  let thinking = "";
  let totalTokens: number | undefined;
  const toolCalls: ToolCall[] = [];
  const parse = createSseParser();

  for await (const text of response.body.pipeThrough(new TextDecoderStream())) {
    for (const chunk of parse(text)) {
      if (chunk.error) throw new Error(chunk.error.message);
      totalTokens = chunk.usage?.total_tokens ?? totalTokens;
      const delta = chunk.choices?.[0]?.delta;
      if (delta?.reasoning_content) {
        thinking += delta.reasoning_content;
        options.onThinking?.(delta.reasoning_content);
      }
      if (delta?.content) {
        content += delta.content;
        options.onText?.(delta.content);
      }
      // Tool calls also arrive in pieces. "index" says which call a piece belongs to.
      for (const piece of delta?.tool_calls ?? []) {
        const call = (toolCalls[piece.index] ??= {
          id: "",
          type: "function",
          function: { name: "", arguments: "" },
        });
        call.id ||= piece.id ?? "";
        call.function.name ||= piece.function?.name ?? "";
        call.function.arguments += piece.function?.arguments ?? "";
      }
    }
  }

  const message: Message = { role: "assistant", content };
  if (thinking) message.reasoning_content = thinking;
  if (toolCalls.length) message.tool_calls = toolCalls;
  return { message, totalTokens };
}
