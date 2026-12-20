// Exercise 1 (after lesson 04): give the agent a tool that searches all files.
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { textArg, type Tool } from "../../steps/06-safety/src/agent/tools";

const MAX_HITS = 50;

export const searchText: Tool = {
  name: "TODO",
  description: "TODO: the model decides from this text when to use the tool",
  parameters: { type: "object", properties: {}, required: [] }, // TODO: "query"
  async run(args, { workspace }) {
    // TODO
    // 1. Read "query" with textArg and make it lower case.
    // 2. List all files: readdir(workspace, { recursive: true, withFileTypes: true }).
    //    Each entry has isFile(), name and parentPath. Skip node_modules.
    // 3. For each line that contains the query (ignore upper and lower case),
    //    add "path:line number: text", for example "notes.txt:3: - Mina will ...".
    // 4. Stop after MAX_HITS. Without any hit, return "No matches."
    throw new Error("not written yet");
  },
};
