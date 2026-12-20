// preload/index.ts: the only door between the page and the main process.
// What is not listed here, the page cannot do.
import { contextBridge, ipcRenderer } from "electron";
import type { Message } from "../agent/llm";
import type { SessionList, WindowEvent } from "../main/chat";
import type { Settings } from "../main/settings";

const api = {
  /** Send a message. Resolves when the agent is done. */
  send: (text: string): Promise<void> => ipcRenderer.invoke("chat:send", text),

  /** Allow or deny a tool call that waits for the user. */
  answer: (id: string, allowed: boolean): Promise<void> =>
    ipcRenderer.invoke("chat:answer", id, allowed),

  stop: (): Promise<void> => ipcRenderer.invoke("chat:stop"),

  listSessions: (): Promise<SessionList | undefined> =>
    ipcRenderer.invoke("sessions:list"),
  newSession: (): Promise<void> => ipcRenderer.invoke("sessions:new"),
  openSession: (id: string): Promise<Message[] | undefined> =>
    ipcRenderer.invoke("sessions:open", id),

  getSettings: (): Promise<Settings & { hasKey: boolean }> =>
    ipcRenderer.invoke("settings:get"),
  /** An empty key means: keep the saved one. */
  saveSettings: (settings: Settings, key: string): Promise<void> =>
    ipcRenderer.invoke("settings:save", settings, key),
  testConnection: (settings: Settings, key: string): Promise<string> =>
    ipcRenderer.invoke("settings:test", settings, key),
  chooseFolder: (): Promise<string | undefined> =>
    ipcRenderer.invoke("settings:choose-folder"),

  /** Receive everything that happens during a run. Returns a function to stop. */
  onEvent(listener: (event: WindowEvent) => void): () => void {
    const handler = (_event: unknown, data: WindowEvent) => listener(data);
    ipcRenderer.on("agent:event", handler);
    return () => ipcRenderer.off("agent:event", handler);
  },
};

export type AgentApi = typeof api;
contextBridge.exposeInMainWorld("agent", api);
