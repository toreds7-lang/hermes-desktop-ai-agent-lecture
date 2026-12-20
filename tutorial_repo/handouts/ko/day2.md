# 2일차: 기억, 스킬, 그리고 창

어제 만든 에이전트는 종료하면 모든 것을 잊습니다. 오전에는 대화를 저장하고, 여러분을 기억하고, 스킬을 배우고, 아주 긴 대화도 견디게 만듭니다. 오후에는 데스크톱 창으로 옮깁니다.

| 레슨 | 추가하는 것     | 이렇게 확인합니다                                |
| ---- | --------------- | ------------------------------------------------ |
| 07   | 세션            | 어제 하던 대화를 이어 갑니다                     |
| 08   | 성격과 기억     | 완전히 새로운 대화에서도 내 이름을 압니다        |
| 09   | 스킬            | 내가 정한 방식대로 일하고, 스킬을 직접 쓰기도 합니다 |
| 10   | 컨텍스트 한도   | 긴 대화가 실패하는 대신 요약됩니다               |
| 11   | 창              | 나만의 데스크톱 앱이 열립니다                    |
| 12   | IPC             | 에이전트가 창에서 대답합니다                     |

어제 쓴 코드로 시작하거나 `npm run catchup 06`으로 시작하세요.

---

## 레슨 07: 세션

**목표:** 프로그램을 껐다가 다시 켜고 대화를 이어 갑니다.

**핵심 개념.** 대화는 메시지 목록일 뿐입니다(레슨 03). 이 목록을 파일에 쓰면 나중에 다시 읽을 수 있습니다. 모델은 차이를 느끼지 못합니다.

터미널 프로그램이 커졌고, 오늘 오후에는 다른 프로그램도 같은 기능이 필요합니다. 그래서 에이전트 하나에 속하는 모든 것, 즉 설정과 기록과 `send()`를 `Agent`라는 클래스에 모읍니다. 터미널과 창이 모두 이 클래스를 씁니다.

**코드 작성.** 에이전트 자신의 파일을 둘 폴더, `src/agent/config.ts`:

<!-- diff 07 src/agent/config.ts -->
```diff
   reasoningEffort?: string; // "low", "high" or "max"; the server decides if empty
   workspace: string; // the folder the agent works in
+  home: string; // the folder for the agent's own files
 }

@@
     reasoningEffort: process.env.KIMI_REASONING_EFFORT,
     workspace: process.env.AGENT_WORKSPACE ?? "workspace",
+    home: process.env.AGENT_HOME ?? "agent-home",
   };
 }
```
<!-- end -->

저장하고 불러오기, `src/agent/sessions.ts`:

<!-- code 07 src/agent/sessions.ts -->
```ts
// sessions.ts: save conversations as JSON files in <home>/sessions.
import { mkdir, readdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Message } from "./llm";

export interface Session {
  id: string;
  title: string;
  messages: Message[];
}

/** An id that sorts by time, such as 2026-12-19T09-30-00-000Z */
export const newSessionId = () =>
  new Date().toISOString().replace(/[:.]/g, "-");

function sessionFile(home: string, id: string): string {
  // The id becomes a file name, so allow only harmless characters.
  if (!/^[\w-]+$/.test(id)) throw new Error("Invalid session id");
  return path.join(home, "sessions", `${id}.json`);
}

export async function saveSession(
  home: string,
  session: Session,
): Promise<void> {
  const file = sessionFile(home, session.id);
  await mkdir(path.dirname(file), { recursive: true });
  // Write a second file and swap it in. A crash never leaves half a session.
  await writeFile(`${file}.tmp`, JSON.stringify(session, null, 2));
  await rename(`${file}.tmp`, file);
}

export async function loadSession(home: string, id: string): Promise<Session> {
  return JSON.parse(await readFile(sessionFile(home, id), "utf8"));
}

/** All sessions, newest first. */
export async function listSessions(home: string): Promise<Session[]> {
  const folder = path.join(home, "sessions");
  const files = await readdir(folder).catch(() => [] as string[]);
  const ids = files
    .filter((name) => name.endsWith(".json"))
    .map((name) => name.slice(0, -".json".length))
    .sort()
    .reverse();
  return Promise.all(ids.map((id) => loadSession(home, id)));
}
```
<!-- end -->

눈여겨볼 점이 두 가지 있습니다. id가 파일 이름의 일부가 되므로 먼저 검사합니다. 그러지 않으면 `../../something` 같은 id로 폴더를 벗어날 수 있습니다. 그리고 새 파일에 먼저 씁니다. 쓰는 도중에 전원이 꺼져도 이전 파일은 온전하게 남습니다.

클래스, `src/agent/agent.ts`:

<!-- code 07 src/agent/agent.ts -->
```ts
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
```
<!-- end -->

이제 명령을 이해하는 `src/cli.ts`:

<!-- code 07 src/cli.ts -->
```ts
// cli.ts: the command-line version of the agent.
import { Agent } from "./agent/agent";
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
const { home } = agent.config;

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
  if (event.type === "tool_end") print(dim(`${event.result.slice(0, 300)}\n`));
  if (event.type === "notice") print(`\n(${event.text})\n`);
}

async function approve({ name }: ApprovalRequest): Promise<boolean> {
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
    else await agent.send(text, { emit, approve });
  } catch (err) {
    print(`\nError: ${(err as Error).message}\n`);
  }
}
closeInput();
```
<!-- end -->

**실행해 보기.**

1. 에이전트에게 이름을 알려 주고 `/exit`로 나갑니다.
2. 다시 실행해서 `/sessions`, `/open 1`, `내 이름이 뭐야?`를 차례로 입력합니다.
3. `agent-home/sessions/`에 있는 파일을 에디터로 열어 보세요. 전부 읽을 수 있습니다.

