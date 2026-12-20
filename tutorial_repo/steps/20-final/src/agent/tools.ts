// tools.ts: what the agent can do. Each tool has two halves: a description that the
// model reads, and a function that our code runs.
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { resolveInside } from "./safety";
import { runShell } from "./shell";

export type ToolArgs = Record<string, unknown>;

export interface ToolContext {
  workspace: string; // the folder the agent works in
  signal?: AbortSignal; // set when the user can stop the run
  callId: string;
  note: (text: string) => void; // report progress while the tool runs
}

export interface Tool {
  name: string;
  description: string;
  parameters: object; // JSON Schema
  // Ask the user before running it: always, or only for some arguments.
  needsApproval?: boolean | ((args: ToolArgs) => boolean);
  explain?: (args: ToolArgs) => string; // more about the action, for the question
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
    const folder = resolveInside(workspace, textArg(args, "path"));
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
    return readFile(resolveInside(workspace, textArg(args, "path")), "utf8");
  },
};

const writeTextFile: Tool = {
  name: "write_file",
  description:
    "Create a text file in the workspace, or replace all of its content.",
  parameters: {
    type: "object",
    properties: {
      path: { type: "string" },
      content: { type: "string", description: "The complete new content" },
    },
    required: ["path", "content"],
  },
  needsApproval: true,
  async run(args, { workspace }) {
    const file = resolveInside(workspace, textArg(args, "path"));
    const content = textArg(args, "content");
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, content);
    return `Wrote ${content.length} characters to ${args.path}`;
  },
};

const runCommand: Tool = {
  name: "run_command",
  description: `Run a command in the workspace folder and return its output. The system is ${
    process.platform === "win32" ? "Windows (cmd.exe)" : process.platform
  }.`,
  parameters: {
    type: "object",
    properties: { command: { type: "string" } },
    required: ["command"],
  },
  needsApproval: true,
  run: (args, { workspace, signal }) =>
    runShell(textArg(args, "command"), workspace, signal),
};

export const workspaceTools: Tool[] = [
  listFiles,
  readTextFile,
  writeTextFile,
  runCommand,
];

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
