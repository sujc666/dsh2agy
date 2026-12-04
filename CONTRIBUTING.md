# Contributing

Thanks for looking. This is a small plugin; the bar is "does not break the
panel", not "matches a house style".

## Before you open a pull request

```bash
node --check index.js
node --check client.js
# the mobile page's inline script, extracted and checked:
node -e "const fs=require('fs');const h=fs.readFileSync('extensions/dsh2agy/index.html','utf8');fs.writeFileSync(process.env.TEMP+'/m.js',h.match(/<script>([\s\S]*?)<\/script>/)[1])"
node --check "$TEMP/m.js"
```

Then install it into a throwaway profile and click through:

1. Open the panel. It should land on the launchpad, not hijack the conversation
   that is currently open in the Antigravity app.
2. Open a conversation from **最近会话**. Its history should replay.
3. Start a new conversation, send one message, watch it stream.
4. Let the agent ask for permission. The card must show the exact command, and
   **Allow** must be readable.
5. Hide a conversation, then restore it from **已隐藏**.
6. Do steps 1–3 in the mobile extension too, if your change touches it.

## Things that look like style but are not

- **No `@deepseek-ai/*` imports.** A profile plugin cannot resolve them at
  runtime. This is why the Markdown renderer, the icons, and the CSS are all
  hand-written.
- **No CDN, no npm UI packages.** Same reason, plus the plugin must work offline.
- **Theme tokens only** (`--dsw-*` on desktop, `--dsh-theme-*` on mobile).
  Derived shades go through `color-mix()`.
- **The mobile page polls.** Its WebView bridge cannot carry SSE or WebSocket.
  Do not "improve" it into an EventSource.
- **Motion is `transform` and `opacity` only**, and respects
  `prefers-reduced-motion`.

## Two surfaces, one behaviour

`client.js` (React, desktop) and `extensions/dsh2agy/index.html` (plain DOM,
phone) implement the same product twice. When you change a behaviour, change
both, or say in the pull request why only one should change. Shared logic that
must agree is worth extracting into a small module both can import **only if**
it does not require a build step.

## Reporting a bug

Include the DSH version, plugin version, `agy --version`, and what you expected
versus what happened. If the panel is blank, open the developer console and
include the first error — a silent blank panel is almost always a thrown
render.