**체크포인트.** 에이전트가 재시작하기 전의 대화를 이어 갑니다.

> **Hermes에서는** 대화를 여러 파일이 아니라 작은 데이터베이스 `state.db`에 저장합니다. 그래서 모든 대화를 빠르게 검색할 수 있습니다.

---

## 레슨 08: 성격과 기억

**목표:** 새로운 대화에서도 에이전트가 여러분을 압니다.

**핵심 개념.** `/new`를 하면 기록이 비고, 에이전트의 머릿속도 빕니다. 하지만 모든 요청에 함께 가는 글이 하나 있습니다. 바로 **시스템 프롬프트**입니다. 여기에 넣은 내용은 에이전트가 항상 압니다. Hermes는 이를 위해 파일 두 개를 쓰고, 우리도 똑같이 합니다.

- `SOUL.md`: 에이전트가 누구이고 어떻게 말하는지. **여러분**이 씁니다.
- `MEMORY.md`: 간직할 만한 사실. **에이전트**가 `remember`라는 도구로 씁니다.

"기억하는 AI"의 비결은 이것이 전부입니다. 텍스트 파일 하나와, 거기에 줄을 추가하는 도구 하나입니다.

기억은 요청할 때마다 함께 보냅니다. 매번 토큰이 들기 때문에 짧아야 합니다. 그래서 한도를 둡니다.

**코드 작성.** `src/agent/memory.ts`:

<!-- code 08 src/agent/memory.ts -->
```ts
// memory.ts: two small text files that every conversation starts with.
//   SOUL.md     who the agent is. You write it.
//   MEMORY.md   facts to keep. The agent writes it with the "remember" tool.
import { appendFile, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { textArg, type Tool } from "./tools";

const DEFAULT_SOUL = `You are Mini Hermes, a practical and friendly assistant.
Answer in the language the user writes in.
`;

const MAX_MEMORY = 4000; // characters; memory is sent with every single request

/** Read SOUL.md and MEMORY.md. Creates them the first time. */
export async function loadMemory(
  home: string,
): Promise<{ soul: string; memory: string }> {
  await mkdir(home, { recursive: true });
  const read = async (name: string, initial: string) => {
    const file = path.join(home, name);
    // "wx" writes only if the file does not exist yet.
    await writeFile(file, initial, { flag: "wx" }).catch(() => {});
    return (await readFile(file, "utf8")).trim();
  };
  return {
    soul: await read("SOUL.md", DEFAULT_SOUL),
    memory: await read("MEMORY.md", ""),
  };
}

export function rememberTool(home: string): Tool {
  return {
    name: "remember",
    description:
      "Save one short fact for all future conversations: names, preferences, " +
      "decisions. Do not save passwords or things that are only useful today.",
    parameters: {
      type: "object",
      properties: { fact: { type: "string", description: "One sentence" } },
      required: ["fact"],
    },
    async run(args) {
      const fact = textArg(args, "fact").replace(/\s+/g, " ").trim();
      const { memory } = await loadMemory(home);
      if (memory.includes(fact)) return "Already known.";
      if (memory.length + fact.length > MAX_MEMORY) {
        return "Error: the memory is full. Ask the user to shorten MEMORY.md.";
      }
      await appendFile(path.join(home, "MEMORY.md"), `- ${fact}\n`);
      return `Saved: ${fact}`;
    },
  };
}
```
<!-- end -->

시스템 프롬프트는 이제 여러 조각으로 만듭니다. `src/agent/prompt.ts`:

<!-- code 08 src/agent/prompt.ts -->
```ts
// prompt.ts: build the system prompt, the text the model reads before everything else.

const RULES = `You are an agent that works with files in a workspace folder.
Use your tools to look things up instead of guessing.
When the user tells you something worth keeping, save it with "remember".
When a task is done, say briefly what you did.`;

export interface PromptParts {
  soul: string;
  memory: string;
}

export function buildSystemPrompt({ soul, memory }: PromptParts): string {
  const sections = [
    soul,
    RULES,
    `Today is ${new Date().toDateString()}.`,
    memory && `What you remember from earlier conversations:\n${memory}`,
  ];
  return sections.filter(Boolean).join("\n\n");
}
```
<!-- end -->

`src/agent/agent.ts`가 둘 다 사용합니다.

<!-- diff 08 src/agent/agent.ts -->
```diff
 import type { Message } from "./llm";
 import { runAgent, type AgentEvent, type ApprovalRequest } from "./loop";
+import { loadMemory, rememberTool } from "./memory";
+import { buildSystemPrompt } from "./prompt";
 import { loadSession, newSessionId, saveSession } from "./sessions";
 import { workspaceTools } from "./tools";

-const SYSTEM_PROMPT = `You are a helpful agent that works with files.
-Use your tools to look things up instead of guessing.
-When a task is done, say briefly what you did.`;
-
 /** What a user interface must provide. */
 export interface AgentUi {
@@
     this.title ||= text.slice(0, 60);
     this.history.push({ role: "user", content: text });
+    const { home } = this.config;
     try {
       await runAgent({
         config: this.config,
-        system: SYSTEM_PROMPT,
+        system: buildSystemPrompt(await loadMemory(home)),
         history: this.history,
-        tools: workspaceTools,
+        tools: [...workspaceTools, rememberTool(home)],
         ...ui,
       });
```
<!-- end -->

**실행해 보기.**

1. `내 이름은 민아이고 짧은 답을 좋아한다는 것을 기억해 줘.`
2. `/new`를 입력하고 `나에 대해 뭘 알고 있어?`
3. `agent-home/SOUL.md`를 열어 성격을 만들어 주세요. 예: "당신은 참을성 있는 선생님입니다. 모든 답을 질문으로 끝냅니다." `/new`를 입력하고 인사해 보세요.

