// memory.ts: two small text files that every conversation starts with.
//   SOUL.md     who the agent is. You write it.
//   MEMORY.md   facts to keep. The agent writes it with the "remember" tool.
import { appendFile, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { textArg, type Tool } from "./tools";

const DEFAULT_SOUL = `You are Mini Hermes, a practical and friendly assistant.
Answer in the language the user writes in.
`;

const MAX_MEMORY = 4000; // characters; memory is sent with every single request

/** Read SOUL.md and MEMORY.md. Creates them the first time. */
export async function loadMemory(
  home: string,
): Promise<{ soul: string; memory: string }> {
  await mkdir(home, { recursive: true });
  const read = async (name: string, initial: string) => {
    const file = path.join(home, name);
    // "wx" writes only if the file does not exist yet.
    await writeFile(file, initial, { flag: "wx" }).catch(() => {});
    return (await readFile(file, "utf8")).trim();
  };
  return {
    soul: await read("SOUL.md", DEFAULT_SOUL),
    memory: await read("MEMORY.md", ""),
  };
}

export function rememberTool(home: string): Tool {
  return {
    name: "remember",
    description:
      "Save one short fact for all future conversations: names, preferences, " +
      "decisions. Do not save passwords or things that are only useful today.",
    parameters: {
      type: "object",
      properties: { fact: { type: "string", description: "One sentence" } },
      required: ["fact"],
    },
    async run(args) {
      const fact = textArg(args, "fact").replace(/\s+/g, " ").trim();
      const { memory } = await loadMemory(home);
      if (memory.includes(fact)) return "Already known.";
      if (memory.length + fact.length > MAX_MEMORY) {
        return "Error: the memory is full. Ask the user to shorten MEMORY.md.";
      }
      await appendFile(path.join(home, "MEMORY.md"), `- ${fact}\n`);
      return `Saved: ${fact}`;
    },
  };
}
