// main/chat.ts: connects the window to the agent.
import { ipcMain, type BrowserWindow } from "electron";
import { Agent } from "../agent/agent";
import { loadConfig } from "../agent/config";
import type { AgentEvent, ApprovalRequest } from "../agent/loop";

/** The window gets one more event than the terminal: "please ask the user". */
export type WindowEvent =
  AgentEvent | { type: "approval"; request: ApprovalRequest };

export function registerChat(window: BrowserWindow): void {
  let agent: Agent | undefined;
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

  ipcMain.handle("chat:send", async (_event, text: string) => {
    if (running) return;
    running = new AbortController();
    try {
      agent ??= new Agent(loadConfig());
      const { signal } = running;
      await agent.send(text, { emit, approve: askUser, signal });
    } catch (err) {
      emit({ type: "notice", text: `Error: ${(err as Error).message}` });
    } finally {
      running = undefined;
    }
  });

  ipcMain.handle("chat:answer", (_event, id: string, allowed: boolean) =>
    answer(id, allowed === true),
  );

  ipcMain.handle("chat:stop", () => {
    running?.abort();
    for (const id of waiting.keys()) answer(id, false);
  });
}
