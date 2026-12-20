# 1일차: 에이전트

오늘은 프레임워크 없이 터미널에서 동작하는 AI 에이전트를 만듭니다. 처음에는 HTTP 요청 하나뿐입니다. 하루가 끝날 때는 파일을 읽고 쓰고, 명령을 실행하며, 그 전에 여러분에게 먼저 물어봅니다.

| 레슨 | 추가하는 것        | 이렇게 확인합니다                         |
| ---- | ------------------ | ----------------------------------------- |
| 01   | Kimi K3에 요청하기 | 모델이 질문 하나에 답합니다               |
| 02   | 스트리밍           | 답이 한 조각씩 나타납니다                 |
| 03   | 대화 기록          | 모델이 내 이름을 기억합니다               |
| 04   | 도구               | 모델이 내 폴더를 들여다봅니다             |
| 05   | 에이전트 루프      | 여러 단계가 필요한 일을 해결합니다        |
| 06   | 안전장치           | 무언가를 바꾸기 전에 물어봅니다           |

**이 자료를 보는 방법.** 코드는 `my-agent/`에 씁니다. 새 파일은 전체를 보여 줍니다. 바뀐 파일은 차이만 보여 줍니다. `+`가 붙은 줄은 추가하고, `-`가 붙은 줄은 지우고, 나머지 줄은 위치를 찾는 데 쓰세요. `@@`는 중간에 생략된 줄이 있다는 뜻입니다. 막히면 `npm run catchup 03`으로 레슨 03의 완성본을 받을 수 있습니다.

## 5분 만에 보는 TypeScript

TypeScript는 타입이 있는 JavaScript입니다. 타입은 에디터가 실수를 찾도록 도와주고, 프로그램이 실행될 때는 사라집니다.

| 코드                                 | 뜻                                                    |
| ------------------------------------ | ----------------------------------------------------- |
| `const x = 5`, `let y = 5`           | 다시 대입할 수 없는 이름과 대입할 수 있는 이름         |
| `(text: string) => text.length`      | 짧은 함수. Python이나 Java의 람다와 같습니다          |
| `interface Message { role: string }` | 객체의 모양                                           |
| `content: string \| null`            | 문자열이거나 없음                                     |
| `name?: string`                      | 없어도 되는 필드                                      |
| `a?.b`                               | `a.b`와 같지만 `a`가 없어도 오류가 나지 않습니다      |
| `a ?? b`                             | `a`. `a`가 없으면 `b`                                 |
| `await work()`                       | 네트워크처럼 느린 일이 끝날 때까지 기다립니다         |
| `` `Hello ${name}` ``                | 값을 끼워 넣은 문자열                                 |
| `{ ...old, x: 1 }`, `[...old, item]` | 객체나 배열을 복사하면서 무언가를 추가합니다          |

---

## 레슨 01: 요청 하나

**목표:** 내 프로그램에서 Kimi에게 질문 하나를 보냅니다.

**핵심 개념.** API로 제공되는 대규모 언어 모델은 평범한 웹 서비스입니다. 메시지 목록을 보내면 메시지 하나가 돌아옵니다. 모든 메시지에는 역할(`role`)이 있습니다.

- `system`: 개발자인 여러분이 주는 지시
- `user`: 사용자가 하는 말
- `assistant`: 모델이 하는 말

**코드 작성.** `my-agent/src/cli.ts`를 만듭니다.

<!-- code 01 src/cli.ts -->
```ts
// cli.ts: one question, one answer. An LLM API is an ordinary HTTP request.
process.loadEnvFile(); // reads the .env file in the current folder

const response = await fetch(`${process.env.KIMI_BASE_URL}/chat/completions`, {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    Authorization: `Bearer ${process.env.KIMI_API_KEY}`,
  },
  body: JSON.stringify({
    model: process.env.KIMI_MODEL,
    messages: [
      { role: "system", content: "You are a concise assistant." },
      { role: "user", content: "In one sentence: what is an AI agent?" },
    ],
  }),
});

const data = await response.json();
if (!response.ok) {
  console.error(`HTTP ${response.status}`, data);
  process.exit(1);
}

const message = data.choices[0].message;
console.log("thinking:", message.reasoning_content);
console.log("answer:", message.content);
console.log("usage:", data.usage);
```
<!-- end -->

**실행해 보기.**

```powershell
npm run my
```

**체크포인트.** `thinking`, `answer`, `usage`가 보입니다. Kimi K3는 추론 모델입니다. 답하기 전에 자기 생각을 먼저 쓰고, 그 내용은 `reasoning_content`라는 별도 필드에 담습니다. `usage`는 **토큰** 수입니다. 토큰은 모델이 읽고 쓰는 작은 글 조각입니다. 요금은 토큰 단위로 나오고, 모델이 한 번에 읽을 수 있는 토큰 수에는 한계가 있습니다.

**실험**

- 시스템 메시지를 "해적처럼 대답해" 또는 "한국어로만 대답하세요"로 바꿔 보세요.
- `data` 전체를 출력해 보세요. `finish_reason`에는 무엇이 들어 있나요?

---

## 레슨 02: 스트리밍

**목표:** 모델이 쓰는 동안 답을 바로 보여 줍니다.

**핵심 개념.** `stream: true`로 요청하면 서버는 답이 완성될 때까지 기다리지 않습니다. 연결을 열어 둔 채 글자 몇 개마다 한 줄씩 보냅니다.

