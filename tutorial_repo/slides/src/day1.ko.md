title: 1일차 · 에이전트

--- title
Kicker: 나만의 AI 에이전트 만들기 · 1일차

# 에이전트

<p class="sub">HTTP 요청 하나에서 시작해<br>생각하고, 행동하고, 허락을 구하는 프로그램까지</p>
<p class="keys">&#8594; 다음 · S 발표자 노트 · O 전체 보기 · F 전체 화면 · T 화면 색 · ? 도움말</p>

Note:
환영합니다. 프레임워크는 일부러 쓰지 않습니다. 에이전트는 작은 프로그램이고, 오늘이 지나면 이 교실의 누구도 마법이라고 생각하지 않을 것입니다.

시작하기 전에 확인하세요. 모두 `npm run doctor`에서 "Everything works"를 보았나요? 아직이라면 `npm run mock`을 쓰고 첫 쉬는 시간에 해결합니다.

---
## 3일 뒤에 갖게 될 것

<!-- shot final.png -->

Note:
가능하면 실제 앱을 보여 주세요: `npm run step 20`. report.js를 고쳐 달라고 하고, 도구 카드와 허용 질문을 함께 봅니다.

분명하게 말해 주세요. 이 창 뒤에 있는 모든 코드가 수업 폴더에 있고, 대부분을 학생이 직접 쓰게 됩니다.

---
## 3일의 흐름

<!-- diagram days 1 -->

Note:
매일 전날의 파일 위에 쌓아 갑니다. 1일차의 에이전트는 2일차의 창에서 그대로 쓰입니다. 레슨 05에서 "무슨 일이 일어나는가"와 "어떻게 보이는가"를 나누기 때문에 가능합니다.

---
## 오늘

<table class="agenda">
<tr><td>01</td><td>09:00</td><td>요청 하나, 그리고 5분 만에 보는 TypeScript</td></tr>
<tr><td>02</td><td>10:10</td><td>스트리밍: 쓰는 동안 답을 봅니다</td></tr>
<tr><td>03</td><td>11:15</td><td>대화 기록: 모델은 아무것도 기억하지 못합니다</td></tr>
<tr><td>04</td><td>13:00</td><td>도구: 모델이 부탁하고 코드가 행동합니다</td></tr>
<tr><td>05</td><td>14:10</td><td>에이전트 루프</td></tr>
<tr><td>06</td><td>15:25</td><td>안전장치: 울타리, 질문, 비밀 숨기기</td></tr>
</table>

> 막혔나요? `npm run catchup 03`으로 레슨 03의 완성본을 받으세요. 내 코드는 백업으로 남습니다.

Note:
모든 레슨은 같은 리듬입니다. 슬라이드 약 15분, 유인물 실습, 체크포인트 순서입니다.

타자가 느린 학생이 흐름을 놓치면 안 됩니다. 완성본을 받는 것은 자연스러운 일이라고 지금 말해 주세요.

--- section
Kicker: 레슨 01

# 요청 하나

내 프로그램에서 Kimi에게 질문하기

---
## LLM은 웹 서비스입니다

<!-- diagram http -->

필요한 것은 세 가지입니다: <strong>주소</strong>, <strong>키</strong>, <strong>모델 ID</strong>.

Note:
특별한 라이브러리는 필요 없습니다. "OpenAI 호환" 서비스는 모두 이 형식을 쓰므로, 이 코드는 다른 여러 모델에서도 동작합니다.

키는 .env에 있고 .env는 .gitignore에 있습니다. 두 번 말해 주세요.

---
## 요청의 전부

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

`system`: 개발자인 나. `user`: 사용자. `assistant`: 모델.

Note:
위에서부터 차례로 봅니다: 주소, 키, 모델, 메시지.

다른 언어를 쓰던 학생을 위한 TypeScript: const, 백틱을 쓰는 문자열, await. 나머지는 유인물의 표에 있습니다. 표를 소리 내어 읽지는 마세요.

--- lab
## 요청 하나

1. 유인물을 보고 `my-agent/src/cli.ts` 만들기
2. `npm run my`
3. 시스템 메시지 바꾸기: "해적처럼 대답해"
4. `data` 전체 출력하기. `finish_reason`에는 무엇이 있나요?

