// tools.ts: what the agent can do. Each tool has two halves: a description that the
// model reads, and a function that our code runs.
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

export type ToolArgs = Record<string, unknown>;

export interface ToolContext {
  workspace: string; // the folder the agent works in
}

export interface Tool {
  name: string;
  description: string;
  parameters: object; // JSON Schema
  run: (args: ToolArgs, context: ToolContext) => Promise<string>;
}

const MAX_RESULT = 20_000; // characters; a huge file must not flood the conversation

/** The model can send anything, so check the arguments before using them. */
export function textArg(args: ToolArgs, name: string): string {
  const value = args[name];
  if (typeof value !== "string") throw new Error(`"${name}" must be a string`);
  return value;
}

const listFiles: Tool = {
  name: "list_files",
  description: "List the files and folders in a folder of the workspace.",
  parameters: {
    type: "object",
    properties: {
      path: { type: "string", description: 'Folder, for example "." or "src"' },
    },
    required: ["path"],
  },
  async run(args, { workspace }) {
    const folder = path.resolve(workspace, textArg(args, "path"));
    const entries = await readdir(folder, { withFileTypes: true });
    const names = entries.map((e) => (e.isDirectory() ? `${e.name}/` : e.name));
    return names.join("\n") || "(empty folder)";
  },
};

const readTextFile: Tool = {
  name: "read_file",
  description: "Read a text file in the workspace.",
  parameters: {
    type: "object",
    properties: {
      path: { type: "string", description: 'File, for example "notes.txt"' },
    },
    required: ["path"],
  },
  async run(args, { workspace }) {
    return readFile(path.resolve(workspace, textArg(args, "path")), "utf8");
  },
};

export const workspaceTools: Tool[] = [listFiles, readTextFile];

/** The shape the API expects in the "tools" field of a request. */
export function toToolSpecs(tools: Tool[]): object[] {
  return tools.map(({ name, description, parameters }) => ({
    type: "function",
    function: { name, description, parameters },
  }));
}

/** Run one tool. Errors become text, so the model can read them and try again. */
export async function runTool(
  tools: Tool[],
  name: string,
  args: ToolArgs,
  context: ToolContext,
): Promise<string> {
  const tool = tools.find((t) => t.name === name);
  if (!tool) return `Error: there is no tool named "${name}"`;
  try {
    const result = await tool.run(args, context);
    if (result.length <= MAX_RESULT) return result;
    return `${result.slice(0, MAX_RESULT)}\n(cut: ${result.length} characters in total)`;
  } catch (err) {
    return `Error: ${(err as Error).message}`;
  }
}
