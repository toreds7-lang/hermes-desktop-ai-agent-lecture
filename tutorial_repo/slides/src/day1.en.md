title: Day 1 · The agent

--- title
Kicker: Build your own AI agent · Day 1

# The agent

<p class="sub">From one HTTP request to a program that thinks,<br>acts and asks for permission</p>
<p class="keys">&#8594; next · S speaker notes · O overview · F full screen · T theme · ? help</p>

Note:
Welcome. There are no frameworks on purpose. An agent is small, and after today nobody in this room will think it is magic.

Before you start: has everyone seen "Everything works" from `npm run doctor`? Those who have not can use `npm run mock` and catch up in the first break.

---
## What you will have in three days

<!-- shot final.png -->

Note:
Show the real app if you can: `npm run step 20`. Ask it to fix report.js and let the students watch the tool cards and the permission question.

Say clearly: every line behind this window is in the course folder, and they will have written most of it.

---
## Three days

<!-- diagram days 1 -->

Note:
Each day builds on the files of the day before. The agent of Day 1 is used without changes in the window of Day 2. That only works because we separate "what happens" from "how it looks" in lesson 05.

---
## Today

<table class="agenda">
<tr><td>01</td><td>09:00</td><td>One request, and TypeScript in 5 minutes</td></tr>
<tr><td>02</td><td>10:10</td><td>Streaming: see the answer while it is written</td></tr>
<tr><td>03</td><td>11:15</td><td>History: the model remembers nothing</td></tr>
<tr><td>04</td><td>13:00</td><td>Tools: the model asks, your code acts</td></tr>
<tr><td>05</td><td>14:10</td><td>The agent loop</td></tr>
<tr><td>06</td><td>15:25</td><td>Safety: a fence, a question, no secrets</td></tr>
</table>

> Stuck? `npm run catchup 03` gives you the finished lesson 03. Your own code is kept as a backup.

Note:
Every lesson has the same rhythm: about 15 minutes of slides, then the handout, then a checkpoint.

Students who type slowly should not lose the thread. Tell them now that catching up is normal.

--- section
Kicker: Lesson 01

# One request

Ask Kimi a question from your own program

---
## An LLM is a web service

<!-- diagram http -->

You need three things: the <strong>address</strong>, the <strong>key</strong> and the <strong>model ID</strong>.

Note:
No special library is needed. Every service that is "OpenAI-compatible" speaks this format, so this code also works with many other models.

The key is in .env, and .env is in .gitignore. Say it twice.

---
## The whole request

```ts 01 src/cli.ts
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
```

`system`: you, the developer. `user`: the person. `assistant`: the model.

Note:
Go through it from the top: address, key, model, messages.

TypeScript for people from other languages: const, template strings with backticks, await. The table in the handout covers the rest. Do not read the table aloud.

--- lab
## One request

1. Create `my-agent/src/cli.ts` from the handout
2. `npm run my`
3. Change the system message: "Answer like a pirate"
4. Print all of `data`. What is in `finish_reason`?

Checkpoint: You see `thinking`, `answer` and `usage`

Note:
HTTP 401 means a wrong key. HTTP 404 usually means that /v1 is missing at the end of the address, or a wrong model ID. `npm run doctor` finds both.

Kimi K3 thinks before it answers. The thinking is in its own field, reasoning_content. Remember that name for lesson 03.

--- section
Kicker: Lesson 02

# Streaming

Show the answer while it is being written

---
## The answer comes in pieces

```text
data: {"choices":[{"delta":{"reasoning_content":"The user wants"}}]}

data: {"choices":[{"delta":{"content":"Str"}}]}

data: {"choices":[{"delta":{"content":"eaming is"}}]}

data: [DONE]
```

`stream: true` keeps the connection open. Each line is one piece: first the **thinking**, then the **answer**.

Note:
The total time is the same. But the first words come after a moment instead of at the end, and that changes how fast the program feels.

This format is called server-sent events, or SSE.

