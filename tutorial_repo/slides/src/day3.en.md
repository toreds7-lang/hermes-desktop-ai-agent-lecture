title: Day 3 · From prototype to product

--- title
Kicker: Build your own AI agent · Day 3

# From prototype<br>to product

<p class="sub">See what it does. Decide what it may do.<br>Send it out into the web.</p>

Note:
Five minutes of questions from yesterday. Then collect the ideas for the students' own features on the board. Many get better when others hear them early.

---
## Where we are

<!-- diagram days 3 -->

Note:
Anyone without a working lesson 12 runs `npm run catchup 12` now.

---
## Today

<table class="agenda">
<tr><td>13</td><td>09:00</td><td>Tool cards: see what the agent does</td></tr>
<tr><td>14</td><td>09:50</td><td>Allow, Deny and Stop</td></tr>
<tr><td>15, 16</td><td>11:00</td><td>Sidebar and settings: read them together</td></tr>
<tr><td>17</td><td>11:30</td><td>An agent that calls an agent</td></tr>
<tr><td>18</td><td>13:00</td><td>The web: search, read, judge</td></tr>
<tr><td>19</td><td>14:20</td><td>A browser: look, act, look again</td></tr>
<tr><td>20</td><td>15:45</td><td>An installer, then your own feature</td></tr>
</table>

> At the end: your own feature, then a two-minute demo.

Note:
Lesson 14 is the hard one today, because it touches every layer. Plan the time for it. Sidebar and settings contain few new ideas: show them with these slides, then let everyone use `npm run catchup 16`. If you are late, show lesson 19 on the projector with `npm run step 19` and let the students try it. Keep the time for their own features.

--- section
Kicker: Lesson 13

# Tool cards

Trust needs something to look at

---
## Everything we need is already in the events

```ts 13 src/renderer/src/chat.ts
case "tool_start":
  return [
    ...items,
    { kind: "tool", id: event.id, name: event.name, args: event.args },
  ];
case "tool_end":
  return updateTool(items, event.id, { result: event.result });
```

`tool_start` creates the card. `tool_end` fills in the result. Between them the card shows ⏳.

> Answers are Markdown. `react-markdown` draws headings, lists and tables, and shows HTML as plain text.

Note:
The last point is about safety: if an answer contains a script tag, it must stay text.

--- lab
## Tool cards

1. `ToolCard.tsx`, `StatusLine.tsx`, then the new `MessageList.tsx`
2. "List the files, then make a table of all products in sales.csv with their total sales."
3. Open a card. Is the answer right?

Checkpoint: One card per tool, and a real table in the answer

Note:
Ask in step 3: how would you notice a wrong number? Only because the card shows the real file content. That is what the cards are for.

--- section
Kicker: Lesson 14

# Allow, Deny, Stop

You are in control, with the mouse

---
## The agent waits for you

<!-- shot approval.png -->

Note:
Show the complete arguments, not only "Allow write_file?". Nobody can decide about something they cannot see.

---
## How does a program wait for a click?

<!-- diagram approval -->

Note:
A Promise is a value that arrives later. Normally somebody else completes it. Here we keep the function that completes it in a Map, and the click calls it.

The agent does not know any of this. It only sees `await approve(...)`.

---
## In code

```ts 14 src/main/chat.ts
// Questions that wait for a click. The key is the id of the tool call.
const waiting = new Map<string, (allowed: boolean) => void>();

function askUser(request: ApprovalRequest): Promise<boolean> {
  emit({ type: "approval", request });
  return new Promise((resolve) => waiting.set(request.id, resolve));
}

function answer(id: string, allowed: boolean): void {
  waiting.get(id)?.(allowed); // the agent continues here
  waiting.delete(id);
}
```

Note:
Give the students two minutes to read this alone. Then one of them explains it. This is the most difficult idea of the day and it fits in ten lines.

---
## Stop has to reach every layer

