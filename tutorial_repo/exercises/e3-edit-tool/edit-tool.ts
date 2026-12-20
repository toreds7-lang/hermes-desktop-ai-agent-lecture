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
  // TODO: one property is missing here. Should this tool run without a question?
  async run(args, { workspace }) {
    // TODO
    // - The file must be inside the workspace.
    // - Count how often old_text occurs: content.split(old).length - 1
    // - 0 times or more than once: throw an Error that tells the model what to do.
    // - Careful: in text.replace(a, b), "$&" in b has a special meaning.
    throw new Error("not written yet");
  },
};