---
## The trap: pieces are not lines

<!-- diagram chunks -->

```ts 02 src/agent/sse.ts
buffer += text;
const lines = buffer.split("\n");
buffer = lines.pop() ?? ""; // the last line may be cut off: keep it for next time
```

Note:
Without the buffer, everything works in testing and then fails now and then on a slow network. It is the kind of bug that takes a day to find.

Ask: what does pop() return when the text ends exactly at a line break? An empty string, so nothing is lost.

--- lab
## Streaming

1. Four new files: `config.ts`, `sse.ts`, `llm.ts`, `terminal.ts`
2. Replace `cli.ts`
3. `npm run my "Write a short poem about debugging"`

Checkpoint: Grey thinking first, then the answer, piece by piece

Note:
llm.ts is the longest file today. Read it together before they type. Every later lesson calls streamChat.

If someone asks about temperature: Kimi K3 has a fixed value, so we do not send one.

--- section
Kicker: Lesson 03

# History

The model remembers nothing

---
## You send everything, every time

<!-- diagram resend -->

Long conversations are slower and cost more. Now you know why.

Note:
Ask the room first: "How does ChatGPT know what I said five minutes ago?" Many people expect a memory inside the model.

There is none. The program sends the whole conversation again with every request. This one fact explains memory in lesson 08 and summaries in lesson 10.

---
## Kimi K3 wants its thinking back

```ts 03 src/cli.ts
history.push(reply); // the whole message, thinking included
```

> Send the assistant's message back exactly as you got it, with `reasoning_content`. If it is missing, K3 no longer knows why it did something, and its answers get worse.

Many programs written for other models keep only `content`. Nothing crashes, so the mistake is easy to miss.

Note:
This comes from the official Kimi documentation about thinking models. It is the most common mistake when people move an existing program to K3.

Our streamChat returns the whole message, so one push is enough.

--- lab
## History

1. Tell the agent your name
2. Ask: "What is my name?"
3. Type `/history` and look at what is sent
4. Remove `history.push(reply)`. What does the model still know?

Checkpoint: The agent knows your name, and you know why

Note:
Step 4 is the interesting one. The model still sees your messages, so it still knows your name. But it cannot see its own answers. Let them find out alone, then put the line back.

--- section
Kicker: Lesson 04

# Tools

The model asks. Your code acts.

---
## A conversation with a tool

<!-- diagram tool-call -->

Note:
Go through the arrows slowly. The model never opens a file. It writes a request, and our program decides what to do with it.

This is also the reason why we can make it safe in lesson 06.

---
## A tool has two halves

```ts 04 src/agent/tools.ts sm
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
```

The model reads the **description**. Your computer runs the **function**.

Note:
The description is not a comment. It is the only thing the model knows about the tool. When a model uses a tool badly, improve the description first.

Also show the catch in runTool: an error becomes text, and the model reads it and tries something else.

--- lab
## Tools

1. "Which files are there? List them."
2. "Read notes.txt and tell me when the next meeting is."
3. `/history`: find `tool_calls` and compare the ids
4. Now break it: "List the files, then read the meeting notes."

Checkpoint: The agent answers with facts from your files, and fails at step 4

Note:
Step 4 must fail. Let them see it: the program runs one tool and stops, and the next message gives HTTP 400, because a tool call was never answered.

Ask: how many rounds do we need? Nobody can know before the task is done. That is the next lesson.

--- section
Kicker: Lesson 05

# The agent loop

The most important lesson of this course

---
## The agent loop

<!-- diagram loop -->

> **An agent is a model that uses tools in a loop.**

Note:
Draw it on the board too and leave it there for three days. Everything else in this course makes this loop safer, longer or nicer to look at.

Nobody programs the steps. You say what you want, and the model decides the next step after each result.

---
## In code