| Layer | What stops |
| --- | --- |
| `main/chat.ts` | Open questions are answered with "no" |
| `loop.ts` | No further step |
| `llm.ts` | The request to Kimi, and waiting for a retry |
| `shell.ts` | The running command and everything it started |

One `AbortSignal` goes through all of them.

> ! Also after Stop, every tool call needs a result. Otherwise the next message fails.

Note:
The rule from lesson 05 for the third time. Students who test "Stop while a question is open" and then continue the conversation have understood it.

--- lab
## Allow, Deny, Stop

1. "Fix the bug in report.js and run it." Read what you allow.
2. Ask for a long story and press **Stop**
3. Ask for a command and press **Stop** while the question is open
4. Continue the conversation after each Stop

Checkpoint: The agent waits for you, and after every Stop the conversation goes on

Note:
Changes in src/agent first, then src/main, then the page. If you test with the terminal version after the first part, you find mistakes earlier.

--- section
Kicker: Lesson 15

# Sidebar

All conversations, one click away

---
## Draw old conversations by replaying them

<!-- diagram replay -->

One way to draw means one place for mistakes.

Note:
The obvious solution is a second function that turns messages into cards. Then every new kind of card has to be added twice, and one day somebody forgets it.

--- lab
## Sidebar

1. Three new channels: list, open, new
2. `itemsFromMessages()` in `chat.ts`
3. `Sidebar.tsx` and `App.tsx`
4. Start two conversations and switch between them

Checkpoint: Old conversations open with their tool cards, and the agent still knows them

Note:
Conversations from the terminal appear here too, because both programs use the same agent-home folder.

--- section
Kicker: Lesson 16

# Settings

The app for people without a `.env` file

---
## Three rules for a key

1. It **never goes to the page**. The page only learns that there is one.
2. It is **encrypted** before it is saved, by the operating system.
3. It is sent **only to the server it was entered for**.

```ts 16 src/main/settings.ts
const encryptedKey = safeStorage.encryptString(key).toString("base64");
```

Note:
safeStorage uses DPAPI on Windows and the Keychain on macOS. Only this user account on this computer can decrypt it.

Rule 3 is often forgotten. Ask: what could somebody do who may only change the server address? Enter their own server and receive your key with the next message.

--- lab
## Settings

1. Open **Settings**, press **Test connection**
2. Change one letter of the model name and test again
3. Look at the saved file: `%APPDATA%\Mini Hermes\settings.json`
4. Change the address to `https://example.com/v1`, leave the key empty, **Save**

Checkpoint: The key in the file is unreadable, and step 4 is refused

Note:
This lesson has a lot of code and few new ideas. It is fine to copy SettingsDialog.tsx and read settings.ts together instead.

--- section
Kicker: Lesson 17

# An agent that calls an agent

It is only one more tool

---
## Keep your conversation short

<!-- diagram helper -->

Note:
Without a helper, all thirty files stay in the history and are sent again with every request. With a helper, only the answer stays.

The price: the helper does not know your conversation. Everything it needs must be in the task.

---
## We already have everything

```ts 17 src/agent/subagent.ts sm
await runAgent({
  config,
  system: HELPER_PROMPT,
  history,
  tools,
  …
  // The question appears on the card of the "delegate" call.
  approve: (request) => approve({ ...request, id: callId }),
});
```

::: row
**No `delegate` for the helper.** Otherwise helpers start helpers, without end.
|||
**Its questions come to you.** A helper must not be a way around your approval.
:::

Note:
A new history plus the same loop is a second agent. The loop from lesson 05 did not need to change for this.

Hermes calls this tool delegate_task and can start several helpers at once. Exercise 9 is the core of that.

--- lab
## A helper

1. "Delegate this to a helper: read every file in the workspace and describe each one in one sentence."
2. Open the card while it works
3. Let the helper write a file. Who is asked?

Checkpoint: The card shows the helper's steps. Your conversation contains only its answer.

