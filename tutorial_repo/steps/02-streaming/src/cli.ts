// cli.ts: one question, but the answer appears while the model is writing it.
import { loadConfig } from "./agent/config";
import { streamChat } from "./agent/llm";
import { printText, printThinking } from "./terminal";

const config = loadConfig();
const question = process.argv[2] ?? "Explain streaming in two sentences.";

const reply = await streamChat(config, [{ role: "user", content: question }], {
  onThinking: printThinking,
  onText: printText,
});

console.log("\n\nThe complete message:", reply);
