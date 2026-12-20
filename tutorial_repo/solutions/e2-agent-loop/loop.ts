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
  for (let step = 0; step < maxSteps; step++) {
    const reply = await askModel(history);
    history.push(reply);
    if (!reply.tool_calls?.length) return reply.content ?? "";

    for (const call of reply.tool_calls) {
      const { name, arguments: json } = call.function;
      let content: string;
      try {
        const tool = tools[name];
        if (!tool) throw new Error(`there is no tool named "${name}"`);
        content = await tool(JSON.parse(json));
      } catch (err) {
        content = `Error: ${(err as Error).message}`;
      }
      history.push({ role: "tool", tool_call_id: call.id, content });
    }
  }
  return "Stopped: too many steps";
}
