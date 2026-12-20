// Exercise 5 (after lesson 09): suggest the right skill before the model is asked.
// Skills get an optional line in their header:
//
//   triggers: minutes, meeting notes, 회의록

export interface SkillWithTriggers {
  name: string;
  triggers: string[];
}

/** Read the triggers from the text of a SKILL.md file. No line means no triggers. */
export function parseTriggers(text: string): string[] {
  const header = text.match(/^---\r?\n([^]*?)\r?\n---/)?.[1] ?? "";
  const line = header.match(/^triggers:(.*)$/m)?.[1] ?? "";
  return line
    .split(",")
    .map((word) =>
      word
        .replace(/["'\r]/g, "")
        .trim()
        .toLowerCase(),
    )
    .filter(Boolean);
}

/** The skills with a trigger in the message. The most matching triggers come first. */
export function matchSkills(
  message: string,
  skills: SkillWithTriggers[],
): string[] {
  const text = message.toLowerCase();
  return skills
    .map(({ name, triggers }) => ({
      name,
      count: triggers.filter((trigger) => text.includes(trigger)).length,
    }))
    .filter(({ count }) => count > 0)
    .sort((a, b) => b.count - a.count)
    .map(({ name }) => name);
}
