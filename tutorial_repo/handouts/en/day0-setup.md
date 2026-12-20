# Day 0: Setup (30 minutes, before the course)

Do this a few days early, on the computer you will bring. At the end, one command tells you that everything works.

You need three values from your instructor:

| Value        | Example                                | Note                                   |
| ------------ | -------------------------------------- | -------------------------------------- |
| Base URL     | `https://your-kimi-endpoint.example/v1` | Must end in `/v1`                      |
| API key      | a long secret text                     | Like a password. Never send it to anyone |
| Model ID     | `kimi-k3-pro`                          | The exact spelling differs per server  |

No key yet? You can do the whole setup, and every lesson, with the practice server in step 4.

## 1. Install Node.js, Git and an editor

On Windows, open **PowerShell** from the Start menu:

```powershell
winget install --id OpenJS.NodeJS.LTS -e
winget install --id Git.Git -e
winget install --id Microsoft.VisualStudioCode -e
```

On macOS or Linux, install Node.js from [nodejs.org](https://nodejs.org) (the LTS version), Git, and an editor you like.

Close the terminal, open a new one, and check:

```powershell
node --version    # v22.12 or newer
git --version
```

If `npm` later says "running scripts is disabled on this system", run this once:

```powershell
Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
```

## 2. Get the course

Get the course folder the way your instructor tells you (a Git address or a ZIP file). Put it in a short path without spaces, for example `C:\course`. Then:

```powershell
cd C:\course\tutorial_repo
npm install
```

This also downloads Electron, about 120 MB. One `npm install` is enough for all lessons.

## 3. Enter your values

```powershell
Copy-Item .env.example .env
code .env
```

Fill in the three values and save. `.env` is listed in `.gitignore`, so Git will not upload your key.

## 4. Check everything

```powershell
npm run doctor
```

You are done when it ends with **"Everything works. You are ready for lesson 01."** If a line says `FAIL`, the text under it tells you what to do.

**The practice server.** Without a key or a network you can use a small fake model. Start it in a second terminal and leave it running:

```powershell
npm run mock
```

It prints five lines. Put the first three in `.env` instead of your real values. (The other two are for lesson 18.) The fake model is not intelligent: it reacts to words such as "list", "read", "create" and "run". It is enough to test your code.

## Commands you will use all the time

| Command              | What it does                                                          |
| -------------------- | --------------------------------------------------------------------- |
| `npm run my`         | Runs your own agent from `my-agent/`                                  |
| `npm run step 05`    | Runs the finished version of lesson 05                                |
| `npm run catchup 05` | Puts lesson 05 into `my-agent/`. Your version is kept as a backup     |
| `npm run exercise 2` | Tests your solution of exercise 2                                     |

Stop a running program with `Ctrl+C`.

## Where things are

| Folder        | What it is                                                              |
| ------------- | ----------------------------------------------------------------------- |
| `my-agent/`   | Your agent. You write all code here                                     |
| `steps/`      | The finished code of every lesson                                       |
| `workspace/`  | The practice folder your agent works in. Break anything you like        |
| `agent-home/` | Appears on day 2: memory, skills and conversations of your agent        |
| `exercises/`  | Extra tasks with tests. Solutions are in `solutions/`                   |
