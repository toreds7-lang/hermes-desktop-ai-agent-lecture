// cli.ts: the command-line version of the agent.
import { loadConfig } from "./agent/config";
import type { Message } from "./agent/llm";
import { runAgent, type AgentEvent } from "./agent/loop";
import { workspaceTools } from "./agent/tools";
import {
  ask,
  closeInput,
  dim,
  print,
  printText,
  printThinking,
} from "./terminal";

const config = loadConfig();
const system = `You are a helpful agent that works with files.
Use your tools to look things up instead of guessing.
When a task is done, say briefly what you did.`;
const history: Message[] = [];

function show(event: AgentEvent): void {
  if (event.type === "thinking") printThinking(event.text);
  if (event.type === "text") printText(event.text);
  if (event.type === "tool_start") {
    print(`\n[tool] ${event.name} ${JSON.stringify(event.args)}\n`);
  }
  if (event.type === "tool_end") print(dim(`${event.result.slice(0, 300)}\n`));
  if (event.type === "notice") print(`\n(${event.text})\n`);
}

console.log("Mini Hermes. /history shows what is sent, /exit quits.");

for (;;) {
  const text = await ask("\nyou> ");
  if (text === null || text === "/exit") break;
  if (!text) continue;
  if (text === "/history") {
    console.log(JSON.stringify(history, null, 2));
    continue;
  }

  history.push({ role: "user", content: text });
  try {
    await runAgent({
      config,
      system,
      history,
      tools: workspaceTools,
      emit: show,
    });
  } catch (err) {
    print(`\nError: ${(err as Error).message}\n`);
  }
}
closeInput();
