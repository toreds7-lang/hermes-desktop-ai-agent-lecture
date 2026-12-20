// prompt.ts: build the system prompt, the text the model reads before everything else.
import type { Skill } from "./skills";

const RULES = `You are an agent that works with files in a workspace folder.
Use your tools to look things up instead of guessing.
When the user tells you something worth keeping, save it with "remember".
When a task is done, say briefly what you did.`;

export interface PromptParts {
  soul: string;
  memory: string;
  skills: Skill[];
}

export function buildSystemPrompt(parts: PromptParts): string {
  const { soul, memory, skills } = parts;
  // Only names and descriptions. The instructions are loaded with use_skill.
  const skillList = skills.map((s) => `- ${s.name}: ${s.description}`);
  const sections = [
    soul,
    RULES,
    `Today is ${new Date().toDateString()}.`,
    memory && `What you remember from earlier conversations:\n${memory}`,
    skills.length > 0 &&
      `Your skills. Call use_skill first when one matches:\n${skillList.join("\n")}`,
  ];
  return sections.filter(Boolean).join("\n\n");
}
