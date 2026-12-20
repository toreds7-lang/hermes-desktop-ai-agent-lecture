// cli.ts: a conversation. The model remembers only what we send again.
import { loadConfig } from "./agent/config";
import { streamChat, type Message } from "./agent/llm";
import { ask, closeInput, dim, printText, printThinking } from "./terminal";

const config = loadConfig();
const system: Message = {
  role: "system",
  content: "You are a friendly assistant. Keep your answers short.",
};
const history: Message[] = [];

console.log("Chat with Kimi. /history shows what is sent, /exit quits.");

for (;;) {
  const text = await ask("\nyou> ");
  if (text === null || text === "/exit") break;
  if (!text) continue;
  if (text === "/history") {
    console.log(JSON.stringify([system, ...history], null, 2));
    continue;
  }

  history.push({ role: "user", content: text });
  const reply = await streamChat(config, [system, ...history], {
    onThinking: printThinking,
    onText: printText,
  });
  history.push(reply); // the whole message, thinking included
  console.log(dim(`\n(${history.length} messages in the history)`));
}
closeInput();
