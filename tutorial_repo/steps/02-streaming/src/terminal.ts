// terminal.ts: small helpers for the command-line version.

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