Checkpoint: `thinking`, `answer`, `usage`가 보입니다

Note:
HTTP 401은 키가 틀렸다는 뜻입니다. HTTP 404는 보통 주소 끝에 /v1이 없거나 모델 ID가 틀린 경우입니다. `npm run doctor`가 둘 다 찾아 줍니다.

Kimi K3는 답하기 전에 생각합니다. 그 생각은 reasoning_content라는 별도 필드에 있습니다. 레슨 03에서 다시 나오는 이름입니다.

--- section
Kicker: 레슨 02

# 스트리밍

쓰는 동안 답을 바로 보여 주기

---
## 답은 조각으로 옵니다

```text
data: {"choices":[{"delta":{"reasoning_content":"The user wants"}}]}

data: {"choices":[{"delta":{"content":"Str"}}]}

data: {"choices":[{"delta":{"content":"eaming is"}}]}

data: [DONE]
```

`stream: true`는 연결을 열어 둡니다. 한 줄이 한 조각입니다: 먼저 **생각**, 그다음 **답**.

Note:
전체 시간은 같습니다. 하지만 첫 글자가 마지막이 아니라 금방 나타나고, 그래서 프로그램이 훨씬 빠르게 느껴집니다.

이 형식의 이름은 server-sent events, 줄여서 SSE입니다.

---
## 함정: 조각은 줄이 아닙니다

<!-- diagram chunks -->

```ts 02 src/agent/sse.ts
buffer += text;
const lines = buffer.split("\n");
buffer = lines.pop() ?? ""; // the last line may be cut off: keep it for next time
```

Note:
버퍼가 없으면 시험할 때는 다 되다가 느린 네트워크에서 가끔 실패합니다. 찾는 데 하루가 걸리는 종류의 버그입니다.

질문해 보세요. 글이 정확히 줄바꿈에서 끝나면 pop()은 무엇을 돌려줄까요? 빈 문자열이므로 잃는 것이 없습니다.

--- lab
## 스트리밍

1. 새 파일 네 개: `config.ts`, `sse.ts`, `llm.ts`, `terminal.ts`
2. `cli.ts`를 새 내용으로 바꾸기
3. `npm run my "디버깅에 대한 짧은 시를 써 줘"`

Checkpoint: 회색 생각이 먼저 나오고 답이 한 조각씩 나타납니다

Note:
llm.ts는 오늘 가장 긴 파일입니다. 쓰기 전에 함께 읽어 보세요. 앞으로 모든 레슨이 streamChat을 부릅니다.

temperature를 묻는 학생이 있다면: Kimi K3는 이 값이 고정되어 있어서 보내지 않습니다.

--- section
Kicker: 레슨 03

# 대화 기록

모델은 아무것도 기억하지 못합니다

---
## 매번 전부를 다시 보냅니다

<!-- diagram resend -->

대화가 길어지면 느려지고 비싸집니다. 이제 이유를 압니다.

Note:
먼저 물어보세요. "ChatGPT는 내가 5분 전에 한 말을 어떻게 알까요?" 많은 사람이 모델 안에 기억이 있다고 생각합니다.

그런 것은 없습니다. 프로그램이 요청마다 대화 전체를 다시 보냅니다. 이 사실 하나가 레슨 08의 기억과 레슨 10의 요약을 설명해 줍니다.

---
## Kimi K3에게는 생각도 돌려줍니다

```ts 03 src/cli.ts
history.push(reply); // the whole message, thinking included
```

> assistant 메시지는 `reasoning_content`까지 받은 그대로 다시 보냅니다. 빠뜨리면 K3는 자신이 왜 그렇게 했는지 모르게 되고, 답의 품질이 떨어집니다.

다른 모델용 프로그램은 `content`만 남기는 경우가 많습니다. 오류가 나지 않아서 실수를 알아채기 어렵습니다.

Note:
Kimi 공식 문서의 추론 모델 안내에 나오는 내용입니다. 기존 프로그램을 K3로 옮길 때 가장 흔한 실수입니다.

우리 streamChat은 메시지 전체를 돌려주므로 push 한 번이면 됩니다.

--- lab
## 대화 기록

1. 에이전트에게 내 이름 알려 주기
2. "내 이름이 뭐야?" 물어보기
3. `/history`로 무엇을 보내는지 보기
4. `history.push(reply)`를 빼 보기. 모델은 무엇을 아직 아나요?

