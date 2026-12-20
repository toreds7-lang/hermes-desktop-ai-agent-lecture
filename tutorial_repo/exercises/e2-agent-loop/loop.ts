// Exercise 2 (after lesson 05): write the agent loop from memory.
// Close the handout. This is the one piece of code to know by heart.

export interface ToolCall {
  id: string;
  function: { name: string; arguments: string }; // arguments is JSON text
}

export interface Message {
  role: "user" | "assistant" | "tool";
  content: string | null;
  tool_calls?: ToolCall[];
  tool_call_id?: string;
}

export type AskModel = (history: Message[]) => Promise<Message>;
export type Tools = Record<string, (args: any) => Promise<string>>;

/**
 * Ask the model, run the tools it asks for, and repeat until it answers without
 * tool calls. Adds every message to `history` and returns the final answer.
 */
export async function runLoop(
  askModel: AskModel,
  tools: Tools,
  history: Message[],
  maxSteps = 10,
): Promise<string> {
  // TODO
  // - Every tool call needs exactly one "tool" message with the same id.
  // - A problem (unknown tool, broken JSON, a tool that throws) must not end the
  //   loop: give the model a result that starts with "Error".
  // - After maxSteps requests to the model, return "Stopped: too many steps".
  throw new Error("not written yet");
}
