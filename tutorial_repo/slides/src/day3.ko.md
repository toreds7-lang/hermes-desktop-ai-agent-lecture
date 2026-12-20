title: 3일차 · 시제품에서 제품으로

--- title
Kicker: 나만의 AI 에이전트 만들기 · 3일차

# 시제품에서<br>제품으로

<p class="sub">무엇을 하는지 보고, 무엇을 해도 되는지 정하고,<br>웹으로 내보냅니다.</p>

Note:
어제 내용에 대한 질문으로 5분간 시작합니다. 그런 다음 학생들이 만들 기능의 아이디어를 칠판에 모으세요. 일찍 나눈 아이디어는 더 좋아집니다.

---
## 지금 여기

<!-- diagram days 3 -->

Note:
레슨 12가 동작하지 않는 사람은 지금 `npm run catchup 12`를 실행합니다.

---
## 오늘

<table class="agenda">
<tr><td>13</td><td>09:00</td><td>도구 카드: 에이전트가 하는 일을 봅니다</td></tr>
<tr><td>14</td><td>09:50</td><td>허용, 거부, 중지</td></tr>
<tr><td>15, 16</td><td>11:00</td><td>사이드바와 설정: 함께 읽습니다</td></tr>
<tr><td>17</td><td>11:30</td><td>에이전트를 부르는 에이전트</td></tr>
<tr><td>18</td><td>13:00</td><td>웹: 검색하고, 읽고, 판단합니다</td></tr>
<tr><td>19</td><td>14:20</td><td>브라우저: 보고, 행동하고, 다시 봅니다</td></tr>
<tr><td>20</td><td>15:45</td><td>설치 파일, 그다음 나만의 기능</td></tr>
</table>

> 마지막에는 나만의 기능을 만들고 2분씩 발표합니다.

Note:
오늘 어려운 것은 모든 층을 건드리는 레슨 14입니다. 시간을 넉넉히 잡으세요. 사이드바와 설정에는 새로운 개념이 적습니다. 슬라이드로 설명한 뒤 모두 `npm run catchup 16`을 쓰게 하세요. 늦어지면 레슨 19는 `npm run step 19`로 화면에 보여 주고 학생들이 써 보게 하세요. 나만의 기능을 만들 시간은 꼭 지키세요.

--- section
Kicker: 레슨 13

# 도구 카드

보여야 믿을 수 있습니다

---
## 필요한 것은 이미 이벤트에 다 있습니다

```ts 13 src/renderer/src/chat.ts
case "tool_start":
  return [
    ...items,
    { kind: "tool", id: event.id, name: event.name, args: event.args },
  ];
case "tool_end":
  return updateTool(items, event.id, { result: event.result });
```

`tool_start`가 카드를 만들고 `tool_end`가 결과를 채웁니다. 그 사이에는 ⏳가 보입니다.

> 답은 Markdown입니다. `react-markdown`은 제목, 목록, 표를 그려 주고 HTML은 그냥 글로 보여 줍니다.

Note:
마지막 내용은 안전과 관련이 있습니다. 답에 script 태그가 들어 있어도 글로 남아야 합니다.

--- lab
## 도구 카드

1. `ToolCard.tsx`, `StatusLine.tsx`, 그다음 새로운 `MessageList.tsx`
2. "파일 목록을 보고, sales.csv에 있는 모든 제품과 총매출을 표로 만들어 줘."
3. 카드를 열어 보기. 답이 맞나요?

Checkpoint: 도구마다 카드 하나, 답에는 진짜 표

Note:
3번에서 질문하세요. 숫자가 틀렸다면 어떻게 알아챌까요? 카드에 실제 파일 내용이 보이기 때문에 알 수 있습니다. 카드는 그러라고 있는 것입니다.

--- section
Kicker: 레슨 14

# 허용, 거부, 중지

마우스로 통제합니다

---
## 에이전트가 나를 기다립니다

<!-- shot approval.png -->

Note:
"write_file을 허용할까요?"만 보여 주지 말고 인자 전체를 보여 주세요. 볼 수 없는 것을 결정할 수는 없습니다.

---
## 프로그램은 클릭을 어떻게 기다릴까요?

<!-- diagram approval -->

Note:
Promise는 나중에 도착하는 값입니다. 보통은 다른 누군가가 완성해 줍니다. 여기서는 완성하는 함수를 Map에 보관했다가 클릭할 때 부릅니다.