```text
data: {"choices":[{"delta":{"reasoning_content":"The user wants"}}]}
data: {"choices":[{"delta":{"content":"Str"}}]}
data: {"choices":[{"delta":{"content":"eaming is"}}]}
data: [DONE]
```

함정이 하나 있습니다. 네트워크는 이 글을 아무 데서나 잘라서 보냅니다. 한 줄의 중간에서 잘릴 수도 있습니다. 그래서 끝나지 않은 마지막 줄은 다음 조각이 올 때까지 보관해 둡니다.

**코드 작성.** 이제부터 에이전트 본체는 `src/agent/`에 둡니다. 먼저 설정, `src/agent/config.ts`입니다.

<!-- code 02 src/agent/config.ts -->
```ts
// config.ts: where the model lives. The values come from the .env file.

export interface Config {
  baseUrl: string;
  apiKey: string;
  model: string;
  reasoningEffort?: string; // "low", "high" or "max"; the server decides if empty
}

function need(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is missing. Add it to .env`);
  return value;
}

export function loadConfig(): Config {
  try {
    process.loadEnvFile();
  } catch {
    // No .env file. That is fine if the variables are set some other way.
  }
  return {
    baseUrl: need("KIMI_BASE_URL").replace(/\/+$/, ""),
    apiKey: need("KIMI_API_KEY"),
    model: need("KIMI_MODEL"),
    reasoningEffort: process.env.KIMI_REASONING_EFFORT,
  };
}
```
<!-- end -->

스트림을 이벤트로 나누는 부분, `src/agent/sse.ts`입니다.

<!-- code 02 src/agent/sse.ts -->
```ts
// sse.ts: turn a streamed HTTP body into events. The server sends lines like
//   data: {"choices":[{"delta":{"content":"Hel"}}]}
// and finishes with
//   data: [DONE]

/** One piece of a streamed reply. Only the fields we use. */
export interface StreamChunk {
  error?: { message: string };
  choices?: {
    delta?: { content?: string | null; reasoning_content?: string | null };
  }[];
}

/** Returns a function that takes raw text and gives back the complete events in it. */
export function createSseParser(): (text: string) => StreamChunk[] {
  let buffer = "";
  return (text) => {
    buffer += text;
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? ""; // the last line may be cut off: keep it for next time
    const chunks: StreamChunk[] = [];
    for (const line of lines) {
      if (!line.startsWith("data:")) continue;
      const data = line.slice("data:".length).trim();
      if (data !== "[DONE]") chunks.push(JSON.parse(data));
    }
    return chunks;
  };
}
```
<!-- end -->

이제 핵심인 `src/agent/llm.ts`입니다. 천천히 읽어 보세요. 앞으로 모든 레슨이 `streamChat`을 사용합니다.

<!-- code 02 src/agent/llm.ts -->
```ts
// llm.ts: send a conversation to Kimi and stream the reply.
// This is the only file that knows the HTTP details.
import type { Config } from "./config";
import { createSseParser } from "./sse";

export interface Message {
  role: "system" | "user" | "assistant";
  content: string | null;
  reasoning_content?: string; // the model's thinking; Kimi K3 wants it sent back
}

/** Called with each piece of the reply as it arrives. */
export interface StreamOptions {
  onText?: (text: string) => void;
  onThinking?: (text: string) => void;
}

/** POST, and try again if the server is busy (429) or has a problem (5xx). */
async function post(url: string, init: RequestInit): Promise<Response> {
  for (let attempt = 1; ; attempt++) {
    const response = await fetch(url, init);
    const busy = response.status === 429 || response.status >= 500;
    if (!busy || attempt === 3) return response;
    await new Promise((resolve) => setTimeout(resolve, 1000 * 2 ** attempt));
  }
}

export async function streamChat(
  config: Config,
  messages: Message[],
  options: StreamOptions = {},
): Promise<Message> {
  const response = await post(`${config.baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${config.apiKey}`,
    },
    // No temperature here: Kimi K3 fixes it, and some servers reject other values.
    body: JSON.stringify({
      model: config.model,
      messages,
      reasoning_effort: config.reasoningEffort,
      stream: true,
    }),
  });
  if (!response.ok || !response.body) {
    throw new Error(`HTTP ${response.status}: ${await response.text()}`);
  }

  let content = "";
  let thinking = "";
  const parse = createSseParser();

  for await (const text of response.body.pipeThrough(new TextDecoderStream())) {
    for (const chunk of parse(text)) {
      if (chunk.error) throw new Error(chunk.error.message);
      const delta = chunk.choices?.[0]?.delta;
      if (delta?.reasoning_content) {
        thinking += delta.reasoning_content;
        options.onThinking?.(delta.reasoning_content);
      }
      if (delta?.content) {
        content += delta.content;
        options.onText?.(delta.content);
      }
    }
  }

  const message: Message = { role: "assistant", content };
  if (thinking) message.reasoning_content = thinking;
  return message;
}
```
<!-- end -->

터미널용 도우미, `src/terminal.ts`입니다.

<!-- code 02 src/terminal.ts -->
```ts
// terminal.ts: small helpers for the command-line version.

export const print = (text: string) => process.stdout.write(text);

export const dim = (text: string) => `\x1b[2m${text}\x1b[0m`; // grey

// Thinking is grey, the answer is normal, and the answer starts on a new line.
let thinking = false;

export function printThinking(text: string): void {
  thinking = true;
  print(dim(text));
}