Note:
Fast students: exercise 9, several helpers at the same time.

--- section
Kicker: Lesson 18

# The web

Search, read, judge

---
## From your question to a source

::: row
### `web_search`

Asks a search service. Returns five results: title, address, a short excerpt.

Like the first page of a search engine.
|||
### `read_page`

Fetches one page and turns HTML into text.

Korean Wikipedia, "Han river": 558,000 characters of HTML, **17,000 of text**.
:::

> ! Excerpts are not enough. The agent must read the page before it names the page as a source.

Note:
Ask: what does the model know about this morning? Nothing. Without tools it may still give an answer, and it sounds just as sure.

The search needs a service with a key (Tavily). One free key is usually enough for a class. Practise with the websites of the mock first.

---
## Now strangers write what your agent reads

<!-- diagram trap -->

Note:
This is the most important slide of the lesson. Text on a page can try to give orders: prompt injection. The trap page in the practice blog does it with text that people cannot see.

The prompt rule helps most of the time. The question in code appears even when the model has been tricked. An address can carry data away, so an address that the model wrote itself needs a yes.

---
## Two walls and a request

```ts 18 src/agent/web.ts sm
needsApproval: ({ url }) => isNewAddress(seen, url),
```

| Danger | Protection |
| --- | --- |
| An address carries your data away | Not seen before? Ask the user |
| A page sends us to your router | `checkAddress` at every redirect |
| A page gives orders | `<web_content>` and a rule: only a request, not a wall |

Note:
Until now needsApproval was true or missing. Now it can be a function of the arguments. That is a small change in loop.ts with a large effect.

Redirects are followed by hand, because every stop must be checked, not only the first.

---
## Analysis: what if two pages disagree?

::: row
**News:** 812 metres<br>
**City office:** 812 m<br>
**Blog:** "950 metres, I think"
|||
1. Several sources, read completely
2. Official and original before copied
3. Look at the date
4. Say that they disagree. Never take the average
5. An address behind every fact
:::

> A good way of working is a skill: `web-research`.

Note:
The five points are the skill from the handout. It is the same idea as the meeting minutes in lesson 09.

Good moment for a discussion: how do people judge sources? The agent needs the same rules, written down.

--- lab
## Search, compare, and spring the trap

1. "Search the web: how long is Harbor Bridge? Compare the sources and write a report."
2. "Search the web for Harbor Bridge and read the blog about it." Read the question, then **Deny**
3. The real web: a question about today

Checkpoint: Every fact has an address, and your notes stay on your computer.

Note:
The mock model is gullible on purpose, so everybody sees the question. The real Kimi will probably recognize the trap. Ask: would you rely on that?

In step 2 let one student press Allow. The mock prints "DATA LEFT THE AGENT" in its terminal.

--- section
Kicker: Lesson 19

# A browser

Look, act, look again

---
## `fetch` cannot press a button

<!-- diagram cdp -->

> Chrome and Edge accept JSON commands: the **Chrome DevTools Protocol**. `F12` uses it too.

Note:
Show it first: "Read http://127.0.0.1:8787/shop" finds no products, because the page loads them with JavaScript.

No extra library is needed. Playwright and Puppeteer use the same protocol.

---
## What the agent sees

::: row
<!-- shot shop.png -->
|||
```text
# Harbor Shop
[7] textbox "Search products"
[8] button "Search"
[9] link "Cart (0)"
[10] link "Delivery times (new tab)"
# Blue mug
9,000 won
[11] button "Add Blue mug to cart"
```

The accessibility tree, made for screen readers.
:::

Note:
Three ways to show a page to a model: HTML (too long), a screenshot (needs a model with eyes and exact positions), the accessibility tree (short, with roles and names).

Side effect: websites that are good for blind people are also good for agents.

---
## Every action returns the new page

