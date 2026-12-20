// Exercise 4 (after lesson 08): a memory that can only grow is a problem.
// Write the opposite of "remember".
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { loadMemory } from "../../steps/08-memory/src/agent/memory";
import { textArg, type Tool } from "../../steps/08-memory/src/agent/tools";

export function forgetTool(home: string): Tool {
  return {
    name: "forget",
    description:
      "Delete facts from memory when they are wrong, old, or the user asks for it.",
    parameters: {
      type: "object",
      properties: {
        text: {
          type: "string",
          description: "Delete every remembered line that contains this text",
        },
      },
      required: ["text"],
    },
    async run(args) {
      const text = textArg(args, "text").trim().toLowerCase();
      if (!text) throw new Error("text must not be empty");
      const { memory } = await loadMemory(home);
      const lines = memory.split("\n").filter(Boolean);
      const matches = (line: string) => line.toLowerCase().includes(text);
      const deleted = lines.filter(matches);
      if (!deleted.length) return "Nothing in memory matches.";
      const kept = lines.filter((line) => !matches(line));
      const content = kept.map((line) => `${line}\n`).join("");
      await writeFile(path.join(home, "MEMORY.md"), content);
      return `Forgotten:\n${deleted.join("\n")}`;
    },
  };
}