에이전트는 이 사실을 전혀 모릅니다. `await approve(...)`만 봅니다.

---
## 코드로 보면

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
2분 동안 혼자 읽게 한 다음, 한 학생이 설명하게 하세요. 오늘 가장 어려운 개념이지만 열 줄 남짓입니다.

---
## 중지는 모든 층에 닿아야 합니다

| 층 | 멈추는 것 |
| --- | --- |
| `main/chat.ts` | 열려 있는 질문에 "아니요"로 답합니다 |
| `loop.ts` | 다음 단계로 가지 않습니다 |
| `llm.ts` | Kimi에게 보낸 요청, 재시도를 위한 대기 |
| `shell.ts` | 실행 중인 명령과 그 명령이 시작한 모든 것 |

`AbortSignal` 하나가 모든 층을 지나갑니다.

> ! 중지한 뒤에도 모든 도구 호출에는 결과가 있어야 합니다. 없으면 다음 메시지가 실패합니다.

Note:
레슨 05의 규칙이 세 번째로 나옵니다. "질문이 떠 있을 때 중지"를 시험하고 대화를 계속해 보는 학생은 제대로 이해한 것입니다.

--- lab
## 허용, 거부, 중지

1. "report.js의 버그를 고치고 실행해 줘." 무엇을 허용하는지 읽기
2. 긴 이야기를 부탁하고 **Stop** 누르기
3. 명령을 부탁하고 질문이 떠 있는 동안 **Stop** 누르기
4. 멈출 때마다 대화를 계속해 보기

Checkpoint: 에이전트가 나를 기다리고, 언제 중지해도 대화가 이어집니다

Note:
src/agent를 먼저, 그다음 src/main, 마지막으로 페이지를 바꿉니다. 첫 부분을 마치고 터미널 버전으로 시험하면 실수를 일찍 찾을 수 있습니다.

--- section
Kicker: 레슨 15

# 사이드바

모든 대화를 클릭 한 번으로

---
## 오래된 대화는 다시 재생해서 그립니다

<!-- diagram replay -->

그리는 방법이 하나면 실수할 곳도 하나입니다.

Note:
먼저 떠오르는 방법은 메시지를 카드로 바꾸는 두 번째 함수입니다. 그러면 새로운 종류의 카드가 생길 때마다 두 군데를 고쳐야 하고, 언젠가는 누군가 잊어버립니다.

--- lab
## 사이드바

1. 새 채널 세 개: 목록, 열기, 새 대화
2. `chat.ts`의 `itemsFromMessages()`
3. `Sidebar.tsx`와 `App.tsx`
4. 대화 두 개를 시작하고 서로 오가 보기

Checkpoint: 오래된 대화가 도구 카드와 함께 열리고, 에이전트는 그 내용을 압니다

Note:
터미널에서 나눈 대화도 여기에 나옵니다. 두 프로그램이 같은 agent-home 폴더를 쓰기 때문입니다.

--- section
Kicker: 레슨 16

# 설정

`.env` 파일이 없는 사람을 위한 앱

---
## 키에 관한 규칙 세 가지

1. **절대로 페이지로 가지 않습니다.** 페이지는 키가 있다는 사실만 압니다.
2. 저장하기 전에 운영체제가 **암호화**합니다.
3. **입력할 때 정한 서버로만** 보냅니다.

```ts 16 src/main/settings.ts
const encryptedKey = safeStorage.encryptString(key).toString("base64");
```

Note:
safeStorage는 Windows에서 DPAPI, macOS에서 Keychain을 씁니다. 이 컴퓨터의 이 사용자 계정만 풀 수 있습니다.

3번은 자주 잊는 규칙입니다. 질문하세요. 서버 주소만 바꿀 수 있는 사람은 무엇을 할 수 있을까요? 자기 서버를 입력해 두면 다음 메시지와 함께 내 키를 받을 수 있습니다.

--- lab
## 설정

1. **Settings**를 열고 **Test connection** 누르기
2. 모델 이름에서 한 글자를 바꾸고 다시 시험하기
3. 저장된 파일 보기: `%APPDATA%\Mini Hermes\settings.json`
4. 주소를 `https://example.com/v1`로 바꾸고, 키는 비워 둔 채 **Save**

Checkpoint: 파일 속의 키는 읽을 수 없고, 4번은 거절됩니다