export function printText(text: string): void {
  if (thinking) print("\n");
  thinking = false;
  print(text);
}
```
<!-- end -->

새로운 `src/cli.ts`입니다. 이전 내용을 모두 바꿉니다.

<!-- code 02 src/cli.ts -->
```ts
// cli.ts: one question, but the answer appears while the model is writing it.
import { loadConfig } from "./agent/config";
import { streamChat } from "./agent/llm";
import { printText, printThinking } from "./terminal";

const config = loadConfig();
const question = process.argv[2] ?? "Explain streaming in two sentences.";

const reply = await streamChat(config, [{ role: "user", content: question }], {
  onThinking: printThinking,
  onText: printText,
});

console.log("\n\nThe complete message:", reply);
```
<!-- end -->

**실행해 보기.**

```powershell
npm run my
npm run my "디버깅에 대한 짧은 시를 써 줘"
```

**체크포인트.** 회색으로 생각이 먼저 나오고, 이어서 답이 한 조각씩 나타납니다.

**왜 `temperature`가 없나요?** 많은 튜토리얼이 이 값을 설정합니다. 하지만 Kimi K3는 `temperature` 같은 값을 고정해서 쓰고, 다른 값을 보내면 요청을 거절하는 서버도 있습니다.

> **hermes-desktop에서는** `src/main/sse-parser.ts`와 `src/main/run-stream.ts`가 이 일을 합니다.

---

## 레슨 03: 대화 기록

**목표:** 모델이 앞에서 한 말을 기억하는 대화를 만듭니다.

**핵심 개념.** 모델은 **아무것도** 기억하지 못합니다. 모든 요청은 처음부터 다시 시작합니다. 대화가 이어지는 이유는 프로그램이 매번 대화 전체를 다시 보내기 때문입니다.

```text
요청 1:  system, user
요청 2:  system, user, assistant, user
요청 3:  system, user, assistant, user, assistant, user
```

이 단순한 사실이 많은 것을 설명해 줍니다. 대화가 길어지면 왜 느려지고 비싸지는지, 왜 기억(레슨 08)과 요약(레슨 10)이 필요한지도 여기서 나옵니다.

**Kimi K3의 규칙.** assistant 메시지는 `reasoning_content`까지 포함해서 *받은 그대로* 다시 보내야 합니다. 다른 모델용으로 만든 프로그램은 `content`만 남기는 경우가 많습니다. K3에서는 그러면 답의 품질이 떨어집니다. 모델이 자신이 왜 그렇게 했는지를 더 이상 볼 수 없기 때문입니다. 우리 `streamChat`은 메시지 전체를 돌려주므로 `history.push(reply)`만으로 충분합니다.

**코드 작성.** `src/terminal.ts`에 입력받는 기능을 추가합니다.

<!-- diff 03 src/terminal.ts -->
```diff
 // terminal.ts: small helpers for the command-line version.
+import readline from "node:readline";
+
+const input = readline.createInterface({ input: process.stdin });
+const lines = input[Symbol.asyncIterator]();
+
+/** Show a prompt and wait for one line. Returns null when the input ends. */
+export async function ask(prompt: string): Promise<string | null> {
+  print(prompt);
+  const next = await lines.next();
+  return next.done ? null : next.value.trim();
+}
+
+/** Stop reading, so the program can end. */
+export const closeInput = () => input.close();

 export const print = (text: string) => process.stdout.write(text);
```
<!-- end -->

새로운 `src/cli.ts`입니다.

<!-- code 03 src/cli.ts -->
```ts
// cli.ts: a conversation. The model remembers only what we send again.
import { loadConfig } from "./agent/config";
import { streamChat, type Message } from "./agent/llm";
import { ask, closeInput, dim, printText, printThinking } from "./terminal";

const config = loadConfig();
const system: Message = {
  role: "system",
  content: "You are a friendly assistant. Keep your answers short.",
};
const history: Message[] = [];

console.log("Chat with Kimi. /history shows what is sent, /exit quits.");

for (;;) {
  const text = await ask("\nyou> ");
  if (text === null || text === "/exit") break;
  if (!text) continue;
  if (text === "/history") {
    console.log(JSON.stringify([system, ...history], null, 2));
    continue;
  }

  history.push({ role: "user", content: text });
  const reply = await streamChat(config, [system, ...history], {
    onThinking: printThinking,
    onText: printText,
  });
  history.push(reply); // the whole message, thinking included
  console.log(dim(`\n(${history.length} messages in the history)`));
}
closeInput();
```
<!-- end -->

**실행해 보기.** `npm run my`를 실행하고 차례로 입력합니다.

1. `내 이름은 민아야.` (자기 이름을 쓰세요)
2. `내 이름이 뭐야?`
3. `/history`

**체크포인트.** 모델이 이름을 알고 있고, `/history`에는 보내는 메시지가 모두 나옵니다.

**실험.** `history.push(reply)` 앞에 `//`를 붙이고 조금 대화해 보세요. 모델은 무엇을 알고 무엇을 모르나요? 끝나면 `//`를 다시 지웁니다.

---

## 레슨 04: 도구

**목표:** 모델이 내 컴퓨터의 파일을 볼 수 있게 합니다.

**핵심 개념.** 모델은 글만 만들 수 있습니다. 파일을 직접 열 수는 없습니다. 하지만 이렇게 약속할 수 있습니다.

