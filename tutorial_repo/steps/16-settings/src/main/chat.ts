// main/chat.ts: connects the window to the agent.
import { dialog, ipcMain, type BrowserWindow } from "electron";
import { Agent } from "../agent/agent";
import type { AgentEvent, ApprovalRequest } from "../agent/loop";
import { listSessions } from "../agent/sessions";
import {
  agentHome,
  getConfig,
  getSettings,
  saveSettings,
  testConnection,
  type Settings,
} from "./settings";

/** The window gets one more event than the terminal: "please ask the user". */
export type WindowEvent =
  AgentEvent | { type: "approval"; request: ApprovalRequest };

/** What the sidebar shows. */
export interface SessionList {
  current: string;
  sessions: { id: string; title: string }[];
}

export function registerChat(window: BrowserWindow): void {
  let agent: Agent | undefined;
  const getAgent = () => (agent ??= new Agent(getConfig()));
  let running: AbortController | undefined;
  const emit = (event: WindowEvent) =>
    window.webContents.send("agent:event", event);

  // Questions that wait for a click. The key is the id of the tool call.
  const waiting = new Map<string, (allowed: boolean) => void>();

  function askUser(request: ApprovalRequest): Promise<boolean> {
    emit({ type: "approval", request });
    return new Promise((resolve) => waiting.set(request.id, resolve));
  }

  function answer(id: string, allowed: boolean): void {
    waiting.get(id)?.(allowed); // the agent continues here
    waiting.delete(id);
  }

  /** Like ipcMain.handle, but a problem becomes a notice in the chat. */
  function handle(channel: string, work: (...args: string[]) => unknown): void {
    ipcMain.handle(channel, async (_event, ...args) => {
      try {
        return await work(...args);
      } catch (err) {
        emit({ type: "notice", text: `Error: ${(err as Error).message}` });
      }
    });
  }

  handle("chat:send", async (text) => {
    if (running) return;
    running = new AbortController();
    try {
      const { signal } = running;
      await getAgent().send(text, { emit, approve: askUser, signal });
    } finally {
      running = undefined;
    }
  });

  handle("sessions:list", async (): Promise<SessionList> => {
    const sessions = await listSessions(agentHome());
    return {
      current: agent?.sessionId ?? "",
      sessions: sessions.map(({ id, title }) => ({ id, title })),
    };
  });

  handle("sessions:new", () => {
    if (!running) agent?.newSession();
  });

  handle("sessions:open", async (id) => {
    if (!running) await getAgent().openSession(id);
    return getAgent().history;
  });

  // Errors in these three go back to the settings dialog.
  ipcMain.handle("settings:get", () => getSettings());
  ipcMain.handle("settings:test", (_event, next: Settings, key: string) =>
    testConnection(next, key),
  );
  ipcMain.handle("settings:save", (_event, next: Settings, key: string) => {
    saveSettings(next, key);
    if (agent) agent.config = getConfig(); // used from the next message on
  });

  handle("settings:choose-folder", async () => {
    const result = await dialog.showOpenDialog(window, {
      properties: ["openDirectory", "createDirectory"],
    });
    return result.filePaths[0]; // undefined if the user cancelled
  });

  ipcMain.handle("chat:answer", (_event, id: string, allowed: boolean) =>
    answer(id, allowed === true),
  );

  ipcMain.handle("chat:stop", () => {
    running?.abort();
    for (const id of waiting.keys()) answer(id, false);
  });
}
