// main/chat.ts: connects the window to the agent. The agent itself does not change.
import { ipcMain, type BrowserWindow } from "electron";
import { Agent } from "../agent/agent";
import { loadConfig } from "../agent/config";
import type { AgentEvent } from "../agent/loop";

export function registerChat(window: BrowserWindow): void {
  let agent: Agent | undefined;
  const emit = (event: AgentEvent) =>
    window.webContents.send("agent:event", event);

  ipcMain.handle("chat:send", async (_event, text: string) => {
    try {
      agent ??= new Agent(loadConfig());
      await agent.send(text, {
        emit,
        approve: async () => false, // lesson 14 will ask the user
      });
    } catch (err) {
      emit({ type: "notice", text: `Error: ${(err as Error).message}` });
    }
  });
}
