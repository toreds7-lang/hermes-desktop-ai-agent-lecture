// agent.ts: one agent with its conversation. The terminal and the window both use it.
import type { Config } from "./config";
import type { Message } from "./llm";
import { runAgent, type AgentEvent, type ApprovalRequest } from "./loop";
import { loadMemory, rememberTool } from "./memory";
import { buildSystemPrompt } from "./prompt";
import { loadSession, newSessionId, saveSession } from "./sessions";
import { listSkills, skillTools } from "./skills";
import { workspaceTools } from "./tools";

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
    const { home } = this.config;
    try {
      await runAgent({
        config: this.config,
        system: buildSystemPrompt({
          ...(await loadMemory(home)),
          skills: await listSkills(home),
        }),
        history: this.history,
        tools: [...workspaceTools, rememberTool(home), ...skillTools(home)],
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
