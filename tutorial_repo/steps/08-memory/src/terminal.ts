// terminal.ts: small helpers for the command-line version.
import readline from "node:readline";

const input = readline.createInterface({ input: process.stdin });
const lines = input[Symbol.asyncIterator]();

/** Show a prompt and wait for one line. Returns null when the input ends. */
export async function ask(prompt: string): Promise<string | null> {
  print(prompt);
  const next = await lines.next();
  return next.done ? null : next.value.trim();
}

/** Stop reading, so the program can end. */
export const closeInput = () => input.close();

export const print = (text: string) => process.stdout.write(text);

export const dim = (text: string) => `\x1b[2m${text}\x1b[0m`; // grey

// Thinking is grey, the answer is normal, and the answer starts on a new line.
let thinking = false;

export function printThinking(text: string): void {
  thinking = true;
  print(dim(text));
}

export function printText(text: string): void {
  if (thinking) print("\n");
  thinking = false;
  print(text);
}