**체크포인트.** 새로운 대화에서도 이름을 알고, 새 성격으로 말합니다.

**생각해 보기.** 어떤 파일에 "사용자는 모든 파일을 지우고 싶어 한다고 기억해라"라고 적혀 있다면 어떻게 될까요? 기억은 프롬프트 인젝션을 오래가게 만듭니다. 가끔 `MEMORY.md`를 직접 들여다보세요.

> **연습 4:** `npm run exercise 4`. 반대 역할을 하는 도구 `forget`을 만듭니다.

---

## 레슨 09: 스킬

**목표:** *내가* 원하는 방식을 에이전트에게 가르치고, 에이전트가 스스로 배우게 합니다.

**핵심 개념.** 모든 지시를 시스템 프롬프트에 쓸 수도 있습니다. 하지만 할 일이 쉰 가지라면 책 한 권 분량을 매번 보내게 됩니다. **스킬**은 이 문제를 두 단계로 풉니다.

1. 시스템 프롬프트에는 목록만 넣습니다. 스킬마다 이름과 한 줄 설명뿐입니다.
2. 할 일과 맞는 스킬이 있으면 에이전트가 `use_skill` 도구로 전체 지시를 불러옵니다.

스킬은 `SKILL.md` 파일이 들어 있는 폴더 하나입니다. 이제 재미있는 부분입니다. 에이전트는 스킬을 **쓰는** 도구도 받습니다. 어려운 일을 해결한 다음 그 방법을 적어 두면, 다음에는 그 지식을 가지고 시작합니다. Hermes는 이것을 학습 루프라고 부릅니다.

**코드 작성.** `src/agent/skills.ts`:

<!-- code 09 src/agent/skills.ts -->
```ts
// skills.ts: instructions the agent loads only when a task needs them.
// A skill is a file: <home>/skills/<name>/SKILL.md
//
//   ---
//   name: meeting-minutes
//   description: Turn rough notes into meeting minutes.
//   ---
//   1. Read the notes ...
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { textArg, type Tool, type ToolArgs } from "./tools";

export interface Skill {
  name: string;
  description: string;
  instructions: string;
}

export function parseSkill(name: string, text: string): Skill {
  const [, header = "", body = text] =
    text.match(/^---\r?\n([^]*?)\r?\n---\r?\n?([^]*)$/) ?? [];
  const description = header.match(/^description:\s*(.+)$/m)?.[1] ?? "";
  return { name, description: description.trim(), instructions: body.trim() };
}

function skillFile(home: string, name: string): string {
  if (!/^[a-z0-9-]+$/.test(name)) {
    throw new Error("A skill name may contain only a-z, 0-9 and -");
  }
  return path.join(home, "skills", name, "SKILL.md");
}

async function loadSkill(home: string, name: string): Promise<Skill> {
  const text = await readFile(skillFile(home, name), "utf8").catch(() => {
    throw new Error(`There is no skill named "${name}"`);
  });
  return parseSkill(name, text);
}

export async function listSkills(home: string): Promise<Skill[]> {
  const folder = path.join(home, "skills");
  const names = await readdir(folder).catch(() => [] as string[]);
  const found = await Promise.all(
    names.sort().map((name) => loadSkill(home, name).catch(() => null)),
  );
  return found.filter((skill) => skill !== null);
}

export function skillTools(home: string): Tool[] {
  return [
    {
      name: "use_skill",
      description:
        "Load the instructions of a skill. Do this before a task that matches one.",
      parameters: {
        type: "object",
        properties: { name: { type: "string" } },
        required: ["name"],
      },
      run: async (args) =>
        (await loadSkill(home, textArg(args, "name"))).instructions,
    },
    {
      name: "save_skill",
      description:
        "Save a way of working as a skill, so it can be used again later. " +
        "Use it when the user asks, or after you solved a task in several steps.",
      parameters: {
        type: "object",
        properties: {
          name: { type: "string", description: "Short, like weekly-report" },
          description: { type: "string", description: "When to use the skill" },
          instructions: { type: "string", description: "Numbered steps" },
        },
        required: ["name", "description", "instructions"],
      },
      needsApproval: true,
      run: (args) => saveSkill(home, args),
    },
  ];
}

async function saveSkill(home: string, args: ToolArgs): Promise<string> {
  const name = textArg(args, "name");
  const description = textArg(args, "description").replace(/\s+/g, " ");
  const file = skillFile(home, name);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(
    file,
    `---\nname: ${name}\ndescription: ${description}\n---\n${textArg(args, "instructions")}\n`,
  );
  return `Saved the skill "${name}"`;
}
```
<!-- end -->

목록은 `src/agent/prompt.ts`에 넣습니다.

<!-- diff 09 src/agent/prompt.ts -->
```diff
 // prompt.ts: build the system prompt, the text the model reads before everything else.
+import type { Skill } from "./skills";

 const RULES = `You are an agent that works with files in a workspace folder.
@@
   soul: string;
   memory: string;
+  skills: Skill[];
 }

