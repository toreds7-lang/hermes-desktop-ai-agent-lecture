// cli.ts: the command-line version of the agent.
import { Agent } from "./agent/agent";
import { closeBrowser } from "./agent/browser-tools";
import { loadConfig } from "./agent/config";
import type { AgentEvent, ApprovalRequest } from "./agent/loop";
import { listSessions } from "./agent/sessions";
import {
  ask,
  closeInput,
  dim,
  print,
  printText,
  printThinking,
} from "./terminal";

const agent = new Agent(loadConfig());
const { home, contextTokens } = agent.config;

const HELP = `  /new        start a new conversation
  /sessions   list saved conversations
  /open 2     continue conversation number 2
  /exit       quit`;

function emit(event: AgentEvent): void {
  if (event.type === "thinking") printThinking(event.text);
  if (event.type === "text") printText(event.text);
  if (event.type === "tool_start") {
    print(`\n[tool] ${event.name} ${JSON.stringify(event.args)}\n`);
  }
  if (event.type === "tool_note") print(dim(`  > ${event.text}\n`));
  if (event.type === "tool_end") print(dim(`${event.result.slice(0, 300)}\n`));
  if (event.type === "notice") print(`\n(${event.text})\n`);
}

async function approve({ name, detail }: ApprovalRequest): Promise<boolean> {
  if (detail) print(`${detail}\n`);
  const answer = await ask(`Allow ${name}? [y/N] `);
  return answer?.toLowerCase() === "y"; // anything else means no
}

/** Commands that start with "/" are for this program, not for the model. */
async function runSlashCommand(line: string): Promise<void> {
  const [command, argument] = line.split(" ");
  if (command === "/new") {
    agent.newSession();
    print("New conversation.\n");
  } else if (command === "/sessions") {
    const sessions = await listSessions(home);
    sessions.forEach((s, i) => print(`  ${i + 1}. ${s.title}\n`));
  } else if (command === "/open") {
    const session = (await listSessions(home))[Number(argument) - 1];
    if (!session) throw new Error("There is no conversation with that number");
    await agent.openSession(session.id);
    print(`Continuing "${agent.title}" (${agent.history.length} messages)\n`);
  } else {
    print(`${HELP}\n`);
  }
}

console.log(`Mini Hermes\n${HELP}`);

for (;;) {
  const text = await ask("\nyou> ");
  if (text === null || text === "/exit") break;
  if (!text) continue;
  try {
    if (text.startsWith("/")) await runSlashCommand(text);
    else {
      await agent.send(text, { emit, approve });
      print(dim(`\n(${agent.tokens} of ${contextTokens} tokens used)\n`));
    }
  } catch (err) {
    print(`\nError: ${(err as Error).message}\n`);
  }
}
await closeBrowser();
closeInput();
