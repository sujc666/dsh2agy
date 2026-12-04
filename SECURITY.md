# Security policy

## What this plugin can do on your machine

Be clear about the trust boundary before you install it:

- It **spawns `agy`** — the Antigravity CLI — as a child process and speaks the
  Agent Client Protocol to it over stdio.
- It **exposes HTTP routes** at `/dsh2agy/*` on your DSH host. Those routes are
  guarded by DSH's own host/origin and login-cookie check, the same check the
  rest of the app uses.
- Through those routes, anyone holding your DSH session can **send prompts to
  your local agent and approve the commands it wants to run**. That is the
  feature; it is also the risk.
- The mobile extension makes the same routes reachable from your phone over your
  network. If you do not want that, do not install the mobile extension — the
  desktop panel works without it.

It does **not** read your credentials, forward your traffic, or proxy requests
to Google. The agent authenticates itself, exactly as it does from a terminal.

## Reporting a vulnerability

Open a private security advisory on GitHub rather than a public issue:
`https://github.com/sujc666/dsh2agy/security/advisories/new`

Please include the DSH version, the plugin version, the `agy` version
(`agy --version`), and the smallest reproduction you can manage.

Expect an acknowledgement within a few days. This is a spare-time project, so
please do not treat a slow reply as a refusal.

## Scope

In scope:

- Route handlers that can be driven into an unintended state by a crafted
  request body, header, or cursor value.
- Any path where a permission request could be approved without the user
  actually clicking.
- Any path where agent output reaches the DOM as executable markup.
- Process or resource leaks reachable by normal use.

Out of scope:

- Vulnerabilities in `agy` itself, or in Antigravity — report those to Google.
- Anything that requires an attacker to already control your DSH session, your
  OS account, or your machine.
- The absence of a feature (for example, no "always allow" button).