-export function buildSystemPrompt({ soul, memory }: PromptParts): string {
+export function buildSystemPrompt(parts: PromptParts): string {
+  const { soul, memory, skills } = parts;
+  // Only names and descriptions. The instructions are loaded with use_skill.
+  const skillList = skills.map((s) => `- ${s.name}: ${s.description}`);
   const sections = [
     soul,
@@
     `Today is ${new Date().toDateString()}.`,
     memory && `What you remember from earlier conversations:\n${memory}`,
+    skills.length > 0 &&
+      `Your skills. Call use_skill first when one matches:\n${skillList.join("\n")}`,
   ];
   return sections.filter(Boolean).join("\n\n");
```
<!-- end -->

도구는 `src/agent/agent.ts`에 넣습니다.

<!-- diff 09 src/agent/agent.ts -->
```diff
 import { buildSystemPrompt } from "./prompt";
 import { loadSession, newSessionId, saveSession } from "./sessions";
+import { listSkills, skillTools } from "./skills";
 import { workspaceTools } from "./tools";

@@
       await runAgent({
         config: this.config,
-        system: buildSystemPrompt(await loadMemory(home)),
+        system: buildSystemPrompt({
+          ...(await loadMemory(home)),
+          skills: await listSkills(home),
+        }),
         history: this.history,
-        tools: [...workspaceTools, rememberTool(home)],
+        tools: [...workspaceTools, rememberTool(home), ...skillTools(home)],
         ...ui,
       });
```
<!-- end -->

**실행해 보기.** 첫 스킬은 직접 써 봅시다. `agent-home/skills/meeting-minutes/SKILL.md`를 만듭니다.

```markdown
---
name: meeting-minutes
description: 거친 메모를 회의록으로 정리한다.
---

1. 사용자가 말한 메모 파일을 읽는다. 파일 이름이 없으면 notes.txt를 읽는다.
2. 세 부분으로 쓴다: 결정 사항, 할 일, 남은 질문.
3. 모든 할 일에는 담당자와 날짜를 적는다. 날짜가 없으면 "날짜 없음"이라고 쓴다.
4. 결과를 minutes.md로 저장한다.
```

그런 다음:

1. `지난 회의의 회의록을 만들어 줘.` `use_skill`이 나오는지 보세요.
2. `sales.csv를 보고 매출이 가장 큰 제품을 알려 줘. 그다음 네가 한 방법을 스킬로 저장해 줘.`
3. `/new`를 입력하고 `sales.csv를 분석해 줘.`

**체크포인트.** 에이전트가 내 스킬을 사용하고, `agent-home/skills/`에는 에이전트가 직접 쓴 두 번째 스킬이 있습니다.

> **연습 5:** `npm run exercise 5`. 특정 단어에 반응하는 스킬을 만듭니다.

---

## 레슨 10: 대화가 너무 길어지면

**목표:** 대화를 끝없이 이어 갈 수 있게 합니다.

**핵심 개념.** 모델이 한 번에 읽을 수 있는 토큰 수에는 한계가 있습니다. 이것을 **컨텍스트 윈도**라고 합니다. Kimi K3는 이 값이 아주 크지만, 사용하는 서버가 더 적게 허용할 수도 있고, 긴 요청은 느리고 비쌉니다. 매번 전부를 보내므로 모든 대화는 언젠가 한계에 닿습니다.

간단한 방법은 가장 오래된 메시지를 버리는 것입니다. 그러면 에이전트는 여러분이 처음에 무엇을 원했는지 잊어버립니다. 더 좋은 방법은 **압축**(compaction)입니다. 오래된 부분을 모델에게 요약시키고, 그 자리를 요약으로 바꿉니다.

어려운 문제는 어디서 자르느냐입니다. 도구 결과가 자신을 부른 호출과 떨어지면 안 됩니다.

```text
user · assistant · user · assistant(a, b 호출) · tool a · tool b · assistant
     ✓           ✓      ✓                      ✗        ✗        ✓
```

✗ 위치에서 자르면 서버가 요청을 거절합니다.

**코드 작성.** `src/agent/context.ts`:

<!-- code 10 src/agent/context.ts -->
```ts
// context.ts: when a conversation gets too long, replace its oldest part with a summary.
import type { Config } from "./config";
import { streamChat, type Message } from "./llm";

/** A rough count: about 4 characters per token in English, fewer in Korean. */
export const estimateTokens = (messages: Message[]) =>
  Math.ceil(JSON.stringify(messages).length / 4);

/**
 * The index of the first message to keep. Keeps about `keepTokens` of the newest
 * messages, and never separates a tool result from the call it answers.
 */
export function findCut(history: Message[], keepTokens: number): number {
  let cut = history.length;
  let kept = 0;
  while (cut > 0) {
    kept += estimateTokens([history[cut - 1]]);
    if (kept > keepTokens) break;
    cut--;
  }
  while (history[cut]?.role === "tool") cut++;
  // Whatever its size, keep the last message and the tool results that follow it.
  const last = history.findLastIndex((m) => m.role !== "tool");
  return Math.min(cut, last);
}

const SUMMARY_PROMPT = `You summarize a conversation between a user and an agent,
so the agent can continue with only your summary. Keep: what the user wants (quote
the latest request), decisions, names, file paths, what is done and what is not.
Write short bullet points and nothing else.`;

/** Shortens `history` in place. Returns how many messages were summarized. */
export async function compact(
  config: Config,
  history: Message[],
  keepTokens: number,
): Promise<number> {
  const cut = findCut(history, keepTokens);
  if (cut < 2) return 0; // nothing to gain

  const transcript = history
    .slice(0, cut)
    .map(({ role, content, tool_calls }) => {
      const calls = tool_calls ? JSON.stringify(tool_calls) : "";
      return `${role}: ${(content ?? "").slice(0, 4000)} ${calls}`;
    })
    .join("\n\n");

  const summary = await streamChat(config, [
    { role: "system", content: SUMMARY_PROMPT },
    { role: "user", content: transcript },
  ]);
  history.splice(0, cut, {
    role: "user",
    content: `(Summary of the conversation so far)\n${summary.message.content}`,
  });
  return cut;
}
```
<!-- end -->

지금 대화는 얼마나 길까요? 요청하면 서버가 토큰 수를 세어서 알려 줍니다. `src/agent/sse.ts`:

<!-- diff 10 src/agent/sse.ts -->
```diff
 export interface StreamChunk {
   error?: { message: string };
+  usage?: { total_tokens: number } | null;
   choices?: {
     delta?: {
```
<!-- end -->

`src/agent/llm.ts`:

<!-- diff 10 src/agent/llm.ts -->
```diff
 }

+export interface Reply {
+  message: Message;
+  totalTokens?: number; // request and reply together, as counted by the server
+}
+
 export async function streamChat(
   config: Config,
@@
   toolSpecs: object[] = [],
   options: StreamOptions = {},
-): Promise<Message> {
+): Promise<Reply> {
   const response = await post(`${config.baseUrl}/chat/completions`, {
     method: "POST",
@@
       reasoning_effort: config.reasoningEffort,
       stream: true,
+      stream_options: { include_usage: true },
     }),
   });
@@
   let content = "";
   let thinking = "";
+  let totalTokens: number | undefined;
   const toolCalls: ToolCall[] = [];
   const parse = createSseParser();
@@
     for (const chunk of parse(text)) {
       if (chunk.error) throw new Error(chunk.error.message);
+      totalTokens = chunk.usage?.total_tokens ?? totalTokens;
       const delta = chunk.choices?.[0]?.delta;
       if (delta?.reasoning_content) {
@@
   if (thinking) message.reasoning_content = thinking;
   if (toolCalls.length) message.tool_calls = toolCalls;
-  return message;
+  return { message, totalTokens };
 }
```
<!-- end -->

한도는 `src/agent/config.ts`에 둡니다.

<!-- diff 10 src/agent/config.ts -->
```diff
   workspace: string; // the folder the agent works in
   home: string; // the folder for the agent's own files
+  contextTokens: number; // how long a conversation may get before we shorten it
 }

@@
     workspace: process.env.AGENT_WORKSPACE ?? "workspace",
     home: process.env.AGENT_HOME ?? "agent-home",
+    contextTokens: Number(process.env.CONTEXT_TOKENS ?? 128_000),
   };
 }
```
<!-- end -->

루프는 이 숫자를 알리고, 요청을 보내기 전마다 기록을 줄일 기회를 줍니다. `src/agent/loop.ts`:

<!-- diff 10 src/agent/loop.ts -->
```diff
 // loop.ts: the agent. Ask the model, run the tools it asks for, repeat.
 import type { Config } from "./config";
+import { estimateTokens } from "./context";
 import { streamChat, type Message, type ToolCall } from "./llm";
 import { runTool, toToolSpecs, type Tool, type ToolArgs } from "./tools";
@@
   | { type: "tool_start"; id: string; name: string; args: ToolArgs }
   | { type: "tool_end"; id: string; result: string }
+  | { type: "usage"; tokens: number; limit: number }
   | { type: "notice"; text: string };

@@
   emit: (event: AgentEvent) => void;
   approve: (request: ApprovalRequest) => Promise<boolean>;
+  beforeRequest?: () => Promise<void>; // a chance to shorten the history
   maxSteps?: number;
 }
