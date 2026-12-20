// agent.ts: one agent with its conversation. The terminal and the window both use it.
import type { Config } from "./config";
import type { Message } from "./llm";
import { runAgent, type AgentEvent, type ApprovalRequest } from "./loop";
import { loadSession, newSessionId, saveSession } from "./sessions";
import { workspaceTools } from "./tools";

const SYSTEM_PROMPT = `You are a helpful agent that works with files.
Use your tools to look things up instead of guessing.
When a task is done, say briefly what you did.`;

/** What a user interface must provide. */
export interface AgentUi {
  emit: (event: AgentEvent) => void;
  approve: (request: ApprovalRequest) => Promise<boolean>;
}

export class Agent {
  config: Config;
  sessionId = newSessionId();
  title = "";
  history: Message[] = [];

  constructor(config: Config) {
    this.config = config;
  }

  /** Give the agent a message and let it work until it has answered. */
  async send(text: string, ui: AgentUi): Promise<void> {
    this.title ||= text.slice(0, 60);
    this.history.push({ role: "user", content: text });
    try {
      await runAgent({
        config: this.config,
        system: SYSTEM_PROMPT,
        history: this.history,
        tools: workspaceTools,
        ...ui,
      });
    } finally {
      await this.save(); // also after an error
    }
  }

  async save(): Promise<void> {
    await saveSession(this.config.home, {
      id: this.sessionId,
      title: this.title,
      messages: this.history,
    });
  }

  newSession(): void {
    this.sessionId = newSessionId();
    this.title = "";
    this.history = [];
  }

  async openSession(id: string): Promise<void> {
    const session = await loadSession(this.config.home, id);
    this.sessionId = session.id;
    this.title = session.title;
    this.history = session.messages;
  }
}