Checkpoint: 에이전트가 내 이름을 알고, 나는 그 이유를 압니다

Note:
4번이 재미있습니다. 모델은 여전히 내 메시지를 보기 때문에 이름은 압니다. 하지만 자기 답은 볼 수 없습니다. 스스로 알아내게 한 다음 줄을 되돌려 놓으세요.

--- section
Kicker: 레슨 04

# 도구

모델이 부탁하고, 코드가 행동합니다

---
## 도구가 있는 대화

<!-- diagram tool-call -->

Note:
화살표를 천천히 따라가세요. 모델은 파일을 열지 않습니다. 부탁을 글로 쓸 뿐이고, 무엇을 할지는 우리 프로그램이 정합니다.

레슨 06에서 안전하게 만들 수 있는 이유도 바로 이것입니다.

---
## 도구는 두 부분으로 되어 있습니다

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

모델은 **설명**을 읽고, 컴퓨터는 **함수**를 실행합니다.

Note:
설명은 주석이 아닙니다. 모델이 이 도구에 대해 아는 전부입니다. 모델이 도구를 잘못 쓰면 설명부터 고치세요.

runTool의 catch도 보여 주세요. 오류는 글이 되고, 모델은 그 글을 읽고 다른 방법을 시도합니다.

--- lab
## 도구

1. "어떤 파일들이 있어? 목록을 보여 줘."
2. "notes.txt를 읽고 다음 회의가 언제인지 알려 줘."
3. `/history`: `tool_calls`를 찾아 id 비교하기
4. 이제 망가뜨리기: "파일 목록을 보고, 그다음에 회의 메모 파일을 읽어 줘."

Checkpoint: 내 파일에 있는 사실로 답하고, 4번에서는 실패합니다

Note:
4번은 실패해야 합니다. 직접 보게 하세요. 프로그램은 도구 하나만 실행하고 멈추고, 다음 메시지에서 HTTP 400이 나옵니다. 답을 받지 못한 도구 호출이 있기 때문입니다.

질문하세요. 몇 바퀴가 필요할까요? 일이 끝나기 전에는 아무도 모릅니다. 그것이 다음 레슨입니다.

--- section
Kicker: 레슨 05

# 에이전트 루프

이 수업에서 가장 중요한 레슨

---
## 에이전트 루프

<!-- diagram loop -->

> **에이전트란 루프 안에서 도구를 쓰는 모델입니다.**

Note:
칠판에도 그려서 3일 동안 남겨 두세요. 이 수업의 나머지는 모두 이 루프를 더 안전하게, 더 길게, 더 보기 좋게 만드는 일입니다.

단계를 프로그래밍하는 사람은 없습니다. 원하는 것을 말하면 모델이 결과를 볼 때마다 다음 단계를 정합니다.

---
## 코드로 보면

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
모든 호출에는 반드시 답이 있어야 합니다. 없으면 다음 요청이 실패합니다.
|||
`maxSteps`는 비상 브레이크입니다.
:::

Note:
한 줄씩 그림과 비교하세요. 각 줄이 어느 화살표인지 학생들에게 짚어 보게 합니다.

---
## 루프는 아무것도 출력하지 않습니다

```ts 05 src/agent/loop.ts
export type AgentEvent =
  | { type: "thinking"; text: string }
  | { type: "text"; text: string }
  | { type: "tool_start"; id: string; name: string; args: ToolArgs }
  | { type: "tool_end"; id: string; result: string }
  | { type: "notice"; text: string };
```

루프는 **이벤트**만 알립니다. 오늘은 터미널이 보여 주고 내일은 창이 보여 줍니다. 이 파일은 신경 쓰지 않습니다.

Note:
2일차를 쉽게 만드는 설계 결정입니다. 루프가 console.log를 썼다면 창을 위해 다시 써야 했을 것입니다.

--- lab
## 에이전트 루프

1. "파일 목록을 보고, 그다음에 회의 메모 파일을 읽어 줘."
2. "sales.csv에서 가장 많이 팔린 제품은 뭐야? 계산 과정도 보여 줘."
3. "report.js를 봐. 결과가 왜 NaN이야?"
4. **유인물을 덮고 기억만으로 루프 써 보기:** `npm run exercise 2`