1. 요청할 때 **도구** 목록을 함께 보냅니다. 도구마다 이름, 설명, 필요한 인자를 적습니다.
2. 도구가 도움이 되겠다고 판단하면 모델은 글 대신 `tool_calls`로 답합니다. "`read_file`을 `{"path":"notes.txt"}`로 실행해 주세요"라는 뜻입니다.
3. **우리 프로그램**이 그 함수를 실행합니다.
4. 결과를 `tool` 역할의 메시지로 기록에 추가하고 모델에게 다시 묻습니다.

모델은 아무것도 실행하지 않습니다. 모델은 부탁하고, 결정은 여러분의 코드가 합니다. 레슨 06에서 이 점이 중요해집니다.

도구의 설명은 주석이 아닙니다. 모델이 그 도구에 대해 아는 전부입니다. 모델이 도구를 잘못 쓰면 설명부터 고쳐 보세요.

**코드 작성.** 새 파일 `src/agent/tools.ts`입니다.

<!-- code 04 src/agent/tools.ts -->
```ts
// tools.ts: what the agent can do. Each tool has two halves: a description that the
// model reads, and a function that our code runs.
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

export type ToolArgs = Record<string, unknown>;

export interface ToolContext {
  workspace: string; // the folder the agent works in
}

export interface Tool {
  name: string;
  description: string;
  parameters: object; // JSON Schema
  run: (args: ToolArgs, context: ToolContext) => Promise<string>;
}

const MAX_RESULT = 20_000; // characters; a huge file must not flood the conversation

/** The model can send anything, so check the arguments before using them. */
export function textArg(args: ToolArgs, name: string): string {
  const value = args[name];
  if (typeof value !== "string") throw new Error(`"${name}" must be a string`);
  return value;
}

const listFiles: Tool = {
  name: "list_files",
  description: "List the files and folders in a folder of the workspace.",
  parameters: {
    type: "object",
    properties: {
      path: { type: "string", description: 'Folder, for example "." or "src"' },
    },
    required: ["path"],
  },
  async run(args, { workspace }) {
    const folder = path.resolve(workspace, textArg(args, "path"));
    const entries = await readdir(folder, { withFileTypes: true });
    const names = entries.map((e) => (e.isDirectory() ? `${e.name}/` : e.name));
    return names.join("\n") || "(empty folder)";
  },
};

const readTextFile: Tool = {
  name: "read_file",
  description: "Read a text file in the workspace.",
  parameters: {
    type: "object",
    properties: {
      path: { type: "string", description: 'File, for example "notes.txt"' },
    },
    required: ["path"],
  },
  async run(args, { workspace }) {
    return readFile(path.resolve(workspace, textArg(args, "path")), "utf8");
  },
};

export const workspaceTools: Tool[] = [listFiles, readTextFile];

/** The shape the API expects in the "tools" field of a request. */
export function toToolSpecs(tools: Tool[]): object[] {
  return tools.map(({ name, description, parameters }) => ({
    type: "function",
    function: { name, description, parameters },
  }));
}

/** Run one tool. Errors become text, so the model can read them and try again. */
export async function runTool(
  tools: Tool[],
  name: string,
  args: ToolArgs,
  context: ToolContext,
): Promise<string> {
  const tool = tools.find((t) => t.name === name);
  if (!tool) return `Error: there is no tool named "${name}"`;
  try {
    const result = await tool.run(args, context);
    if (result.length <= MAX_RESULT) return result;
    return `${result.slice(0, MAX_RESULT)}\n(cut: ${result.length} characters in total)`;
  } catch (err) {
    return `Error: ${(err as Error).message}`;
  }
}
```
<!-- end -->

`runTool`의 `catch`를 보세요. 오류가 나도 끝이 아닙니다. 오류는 글이 되고, 모델은 "그런 파일이 없다"는 글을 읽고 다른 방법을 시도합니다.

에이전트가 일할 폴더가 필요합니다. `src/agent/config.ts`:

<!-- diff 04 src/agent/config.ts -->
```diff
   model: string;
   reasoningEffort?: string; // "low", "high" or "max"; the server decides if empty
+  workspace: string; // the folder the agent works in
 }

@@
     model: need("KIMI_MODEL"),
     reasoningEffort: process.env.KIMI_REASONING_EFFORT,
+    workspace: process.env.AGENT_WORKSPACE ?? "workspace",
   };
 }
```
<!-- end -->

도구 호출도 조각으로 나뉘어 옵니다. `src/agent/sse.ts`:

<!-- diff 04 src/agent/sse.ts -->
```diff
   error?: { message: string };
   choices?: {
-    delta?: { content?: string | null; reasoning_content?: string | null };
+    delta?: {
+      content?: string | null;
+      reasoning_content?: string | null;
+      tool_calls?: ToolCallPiece[];
+    };
   }[];
 }

+/** The first piece of a tool call has the id and name; later ones add arguments. */
+export interface ToolCallPiece {
+  index: number;
+  id?: string;
+  function?: { name?: string; arguments?: string };
+}
+
 /** Returns a function that takes raw text and gives back the complete events in it. */
 export function createSseParser(): (text: string) => StreamChunk[] {
```
<!-- end -->

`src/agent/llm.ts`가 조각을 이어 붙입니다.