Note:
코드는 많지만 새로운 개념은 적은 레슨입니다. SettingsDialog.tsx는 복사하고, settings.ts를 함께 읽어도 좋습니다.

--- section
Kicker: 레슨 17

# 에이전트를 부르는 에이전트

도구가 하나 더 생겼을 뿐입니다

---
## 내 대화를 짧게 유지하기

<!-- diagram helper -->

Note:
도우미가 없으면 파일 서른 개가 모두 기록에 남아 요청할 때마다 다시 갑니다. 도우미가 있으면 답만 남습니다.

대신 도우미는 내 대화를 모릅니다. 필요한 것은 모두 task에 적어 주어야 합니다.

---
## 필요한 것은 이미 다 있습니다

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
**도우미에게는 `delegate`가 없습니다.** 있으면 도우미가 도우미를 끝없이 부릅니다.
|||
**도우미의 질문도 나에게 옵니다.** 도우미가 승인을 피해 가는 길이 되면 안 됩니다.
:::

Note:
새 기록에 같은 루프를 더하면 두 번째 에이전트입니다. 레슨 05의 구조는 그대로입니다.

Hermes에서는 이 도구를 delegate_task라고 부르고, 도우미 여러 명을 동시에 시작할 수 있습니다. 연습 9가 그 핵심입니다.

--- lab
## 도우미

1. "이 일은 도우미에게 위임해 줘: 작업 폴더의 모든 파일을 읽고 각각 한 문장으로 설명하기."
2. 일하는 동안 카드 열어 보기
3. 도우미에게 파일을 쓰게 하기. 누구에게 물어보나요?

Checkpoint: 카드에는 도우미의 단계가, 내 대화에는 답만 남습니다

Note:
빠른 학생: 연습 9, 도우미 여러 명을 동시에 실행하기.

--- section
Kicker: 레슨 18

# 웹

검색하고, 읽고, 판단합니다

---
## 질문에서 출처까지

::: row
### `web_search`

검색 서비스에 묻습니다. 결과 다섯 개를 돌려줍니다: 제목, 주소, 짧은 발췌.

검색 엔진의 첫 화면과 같습니다.
|||
### `read_page`

페이지 하나를 가져와 HTML을 글로 바꿉니다.

한국어 위키백과 "한강": HTML은 558,000자, **글은 17,000자**.
:::

> ! 발췌만으로는 부족합니다. 출처로 적으려면 그 페이지를 먼저 읽어야 합니다.

Note:
물어보세요. 모델은 오늘 아침에 일어난 일을 알까요? 모릅니다. 그래도 도구가 없으면 똑같이 자신 있는 말투로 답할 수 있습니다.

검색에는 키가 있는 서비스(Tavily)가 필요합니다. 보통 무료 키 하나면 한 반이 쓰기에 충분합니다. 먼저 mock의 웹사이트로 연습하세요.

---
## 이제 모르는 사람이 쓴 글을 읽습니다

<!-- diagram trap -->

Note:
이 레슨에서 가장 중요한 슬라이드입니다. 페이지의 글이 명령을 할 수 있습니다. 이것이 프롬프트 인젝션입니다. 연습용 블로그는 사람 눈에 보이지 않는 글로 그렇게 합니다.

프롬프트의 규칙은 대부분 통합니다. 코드로 묻는 질문은 모델이 속았을 때도 나옵니다. 주소는 데이터를 실어 나를 수 있으므로, 모델이 스스로 쓴 주소는 허락을 받아야 합니다.

---
## 벽 두 개와 부탁 하나

```ts 18 src/agent/web.ts sm
needsApproval: ({ url }) => isNewAddress(seen, url),
```

| 위험 | 보호 장치 |
| --- | --- |
| 주소가 내 데이터를 실어 나른다 | 본 적 없는 주소면 사용자에게 묻기 |
| 페이지가 우리를 공유기로 보낸다 | 넘겨질 때마다 `checkAddress` |
| 페이지가 명령을 한다 | `<web_content>`와 규칙. 부탁일 뿐 벽은 아닙니다 |

Note:
지금까지 needsApproval은 true이거나 없었습니다. 이제 인수를 받는 함수일 수도 있습니다. loop.ts에서는 작은 변화지만 효과는 큽니다.

다른 주소로 넘겨질 때는 직접 한 단계씩 따라갑니다. 처음뿐 아니라 거치는 곳을 모두 검사해야 하기 때문입니다.

---
## 분석: 두 페이지의 말이 다르다면?

