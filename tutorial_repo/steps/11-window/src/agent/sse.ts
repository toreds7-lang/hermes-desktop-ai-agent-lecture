// sse.ts: turn a streamed HTTP body into events. The server sends lines like
//   data: {"choices":[{"delta":{"content":"Hel"}}]}
// and finishes with
//   data: [DONE]

/** One piece of a streamed reply. Only the fields we use. */
export interface StreamChunk {
  error?: { message: string };
  usage?: { total_tokens: number } | null;
  choices?: {
    delta?: {
      content?: string | null;
      reasoning_content?: string | null;
      tool_calls?: ToolCallPiece[];
    };
  }[];
}

/** The first piece of a tool call has the id and name; later ones add arguments. */
export interface ToolCallPiece {
  index: number;
  id?: string;
  function?: { name?: string; arguments?: string };
}

/** Returns a function that takes raw text and gives back the complete events in it. */
export function createSseParser(): (text: string) => StreamChunk[] {
  let buffer = "";
  return (text) => {
    buffer += text;
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? ""; // the last line may be cut off: keep it for next time
    const chunks: StreamChunk[] = [];
    for (const line of lines) {
      if (!line.startsWith("data:")) continue;
      const data = line.slice("data:".length).trim();
      if (data !== "[DONE]") chunks.push(JSON.parse(data));
    }
    return chunks;
  };
}
