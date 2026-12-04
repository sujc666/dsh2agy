# dsh2agy

Drive your local **Antigravity** (`agy`) coding agent from DeepSeek Harness —
on the desktop panel, on your phone, or from a tool call.

The agent runs on your machine, keeps its own login, and does the work. DSH is
only the remote control: it never sits in the model path and never spends its
own tokens on your behalf.

## 中文速览

在 DSH 里遥控本机的 Antigravity 代理：桌面侧边面板、手机 AI-HUB 扩展、以及一个 `agy_ask` 工具调用。指令原样送给 `agy`，回复逐字流式回来，工具调用和上下文用量实时可见，它要执行的每条命令都等你批准。会话与 Antigravity 桌面应用共享。

## What you get

- **Streaming replies.** Text arrives as the agent writes it, rendered as Markdown with copy buttons on every block.
- **Tool calls, visible.** Each command the agent runs appears as its own row with status; consecutive calls fold into one strip.
- **Approval before execution.** Anything the agent wants to run stops at a card with the exact command, and waits for you.
- **Your conversations, not a new silo.** The list is the same store the Antigravity desktop app uses, grouped by workspace. Open one and its history replays.
- **Works on the phone.** A companion AI-HUB extension talks to the same host over your own network.
- **A tool for the model.** `agy_ask` lets DSH's own agent hand a task to Antigravity and read back the answer.

## Requirements

- DeepSeek Harness `>= 0.2.0`
- The Antigravity CLI, `agy` (shipped with the Antigravity desktop app)
- Signed in to Antigravity on the same machine

## Install

```bash
# from the profile that should host the plugin
dsh plugin add <this-package>
```

Then enable it and open the **dsh2agy** tab in the right sidebar.

If the plugin cannot find `agy`, it says so and lists the paths it tried. Set
`agyPath` in the plugin config to the full path and reload.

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
| `dataDir` | `~/.dsh/dsh2agy` | Where the plugin keeps its own preferences (hidden conversations, collapsed groups). |

## Mobile

The `extensions/dsh2agy/` folder is an AI-HUB phone extension. Install it from
the extension market on the phone; it reaches this host over your network and
polls, because the WebView bridge cannot carry an event stream.

## Privacy

- The agent talks to Google directly with its own credentials. Nothing is
  forwarded through DSH, and no request is proxied anywhere else.
- The plugin stores one file of its own: your view preferences, a list of
  conversation ids you hid. No transcript, no prompts, no tokens.
- Conversations live in Antigravity's own store, on your disk, where the
  desktop app already keeps them.

## Troubleshooting

**"agy 未找到"** — set `agyPath`. The message lists every path already tried.

**The panel says "重新连接中…"** — the child process exited. Check that `agy`
runs from a terminal (`agy --version`); the panel reconnects on the next
request.

**A conversation does not appear in the list** — the list reads Antigravity's
own store. If the desktop app has not written it yet, it is not there yet.

## License

MIT. See [LICENSE](LICENSE).
