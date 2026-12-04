# Releasing

## Version numbers

Two numbers move independently, on purpose:

- **`package.json` `version`** — the DSH bundle. Bump it for any Host or
  desktop-client change.
- **`extensions/dsh2agy/manifest.json` `version`** — the phone extension, which
  AI-HUB tracks separately so a phone can update without touching the bundle.

The phone page does **not** hard-code a version: it reads whatever the host
serves from `/dsh2agy/state`, `/live`, and `/sessions`. Do not reintroduce a
literal there — it drifted on every release.

## Checklist

1. Bump both versions. Keep them describable: `0.13.0` → `0.14.0` for a feature,
   `0.13.1` for a fix.
2. Run what CI runs:
   ```bash
   node --check index.js
   node --check client.js
   # extract and check the mobile script
   node -e "const fs=require('fs');const h=fs.readFileSync('extensions/dsh2agy/index.html','utf8');fs.writeFileSync(process.env.TEMP+'/m.js',h.match(/<script>([\s\S]*?)<\/script>/)[1])"
   node --check "$TEMP/m.js"
   ```
3. Install into a scratch profile and click through the six steps in
   [CONTRIBUTING.md](CONTRIBUTING.md). A green CI run does not prove the panel
   renders.
4. Update `README.md` if behaviour changed, and `docs/DETAIL.md` if the detail
   page is now wrong.
5. Commit, then tag: `git tag v0.14.0 && git push --tags`.

## Publishing to npm

`package.json` ships with `"private": true` on purpose, so an accidental
`npm publish` fails loudly. To release:

1. Remove `"private": true`.
2. Confirm the packed contents actually match `files`:
   ```bash
   npm pack --dry-run
   ```
   Check that `README.md`, `LICENSE`, `SECURITY.md`, `docs/DETAIL.md`,
   `icon.svg`, and the whole `extensions/` tree are present, and that the draft
   icon sheets in `docs/` are not.
3. `npm publish --access public`.
4. Put `"private": true` back and commit, so the next stray publish fails too.

## Publishing the phone extension

AI-HUB reads `extensions/dsh2agy/`. Its `manifest.json` `hostData.service` must
equal `dshMobileDataServices[0].service` in `package.json` (`dsh2agy`), and
`hostData.match` must stay inside `allow` (`/dsh2agy/`). A mismatch is a 403 at
runtime, not an install error — easy to miss until someone opens the page.

`capabilities` should only list what the page uses. It currently declares
`content.read`, `card.write`, and `host.data`; if `card.write` is never
exercised, removing it avoids asking the user for a permission nothing needs.

## When `agy` changes

The ACP surface is not a public contract. After an `agy` upgrade, verify in this
order — each step isolates one layer:

1. `agy --version` still prints, and `agy acp` still starts.
2. `initialize` returns `agentInfo` (the panel shows the version in its usage
   popover).
3. `session/list` returns rows (if this is the only thing broken, the ACP shape
   changed).
4. `session/load` replays a transcript.
5. `session/prompt` streams and `session/cancel` settles it.
6. `session/request_permission` still arrives when the agent wants to run
   something.

If `initialize` works but `session/list` does not, the protocol moved; if
nothing works, the binary moved and `agyPath` discovery needs updating.
