// llm.ts: send a conversation to Kimi and stream the reply.
// This is the only file that knows the HTTP details.
import type { Config } from "./config";
import { createSseParser } from "./sse";

export interface Message {
  role: "system" | "user" | "assistant";
  content: string | null;
  reasoning_content?: string; // the model's thinking; Kimi K3 wants it sent back
}

/** Called with each piece of the reply as it arrives. */
export interface StreamOptions {
  onText?: (text: string) => void;
  onThinking?: (text: string) => void;
}

/** POST, and try again if the server is busy (429) or has a problem (5xx). */
async function post(url: string, init: RequestInit): Promise<Response> {
  for (let attempt = 1; ; attempt++) {
    const response = await fetch(url, init);
    const busy = response.status === 429 || response.status >= 500;
    if (!busy || attempt === 3) return response;
    await new Promise((resolve) => setTimeout(resolve, 1000 * 2 ** attempt));
  }
}

export async function streamChat(
  config: Config,
  messages: Message[],
  options: StreamOptions = {},
): Promise<Message> {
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
      reasoning_effort: config.reasoningEffort,
      stream: true,
    }),
  });
  if (!response.ok || !response.body) {
    throw new Error(`HTTP ${response.status}: ${await response.text()}`);
  }

  let content = "";
  let thinking = "";
  const parse = createSseParser();

  for await (const text of response.body.pipeThrough(new TextDecoderStream())) {
    for (const chunk of parse(text)) {
      if (chunk.error) throw new Error(chunk.error.message);
      const delta = chunk.choices?.[0]?.delta;
      if (delta?.reasoning_content) {
        thinking += delta.reasoning_content;
        options.onThinking?.(delta.reasoning_content);
      }
      if (delta?.content) {
        content += delta.content;
        options.onText?.(delta.content);
      }
    }
  }

  const message: Message = { role: "assistant", content };
  if (thinking) message.reasoning_content = thinking;
  return message;
}
