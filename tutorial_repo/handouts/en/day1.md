# Day 1: The agent

Today you build an AI agent that runs in the terminal, without any framework. It starts as one HTTP request. At the end of the day it reads and writes files, runs commands, and asks you first.

| Lesson | You add                        | You can see it when                                  |
| ------ | ------------------------------ | ---------------------------------------------------- |
| 01     | One request to Kimi K3         | The model answers one question                       |
| 02     | Streaming                      | The answer appears word by word                      |
| 03     | History                        | The model remembers your name                        |
| 04     | Tools                          | The model looks into your folder                     |
| 05     | The agent loop                 | It solves a task that needs several steps            |
| 06     | Safety                         | It asks before it changes something                  |

**How to work with this handout.** Write the code in `my-agent/`. New files are shown completely. Changed files are shown as a difference: type the lines with `+`, delete the lines with `-`, and use the other lines to find the place. `@@` means that some lines are left out. If you get stuck, `npm run catchup 03` gives you the finished lesson 03.

## TypeScript in five minutes

TypeScript is JavaScript with types. The types help your editor find mistakes and disappear when the program runs.

| You see                                  | It means                                                        |
| ---------------------------------------- | --------------------------------------------------------------- |
| `const x = 5`, `let y = 5`               | A name that never changes, and one that can                     |
| `(text: string) => text.length`          | A small function, like a lambda in Python or Java               |
| `interface Message { role: string }`     | The shape of an object                                          |
| `content: string \| null`                | Text or nothing                                                 |
| `name?: string`                          | This field may be missing                                       |
| `a?.b`                                   | `a.b`, but no crash if `a` is missing                           |
| `a ?? b`                                 | `a`, or `b` if `a` is missing                                   |
| `await work()`                           | Wait for something slow, such as the network                    |
| `` `Hello ${name}` ``                    | Text with a value inside                                        |
| `{ ...old, x: 1 }`, `[...old, item]`     | A copy of an object or list with something added                |

---

## Lesson 01: One request

**Goal:** ask Kimi one question from your own program.

**The idea.** A large language model behind an API is an ordinary web service. You send a list of messages, you get a message back. Each message has a `role`:

- `system`: instructions from you, the developer
- `user`: what the person says
- `assistant`: what the model says

**Write it.** Create `my-agent/src/cli.ts`:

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

**Try it.**

```powershell
npm run my
```

**Checkpoint.** You see `thinking`, `answer` and `usage`. Kimi K3 is a reasoning model: before it answers it writes down its thoughts, in a field of its own called `reasoning_content`. `usage` counts **tokens**, the small pieces of text the model reads and writes. You pay for tokens, and a model can only read a limited number at once.

**Experiments**

- Change the system message to "Answer like a pirate" or "한국어로만 대답하세요".
- Print all of `data`. What does `finish_reason` say?

---

## Lesson 02: Streaming

**Goal:** show the answer while the model is still writing it.

**The idea.** With `stream: true` the server does not wait for the complete answer. It keeps the connection open and sends a line for every few letters:

```text
data: {"choices":[{"delta":{"reasoning_content":"The user wants"}}]}
data: {"choices":[{"delta":{"content":"Str"}}]}
data: {"choices":[{"delta":{"content":"eaming is"}}]}
data: [DONE]
```

There is one trap. The network cuts this text into packets wherever it likes, also in the middle of a line. So we keep the unfinished last line until the next packet arrives.

**Write it.** From now on the agent itself lives in `src/agent/`. First the settings, `src/agent/config.ts`:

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

Then the part that cuts the stream into events, `src/agent/sse.ts`:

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

Now the heart of it, `src/agent/llm.ts`. Read it slowly. Every later lesson uses `streamChat`.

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

A few helpers for the terminal, `src/terminal.ts`:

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

And the new `src/cli.ts`. Replace the old content:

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

**Try it.**

```powershell
npm run my
npm run my "Write a haiku about debugging"
```

**Checkpoint.** Grey thoughts appear first, then the answer, piece by piece.

**Why no `temperature`?** Many tutorials set it. Kimi K3 uses fixed values for `temperature` and similar settings, and some servers refuse a request that contains others.

> **In hermes-desktop:** `src/main/sse-parser.ts` and `src/main/run-stream.ts` do this job.

---

## Lesson 03: History

**Goal:** a conversation in which the model remembers what you said.

**The idea.** The model remembers **nothing**. Every request starts from zero. A chat only works because the program sends the whole conversation again, every time:

```text
request 1:  system, user
request 2:  system, user, assistant, user
request 3:  system, user, assistant, user, assistant, user
```

This simple fact explains a lot: why long chats get slower and cost more, and why we need memory (lesson 08) and summaries (lesson 10).

**A rule for Kimi K3.** Send the assistant message back *exactly as you received it*, including `reasoning_content`. Programs written for other models often keep only `content`. With K3 the answers then get worse, because the model no longer sees why it did something. Our `streamChat` returns the complete message, so `history.push(reply)` does it right.

**Write it.** `src/terminal.ts` learns to ask:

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

The new `src/cli.ts`:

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

**Try it.** Run `npm run my`, then type:

1. `My name is Mina.` (use your own name)
2. `What is my name?`
3. `/history`

**Checkpoint.** The model knows your name, and `/history` shows every message that is sent.

