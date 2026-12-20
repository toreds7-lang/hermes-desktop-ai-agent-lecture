// prompt.ts: build the system prompt, the text the model reads before everything else.

const RULES = `You are an agent that works with files in a workspace folder.
Use your tools to look things up instead of guessing.
When the user tells you something worth keeping, save it with "remember".
When a task is done, say briefly what you did.`;

export interface PromptParts {
  soul: string;
  memory: string;
}

export function buildSystemPrompt({ soul, memory }: PromptParts): string {
  const sections = [
    soul,
    RULES,
    `Today is ${new Date().toDateString()}.`,
    memory && `What you remember from earlier conversations:\n${memory}`,
  ];
  return sections.filter(Boolean).join("\n\n");
}