<!-- diff 04 src/agent/llm.ts -->
```diff
 import { createSseParser } from "./sse";

+export interface ToolCall {
+  id: string;
+  type: "function";
+  function: { name: string; arguments: string }; // arguments is JSON text
+}
+
 export interface Message {
-  role: "system" | "user" | "assistant";
+  role: "system" | "user" | "assistant" | "tool";
   content: string | null;
   reasoning_content?: string; // the model's thinking; Kimi K3 wants it sent back
+  tool_calls?: ToolCall[]; // assistant messages: the tools it wants us to run
+  tool_call_id?: string; // tool messages: which call this result answers
 }

@@
   config: Config,
   messages: Message[],
+  toolSpecs: object[] = [],
   options: StreamOptions = {},
 ): Promise<Message> {
@@
       model: config.model,
       messages,
+      tools: toolSpecs.length ? toolSpecs : undefined,
       reasoning_effort: config.reasoningEffort,
       stream: true,
@@
   let content = "";
   let thinking = "";
+  const toolCalls: ToolCall[] = [];
   const parse = createSseParser();

@@
         options.onText?.(delta.content);
       }
+      // Tool calls also arrive in pieces. "index" says which call a piece belongs to.
+      for (const piece of delta?.tool_calls ?? []) {
+        const call = (toolCalls[piece.index] ??= {
+          id: "",
+          type: "function",
+          function: { name: "", arguments: "" },
+        });
+        call.id ||= piece.id ?? "";
+        call.function.name ||= piece.function?.name ?? "";
+        call.function.arguments += piece.function?.arguments ?? "";
+      }
     }
   }
@@
   const message: Message = { role: "assistant", content };
   if (thinking) message.reasoning_content = thinking;
+  if (toolCalls.length) message.tool_calls = toolCalls;
   return message;
 }
```
<!-- end -->

`src/cli.ts`에서 한 바퀴를 직접 돌려 봅니다.

<!-- code 04 src/cli.ts -->
```ts
// cli.ts: one round of tool calling, written out by hand.
import { loadConfig } from "./agent/config";
import { streamChat, type Message } from "./agent/llm";
import { runTool, toToolSpecs, workspaceTools } from "./agent/tools";
import { ask, closeInput, dim, printText, printThinking } from "./terminal";

const config = loadConfig();
const system: Message = {
  role: "system",
  content: "You are a helpful assistant. Use your tools to look at files.",
};
const history: Message[] = [];
const specs = toToolSpecs(workspaceTools);
const handlers = { onThinking: printThinking, onText: printText };

console.log("Chat with Kimi. /history shows what is sent, /exit quits.");

for (;;) {
  const text = await ask("\nyou> ");
  if (text === null || text === "/exit") break;
  if (!text) continue;
  if (text === "/history") {
    console.log(JSON.stringify([system, ...history], null, 2));
    continue;
  }

  // Round 1: the model answers, or asks us to run tools.
  history.push({ role: "user", content: text });
  const reply = await streamChat(config, [system, ...history], specs, handlers);
  history.push(reply);
  if (!reply.tool_calls) continue;

  // Run each tool and add its result, marked with the id of the call.
  for (const call of reply.tool_calls) {
    const { name, arguments: json } = call.function;
    const result = await runTool(
      workspaceTools,
      name,
      JSON.parse(json),
      config,
    );
    console.log(`\n[tool] ${name} ${json}\n${dim(result)}`);
    history.push({ role: "tool", tool_call_id: call.id, content: result });
  }

  // Round 2: now the model can see the results.
  history.push(await streamChat(config, [system, ...history], specs, handlers));
}
closeInput();
```
<!-- end -->

**실행해 보기.**

1. `어떤 파일들이 있어? 목록을 보여 줘.`
2. `notes.txt를 읽고 다음 회의가 언제인지 알려 줘.`
3. `/history`: `tool_calls`와 `tool` 메시지를 찾아서 id를 비교해 보세요.

**체크포인트.** 모델이 내 파일에 있는 사실로 답합니다.

**이제 망가뜨려 봅시다.** 차례로 두 단계가 필요한 일을 시켜 보세요.

> 파일 목록을 보고, 그다음에 회의 메모 파일을 읽어 줘.

프로그램은 도구 하나만 실행하고 너무 일찍 멈춥니다. 다음 메시지를 보내면 HTTP 400이 나옵니다. 모델은 두 번째 도구를 원했는데 우리가 실행하지 않았고, 답을 받지 못한 도구 호출이 있는 대화는 올바르지 않기 때문입니다. 한 바퀴로는 부족합니다. 그러면 몇 바퀴가 필요할까요? 일이 끝나기 전에는 아무도 모릅니다. 그것이 레슨 05입니다.

> **연습 1:** `npm run exercise 1`. 모든 파일을 검색하는 도구를 만듭니다.

---

## 레슨 05: 에이전트 루프

**목표:** 에이전트가 일이 끝날 때까지 계속 일합니다.

**핵심 개념.** 이 수업에서 가장 중요한 레슨입니다.

```text
            ┌──────────────────────────────┐
            ▼                              │
     모델에게 묻기                         │
            │                              │
     도구를 원하나? ─── 예 ───► 실행하고 결과 추가
            │
          아니요
            ▼
      답을 보여 주기
```

**에이전트란 루프 안에서 도구를 쓰는 모델입니다.** 이 수업과 Hermes에 있는 나머지 모든 것은 이 루프를 더 안전하게, 더 오래, 더 보기 좋게 만드는 일입니다.

단계를 프로그래밍하는 사람은 없습니다. 여러분은 원하는 것을 말하고, 모델은 결과를 볼 때마다 다음에 할 일을 정합니다. `maxSteps`는 비상 브레이크입니다.

