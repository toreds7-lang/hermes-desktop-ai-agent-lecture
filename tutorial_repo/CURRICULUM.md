# Curriculum

For the instructor. Three days of about six hours, for people who can program in some language but are new to TypeScript, Electron and React.

[한국어](CURRICULUM.ko.md)

After the course, every student can

- explain what an agent is and write the agent loop from memory,
- give a model new tools and describe them so that the model uses them well,
- say where an agent is dangerous and which protections belong in code,
- let an agent search the web, compare sources and use a browser, without giving up control,
- build a desktop app in which the page cannot touch the computer,
- find their way around a real project such as hermes-desktop.

## Schedule

The times are a plan. Classes differ, so each day has one lesson you can shorten.

### Day 1: The agent

| Time          | Lesson                      | The one idea                                         |
| ------------- | --------------------------- | ---------------------------------------------------- |
| 09:00 – 10:00 | Welcome, TypeScript, **01** | An LLM is a web service                              |
| 10:10 – 11:05 | **02** Streaming            | Answers come in pieces, and pieces are not lines     |
| 11:15 – 12:00 | **03** History              | The model remembers nothing                          |
| 13:00 – 14:00 | **04** Tools                | The model asks, your code acts                       |
| 14:10 – 15:15 | **05** The agent loop       | An agent is a model that uses tools in a loop        |
| 15:25 – 16:30 | **06** Safety               | Protection belongs in code, not in the prompt        |
| 16:30 – 16:45 | Questions                   |                                                      |

Late? Let everyone copy `shell.ts` in lesson 06. Never shorten lesson 05.

### Day 2: Memory, skills and a window

| Time          | Lesson                          | The one idea                                             |
| ------------- | ------------------------------- | -------------------------------------------------------- |
| 09:00 – 09:50 | **07** Sessions                 | A conversation is a list, and a list fits in a file      |
| 10:00 – 10:50 | **08** Soul and memory          | What should always be known goes into the system prompt  |
| 11:00 – 12:00 | **09** Skills                   | Show the title always, the book only when needed         |
| 13:00 – 13:50 | **10** Long conversations       | Summarize the old part, and cut only where it is allowed |
| 14:00 – 15:15 | **11** A window                 | Two programs: one with power, one without                |
| 15:25 – 16:30 | **12** The agent in the window  | One question, many events                                |
| 16:30 – 16:45 | Questions, ideas for features   |                                                          |

Late? Explain lesson 10 with the slides and continue with `npm run catchup 10`.

### Day 3: From prototype to product

| Time          | Lesson                              | The one idea                                            |
| ------------- | ----------------------------------- | ------------------------------------------------------- |
| 09:00 – 09:40 | **13** Tool cards                   | Trust needs something to look at                        |
| 09:50 – 10:50 | **14** Allow, Deny, Stop            | A promise waits for the click                           |
| 11:00 – 11:30 | **15** Sidebar and **16** Settings  | Show both with the slides, then `npm run catchup 16`    |
| 11:30 – 12:00 | **17** An agent that calls an agent | It is only one more tool                                |
| 13:00 – 14:10 | **18** Web search and analysis      | Now strangers write what your agent reads               |
| 14:20 – 15:35 | **19** Browser control              | Look, act, look again                                   |
| 15:45 – 16:00 | **20** Installer                    | Only what is on the list goes into the installer        |
| 16:00 – 16:45 | Own feature, two-minute demos       |                                                         |

This day is full. Late? Show lesson 19 on the projector, then let everyone use `npm run catchup 19` and try it. Do not shorten lesson 18: prompt injection is the most important safety topic of the course.

**If you can have a fourth day, take it.** Then day 3 is lessons 13 to 17 at a calm pace, with exercises 7 to 9. Day 4 is lessons 18, 19 and 20 and a whole afternoon for the students' own features.

## How to run a lesson

1. **Show the problem or the goal** (5 minutes). Run the finished lesson with `npm run step 07`.
2. **Explain** with the slides (10 minutes). Press `S` for the speaker notes.
3. **Build** with the handout (30 to 40 minutes).
4. **Checkpoint** (5 minutes). Everyone sees the same result, or uses `npm run catchup`.

Typing helps people learn, but not every line is worth typing. A lesson adds 40 to 290 lines, and the web and browser lessons 340 and 530. This split works well:

| Lesson  | Type it                                          | Copy it, then read it together                  |
| ------- | ------------------------------------------------ | ----------------------------------------------- |
| 01 – 03 | everything except `llm.ts`                       | `llm.ts`                                        |
| 04      | one tool, and `runTool`                          | the rest of `tools.ts`                          |
| 05      | **all of `loop.ts`**, then once more from memory | `cli.ts`                                        |
| 06      | `safety.ts`, the change in `loop.ts`             | `shell.ts`                                      |
| 07 – 09 | `agent.ts`, `memory.ts`, a `SKILL.md`            | `sessions.ts`, `skills.ts`, `cli.ts`            |
| 10      | `findCut`                                        | the rest                                        |
| 11      | `App.tsx`                                        | everything else, and always `styles.css`        |
| 12      | `preload/index.ts`, `main/chat.ts`               | `chat.ts`, `App.tsx`                            |
| 13 – 14 | `ToolCard.tsx`, `main/chat.ts`                   | the other changes                               |
| 15 – 16 | `itemsFromMessages`                              | `Sidebar.tsx`, `settings.ts`, `SettingsDialog.tsx` |
| 17      | `subagent.ts`                                    | the other changes                               |
| 18      | the two tools in `web.ts`, a `SKILL.md`          | `html.ts`, `safety.ts`, the small changes       |
| 19      | `snapshot.ts`, `browser-tools.ts`                | `cdp.ts`, `browser.ts`                          |
| 20      | the own feature                                  | `electron-builder.yml`                          |

