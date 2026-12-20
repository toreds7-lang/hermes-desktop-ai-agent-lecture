// cli.ts: one round of tool calling, written out by hand.
import { loadConfig } from "./agent/config";
import { streamChat, type Message } from "./agent/llm";
import { runTool, toToolSpecs, workspaceTools } from "./agent/tools";
import { ask, closeInput, dim, printText, printThinking } from "./terminal";

const config = loadConfig();
const system: Message = {
  role: "system",
  content: "You are a helpful assistant. Use your tools to look at files.",
};
const history: Message[] = [];
const specs = toToolSpecs(workspaceTools);
const handlers = { onThinking: printThinking, onText: printText };

console.log("Chat with Kimi. /history shows what is sent, /exit quits.");

for (;;) {
  const text = await ask("\nyou> ");
  if (text === null || text === "/exit") break;
  if (!text) continue;
  if (text === "/history") {
    console.log(JSON.stringify([system, ...history], null, 2));
    continue;
  }

  // Round 1: the model answers, or asks us to run tools.
  history.push({ role: "user", content: text });
  const reply = await streamChat(config, [system, ...history], specs, handlers);
  history.push(reply);
  if (!reply.tool_calls) continue;

  // Run each tool and add its result, marked with the id of the call.
  for (const call of reply.tool_calls) {
    const { name, arguments: json } = call.function;
    const result = await runTool(
      workspaceTools,
      name,
      JSON.parse(json),
      config,
    );
    console.log(`\n[tool] ${name} ${json}\n${dim(result)}`);
    history.push({ role: "tool", tool_call_id: call.id, content: result });
  }

  // Round 2: now the model can see the results.
  history.push(await streamChat(config, [system, ...history], specs, handlers));
}
closeInput();
