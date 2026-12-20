// preload/index.ts: the only door between the page and the main process.
// What is not listed here, the page cannot do.
import { contextBridge, ipcRenderer } from "electron";
import type { AgentEvent } from "../agent/loop";

const api = {
  /** Send a message. Resolves when the agent is done. */
  send: (text: string): Promise<void> => ipcRenderer.invoke("chat:send", text),

  /** Receive everything that happens during a run. Returns a function to stop. */
  onEvent(listener: (event: AgentEvent) => void): () => void {
    const handler = (_event: unknown, data: AgentEvent) => listener(data);
    ipcRenderer.on("agent:event", handler);
    return () => ipcRenderer.off("agent:event", handler);
  },
};

export type AgentApi = typeof api;
contextBridge.exposeInMainWorld("agent", api);