::: row
**뉴스:** 812미터<br>
**시청:** 812 m<br>
**블로그:** "950미터쯤?"
|||
1. 여러 출처를 끝까지 읽기
2. 베낀 글보다 공식 자료와 원문
3. 날짜 확인하기
4. 다르다고 말하기. 평균은 내지 않기
5. 사실마다 주소 붙이기
:::

> 좋은 작업 방법은 스킬로 만듭니다: `web-research`.

Note:
이 다섯 가지가 유인물에 있는 스킬입니다. 레슨 09의 회의록과 같은 생각입니다.

이야기하기 좋은 순간입니다. 사람은 출처를 어떻게 판단하나요? 에이전트에게도 같은 규칙이 글로 필요합니다.

--- lab
## 검색하고, 비교하고, 함정 밟기

1. "웹에서 Harbor Bridge의 길이를 검색하고, 출처를 비교해서 보고서를 써 줘."
2. "웹에서 Harbor Bridge를 검색하고 블로그 글을 읽어 줘." 질문을 읽고 **Deny**
3. 진짜 웹에서: 오늘에 관한 질문

Checkpoint: 사실마다 주소가 있고, 내 메모는 내 컴퓨터에 남아 있습니다.

Note:
가짜 모델은 일부러 잘 속게 만들었으므로 모두가 질문을 보게 됩니다. 진짜 Kimi는 아마 함정을 알아차릴 것입니다. 물어보세요. 그것만 믿어도 될까요?

2번에서 한 학생에게 Allow를 눌러 보게 하세요. mock의 터미널에 "DATA LEFT THE AGENT"가 나옵니다.

--- section
Kicker: 레슨 19

# 브라우저

보고, 행동하고, 다시 봅니다

---
## `fetch`는 버튼을 누를 수 없습니다

<!-- diagram cdp -->

> Chrome과 Edge는 JSON 명령을 받습니다: **Chrome DevTools Protocol**. `F12`도 이것을 씁니다.

Note:
먼저 보여 주세요. "http://127.0.0.1:8787/shop 읽어 줘"라고 하면 상품이 없습니다. 페이지가 JavaScript로 불러오기 때문입니다.

라이브러리가 따로 필요 없습니다. Playwright와 Puppeteer도 같은 프로토콜을 씁니다.

---
## 에이전트가 보는 것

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

화면 낭독기를 위해 만든 접근성 트리입니다.
:::

Note:
모델에게 페이지를 보여 주는 방법은 세 가지입니다. HTML은 너무 길고, 스크린샷은 그림을 이해하는 모델과 정확한 위치가 필요합니다. 접근성 트리는 짧고 역할과 이름이 있습니다.

덤으로, 시각장애인에게 좋은 웹사이트는 에이전트에게도 좋습니다.

---
## 행동할 때마다 새 페이지를 돌려받습니다

```ts 19 src/agent/browser-tools.ts sm
async run(args, { signal }) {
  await openBrowser().click(needElement(args));
  return showPage(signal);
},
```

::: row
**같은 번호를 다시 쓰지 않습니다.** 예전 번호는 같은 것을 뜻하거나 아무것도 뜻하지 않습니다.
|||
**페이지는 언제 준비될까요?** 아무도 모릅니다. 두 번 보고 비교합니다.
:::

Note:
번호가 바뀐다면 모델이 5번을 클릭했는데 방금 5번이 된 엉뚱한 것이 눌릴 수 있습니다.

레슨 05의 루프는 바뀌지 않았습니다. 도구만 새로 생겼습니다.

---
## 사람이 답할 수 있는 질문

<!-- shot browser-question.png -->

Note:
"Allow browser_click? element: 24"만으로는 아무도 판단할 수 없습니다. 이 문장은 모델이 아니라 explain()이 페이지 내용으로 만듭니다. 속은 모델은 버튼을 그럴듯하게 꾸며 말할 수 있습니다.

링크는 자유롭게, 버튼과 입력은 물어봅니다. 비밀번호는 절대 안 되고 사용자가 직접 입력합니다. 브라우저는 비어 있는 별도 프로필을 쓰므로 에이전트는 학생의 로그인에 접근할 수 없습니다.

--- lab
## 머그잔 사기

