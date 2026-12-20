// Exercise 1 (after lesson 04): give the agent a tool that searches all files.
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { textArg, type Tool } from "../../steps/06-safety/src/agent/tools";

const MAX_HITS = 50;

export const searchText: Tool = {
  name: "search_text",
  description:
    "Find a word or phrase in all files of the workspace. " +
    "Returns the file, line number and text of each match.",
  parameters: {
    type: "object",
    properties: {
      query: { type: "string", description: "Text to find, in any case" },
    },
    required: ["query"],
  },
  async run(args, { workspace }) {
    const query = textArg(args, "query").toLowerCase();
    const entries = await readdir(workspace, {
      recursive: true,
      withFileTypes: true,
    });
    const hits: string[] = [];
    for (const entry of entries) {
      const file = path.join(entry.parentPath, entry.name);
      if (!entry.isFile() || file.includes("node_modules")) continue;
      const lines = (await readFile(file, "utf8")).split(/\r?\n/);
      const name = path.relative(workspace, file).replaceAll("\\", "/");
      lines.forEach((line, index) => {
        if (!line.toLowerCase().includes(query)) return;
        hits.push(`${name}:${index + 1}: ${line}`);
      });
      if (hits.length >= MAX_HITS) break;
    }
    return hits.slice(0, MAX_HITS).join("\n") || "No matches.";
  },
};
