// Exercise 3 (after lesson 06): change one part of a file instead of all of it.
import { readFile, writeFile } from "node:fs/promises";
import { resolveInside } from "../../steps/06-safety/src/agent/safety";
import { textArg, type Tool } from "../../steps/06-safety/src/agent/tools";

export const editFile: Tool = {
  name: "edit_file",
  description:
    "Replace one piece of text in a file. old_text must occur exactly once, " +
    "so include enough of the surrounding lines.",
  parameters: {
    type: "object",
    properties: {
      path: { type: "string" },
      old_text: { type: "string" },
      new_text: { type: "string" },
    },
    required: ["path", "old_text", "new_text"],
  },
  needsApproval: true,
  async run(args, { workspace }) {
    const file = resolveInside(workspace, textArg(args, "path"));
    const oldText = textArg(args, "old_text");
    const newText = textArg(args, "new_text");
    if (!oldText) throw new Error("old_text must not be empty");

    const parts = (await readFile(file, "utf8")).split(oldText);
    const count = parts.length - 1;
    if (count === 0) {
      throw new Error("old_text was not found. Read the file again.");
    }
    if (count > 1) {
      throw new Error(`old_text occurs ${count} times. Include more lines.`);
    }
    await writeFile(file, parts.join(newText));
    return `Changed ${args.path}`;
  },
};