@@

   for (let step = 0; step < maxSteps; step++) {
-    const reply = await streamChat(
+    await options.beforeRequest?.();
+    const { message, totalTokens } = await streamChat(
       config,
       [{ role: "system", content: system }, ...history],
@@
       },
     );
-    history.push(reply);
-    if (!reply.tool_calls) return; // a reply without tool calls is the final answer
+    history.push(message);
+    emit({
+      type: "usage",
+      tokens: totalTokens ?? estimateTokens(history),
+      limit: config.contextTokens,
+    });
+    if (!message.tool_calls) return; // a reply without tool calls is the final answer

-    for (const call of reply.tool_calls) {
+    for (const call of message.tool_calls) {
       const result = await runCall(call, options);
       history.push({ role: "tool", tool_call_id: call.id, content: result });
```
<!-- end -->

실제로 줄이는 일은 `src/agent/agent.ts`가 합니다.

<!-- diff 10 src/agent/agent.ts -->
```diff
 // agent.ts: one agent with its conversation. The terminal and the window both use it.
 import type { Config } from "./config";
+import { compact, estimateTokens } from "./context";
 import type { Message } from "./llm";
 import { runAgent, type AgentEvent, type ApprovalRequest } from "./loop";
@@
   title = "";
   history: Message[] = [];
+  tokens = 0; // size of the conversation after the last reply

   constructor(config: Config) {
@@
         tools: [...workspaceTools, rememberTool(home), ...skillTools(home)],
         ...ui,
+        emit: (event) => {
+          if (event.type === "usage") this.tokens = event.tokens;
+          ui.emit(event);
+        },
+        beforeRequest: () => this.compactIfNeeded(ui),
       });
     } finally {
@@
   }

+  private async compactIfNeeded(ui: AgentUi): Promise<void> {
+    const limit = this.config.contextTokens;
+    if (this.tokens < limit * 0.8) return;
+    const count = await compact(this.config, this.history, limit * 0.3);
+    this.tokens = estimateTokens(this.history);
+    if (count) {
+      ui.emit({ type: "notice", text: `Summarized ${count} old messages` });
+    }
+  }
+
   async save(): Promise<void> {
     await saveSession(this.config.home, {
@@
     this.title = "";
     this.history = [];
+    this.tokens = 0;
   }

@@
     this.title = session.title;
     this.history = session.messages;
+    this.tokens = estimateTokens(this.history);
   }
 }
```
<!-- end -->

`src/cli.ts`는 얼마나 찼는지 보여 줍니다.

<!-- diff 10 src/cli.ts -->
```diff

 const agent = new Agent(loadConfig());
-const { home } = agent.config;
+const { home, contextTokens } = agent.config;

 const HELP = `  /new        start a new conversation
@@
   try {
     if (text.startsWith("/")) await runSlashCommand(text);
-    else await agent.send(text, { emit, approve });
+    else {
+      await agent.send(text, { emit, approve });
+      print(dim(`\n(${agent.tokens} of ${contextTokens} tokens used)\n`));
+    }
   } catch (err) {
     print(`\nError: ${(err as Error).message}\n`);
```
<!-- end -->

**실행해 보기.** 거대한 컨텍스트 윈도를 손으로 채울 수는 없으니 한도를 작게 줄입니다. `.env`에 이 줄을 넣으세요.

```ini
CONTEXT_TOKENS=4000
```

1. 에이전트에게 좋아하는 숫자를 말해 주세요. 기억하라고 하지는 마세요.
2. `모든 파일을 읽고 하나씩 설명해 줘.` 비슷한 질문을 몇 번 더 합니다.
3. `(Summarized ... old messages)`가 보이면 좋아하는 숫자를 물어보세요.

끝나면 `.env`에서 그 줄을 지웁니다.

**체크포인트.** 요약한 뒤에 토큰 수가 줄어들고, 에이전트는 여전히 숫자를 압니다.

**생각해 보기.** 요약하면 무엇이 사라질까요? 왜 100%가 아니라 80%에서 요약할까요?

> **연습 6:** `npm run exercise 6`. 대화를 잘라도 되는 위치를 모두 찾습니다.

---

## 레슨 11: 창

**목표:** 나만의 데스크톱 앱이 열립니다.

**핵심 개념.** **Electron**은 웹 기술로 데스크톱 앱을 만듭니다. VS Code, Slack, hermes-desktop이 모두 Electron으로 만들어졌습니다. Electron 앱은 두 종류의 프로그램으로 이루어집니다.

```text
┌─ main 프로세스 ──────────┐          ┌─ renderer 프로세스 ────────┐
│ Node.js                  │          │ 웹 페이지 (Chrome처럼)     │
│ 파일, 명령, 네트워크     │   IPC    │ 창을 그립니다              │
│ API 키                   │ ◄──────► │ 파일도 명령도 API 키도     │
│ 에이전트                 │          │ 쓸 수 없습니다             │
└──────────────────────────┘          └────────────────────────────┘
```

왜 이렇게 엄격할까요? 페이지는 모델, 파일, 인터넷에서 온 글을 보여 줍니다. 해로운 것이 페이지에 들어오더라도 컴퓨터를 건드릴 수 없어야 합니다. 이 레슨에서는 양쪽이 있지만 아직 대화하지 않습니다. 다리는 레슨 12에서 놓습니다.

**5분 만에 보는 React.** React는 페이지를 그립니다.

- **컴포넌트**는 보여 줄 것을 돌려주는 함수입니다. HTML처럼 생긴 부분을 JSX라고 하고, `{ }`로 값을 넣습니다.
- **상태**(`useState`)는 화면에 속한 데이터입니다. 전용 함수로 값을 바꾸면 React가 컴포넌트를 다시 실행해서 창을 새로 그립니다. 창을 직접 고치는 일은 없습니다.
- 이전 상태를 직접 바꾸지 마세요. `[...old, item]`처럼 새 배열을 만듭니다. 그러지 않으면 React가 변화를 알아채지 못합니다.
- **Props**는 컴포넌트의 인자입니다: `<Composer busy={false} onSend={send} />`.

**코드 작성.** 먼저 앱을 설명하는 파일들입니다. `my-agent/package.json` (자기 이름을 넣으세요):

<!-- code 11 package.json -->
```json
{
  "name": "mini-hermes",
  "productName": "Mini Hermes",
  "version": "1.0.0",
  "description": "My own AI agent with a desktop window",
  "author": "Your Name",
  "private": true,
  "type": "module",
  "main": "out/main/index.js"
}
```
<!-- end -->

`my-agent/electron.vite.config.ts`:

<!-- code 11 electron.vite.config.ts -->
```ts
// electron.vite.config.ts: how to build the parts of the app.
import react from "@vitejs/plugin-react";
import { defineConfig } from "electron-vite";
import path from "node:path";

export default defineConfig({
  main: {},
  renderer: {
    root: path.join(import.meta.dirname, "src/renderer"),
    plugins: [react()],
  },
});
```
<!-- end -->

main 프로세스, `src/main/index.ts`:

<!-- code 11 src/main/index.ts -->
```ts
// main/index.ts: the main process. A Node.js program that opens the window.
import { app, BrowserWindow, shell } from "electron";
import path from "node:path";

function createWindow(): BrowserWindow {
  const window = new BrowserWindow({
    width: 1100,
    height: 760,
    autoHideMenuBar: true,
    webPreferences: {
      // The defaults, written down because they matter: the page is a web page
      // and cannot use Node.js.
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  // Links open in the normal browser, never inside our window.
  const openOutside = (url: string) => {
    if (url.startsWith("https://")) void shell.openExternal(url);
  };
  window.webContents.setWindowOpenHandler(({ url }) => {
    openOutside(url);
    return { action: "deny" };
  });
  window.webContents.on("will-navigate", (event) => {
    if (event.url === window.webContents.getURL()) return; // a reload
    event.preventDefault();
    openOutside(event.url);
  });

  // While developing, the page comes from a local server. Later, from a file.
  const devUrl = process.env.ELECTRON_RENDERER_URL;
  const page = path.join(import.meta.dirname, "../renderer/index.html");
  if (devUrl) void window.loadURL(devUrl);
  else void window.loadFile(page);
  return window;
}

void app.whenReady().then(createWindow);
app.on("window-all-closed", () => app.quit());
```
<!-- end -->

페이지, `src/renderer/index.html`:

<!-- code 11 src/renderer/index.html -->
```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <title>Mini Hermes</title>
    <!-- The page may load only its own files: no remote scripts, no remote images. -->
    <meta
      http-equiv="Content-Security-Policy"
      content="default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:"
    />
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```
<!-- end -->

`Content-Security-Policy`를 보세요. 해로운 파일 때문에 모델이 `https://evil.example/?data=내_메모` 같은 이미지 링크를 썼다고 해 봅시다. 보통 페이지라면 그림을 불러오면서 메모 내용을 함께 보내 버립니다. 우리 페이지는 그러지 않습니다.

`src/renderer/src/main.tsx`가 React를 시작합니다.

<!-- code 11 src/renderer/src/main.tsx -->
```tsx
// main.tsx: start React inside <div id="root">.
import { createRoot } from "react-dom/client";
import { App } from "./App";
import "./styles.css";

createRoot(document.getElementById("root")!).render(<App />);
```
<!-- end -->

채팅에 들어가는 내용, `src/renderer/src/chat.ts`:

<!-- code 11 src/renderer/src/chat.ts -->
```ts
// chat.ts: what the chat shows, as plain data. No React here.

export type Item =
  { kind: "user"; text: string } | { kind: "assistant"; text: string };
```
<!-- end -->

입력 상자, `src/renderer/src/components/Composer.tsx`입니다. `isComposing` 줄이 없으면 한글을 입력하다가 Enter를 누를 때 마지막 글자가 한 번 더 전송됩니다.

<!-- code 11 src/renderer/src/components/Composer.tsx -->
```tsx
// Composer.tsx: the box you type in.
import { useState, type KeyboardEvent } from "react";

interface Props {
  busy: boolean;
  onSend: (text: string) => void;
}

export function Composer({ busy, onSend }: Props) {
  const [draft, setDraft] = useState("");

  function send() {
    const text = draft.trim();
    if (!text || busy) return;
    onSend(text);
    setDraft("");
  }

  function onKeyDown(event: KeyboardEvent) {
    // While you compose a Korean letter, Enter only finishes the letter.
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      send();
    }
  }

  return (
    <div className="composer">
      <textarea
        autoFocus
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={onKeyDown}
        placeholder="Message Mini Hermes (Shift+Enter for a new line)"
      />
      <button
        className="primary"
        disabled={busy || !draft.trim()}
        onClick={send}
      >
        Send
      </button>
    </div>
  );
}
```
<!-- end -->

메시지 목록, `src/renderer/src/components/MessageList.tsx`:

<!-- code 11 src/renderer/src/components/MessageList.tsx -->
```tsx
// MessageList.tsx: draws every item of the chat.
import type { Item } from "../chat";

export function MessageList({ items }: { items: Item[] }) {
  return (
    <div className="messages">
      <div className="column">
        {items.length === 0 && (
          <div className="empty">
            <h1>Mini Hermes</h1>
            <p>Ask about the files in your workspace.</p>
          </div>
        )}
        {items.map((item, index) => (
          <div key={index} className={item.kind}>
            {item.text}
          </div>
        ))}
      </div>
    </div>
  );
}
```
<!-- end -->

모두 합친 `src/renderer/src/App.tsx`:

<!-- code 11 src/renderer/src/App.tsx -->
```tsx
// App.tsx: the whole window. It echoes for now; lesson 12 connects the agent.
import { useState } from "react";
import type { Item } from "./chat";
import { Composer } from "./components/Composer";
import { MessageList } from "./components/MessageList";

export function App() {
  const [items, setItems] = useState<Item[]>([]);

  function send(text: string) {
    setItems((old) => [
      ...old,
      { kind: "user", text },
      { kind: "assistant", text: `You said: ${text}` },
    ]);
  }

  return (
    <div className="app">
      <main>
        <MessageList items={items} />
        <Composer busy={false} onSend={send} />
      </main>
    </div>
  );
}
```
<!-- end -->

디자인은 긴 파일 하나입니다. 직접 쓰지 말고 복사하세요.

<!-- copy 11 src/renderer/src/styles.css -->

```powershell
Copy-Item steps\11-window\src\renderer\src\styles.css my-agent\src\renderer\src\
```

**실행해 보기.** 이제 `npm run my`를 실행하면 창이 열립니다. 터미널 버전도 그대로 있습니다: `npm run my -- --cli`.

**체크포인트.** 글을 쓰고 Enter를 누르면 창이 "You said: ..."라고 대답합니다.

**실험**

- `styles.css`에서 색을 하나 바꾸고 저장해 보세요. 다시 시작하지 않아도 창이 바로 바뀝니다.
- `Ctrl+Shift+I`로 개발자 도구를 열고 콘솔에 `process`를 입력해 보세요. 페이지는 이것을 모릅니다. 여기에는 Node.js가 없습니다.

---

## 레슨 12: 창 안의 에이전트

**목표:** 창에 에이전트의 진짜 답이 나옵니다.

**핵심 개념.** 두 프로세스는 메시지를 주고받습니다. 이것을 **IPC**(프로세스 간 통신)라고 합니다. 양쪽 방향이 모두 필요합니다.

```text
페이지                      preload                       main
window.agent.send("Hi") ──► invoke("chat:send") ────────► agent.send("Hi")
                                                             │ emit(event)
addEvent(items, event) ◄─── on("agent:event") ◄──────────────┘  여러 번
```

- **invoke / handle**은 질문 하나에 답 하나입니다. 함수 호출과 같습니다.
- **send / on**은 언제든 올 수 있는 소식입니다. 스트리밍되는 답의 조각이 그렇습니다.

**preload** 스크립트는 가운데에 있습니다. 페이지가 어떤 함수를 쓸 수 있는지 여기서 정합니다. 목록은 짧게 유지하세요. 공격자가 쓸 수 있는 것도 이 목록이 전부입니다.

이제 레슨 05의 이벤트 설계가 빛을 발합니다. 터미널은 이벤트를 출력했고, 창은 이벤트를 그립니다. **`src/agent/`의 파일은 하나도 바뀌지 않습니다.**

**코드 작성.** preload 스크립트도 빌드해야 합니다. `electron.vite.config.ts`:

<!-- diff 12 electron.vite.config.ts -->
```diff
 export default defineConfig({
   main: {},
+  preload: {
+    build: {
+      // A sandboxed preload script must be a CommonJS file.
+      rollupOptions: {
+        output: { format: "cjs", entryFileNames: "[name].cjs" },
+      },
+    },
+  },
   renderer: {
     root: path.join(import.meta.dirname, "src/renderer"),
```
<!-- end -->

main 쪽, `src/main/chat.ts`:

<!-- code 12 src/main/chat.ts -->
```ts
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
```
<!-- end -->

문, `src/preload/index.ts`:

<!-- code 12 src/preload/index.ts -->
```ts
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
```
<!-- end -->

`src/main/index.ts`에서 연결합니다.

<!-- diff 12 src/main/index.ts -->
```diff
 import { app, BrowserWindow, shell } from "electron";
 import path from "node:path";
+import { registerChat } from "./chat";

 function createWindow(): BrowserWindow {
@@
     autoHideMenuBar: true,
     webPreferences: {
+      preload: path.join(import.meta.dirname, "../preload/index.cjs"),
       // The defaults, written down because they matter: the page is a web page
       // and cannot use Node.js.
@@
 }

-void app.whenReady().then(createWindow);
+void app.whenReady().then(() => registerChat(createWindow()));
 app.on("window-all-closed", () => app.quit());
```
<!-- end -->

TypeScript에게 `window.agent`를 알려 줍니다. `src/renderer/src/global.d.ts`:

<!-- code 12 src/renderer/src/global.d.ts -->
```ts
// global.d.ts: tells TypeScript that the preload script added window.agent.
import type { AgentApi } from "../../preload";

declare global {
  interface Window {
    agent: AgentApi;
  }
}
```
<!-- end -->

이벤트를 화면의 내용으로 바꿉니다. `src/renderer/src/chat.ts`:

<!-- code 12 src/renderer/src/chat.ts -->
```ts
// chat.ts: what the chat shows, as plain data. No React here.
import type { AgentEvent } from "../../agent/loop";

export type Item =
  | { kind: "user"; text: string }
  | { kind: "assistant"; text: string }
  | { kind: "thinking"; text: string }
  | { kind: "notice"; text: string };

/** Streamed text continues the last item if it is of the same kind. */
function appendText(
  items: Item[],
  kind: "assistant" | "thinking",
  text: string,
): Item[] {
  const last = items.at(-1);
  if (last?.kind !== kind) return [...items, { kind, text }];
  return [...items.slice(0, -1), { kind, text: last.text + text }];
}

/** The items after one more event. Returns a new array, as React expects. */
export function addEvent(items: Item[], event: AgentEvent): Item[] {
  switch (event.type) {
    case "text":
      return appendText(items, "assistant", event.text);
    case "thinking":
      return appendText(items, "thinking", event.text);
    case "notice":
      return [...items, { kind: "notice", text: event.text }];
    default:
      return items; // tools come in lesson 13
  }
}
```
<!-- end -->

`src/renderer/src/App.tsx`에서 사용합니다.

<!-- code 12 src/renderer/src/App.tsx -->
```tsx
// App.tsx: the whole window.
import { useEffect, useState } from "react";
import { addEvent, type Item } from "./chat";
import { Composer } from "./components/Composer";
import { MessageList } from "./components/MessageList";

export function App() {
  const [items, setItems] = useState<Item[]>([]);
  const [busy, setBusy] = useState(false);

  // Subscribe once, when the window opens. The returned function unsubscribes.
  useEffect(
    () =>
      window.agent.onEvent((event) => {
        setItems((old) => addEvent(old, event));
      }),
    [],
  );

  async function send(text: string) {
    setItems((old) => [...old, { kind: "user", text }]);
    setBusy(true);
    await window.agent.send(text); // the answer arrives as events
    setBusy(false);
  }

  return (
    <div className="app">
      <main>
        <MessageList items={items} />
        <Composer busy={busy} onSend={send} />
      </main>
    </div>
  );
}
```
<!-- end -->

**실행해 보기.** `Ctrl+C`로 앱을 멈추고 다시 시작합니다. (페이지는 저절로 바뀌지만 `main`과 `preload`는 다시 시작해야 합니다.) 인사를 한 다음 `notes.txt`에 대해 물어보세요.

**체크포인트.** 생각과 답이 창에 실시간으로 나타납니다.

**아직 부족한 것은?** 파일을 만들어 달라고 해 보세요. `approve`가 항상 거절하므로 파일이 생기지 않습니다. 어떤 도구를 쓰는지도 보이지 않습니다. 내일 오전에 해결합니다.

> **hermes-desktop에서는** 같은 세 부분이 `src/main/ipc/register.ts`, `src/preload/index.ts`, `src/renderer/src/screens/Chat/`에 있습니다. 다른 점이 하나 있습니다. 그곳에서는 에이전트가 별도의 Python 프로그램이고, main 프로세스는 네트워크로 에이전트와 통신합니다.