Students can copy any finished file from `steps/`.

## Preparation

**Two weeks before**

- [ ] Run `npm install`, `npm run doctor` and `npm run step 20` with the real endpoint. Give the final app two or three tasks, one of them on the web.
- [ ] Find out the exact **model ID**. Moonshot's own API lists `kimi-k3.1-pro`, `kimi-k3` and `kimi-k3.1-pro-highspeed`, not `kimi-k3-pro`. A company or university server may use any name. `npm run doctor` prints the IDs of your server. Put the right one into `.env.example`.
- [ ] Check that the endpoint supports **tool calling** and **streaming**. `npm run doctor` tests both. A self-hosted vLLM or SGLang server needs the tool-call parser and the reasoning parser for Kimi switched on.
- [ ] Ask about **rate limits**. Twenty students send twenty requests at the same moment. Our agent tries again after HTTP 429, but that only helps for short peaks.
- [ ] For lesson 18, create a free key at [tavily.com](https://tavily.com). It allows 1,000 searches a month without a credit card ([Tavily documentation](https://docs.tavily.com/documentation/api-credits)), so one key is usually enough for a class. Without a key, Tavily limits the searches per network address, and a classroom shares one address: in our test even single searches were refused.
- [ ] Create one key per student, or one for the class with a spending limit. Set `KIMI_REASONING_EFFORT=low` in `.env.example` to save time and money.

**One week before**

- [ ] Send the students [Day 0](handouts/en/day0-setup.md) and ask for a screenshot of "Everything works".
- [ ] `npm install` downloads Electron from GitHub, about 120 MB per person. If your network blocks that, set the `ELECTRON_MIRROR` environment variable or share a finished copy of the folder.

- [ ] Lesson 19 needs Chrome or Edge on every computer. Every Windows computer has Edge. `npm run doctor` says which one it found.

**In the room**

- [ ] If the network or the endpoint fails, everyone starts `npm run mock` in a second terminal. Every lesson runs with it. The mock reacts to simple words, so skills and summaries are less impressive.
- [ ] Never show a real key on the projector. Lesson 06 prints `.env` on purpose: use the mock there.
- [ ] Press `T` in the slides for the light theme. It reads better on a projector.

## What is special about Kimi K3

Three things differ from most tutorials on the internet. Students who copy code from there will meet them.

1. **The thinking goes back.** Every assistant message must be sent back with its `reasoning_content` and `tool_calls`. Without it nothing crashes, but the answers get worse. ([Kimi documentation](https://platform.kimi.ai/docs/guide/use-thinking-models))
2. **No `temperature`.** K3 uses fixed values, so we do not send any.
3. **`reasoning_effort`** can be `low`, `high` or `max`. The default is `max`, which is slow for a classroom. ([Kimi documentation](https://platform.kimi.ai/docs/guide/use-reasoning-effort))

## Common problems

| What you see                                      | Reason and solution                                                                     |
| ------------------------------------------------- | --------------------------------------------------------------------------------------- |
| HTTP 401                                          | Wrong key in `.env`, or a space or quote too many                                       |
| HTTP 404                                          | `/v1` is missing in the address, or the model ID is wrong                               |
| HTTP 400 about a `tool_call_id`                   | A tool call has no result. Compare `loop.ts` with the handout.                          |
| HTTP 429                                          | Too many requests. Wait a moment, or use the mock.                                      |
| "Running scripts is disabled on this system"      | `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`                                   |
| An empty window                                   | A wrong file name or an import error. Press `Ctrl+Shift+I` and read the console.        |
| `window.agent` is undefined                       | The preload script was not built or the app was not restarted                           |
| A change in `main/` has no effect                 | Only the page updates itself. Stop with `Ctrl+C` and start again.                       |
| "Too many searches" in lesson 18                  | `TAVILY_API_KEY` is missing or used up. The practice websites need no key.               |
| "... is in a private network" in the practice shop | `PRACTICE_SITE` is missing in `.env`                                                    |
| "The browser did not start"                       | Put the path of Chrome or Edge in `BROWSER_PATH`. Some companies forbid remote debugging. |
| The Electron download failed                      | `node tools/get-electron.mjs` tries again and prints the reason                         |

## Ways to check what they learned

- **The loop from memory:** `npm run exercise 2`. If you grade only one thing, take this.
- **Explain it:** "Why does the program send the whole conversation every time?", "What happens if a web page contains instructions?"
- **Extend it:** a new tool with a description, an error case and one sentence about its risks.
- **The own feature:** does it work, is it safe, and what was difficult?

## Other formats

- **Two days:** lessons 01 to 06 and 07, 08, 11, 12, 14. Use `catchup` to jump over the rest, and show lessons 18 and 19 on the projector.
- **Four days:** the best choice if you have the time, see the note under day 3.
- **Five days:** the same lessons, all eleven exercises in class, and a full day for the students' own features.
- **Without a GUI:** lessons 01 to 10 work in the terminal alone, and so do lessons 17 to 19 (`npm run step 19 -- --cli`).