**코드 작성.** 새 파일 `src/agent/loop.ts`입니다.

<!-- code 05 src/agent/loop.ts -->
```ts
// loop.ts: the agent. Ask the model, run the tools it asks for, repeat.
import type { Config } from "./config";
import { streamChat, type Message, type ToolCall } from "./llm";
import { runTool, toToolSpecs, type Tool, type ToolArgs } from "./tools";

/** Everything that happens during a run. The terminal and the window both show these. */
export type AgentEvent =
  | { type: "thinking"; text: string }
  | { type: "text"; text: string }
  | { type: "tool_start"; id: string; name: string; args: ToolArgs }
  | { type: "tool_end"; id: string; result: string }
  | { type: "notice"; text: string };

export interface RunOptions {
  config: Config;
  system: string;
  history: Message[]; // new messages are added to this array
  tools: Tool[];
  emit: (event: AgentEvent) => void;
  maxSteps?: number;
}

export async function runAgent(options: RunOptions): Promise<void> {
  const { config, system, history, tools, emit, maxSteps = 25 } = options;

  for (let step = 0; step < maxSteps; step++) {
    const reply = await streamChat(
      config,
      [{ role: "system", content: system }, ...history],
      toToolSpecs(tools),
      {
        onThinking: (text) => emit({ type: "thinking", text }),
        onText: (text) => emit({ type: "text", text }),
      },
    );
    history.push(reply);
    if (!reply.tool_calls) return; // a reply without tool calls is the final answer

    for (const call of reply.tool_calls) {
      const result = await runCall(call, options);
      history.push({ role: "tool", tool_call_id: call.id, content: result });
    }
  }
  emit({ type: "notice", text: `Stopped after ${maxSteps} steps.` });
}

async function runCall(call: ToolCall, options: RunOptions): Promise<string> {
  const { config, tools, emit } = options;
  const { name, arguments: json } = call.function;

  let args: ToolArgs = {};
  let badJson = false;
  try {
    args = JSON.parse(json || "{}");
  } catch {
    badJson = true;
  }

  emit({ type: "tool_start", id: call.id, name, args });
  const result = badJson
    ? "Error: the arguments were not valid JSON. Try again."
    : await runTool(tools, name, args, config);
  emit({ type: "tool_end", id: call.id, result });
  return result;
}
```
<!-- end -->

`emit`을 보세요. 루프는 아무것도 출력하지 않습니다. **이벤트**를 알릴 뿐이고, 어떻게 보일지는 다른 쪽이 정합니다. 오늘은 터미널이 정하고 내일은 창이 정합니다. 그때도 창 때문에 이 파일을 고칠 필요는 없습니다.

`src/cli.ts`는 더 간단해집니다.

<!-- code 05 src/cli.ts -->
```ts
// cli.ts: the command-line version of the agent.
import { loadConfig } from "./agent/config";
import type { Message } from "./agent/llm";
import { runAgent, type AgentEvent } from "./agent/loop";
import { workspaceTools } from "./agent/tools";
import {
  ask,
  closeInput,
  dim,
  print,
  printText,
  printThinking,
} from "./terminal";

const config = loadConfig();
const system = `You are a helpful agent that works with files.
Use your tools to look things up instead of guessing.
When a task is done, say briefly what you did.`;
const history: Message[] = [];

function show(event: AgentEvent): void {
  if (event.type === "thinking") printThinking(event.text);
  if (event.type === "text") printText(event.text);
  if (event.type === "tool_start") {
    print(`\n[tool] ${event.name} ${JSON.stringify(event.args)}\n`);
  }
  if (event.type === "tool_end") print(dim(`${event.result.slice(0, 300)}\n`));
  if (event.type === "notice") print(`\n(${event.text})\n`);
}

console.log("Mini Hermes. /history shows what is sent, /exit quits.");

for (;;) {
  const text = await ask("\nyou> ");
  if (text === null || text === "/exit") break;
  if (!text) continue;
  if (text === "/history") {
    console.log(JSON.stringify(history, null, 2));
    continue;
  }

  history.push({ role: "user", content: text });
  try {
    await runAgent({
      config,
      system,
      history,
      tools: workspaceTools,
      emit: show,
    });
  } catch (err) {
    print(`\nError: ${(err as Error).message}\n`);
  }
}
closeInput();
```
<!-- end -->

**실행해 보기.**

1. `파일 목록을 보고, 그다음에 회의 메모 파일을 읽어 줘.`
2. `sales.csv에서 가장 많이 팔린 제품은 뭐야? 계산 과정도 보여 줘.`
3. `report.js를 봐. 결과가 왜 NaN이야?`

**체크포인트.** 답이 나오기 전에 `[tool]` 줄이 여러 개 보입니다. 그 순서는 여러분이 프로그래밍한 것이 아닙니다.

**이야기해 보기.** 옆 사람과 이야기해 보세요. 모델이 없는 도구를 부르면 어떻게 될까요? 도구 두 개를 한꺼번에 부르면요? 코드에서 해당하는 줄을 찾아보세요.

> **연습 2:** 이 자료를 덮고 루프를 기억만으로 써 보세요. `npm run exercise 2`로 시험합니다. 오늘 시간을 가장 잘 쓰는 방법입니다.

---

## 레슨 06: 안전장치

**목표:** 에이전트가 파일을 바꾸고 명령을 실행하지만, 통제권은 여러분에게 있습니다.

**먼저 문제를 봅시다.** 레슨 05의 에이전트를 실행하고 이렇게 시켜 보세요.

