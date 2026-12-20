// chat.ts: what the chat shows, as plain data. No React here.

export type Item =
  { kind: "user"; text: string } | { kind: "assistant"; text: string };