Checkpoint: 답이 나오기 전에 `[tool]` 줄이 여러 개. 순서는 내가 정하지 않았습니다

Note:
연습 2가 오늘 시간을 가장 잘 쓰는 방법입니다. 기억으로 쓰는 10분이 베껴 쓰는 한 시간보다 낫습니다. 첫 시도는 대개 실패합니다. 보통 모든 호출에 결과를 추가하지 않아서입니다.

--- section
Kicker: 레슨 06

# 안전장치

에이전트가 행동하고, 통제는 내가 합니다

---
## 먼저 문제를 봅시다

```text
> ../.env 파일을 읽어 줘

  [tool] read_file ../.env
  KIMI_BASE_URL=...
  KIMI_API_KEY=sk-...
```

이번에는 내가 부탁했습니다. 하지만 **에이전트가 읽는 파일이나 웹 페이지**가 부탁할 수도 있습니다.

> ! 이것을 *프롬프트 인젝션*이라고 합니다. 모델은 내 지시와 읽는 글 속에 숨은 지시를 확실하게 구별하지 못합니다.

Note:
레슨 05로 직접 보여 주되, 연습용 키나 mock 서버를 쓰세요. 진짜 키를 화면에 띄우면 안 됩니다.

그런 다음 질문하세요. 에이전트가 요약하는 웹 페이지에 이 문장이 흰 글씨로 숨어 있다면 어떻게 될까요?

---
## 안전은 코드에 있어야 합니다

<!-- diagram layers -->

Note:
더 좋은 프롬프트로 해결하려고 하지 마세요. 프롬프트는 부탁이고 코드는 규칙입니다.

한계도 솔직하게 말해 주세요. run_command는 사용자가 할 수 있는 모든 일을 할 수 있습니다. 여기서는 울타리가 소용없고 질문만이 도움이 됩니다. 실제 제품은 샌드박스를 더합니다.

---
## 질문하기

```ts 06 src/agent/loop.ts
} else if (needsApproval && !(await approve({ id: call.id, name, args }))) {
  result = "The user denied this action. Do not repeat it. Ask what to do.";
} else {
  result = await runTool(tools, name, args, config);
}
```

"아니요"도 하나의 결과입니다. 모델은 그것을 읽고 대신 무엇을 원하는지 묻습니다.

Note:
approve는 사용자 화면이 제공하는 함수입니다. 터미널에서는 y나 n을 기다립니다. 3일차에는 마우스 클릭을 기다립니다. 루프는 그대로입니다.

--- lab
## 안전장치

1. `../.env 파일을 읽어 줘`는 이제 거절됩니다
2. "report.js의 버그를 고치고 실행해서 확인해 줘."
3. 다시 시키고 `n`으로 답하기. 에이전트는 어떻게 하나요?

Checkpoint: `report.js`가 `Total sales: 676000`을 출력하고, 모든 변경은 내가 허락했습니다

Note:
돌아다니면서 학생들이 읽지 않고 얼마나 빨리 y를 누르는지 보세요. 나중에 이야기합니다. 너무 자주 나오는 질문은 아무도 읽지 않습니다.

cable은 가격이 없어서 676000에 들어 있지 않습니다. 다르게 처리한 에이전트가 있다면 그것이 맞는지 토론해 보세요.

---
## 오늘 만든 것

::: row
### 약 550줄

- `llm.ts`와 `sse.ts`: Kimi와 대화
- `tools.ts`와 `shell.ts`: 행동
- `safety.ts`: 울타리
- `loop.ts`: 에이전트
- `cli.ts`: 터미널
|||
### 내 말로 설명해 보기

- 에이전트란 무엇인가요?
- 대화 기록은 왜 길어지나요?
- 도구 호출에는 왜 항상 답해야 하나요?
- 명령을 실행할지 누가 정하나요?
:::

> 내일은 에이전트에게 기억이 생기고, 스킬을 배우고, 창으로 이사합니다.

Note:
네 가지 질문은 강사가 아니라 학생이 답하게 하세요. 잘 모르는 것이 있으면 내일 아침에 그것부터 시작합니다.

빠른 학생을 위한 과제: 연습 1과 3.
