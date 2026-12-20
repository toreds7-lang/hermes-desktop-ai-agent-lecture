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
  // TODO
  // - Look only in the header, the part between the first two "---" lines.
  // - Split at commas, remove spaces and quotes, drop empty entries, lower case.
  // - Files written on Windows end their lines with \r\n.
  throw new Error("not written yet");
}

/** The skills with a trigger in the message. The most matching triggers come first. */
export function matchSkills(
  message: string,
  skills: SkillWithTriggers[],
): string[] {
  // TODO
  throw new Error("not written yet");
}
