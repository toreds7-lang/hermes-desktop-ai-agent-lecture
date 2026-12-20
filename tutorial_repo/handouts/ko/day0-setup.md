# 0일차: 준비 (30분, 수업 전에)

수업에 가져올 컴퓨터에서 며칠 전에 미리 해 두세요. 마지막에 명령 하나로 모든 것이 제대로 되는지 확인합니다.

강사에게서 세 가지 값을 받아야 합니다.

| 값          | 예시                                    | 참고                                   |
| ----------- | --------------------------------------- | -------------------------------------- |
| Base URL    | `https://your-kimi-endpoint.example/v1` | 반드시 `/v1`로 끝나야 합니다           |
| API 키      | 긴 비밀 문자열                          | 비밀번호와 같습니다. 절대 공유하지 마세요 |
| 모델 ID     | `kimi-k3-pro`                           | 정확한 표기는 서버마다 다릅니다        |

아직 키가 없어도 괜찮습니다. 4단계의 연습용 서버로 준비와 모든 레슨을 진행할 수 있습니다.

## 1. Node.js, Git, 에디터 설치

Windows에서는 시작 메뉴에서 **PowerShell**을 엽니다.

```powershell
winget install --id OpenJS.NodeJS.LTS -e
winget install --id Git.Git -e
winget install --id Microsoft.VisualStudioCode -e
```

macOS나 Linux에서는 [nodejs.org](https://nodejs.org)에서 Node.js LTS 버전을 설치하고, Git과 원하는 에디터를 설치합니다.

터미널을 닫고 새로 연 다음 확인합니다.

```powershell
node --version    # v22.12 이상
git --version
```

나중에 `npm`이 "이 시스템에서 스크립트를 실행할 수 없습니다"라고 하면 다음 명령을 한 번 실행합니다.

```powershell
Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
```

## 2. 수업 자료 받기

강사가 알려 주는 방법(Git 주소 또는 ZIP 파일)으로 수업 폴더를 받습니다. `C:\course`처럼 짧고 공백이 없는 경로에 두는 것이 좋습니다. 그런 다음:

```powershell
cd C:\course\tutorial_repo
npm install
```

이때 Electron도 함께 내려받습니다(약 120MB). `npm install`은 한 번만 하면 모든 레슨에 쓸 수 있습니다.

## 3. 값 입력하기

```powershell
Copy-Item .env.example .env
code .env
```

세 가지 값을 채우고 저장합니다. `.env`는 `.gitignore`에 들어 있으므로 Git이 키를 올리지 않습니다.

## 4. 전체 확인

```powershell
npm run doctor
```

마지막에 **"Everything works. You are ready for lesson 01."** 이 나오면 준비가 끝난 것입니다. `FAIL`이 나오면 바로 아래 줄에 해결 방법이 적혀 있습니다.

**연습용 서버.** 키나 네트워크가 없을 때는 작은 가짜 모델을 쓸 수 있습니다. 두 번째 터미널에서 실행하고 그대로 켜 둡니다.

```powershell
npm run mock
```

화면에 다섯 줄이 나옵니다. 실제 값 대신 처음 세 줄을 `.env`에 넣으세요. (나머지 두 줄은 레슨 18에서 씁니다.) 이 가짜 모델은 똑똑하지 않습니다. "목록", "읽어", "만들어", "실행" 같은 단어에 반응할 뿐입니다. 코드를 시험하기에는 충분합니다.

## 계속 쓰게 될 명령

| 명령                 | 하는 일                                                        |
| -------------------- | -------------------------------------------------------------- |
| `npm run my`         | `my-agent/`에 있는 내 에이전트를 실행합니다                    |
| `npm run step 05`    | 레슨 05의 완성본을 실행합니다                                  |
| `npm run catchup 05` | 레슨 05를 `my-agent/`에 넣습니다. 내 코드는 백업으로 남습니다  |
| `npm run exercise 2` | 연습 문제 2의 내 답을 시험합니다                               |

실행 중인 프로그램은 `Ctrl+C`로 멈춥니다.

## 폴더 안내

| 폴더          | 내용                                                              |
| ------------- | ----------------------------------------------------------------- |
| `my-agent/`   | 여러분의 에이전트. 모든 코드를 여기에 씁니다                      |
| `steps/`      | 각 레슨의 완성된 코드                                             |
| `workspace/`  | 에이전트가 일하는 연습 폴더. 마음껏 망가뜨려도 됩니다             |
| `agent-home/` | 2일차에 생깁니다. 에이전트의 기억, 스킬, 대화가 들어 있습니다     |
| `exercises/`  | 테스트가 딸린 추가 과제. 정답은 `solutions/`에 있습니다           |