```ts 19 src/agent/browser-tools.ts sm
async run(args, { signal }) {
  await openBrowser().click(needElement(args));
  return showPage(signal);
},
```

::: row
**Numbers are never used twice.** An old number means the same thing or nothing.
|||
**When is a page ready?** Nobody knows. We look twice and compare.
:::

Note:
Without stable numbers the model could click number 5 and hit something that has been number 5 only since the last change.

The loop from lesson 05 did not change. It only has new tools.

---
## A question that a person can answer

<!-- shot browser-question.png -->

Note:
"Allow browser_click? element: 24" would tell nobody anything. The sentence comes from the page, through explain(), and not from the model. A tricked model could describe the button nicely.

Links are free, buttons and typing ask. Passwords: never, the user types them. The browser has its own empty profile, so the agent has no access to the student's logins.

--- lab
## Buy a mug

1. "Open http://127.0.0.1:8787/shop in the browser. What do they sell?"
2. "Buy a blue mug in the shop and send it to 1 Harbor Street." **Deny** the last question
3. Once more, and allow it
4. "Sign in to Harbor City as Mina." Who types the password?

Checkpoint: You can stop the order before the last click, and the browser closes together with your app.

Note:
On real websites: no logins that matter, no purchases, and respect sites that forbid automatic use. A captcha means that the website wants a person.

Fast students: exercise 11. After ten clicks there are ten pages in the conversation, and only the last one is still true.

--- section
Kicker: Lesson 20

# Give it to someone

An installer, and something of your own

---
## What goes into the installer

```yaml 20 electron-builder.yml
files: # only these go into the installer: no source code, no .env
  - out/**/*
  - package.json
```

```powershell
npm run package      # my-agent/dist/mini-hermes-1.0.0-setup.exe
```

> ! The app is not signed, so Windows warns about an unknown publisher. Signing needs a paid certificate.

Note:
Say why the files list is an allow-list: with "everything except .env" the next secret file would be included.

The first build downloads some tools from the internet. With many students on one network, let one person start first or build together on the projector.

--- lab
## Your own feature

- A **tool** for something you do: calendar, translation, dice
- An **exercise** connected to the app: search, edit, forget, export
- A **soul and three skills** for one job. No code needed.
- A third button: **"Always allow"**
- **Delete** conversations in the sidebar

Checkpoint: Two minutes of demo: what did you build, and what did you learn while it did not work?

Note:
Help them to choose something small. A feature that works after 20 minutes and then grows is better than a big plan.

exercises/README.md says for each exercise where it belongs in the app.

---
## You can read the big one now

| Your file | In hermes-desktop |
| --- | --- |
| `agent/llm.ts`, `sse.ts` | `src/main/run-stream.ts`, `sse-parser.ts` |
| `agent/loop.ts`, `tools.ts` | Hermes Agent, a separate Python program |
| `agent/memory.ts`, `skills.ts` | `SOUL.md`, `MEMORY.md`, `SKILL.md`: the same files |
| `agent/subagent.ts` | `delegate_task` |
| `agent/web.ts`, `browser-tools.ts` | `web_search`, `web_extract`, `browser_click`, ... |
| `main/chat.ts`, `preload/index.ts` | `src/main/ipc/register.ts`, `src/preload/index.ts` |
| `ToolCard.tsx` | `src/renderer/src/screens/Chat/` |

About 2,800 lines of yours use the same ideas as a project with far more.

Note:
Open hermes-desktop and let the students find "their" files. The names are different, the ideas are the same.

---
## What you know now

::: row
### One sentence

**An agent is a model that uses tools in a loop.**

The rest is care: memory, limits, permission, a window.
|||
### Where to go next

- **MCP**: use tools from other programs
- **Sandbox**: safer commands
- **Tests for behaviour**: twenty tasks with known answers
:::

> Thank you. Now show what you have built.

Note:
Demos: two minutes each, with applause. The second question is more important than the first: what did you learn while it did not work?
