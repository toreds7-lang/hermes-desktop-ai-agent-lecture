// skills.ts: instructions the agent loads only when a task needs them.
// A skill is a file: <home>/skills/<name>/SKILL.md
//
//   ---
//   name: meeting-minutes
//   description: Turn rough notes into meeting minutes.
//   ---
//   1. Read the notes ...
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { textArg, type Tool, type ToolArgs } from "./tools";

export interface Skill {
  name: string;
  description: string;
  instructions: string;
}

export function parseSkill(name: string, text: string): Skill {
  const [, header = "", body = text] =
    text.match(/^---\r?\n([^]*?)\r?\n---\r?\n?([^]*)$/) ?? [];
  const description = header.match(/^description:\s*(.+)$/m)?.[1] ?? "";
  return { name, description: description.trim(), instructions: body.trim() };
}

function skillFile(home: string, name: string): string {
  if (!/^[a-z0-9-]+$/.test(name)) {
    throw new Error("A skill name may contain only a-z, 0-9 and -");
  }
  return path.join(home, "skills", name, "SKILL.md");
}

async function loadSkill(home: string, name: string): Promise<Skill> {
  const text = await readFile(skillFile(home, name), "utf8").catch(() => {
    throw new Error(`There is no skill named "${name}"`);
  });
  return parseSkill(name, text);
}

export async function listSkills(home: string): Promise<Skill[]> {
  const folder = path.join(home, "skills");
  const names = await readdir(folder).catch(() => [] as string[]);
  const found = await Promise.all(
    names.sort().map((name) => loadSkill(home, name).catch(() => null)),
  );
  return found.filter((skill) => skill !== null);
}

export function skillTools(home: string): Tool[] {
  return [
    {
      name: "use_skill",
      description:
        "Load the instructions of a skill. Do this before a task that matches one.",
      parameters: {
        type: "object",
        properties: { name: { type: "string" } },
        required: ["name"],
      },
      run: async (args) =>
        (await loadSkill(home, textArg(args, "name"))).instructions,
    },
    {
      name: "save_skill",
      description:
        "Save a way of working as a skill, so it can be used again later. " +
        "Use it when the user asks, or after you solved a task in several steps.",
      parameters: {
        type: "object",
        properties: {
          name: { type: "string", description: "Short, like weekly-report" },
          description: { type: "string", description: "When to use the skill" },
          instructions: { type: "string", description: "Numbered steps" },
        },
        required: ["name", "description", "instructions"],
      },
      needsApproval: true,
      run: (args) => saveSkill(home, args),
    },
  ];
}

async function saveSkill(home: string, args: ToolArgs): Promise<string> {
  const name = textArg(args, "name");
  const description = textArg(args, "description").replace(/\s+/g, " ");
  const file = skillFile(home, name);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(
    file,
    `---\nname: ${name}\ndescription: ${description}\n---\n${textArg(args, "instructions")}\n`,
  );
  return `Saved the skill "${name}"`;
}