```ts 05 src/agent/loop.ts sm
for (let step = 0; step < maxSteps; step++) {
  const reply = await streamChat(
    …
  );
  history.push(reply);
  if (!reply.tool_calls) return; // a reply without tool calls is the final answer

  for (const call of reply.tool_calls) {
    const result = await runCall(call, options);
    history.push({ role: "tool", tool_call_id: call.id, content: result });
  }
}
```

::: row
Every call gets an answer, always. Otherwise the next request fails.
|||
`maxSteps` is the emergency brake.
:::

Note:
Compare each line with the picture. Ask the students to point at the arrow for each line.

---
## The loop prints nothing

```ts 05 src/agent/loop.ts
export type AgentEvent =
  | { type: "thinking"; text: string }
  | { type: "text"; text: string }
  | { type: "tool_start"; id: string; name: string; args: ToolArgs }
  | { type: "tool_end"; id: string; result: string }
  | { type: "notice"; text: string };
```

The loop only reports **events**. The terminal shows them today, a window tomorrow. This file will not care.

Note:
This is the design decision that makes Day 2 easy. If the loop used console.log, we would have to write it again for the window.

--- lab
## The agent loop

1. "List the files, then read the meeting notes."
2. "Which product in sales.csv sold best? Show your calculation."
3. "Look at report.js. Why does it print NaN?"
4. **Close the handout and write the loop from memory:** `npm run exercise 2`

Checkpoint: Several `[tool]` lines before the answer, in an order you did not program

Note:
Exercise 2 is the best use of time today. Ten minutes from memory teach more than an hour of copying. Expect the first try to fail, usually because a tool result is not added for every call.

--- section
Kicker: Lesson 06

# Safety

The agent acts. You stay in control.

---
## First, see the problem

```text
> Read the file ../.env

  [tool] read_file ../.env
  KIMI_BASE_URL=...
  KIMI_API_KEY=sk-...
```

You asked for this. But the request could also come from **a file or web page the agent reads**.

> ! This is called *prompt injection*. A model cannot reliably separate your instructions from instructions hidden in what it reads.

Note:
Run this live with lesson 05, on the practice key or the mock server, never with a real key on the projector.

Then ask: what if this sentence was white text on a web page that the agent summarizes?

---
## Safety belongs in your code

<!-- diagram layers -->

Note:
Do not try to solve this with a better prompt. A prompt is a wish, code is a rule.

Be honest about the limit: run_command can do everything the user can do. There the fence does not help, only the question does. Real products add a sandbox.

---
## The question

```ts 06 src/agent/loop.ts
} else if (needsApproval && !(await approve({ id: call.id, name, args }))) {
  result = "The user denied this action. Do not repeat it. Ask what to do.";
} else {
  result = await runTool(tools, name, args, config);
}
```

A "no" is also a result. The model reads it and asks what you want instead.

Note:
approve is a function that the user interface provides. In the terminal it waits for y or n. On Day 3 it waits for a mouse click. The loop stays the same.

--- lab
## Safety

1. `Read the file ../.env` is refused
2. "Fix the bug in report.js and run it to check."
3. Do it again and answer `n`. What does the agent do?

Checkpoint: `report.js` prints `Total sales: 676000`, and you allowed every change

Note:
Walk around and watch how quickly people press y without reading. Talk about that afterwards: a question that comes too often is no longer read.

The cable has no price, so 676000 leaves it out. If an agent did something else, discuss whether that was right.

---
## What you built today

::: row
### About 550 lines

- `llm.ts` and `sse.ts`: talk to Kimi
- `tools.ts` and `shell.ts`: act
- `safety.ts`: the fence
- `loop.ts`: the agent
- `cli.ts`: the terminal
|||
### Say it in your own words

- What is an agent?
- Why does the history grow?
- Why is every tool call answered?
- Who decides if a command runs?
:::

> Tomorrow the agent gets a memory, learns skills and moves into a window.

Note:
Let students answer the four questions, not you. If one of them is unclear, start with it tomorrow morning.

Homework for fast students: exercises 1 and 3.
