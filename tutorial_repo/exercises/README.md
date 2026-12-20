# Exercises

Eleven small tasks that add something useful to your agent. Each one has tests, so you know at once whether your answer works.

[한국어](README.ko.md)

1. Open the file, for example `exercises/e1-search-tool/search-tool.ts`. The task is in the comments.
2. Run `npm run exercise 1` until all tests are green.
3. Compare with `solutions/`. Other answers can be just as good.

| No. | After lesson | Task                                            | Difficulty |
| --- | ------------ | ----------------------------------------------- | ---------- |
| 1   | 04           | `search_text`: find a word in all files         | ★★         |
| 2   | 05           | **Write the agent loop from memory**            | ★★         |
| 3   | 06           | `edit_file`: change one place in a file         | ★★         |
| 4   | 08           | `forget`: delete something from memory          | ★          |
| 5   | 09           | Skills that react to certain words              | ★★         |
| 6   | 10           | Find all places where a conversation may be cut | ★★★        |
| 7   | 13           | Export a chat as Markdown                       | ★★         |
| 8   | 14           | "Always allow", without giving everything away  | ★★         |
| 9   | 17           | Run several helpers at the same time            | ★★★        |
| 10  | 18           | Find sources that the agent never opened        | ★★         |
| 11  | 19           | Remove old browser pages from the conversation  | ★★         |

## Put it into your app

A solution becomes a feature when your agent can use it. Copy your file into `my-agent/` and shorten its imports: `../../steps/06-safety/src/agent/tools` becomes `./tools`.

**1, 3 and 4: new tools.** Copy them to `src/agent/`. Then add them to the list in `src/agent/agent.ts`:

```ts
tools: [
  ...workspaceTools,
  searchText,
  editFile,
  rememberTool(home),
  forgetTool(home),
  // ...
],
```

That is all. The model reads the description and knows the tool.

**2: the loop.** You already have it in `loop.ts`. Compare the two: what can the version in the app do that yours cannot?

**5: skill triggers.** Copy it to `src/agent/`. In `skills.ts`, give `Skill` a field `triggers` and fill it in `parseSkill`. In `agent.ts`, call `matchSkills(text, skills)` and add one sentence to the system prompt: "These skills match the request: ...".

**6: safe cuts.** Copy it to `src/agent/`. Use `isValidHistory` in `loop.ts` before each request, and emit a notice if it returns false. It finds mistakes before the server does.

**7: export.** Copy it to `src/renderer/src/`. Add a button that calls `navigator.clipboard.writeText(exportChat(items))`.

**8: "Always allow".** Copy it to `src/main/` and use one `ApprovalPolicy` in `chat.ts`:

- `askUser` first asks `policy.mustAsk(request)`. If the answer is no, it returns `true` without a question.
- The page sends `"once"`, `"always"` or `"deny"` instead of `true` or `false`, and `policy.record(...)` turns that into yes or no.
- `ToolCard.tsx` gets the third button.
- A new conversation starts with a new policy.

Think about this: somebody has chosen "always" for `write_file` and for the command `node report.js`. What can the agent now do without any question?

**9: parallel helpers.** Copy it to `src/agent/`. In `subagent.ts`, let `delegate` take a list of tasks and run them with `mapLimit(tasks, 3, ...)`. Give these helpers only tools that need no approval: `tools.filter((tool) => !tool.needsApproval)`. Several helpers share one card, and the card can ask only one question at a time.

From lesson 18 on, this filter also removes `read_page`, because it asks in some cases. `web_search` stays.

**10: sources.** Copy it to `src/agent/`. In `agent.ts`, check the answer after `await runAgent(...)`:

```ts
const answer = this.history.at(-1)?.content ?? "";
for (const url of unreadSources(answer, this.history)) {
  ui.emit({ type: "notice", text: `Never opened: ${url}` });
}
```

Think about this: the helper has read a page and names it in its answer. What does your check say now, and is it right?

**11: old pages.** Copy it to `src/agent/`. In `loop.ts`, send the shortened copy instead of the history:

```ts
[{ role: "system", content: system }, ...dropOldPages(history)],
```

Buy a mug before and after the change and compare the number of tokens below the chat.
