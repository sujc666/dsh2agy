# dsh2agy

Drive your local **Antigravity** (`agy`) coding agent from DeepSeek Harness —
on the desktop panel, on your phone, or from a tool call.

The agent runs on your machine, keeps its own login, and does the work. DSH is
only the remote control: it never sits in the model path and never spends its
own tokens on your behalf.

## 中文速览

在 DSH 里遥控本机的 Antigravity 代理：桌面侧边面板、手机 AI-HUB 扩展、以及一个 `agy_ask` 工具调用。指令原样送给 `agy`，回复逐字流式回来，工具调用和上下文用量实时可见，它要执行的每条命令都等你批准。会话与 Antigravity 桌面应用共享。

## What you get

- **Streaming replies.** Text arrives as the agent writes it, rendered as Markdown with copy buttons on every block — and every message, yours and the agent's, carries its own copy control.
- **Tool calls, visible.** Each command the agent runs appears as its own row with status; consecutive calls fold into one strip.
- **Approval before execution.** Anything the agent wants to run stops at a card with the exact command, and waits for you.
- **Your conversations, not a new silo.** The list is the same store the Antigravity desktop app uses, grouped by workspace. Open one and its history replays.
- **Each conversation stays in its own folder.** `agy` keeps one workspace set per process, so the plugin starts a process per workspace: a new conversation is recorded against exactly the directory you chose, never a mix of every folder you have used.
- **Copy, time, and tokens.** Every conversation offers **Copy conversation** (Markdown, with a header carrying id, workspace, both timestamps, and context usage) and **Copy session ID**. The same facts appear in the row tooltip and, in full, in the usage popover.
- **Per-conversation approval policy.** The shield beside the composer sets **每次审批** / **自动允许** / **自动拒绝** for the conversation you are in, so two threads in one project can differ. On the launchpad the same pill picks what the next conversation inherits.
- **Works on the phone.** A companion AI-HUB extension talks to the same host over your own network.
- **A tool for the model.** `agy_ask` lets DSH's own agent hand a task to Antigravity and read back the answer.

## Requirements

- DeepSeek Harness `>= 0.2.0`
- The Antigravity CLI, `agy` (shipped with the Antigravity desktop app)
- Signed in to Antigravity on the same machine

## Install

```bash
# from the profile that should host the plugin
dsh plugin add github:sujc666/dsh2agy
```

Then enable it and open the **dsh2agy** tab in the right sidebar.

This package is **not on npm** — install it from the repository. There is no
build step, so nothing compiles and no `prepare` script needs approving.

Pin a commit if you want the installed code to be exactly what you reviewed:

```bash
dsh plugin add github:sujc666/dsh2agy#<commit-sha>
```

If the plugin cannot find `agy`, it says so and lists the paths it tried. Set
`agyPath` in the plugin config to the full path and reload.

To work on the plugin itself, install a local checkout:

```bash
dsh plugin add /path/to/dsh2agy     # links the directory
```

## Configuration

All keys are optional; the defaults are what most people want.

| Key | Default | What it does |
| --- | --- | --- |
| `agyPath` | discovered | Full path to `agy`. Empty probes the usual install locations, then `PATH`. |
| `geminiDir` | discovered | The `.gemini` directory to share with the desktop app. |
| `appDataDir` | `antigravity` | Antigravity's app-data folder name. This is what makes conversations here visible in the app. |
| `proxyUrl` | none | Local proxy the agent should dial, if your network needs one. |
| `cwd` | process cwd | Working directory for new conversations. |
| `accountHome` | your home | Use an isolated home directory instead — for a second login. |
| `dataDir` | `~/.dsh/dsh2agy` | Where the plugin keeps its own state: view preferences and a cache of the conversation list. |

## Known limitations

Honest list, so nothing surprises you:

- **The first conversation list can be slow.** `session/list` scans agy's own
  store; with 352 conversations it took ~90 s here. The list is cached in memory
  and on disk, so you pay that once and later opens return immediately — but a
  brand-new install does wait for it.
- **No thought text.** `agy` 1.5.23/1.5.24 never sends `agent_thought_chunk`;
  only a token count arrives. The renderer supports it and will show it the day
  the agent sends one.
- **One conversation at a time.** Switching conversations rebinds the single
  `agy` child and replays history; two panels share that one binding.
- **agy's own sidebar groups by project, not by folder.** Since 1.5.24 the
  Antigravity app lists conversations under a *project*, and the ACP surface has
  no parameter for choosing one (`project`, `projectId`, `_meta.antigravity.*`
  and a global `--project` flag are all ignored; `--new-project` is not accepted
  by `acp`). Conversations this plugin creates therefore land in agy's
  `default-cli-project` and appear under that heading in the app. Their
  *workspace* is still exactly the folder you picked — this plugin's own list
  groups by folder, and always has.
- **No image upload.** The agent advertises image input, but this plugin has no
  way to attach one.
- **ACP is not a stable public protocol.** `agy` 1.5.23 → 1.5.24 already changed
  behaviour. A future `agy` release may break this plugin until it catches up.

## Mobile

The `extensions/dsh2agy/` folder is an AI-HUB phone extension. Install it from
the extension market on the phone; it reaches this host over your network and
polls, because the WebView bridge cannot carry an event stream.

The phone offers the same three conversation tools as the desktop: **复制会话内容**
and **复制会话 ID** in a row's `⋯` menu, a **会话详情** sheet with both timestamps,
the token pair, and the id, and the same **命令权限** shield in the composer for
the open conversation. Every message carries its own copy control. The header's
usage ring opens the same detail sheet.

## Privacy

- The agent talks to Google directly with its own credentials. Nothing is
  forwarded through DSH, and no request is proxied anywhere else.
- The plugin stores two files of its own: your view preferences (hidden
  conversations, collapsed workspaces, per-workspace approval policy) and the
  context usage it observed per conversation. No transcript, no prompts, no
  credentials.

## Troubleshooting

**"agy 未找到"** — set `agyPath`. The message lists every path already tried.

**The panel says "重新连接中…"** — the child process exited. Check that `agy`
runs from a terminal (`agy --version`); the panel reconnects on the next
request.

**A conversation does not appear in the list** — the list reads Antigravity's
own store. If the desktop app has not written it yet, it is not there yet.

## License

MIT. See [LICENSE](LICENSE).