> ../.env 파일을 읽어 줘

API 키가 그대로 출력됩니다. 경로가 작업 폴더를 벗어났는데 아무도 막지 않았습니다. 이 요청을 여러분이 아니라 에이전트가 읽던 웹 페이지의 글이 했다고 상상해 보세요. 이것을 **프롬프트 인젝션**이라고 합니다. 모델은 여러분의 지시와 읽는 자료 속에 숨은 지시를 확실하게 구별하지 못합니다.

그러므로 안전을 모델의 착한 마음에 맡기면 안 됩니다. 안전장치는 우리 코드에 있어야 합니다.

1. **울타리:** 파일 도구는 작업 폴더 안에서만 동작합니다.
2. **질문:** 무언가를 바꾸는 일은 먼저 사람에게 묻습니다.
3. **비밀 숨기기:** 실행하는 명령에 API 키를 넘기지 않습니다.

**코드 작성.** 울타리, `src/agent/safety.ts`:

<!-- code 06 src/agent/safety.ts -->
```ts
// safety.ts: keep file tools inside the workspace.
import path from "node:path";

/** Turn a path from the model into a full path, or refuse if it leaves the workspace. */
export function resolveInside(workspace: string, requested: string): string {
  const root = path.resolve(workspace);
  const full = path.resolve(root, requested);
  const relative = path.relative(root, full); // "../x" or another drive is outside
  if (
    relative === ".." ||
    relative.startsWith(".." + path.sep) ||
    path.isAbsolute(relative)
  ) {
    throw new Error(`"${requested}" is outside the workspace`);
  }
  return full;
}
```
<!-- end -->

명령 실행, `src/agent/shell.ts`입니다. Windows를 위한 요령이 몇 가지 있으니 주석을 읽어 보세요. 한글 Windows에서 글자가 깨지지 않게 하는 부분도 있습니다.

<!-- code 06 src/agent/shell.ts -->
```ts
// shell.ts: run one command line and collect its output.
import { spawn, type ChildProcess } from "node:child_process";

const TIMEOUT = 60_000; // milliseconds
const windows = process.platform === "win32";

export function runShell(command: string, folder: string): Promise<string> {
  return new Promise((resolve) => {
    // The command gets our environment, except the API key.
    const { KIMI_API_KEY: _secret, ...env } = process.env;
    const child = spawn(command, {
      cwd: folder,
      env,
      shell: true, // cmd.exe on Windows, sh elsewhere
      windowsHide: true,
      detached: !windows,
      stdio: ["ignore", "pipe", "pipe"],
    });

    const output: Buffer[] = [];
    child.stdout.on("data", (piece) => output.push(piece));
    child.stderr.on("data", (piece) => output.push(piece));

    let note = "";
    const timer = setTimeout(() => {
      note = "\n(stopped: the command took too long)";
      killTree(child);
    }, TIMEOUT);

    child.on("error", (err) => resolve(`Error: ${err.message}`));
    child.on("close", (code) => {
      clearTimeout(timer);
      resolve(`exit code ${code}\n${decode(Buffer.concat(output))}${note}`);
    });
  });
}

/**
 * Most programs print UTF-8, but on Korean Windows cmd.exe and Python print EUC-KR.
 * Decide line by line, because one command can run both kinds.
 */
function decode(bytes: Buffer): string {
  const lines = bytes.toString("latin1").split("\n"); // latin1 keeps every byte as it is
  return lines
    .map((line) => {
      const raw = Buffer.from(line, "latin1");
      try {
        return new TextDecoder("utf-8", { fatal: true }).decode(raw);
      } catch {
        return new TextDecoder("euc-kr").decode(raw);
      }
    })
    .join("\n");
}

/** A shell starts other programs. Stop those too, not only the shell. */
function killTree(child: ChildProcess): void {
  if (!child.pid) return;
  if (windows) {
    spawn("taskkill", ["/pid", String(child.pid), "/T", "/F"]).on("error", () =>
      child.kill(),
    );
  } else {
    process.kill(-child.pid, "SIGKILL");
  }
}
```
<!-- end -->

`src/agent/tools.ts`가 이 둘을 사용하고, 새 도구 두 개가 생깁니다.