**Experiment.** Put `//` in front of `history.push(reply)` and talk a little. What does the model still know, and what not? Then take the `//` away again.

---

## Lesson 04: Tools

**Goal:** the model can look at files on your computer.

**The idea.** A model can only produce text. It cannot open a file. But we can make an agreement:

1. With the request we send a list of **tools**: name, description, and which arguments they need.
2. If a tool would help, the model does not answer with text. It answers with `tool_calls`: "please run `read_file` with `{"path":"notes.txt"}`".
3. **Our program** runs the function.
4. We add the result to the history as a message with the role `tool` and ask the model again.

The model never runs anything. It asks, and your code decides. Remember this for lesson 06.

The description is not a comment. It is the only thing the model knows about your tool. If the model uses a tool wrongly, improve the description first.

**Write it.** The new file `src/agent/tools.ts`:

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

Note the `catch` in `runTool`: an error is not the end. It becomes text, the model reads "no such file" and tries something else.

The agent needs a folder to work in. `src/agent/config.ts`:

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

Tool calls are streamed in pieces too. `src/agent/sse.ts`:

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

`src/agent/llm.ts` puts the pieces together:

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

And `src/cli.ts` does one round by hand:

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

**Try it.**

1. `Which files are there?`
2. `Read notes.txt. When is the next meeting?`
3. `/history`: find the `tool_calls` and the `tool` message, and compare their ids.

**Checkpoint.** The model answers with facts from your files.

**Now break it.** Ask for something that needs two steps, one after the other:

> List the files, then read the one with the meeting notes.

The program asks for one tool and then stops too early. On your next message you get HTTP 400. The model wanted a second tool, we never ran it, and a conversation with an unanswered tool call is not valid. We need more than one round. But how many? Nobody knows before the task is done. That is lesson 05.

> **Exercise 1:** `npm run exercise 1` gives the agent a tool that searches all files.

---

## Lesson 05: The agent loop

**Goal:** the agent works until the task is done.

**The idea.** This is the most important lesson of the course.

```text
            ┌──────────────────────────────┐
            ▼                              │
     ask the model                         │
            │                              │
     does it want tools? ── yes ──► run them, add the results
            │
            no
            ▼
     show the answer
```

**An agent is a model that uses tools in a loop.** Everything else, in this course and in Hermes, makes this loop safer, longer, or nicer to look at.

Nobody programs the steps. You say what you want, the model decides after each result what to do next. `maxSteps` is the emergency brake.

**Write it.** The new file `src/agent/loop.ts`:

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

Look at `emit`. The loop does not print anything. It reports **events**, and somebody else decides how they look. Today that is the terminal. Tomorrow it will be a window, and this file will not change for it.

`src/cli.ts` gets simpler:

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

**Try it.**

1. `List the files, then read the one with the meeting notes.`
2. `Which product in sales.csv sold the most? Show your calculation.`
3. `Look at report.js. Why is the result NaN?`

**Checkpoint.** You see several `[tool]` lines before the answer, and you did not program their order.

**Talk about it.** Ask your neighbour: what happens if the model asks for a tool that does not exist? What if two tools are requested at once? Find the lines in the code.

> **Exercise 2:** close this handout and write the loop from memory. `npm run exercise 2` tests it. This is the best use of your time today.

---

## Lesson 06: Safety

**Goal:** the agent can change files and run commands, and you stay in control.

**First, see the problem.** Start your agent from lesson 05 and ask:

> Read the file ../.env

It prints your API key. The path leaves the workspace, and nothing stops it. Now imagine that the idea did not come from you, but from a text in a web page the agent was reading. This is called **prompt injection**: a model cannot reliably tell your instructions from instructions in the data it reads.

So safety must not depend on the model being good. It belongs in our code:

1. **A fence:** file tools work only inside the workspace.
2. **A question:** whatever changes something asks a person first.
3. **No secrets:** commands do not receive the API key.

**Write it.** The fence, `src/agent/safety.ts`:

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

Running commands, `src/agent/shell.ts`. It has some tricks for Windows; read the comments.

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

`src/agent/tools.ts` uses both and gets two new tools:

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

The loop asks before it runs such a tool, `src/agent/loop.ts`:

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

And the terminal asks you, `src/cli.ts`:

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

**Try it.**

1. `Read the file ../.env` is refused now.
2. `Fix the bug in report.js and run it to check.` Read each question before you answer `y`.
3. Ask for the same again and answer `n`. What does the agent do?

**Checkpoint.** After the repair `report.js` prints `Total sales: 676000`, and you approved every change. (The cable has no price, so it cannot be counted. If your agent solved this differently, ask it why.)

**Be honest about the limits.** `run_command` can do everything you can do. The fence does not hold it, only your "no" does. Real products add a sandbox, a separate computer inside the computer. Never answer `y` to something you do not understand.

> **Exercise 3:** `npm run exercise 3`: an `edit_file` tool that changes one place instead of rewriting the whole file.

---

## What you have now

About 550 lines, and a real agent. Look at your files and say in one sentence what each one does:

`config.ts` · `sse.ts` · `llm.ts` · `tools.ts` · `safety.ts` · `shell.ts` · `loop.ts` · `cli.ts`

Tomorrow it gets a memory, learns new skills, and moves into a window.
