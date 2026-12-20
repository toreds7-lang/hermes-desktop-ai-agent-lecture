// agent.ts: one agent with its conversation. The terminal and the window both use it.
import type { Config } from "./config";
import { browserTools } from "./browser-tools";
import { compact, estimateTokens } from "./context";
import type { Message } from "./llm";
import { runAgent, type AgentEvent, type ApprovalRequest } from "./loop";
import { loadMemory, rememberTool } from "./memory";
import { buildSystemPrompt } from "./prompt";
import { loadSession, newSessionId, saveSession } from "./sessions";
import { listSkills, skillTools } from "./skills";
import { delegateTool } from "./subagent";
import { workspaceTools } from "./tools";
import { noteAddresses, webTools, type SeenAddresses } from "./web";

/** What a user interface must provide. */
export interface AgentUi {
  emit: (event: AgentEvent) => void;
  approve: (request: ApprovalRequest) => Promise<boolean>;
  signal?: AbortSignal;
}

export class Agent {
  config: Config;
  sessionId = newSessionId();
  title = "";
  history: Message[] = [];
  tokens = 0; // size of the conversation after the last reply
  private seen: SeenAddresses = new Set();

  constructor(config: Config) {
    this.config = config;
  }

  /** Give the agent a message and let it work until it has answered. */
  async send(text: string, ui: AgentUi): Promise<void> {
    this.title ||= text.slice(0, 60);
    this.history.push({ role: "user", content: text });
    const { config } = this;
    const { home } = config;
    const { approve } = ui;
    noteAddresses(this.seen, text); // what the user writes, the agent may open
    const work = [...workspaceTools, ...webTools(config, this.seen)];
    try {
      await runAgent({
        config,
        system: buildSystemPrompt({
          ...(await loadMemory(home)),
          skills: await listSkills(home),
        }),
        history: this.history,
        tools: [
          ...work,
          ...browserTools(config, this.seen),
          rememberTool(home),
          ...skillTools(home),
          delegateTool({ config, tools: work, approve }),
        ],
        ...ui,
        emit: (event) => {
          if (event.type === "usage") this.tokens = event.tokens;
          ui.emit(event);
        },
        beforeRequest: () => this.compactIfNeeded(ui),
      });
    } finally {
      await this.save(); // also after an error
    }
  }

  private async compactIfNeeded(ui: AgentUi): Promise<void> {
    const limit = this.config.contextTokens;
    if (this.tokens < limit * 0.8) return;
    const keep = limit * 0.3;
    const count = await compact(this.config, this.history, keep, ui.signal);
    this.tokens = estimateTokens(this.history);
    if (count) {
      ui.emit({ type: "notice", text: `Summarized ${count} old messages` });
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
    this.tokens = 0;
  }

  async openSession(id: string): Promise<void> {
    const session = await loadSession(this.config.home, id);
    this.sessionId = session.id;
    this.title = session.title;
    this.history = session.messages;
    this.tokens = estimateTokens(this.history);
  }
}