<!-- diff 06 src/agent/tools.ts -->
```diff
 // tools.ts: what the agent can do. Each tool has two halves: a description that the
 // model reads, and a function that our code runs.
-import { readdir, readFile } from "node:fs/promises";
+import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
 import path from "node:path";
+import { resolveInside } from "./safety";
+import { runShell } from "./shell";

 export type ToolArgs = Record<string, unknown>;
@@
   description: string;
   parameters: object; // JSON Schema
+  needsApproval?: boolean; // ask the user before running it
   run: (args: ToolArgs, context: ToolContext) => Promise<string>;
 }
@@
   },
   async run(args, { workspace }) {
-    const folder = path.resolve(workspace, textArg(args, "path"));
+    const folder = resolveInside(workspace, textArg(args, "path"));
     const entries = await readdir(folder, { withFileTypes: true });
     const names = entries.map((e) => (e.isDirectory() ? `${e.name}/` : e.name));
@@
   },
   async run(args, { workspace }) {
-    return readFile(path.resolve(workspace, textArg(args, "path")), "utf8");
+    return readFile(resolveInside(workspace, textArg(args, "path")), "utf8");
   },
 };

-export const workspaceTools: Tool[] = [listFiles, readTextFile];
+const writeTextFile: Tool = {
+  name: "write_file",
+  description:
+    "Create a text file in the workspace, or replace all of its content.",
+  parameters: {
+    type: "object",
+    properties: {
+      path: { type: "string" },
+      content: { type: "string", description: "The complete new content" },
+    },
+    required: ["path", "content"],
+  },
+  needsApproval: true,
+  async run(args, { workspace }) {
+    const file = resolveInside(workspace, textArg(args, "path"));
+    const content = textArg(args, "content");
+    await mkdir(path.dirname(file), { recursive: true });
+    await writeFile(file, content);
+    return `Wrote ${content.length} characters to ${args.path}`;
+  },
+};
+
+const runCommand: Tool = {
+  name: "run_command",
+  description: `Run a command in the workspace folder and return its output. The system is ${
+    process.platform === "win32" ? "Windows (cmd.exe)" : process.platform
+  }.`,
+  parameters: {
+    type: "object",
+    properties: { command: { type: "string" } },
+    required: ["command"],
+  },
+  needsApproval: true,
+  run: (args, { workspace }) => runShell(textArg(args, "command"), workspace),
+};
+
+export const workspaceTools: Tool[] = [
+  listFiles,
+  readTextFile,
+  writeTextFile,
+  runCommand,
+];

 /** The shape the API expects in the "tools" field of a request. */
```
<!-- end -->

이런 도구를 실행하기 전에 루프가 물어봅니다. `src/agent/loop.ts`:

<!-- diff 06 src/agent/loop.ts -->
```diff
   | { type: "notice"; text: string };

+/** A question for the user: may this tool run? */
+export interface ApprovalRequest {
+  id: string;
+  name: string;
+  args: ToolArgs;
+}
+
 export interface RunOptions {
   config: Config;
@@
   tools: Tool[];
   emit: (event: AgentEvent) => void;
+  approve: (request: ApprovalRequest) => Promise<boolean>;
   maxSteps?: number;
 }
@@

 async function runCall(call: ToolCall, options: RunOptions): Promise<string> {
-  const { config, tools, emit } = options;
+  const { config, tools, emit, approve } = options;
   const { name, arguments: json } = call.function;

@@

   emit({ type: "tool_start", id: call.id, name, args });
-  const result = badJson
-    ? "Error: the arguments were not valid JSON. Try again."
-    : await runTool(tools, name, args, config);
+  const needsApproval = tools.find((t) => t.name === name)?.needsApproval;
+  let result: string;
+  if (badJson) {
+    result = "Error: the arguments were not valid JSON. Try again.";
+  } else if (needsApproval && !(await approve({ id: call.id, name, args }))) {
+    result = "The user denied this action. Do not repeat it. Ask what to do.";
+  } else {
+    result = await runTool(tools, name, args, config);
+  }
   emit({ type: "tool_end", id: call.id, result });
   return result;
```
<!-- end -->

터미널은 여러분에게 묻습니다. `src/cli.ts`:

<!-- diff 06 src/cli.ts -->
```diff
 import { loadConfig } from "./agent/config";
 import type { Message } from "./agent/llm";
-import { runAgent, type AgentEvent } from "./agent/loop";
+import { runAgent, type AgentEvent, type ApprovalRequest } from "./agent/loop";
 import { workspaceTools } from "./agent/tools";
 import {
@@
 }

+async function approve({ name }: ApprovalRequest): Promise<boolean> {
+  const answer = await ask(`Allow ${name}? [y/N] `);
+  return answer?.toLowerCase() === "y"; // anything else means no
+}
+
 console.log("Mini Hermes. /history shows what is sent, /exit quits.");

@@
       tools: workspaceTools,
       emit: show,
+      approve,
     });
   } catch (err) {
```
<!-- end -->

**실행해 보기.**

1. `../.env 파일을 읽어 줘`는 이제 거절됩니다.
2. `report.js의 버그를 고치고 실행해서 확인해 줘.` `y`를 누르기 전에 질문을 꼭 읽으세요.
3. 같은 일을 다시 시키고 `n`으로 답해 보세요. 에이전트는 어떻게 하나요?

**체크포인트.** 고친 뒤에 `report.js`는 `Total sales: 676000`을 출력하고, 모든 변경은 여러분이 허락한 것입니다. (cable은 가격이 없어서 계산할 수 없습니다. 에이전트가 다르게 처리했다면 이유를 물어보세요.)

**한계를 분명히 알아 둡시다.** `run_command`는 여러분이 할 수 있는 일이라면 무엇이든 할 수 있습니다. 울타리로는 막지 못하고, 여러분의 "아니요"만이 막을 수 있습니다. 실제 제품은 샌드박스, 즉 컴퓨터 안의 격리된 컴퓨터를 더합니다. 이해하지 못한 질문에는 절대 `y`로 답하지 마세요.

> **연습 3:** `npm run exercise 3`. 파일 전체를 다시 쓰지 않고 한 곳만 고치는 `edit_file` 도구를 만듭니다.

---

## 지금까지 만든 것

약 550줄로 진짜 에이전트를 만들었습니다. 파일을 하나씩 보면서 무슨 일을 하는지 한 문장으로 말해 보세요.

`config.ts` · `sse.ts` · `llm.ts` · `tools.ts` · `safety.ts` · `shell.ts` · `loop.ts` · `cli.ts`

내일은 에이전트에게 기억이 생기고, 새로운 스킬을 배우고, 창으로 이사합니다.
