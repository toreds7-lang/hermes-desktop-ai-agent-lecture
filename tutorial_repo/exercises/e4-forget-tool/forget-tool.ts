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
      // TODO
      // 1. Load the memory with loadMemory(home) and split it into lines.
      // 2. Keep the lines that do not contain the text (ignore upper/lower case).
      // 3. Nothing deleted: return "Nothing in memory matches." and write nothing.
      // 4. Otherwise write MEMORY.md (end it with a line break, unless it is empty)
      //    and return the deleted lines, so the user can see what is gone.
      // An empty text matches every line. Do not let it delete everything.
      throw new Error("not written yet");
    },
  };
}
