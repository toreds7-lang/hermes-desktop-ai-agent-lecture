// global.d.ts: tells TypeScript that the preload script added window.agent.
import type { AgentApi } from "../../preload";

declare global {
  interface Window {
    agent: AgentApi;
  }
}
