// loop.ts: the agent. Ask the model, run the tools it asks for, repeat.
import type { Config } from "./config";
import { estimateTokens } from "./context";
import { streamChat, type Message, type ToolCall } from "./llm";
import { runTool, toToolSpecs, type Tool, type ToolArgs } from "./tools";

/** Everything that happens during a run. The terminal and the window both show these. */
export type AgentEvent =
  | { type: "thinking"; text: string }
  | { type: "text"; text: string }
  | { type: "tool_start"; id: string; name: string; args: ToolArgs }
  | { type: "tool_note"; id: string; text: string }
  | { type: "tool_end"; id: string; result: string }
  | { type: "usage"; tokens: number; limit: number }
  | { type: "notice"; text: string };

/** A question for the user: may this tool run? */
export interface ApprovalRequest {
  id: string;
  name: string;
  args: ToolArgs;
  detail?: string; // what the tool says about this action
}

export interface RunOptions {
  config: Config;
  system: string;
  history: Message[]; // new messages are added to this array
  tools: Tool[];
  emit: (event: AgentEvent) => void;
  approve: (request: ApprovalRequest) => Promise<boolean>;
  beforeRequest?: () => Promise<void>; // a chance to shorten the history
  signal?: AbortSignal; // stops the run when the user wants that
  maxSteps?: number;
}

export async function runAgent(options: RunOptions): Promise<void> {
  try {
    await runSteps(options);
  } catch (err) {
    if (!options.signal?.aborted) throw err;
    options.emit({ type: "notice", text: "Stopped" });
  }
}

async function runSteps(options: RunOptions): Promise<void> {
  const { config, system, history, tools, emit, signal } = options;
  const { maxSteps = 25 } = options;

  for (let step = 0; step < maxSteps; step++) {
    signal?.throwIfAborted();
    await options.beforeRequest?.();
    const { message, totalTokens } = await streamChat(
      config,
      [{ role: "system", content: system }, ...history],
      toToolSpecs(tools),
      {
        onThinking: (text) => emit({ type: "thinking", text }),
        onText: (text) => emit({ type: "text", text }),
        signal,
      },
    );
    history.push(message);
    emit({
      type: "usage",
      tokens: totalTokens ?? estimateTokens(history),
      limit: config.contextTokens,
    });
    if (!message.tool_calls) return; // a reply without tool calls is the final answer

    for (const call of message.tool_calls) {
      const result = await runCall(call, options);
      history.push({ role: "tool", tool_call_id: call.id, content: result });
    }
  }
  emit({ type: "notice", text: `Stopped after ${maxSteps} steps.` });
}

async function runCall(call: ToolCall, options: RunOptions): Promise<string> {
  const { config, tools, emit, approve, signal } = options;
  const { name, arguments: json } = call.function;

  let args: ToolArgs = {};
  let badJson = false;
  try {
    args = JSON.parse(json || "{}");
  } catch {
    badJson = true;
  }

  emit({ type: "tool_start", id: call.id, name, args });
  const tool = tools.find((t) => t.name === name);
  const rule = tool?.needsApproval;
  const mustAsk = typeof rule === "function" ? rule(args) : rule;
  const ask = () =>
    approve({ id: call.id, name, args, detail: tool?.explain?.(args) });
  let result: string;
  if (badJson) {
    result = "Error: the arguments were not valid JSON. Try again.";
  } else if (mustAsk && !(await ask())) {
    result = "The user denied this action. Do not repeat it. Ask what to do.";
  } else if (signal?.aborted) {
    result = "Not run: the user pressed Stop."; // every call still needs a result
  } else {
    result = await runTool(tools, name, args, {
      workspace: config.workspace,
      signal,
      callId: call.id,
      note: (text) => emit({ type: "tool_note", id: call.id, text }),
    });
  }
  emit({ type: "tool_end", id: call.id, result });
  return result;
}