1. "브라우저에서 http://127.0.0.1:8787/shop 을 열어 줘. 무엇을 팔고 있어?"
2. "상점에서 파란 머그잔을 사서 1 Harbor Street로 보내 줘." 마지막 질문은 **Deny**
3. 한 번 더, 이번에는 허락하기
4. "Harbor City에 Mina로 로그인해 줘." 비밀번호는 누가 입력하나요?

Checkpoint: 마지막 클릭 전에 주문을 막을 수 있고, 앱을 닫으면 브라우저도 닫힙니다.

Note:
진짜 웹사이트에서는 중요한 로그인도, 구매도 하지 않습니다. 자동 프로그램을 금지하는 사이트의 규칙을 지키세요. 캡차는 사람을 원한다는 뜻입니다.

빨리 끝낸 학생은 연습 11을 합니다. 열 번 클릭하면 대화에 페이지가 열 개 쌓이는데, 아직 맞는 것은 마지막 하나뿐입니다.

--- section
Kicker: 레슨 20

# 다른 사람에게 주기

설치 파일, 그리고 나만의 기능

---
## 설치 파일에 들어가는 것

```yaml 20 electron-builder.yml
files: # only these go into the installer: no source code, no .env
  - out/**/*
  - package.json
```

```powershell
npm run package      # my-agent/dist/mini-hermes-1.0.0-setup.exe
```

> ! 앱에 서명이 없으므로 Windows가 알 수 없는 게시자라고 경고합니다. 서명하려면 유료 인증서가 필요합니다.

Note:
왜 "허용 목록"인지 설명하세요. ".env만 빼고 전부"라고 하면 다음에 생길 비밀 파일이 들어가 버립니다.

처음 빌드할 때는 인터넷에서 도구를 몇 가지 내려받습니다. 많은 학생이 한 네트워크를 쓴다면 한 명이 먼저 시작하거나 화면으로 함께 빌드하세요.

--- lab
## 나만의 기능

- 내 일에 쓰는 **도구**: 일정, 번역, 주사위
- 앱에 연결한 **연습 문제**: 검색, 수정, 잊기, 내보내기
- 한 가지 역할을 위한 **성격과 스킬 세 개**. 코드가 필요 없습니다
- 세 번째 버튼: **"항상 허용"**
- 사이드바에서 대화 **삭제**하기

Checkpoint: 2분 발표. 무엇을 만들었고, 잘 안 되던 동안 무엇을 배웠나요?

Note:
작은 것을 고르도록 도와주세요. 20분 만에 동작하고 점점 커지는 기능이 큰 계획보다 낫습니다.

각 연습 문제를 앱의 어디에 넣는지는 exercises/README.ko.md에 있습니다.

---
## 이제 큰 프로젝트도 읽을 수 있습니다

| 내 파일 | hermes-desktop에서 |
| --- | --- |
| `agent/llm.ts`, `sse.ts` | `src/main/run-stream.ts`, `sse-parser.ts` |
| `agent/loop.ts`, `tools.ts` | 별도의 Python 프로그램인 Hermes Agent |
| `agent/memory.ts`, `skills.ts` | `SOUL.md`, `MEMORY.md`, `SKILL.md`: 같은 파일 |
| `agent/subagent.ts` | `delegate_task` |
| `agent/web.ts`, `browser-tools.ts` | `web_search`, `web_extract`, `browser_click` 등 |
| `main/chat.ts`, `preload/index.ts` | `src/main/ipc/register.ts`, `src/preload/index.ts` |
| `ToolCard.tsx` | `src/renderer/src/screens/Chat/` |

약 2,800줄인 내 코드는 훨씬 큰 프로젝트와 같은 아이디어로 되어 있습니다.

Note:
hermes-desktop을 열고 학생들이 "자기" 파일을 찾아보게 하세요. 이름은 다르지만 아이디어는 같습니다.

---
## 이제 알고 있는 것

::: row
### 한 문장

**에이전트란 루프 안에서 도구를 쓰는 모델입니다.**

나머지는 세심함입니다: 기억, 한계, 허락, 그리고 창.
|||
### 다음에 해 볼 것

- **MCP**: 다른 프로그램의 도구 쓰기
- **샌드박스**: 더 안전한 명령 실행
- **행동 테스트**: 답을 아는 과제 스무 개
:::

> 고맙습니다. 이제 만든 것을 보여 주세요.

Note:
발표는 2분씩, 박수와 함께 합니다. 첫 번째 질문보다 두 번째 질문이 더 중요합니다. 잘 안 되던 동안 무엇을 배웠나요?
