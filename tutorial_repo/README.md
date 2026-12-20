# Build your own AI agent

A three-day course. You start with one HTTP request to Kimi K3 and end with your own desktop app: an agent that reads and writes files, runs commands, asks for permission, remembers you, learns skills, searches the web and controls a browser. No agent framework, about 2,800 lines of TypeScript, and you write them yourself.

[한국어](README.ko.md)

![The finished app](handouts/images/final.png)

## Start

You need [Node.js](https://nodejs.org) 22.12 or newer.

```powershell
npm install
Copy-Item .env.example .env     # then fill in the three values
npm run doctor                  # checks everything and says what to fix
npm run step 20                 # the finished app
```

No API key yet? `npm run mock` starts a small pretend model. It prints the values for `.env`. It also contains a few invented websites for the web lessons.

The complete setup is in [Day 0](handouts/en/day0-setup.md).

## The course

| Day | Handout                                                 | Slides                                  | Lessons                                                              |
| --- | ------------------------------------------------------- | --------------------------------------- | -------------------------------------------------------------------- |
| 1   | [The agent](handouts/en/day1.md)                        | [open](slides/en/day1.html) in a browser | request, streaming, history, tools, agent loop, safety               |
| 2   | [Memory, skills and a window](handouts/en/day2.md)      | [open](slides/en/day2.html)             | sessions, memory, skills, long conversations, Electron, IPC          |
| 3   | [From prototype to product](handouts/en/day3.md)        | [open](slides/en/day3.html)             | tool cards, approvals, sidebar, settings, helper agents, web search, browser control, installer |

Teaching it? Read [CURRICULUM.md](CURRICULUM.md): schedule, preparation and advice for every lesson.

## Folders

| Folder       | Content                                                                    |
| ------------ | -------------------------------------------------------------------------- |
| `my-agent/`  | Your agent. You write here.                                                |
| `steps/`     | The finished code of all 20 lessons. Each one runs on its own.             |
| `handouts/`  | What to write and why, in English and Korean                               |
| `slides/`    | One deck per day with speaker notes. Start with `slides/index.html`.       |
| `exercises/` | Eleven [extra tasks](exercises/README.md) with tests                         |
| `solutions/` | Their solutions                                                            |
| `workspace/` | The practice folder in which the agent works                               |
| `tools/`     | The programs behind the commands below                                     |

## Commands

| Command              | What it does                                                         |
| -------------------- | -------------------------------------------------------------------- |
| `npm run my`         | Runs your agent. Add `-- --cli` for the terminal version.            |
| `npm run step 05`    | Runs the finished lesson 05                                          |
| `npm run catchup 05` | Puts lesson 05 into `my-agent/`. Your own code is kept as a backup.  |
| `npm run exercise 2` | Tests your solution of exercise 2                                    |
| `npm run package`    | Builds an installer from your agent (from lesson 20 on)              |
| `npm run doctor`     | Checks Node.js, `.env`, the connection to Kimi, the search and the browser |
| `npm run mock`       | Starts the pretend model and the practice websites                   |

For the people who maintain the course: the code in the handouts and slides is copied from `steps/` or checked against it. After a change, run `npm run docs` and then `npm run check`.

## Good to know

The agent runs real commands on your computer. It asks first, so read the question before you allow it. On the web it reads what strangers wrote, and its browser can press real buttons: do not let it log in to important accounts. It is made for learning. For daily work use [Hermes Agent](https://github.com/NousResearch/hermes-agent), which has the same ideas and many more protections.
