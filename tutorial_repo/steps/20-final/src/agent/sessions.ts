// sessions.ts: save conversations as JSON files in <home>/sessions.
import { mkdir, readdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Message } from "./llm";

export interface Session {
  id: string;
  title: string;
  messages: Message[];
}

/** An id that sorts by time, such as 2026-12-19T09-30-00-000Z */
export const newSessionId = () =>
  new Date().toISOString().replace(/[:.]/g, "-");

function sessionFile(home: string, id: string): string {
  // The id becomes a file name, so allow only harmless characters.
  if (!/^[\w-]+$/.test(id)) throw new Error("Invalid session id");
  return path.join(home, "sessions", `${id}.json`);
}

export async function saveSession(
  home: string,
  session: Session,
): Promise<void> {
  const file = sessionFile(home, session.id);
  await mkdir(path.dirname(file), { recursive: true });
  // Write a second file and swap it in. A crash never leaves half a session.
  await writeFile(`${file}.tmp`, JSON.stringify(session, null, 2));
  await rename(`${file}.tmp`, file);
}

export async function loadSession(home: string, id: string): Promise<Session> {
  return JSON.parse(await readFile(sessionFile(home, id), "utf8"));
}

/** All sessions, newest first. */
export async function listSessions(home: string): Promise<Session[]> {
  const folder = path.join(home, "sessions");
  const files = await readdir(folder).catch(() => [] as string[]);
  const ids = files
    .filter((name) => name.endsWith(".json"))
    .map((name) => name.slice(0, -".json".length))
    .sort()
    .reverse();
  return Promise.all(ids.map((id) => loadSession(home, id)));
}
