# 연습 문제

에이전트에 쓸모 있는 기능을 더하는 작은 과제 열한 개입니다. 모두 테스트가 있어서 답이 맞는지 바로 알 수 있습니다.

[English](README.md)

1. `exercises/e1-search-tool/search-tool.ts` 같은 파일을 엽니다. 과제는 주석에 영어로 적혀 있습니다.
2. 테스트가 모두 통과할 때까지 `npm run exercise 1`을 실행합니다.
3. `solutions/`와 비교합니다. 다른 답도 똑같이 좋을 수 있습니다.

| 번호 | 레슨 이후 | 과제                                   | 난이도 |
| ---- | --------- | -------------------------------------- | ------ |
| 1    | 04        | `search_text`: 모든 파일에서 단어 찾기 | ★★     |
| 2    | 05        | **기억만으로 에이전트 루프 쓰기**      | ★★     |
| 3    | 06        | `edit_file`: 파일의 한 곳만 바꾸기     | ★★     |
| 4    | 08        | `forget`: 기억에서 지우기              | ★      |
| 5    | 09        | 특정 단어에 반응하는 스킬              | ★★     |
| 6    | 10        | 대화를 잘라도 되는 위치 모두 찾기      | ★★★    |
| 7    | 13        | 채팅을 Markdown으로 내보내기           | ★★     |
| 8    | 14        | 모든 것을 내주지 않는 "항상 허용"      | ★★     |
| 9    | 17        | 도우미 여러 명을 동시에 실행하기       | ★★★    |
| 10   | 18        | 에이전트가 열어 본 적 없는 출처 찾기   | ★★     |
| 11   | 19        | 대화에서 오래된 브라우저 페이지 지우기 | ★★     |

## 내 앱에 넣기

에이전트가 쓸 수 있어야 진짜 기능이 됩니다. 내 파일을 `my-agent/`로 복사하고 import를 짧게 고칩니다. `../../steps/06-safety/src/agent/tools`는 `./tools`가 됩니다.

**1, 3, 4: 새 도구.** `src/agent/`로 복사한 다음 `src/agent/agent.ts`의 목록에 추가합니다.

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

이것이 전부입니다. 모델은 설명을 읽고 도구를 알게 됩니다.

**2: 루프.** 이미 `loop.ts`에 있습니다. 둘을 비교해 보세요. 앱에 있는 루프는 내가 쓴 것보다 무엇을 더 할 수 있나요?

**5: 스킬 트리거.** `src/agent/`로 복사합니다. `skills.ts`의 `Skill`에 `triggers` 필드를 추가하고 `parseSkill`에서 채웁니다. `agent.ts`에서 `matchSkills(text, skills)`를 부르고 시스템 프롬프트에 한 문장을 더합니다. "These skills match the request: ..."

**6: 안전하게 자르기.** `src/agent/`로 복사합니다. `loop.ts`에서 요청을 보내기 전마다 `isValidHistory`로 검사하고, false이면 알림을 보냅니다. 서버보다 먼저 실수를 찾아 줍니다.

**7: 내보내기.** `src/renderer/src/`로 복사합니다. `navigator.clipboard.writeText(exportChat(items))`를 부르는 버튼을 추가합니다.

**8: "항상 허용".** `src/main/`으로 복사하고 `chat.ts`에서 `ApprovalPolicy` 하나를 사용합니다.

- `askUser`는 먼저 `policy.mustAsk(request)`를 확인합니다. 물어볼 필요가 없으면 질문 없이 `true`를 돌려줍니다.
- 페이지는 `true`나 `false` 대신 `"once"`, `"always"`, `"deny"`를 보내고, `policy.record(...)`가 이것을 허용 여부로 바꿉니다.
- `ToolCard.tsx`에 세 번째 버튼을 추가합니다.
- 새 대화는 새 정책으로 시작합니다.

생각해 보세요. 누군가 `write_file`과 `node report.js` 명령에 모두 "항상 허용"을 골랐습니다. 이제 에이전트는 질문 없이 무엇을 할 수 있을까요?

**9: 동시에 일하는 도우미.** `src/agent/`로 복사합니다. `subagent.ts`의 `delegate`가 과제 목록을 받게 하고 `mapLimit(tasks, 3, ...)`로 실행합니다. 이 도우미들에게는 승인이 필요 없는 도구만 주세요: `tools.filter((tool) => !tool.needsApproval)`. 도우미들이 카드 하나를 함께 쓰는데, 카드는 한 번에 질문 하나만 할 수 있기 때문입니다.

레슨 18부터는 이 필터가 `read_page`도 뺍니다. 때에 따라 물어보는 도구이기 때문입니다. `web_search`는 남습니다.

**10: 출처.** `src/agent/`로 복사합니다. `agent.ts`에서 `await runAgent(...)` 다음에 답을 검사합니다.

```ts
const answer = this.history.at(-1)?.content ?? "";
for (const url of unreadSources(answer, this.history)) {
  ui.emit({ type: "notice", text: `Never opened: ${url}` });
}
```

생각해 보세요. 도우미가 페이지를 읽고 답에 그 주소를 적었습니다. 이제 검사 결과는 어떻게 나올까요? 그 결과는 맞을까요?

**11: 오래된 페이지.** `src/agent/`로 복사합니다. `loop.ts`에서 기록 대신 줄어든 사본을 보냅니다.

```ts
[{ role: "system", content: system }, ...dropOldPages(history)],
```

바꾸기 전과 후에 머그잔을 사 보고, 채팅 아래에 나오는 토큰 수를 비교하세요.
