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

## Distributing

Two supported channels. The repository is the one in use today; npm is prepared
but not enabled.

### From the repository (current)

Users install straight from Git:

```bash
dsh plugin add github:sujc666/dsh2agy
```

Nothing is built at install time: the whole plugin is plain source, so there is
no `prepare` script and no build-approval prompt. A push to `main` is live for
anyone who reinstalls, which is convenient and also means `main` should always
pass CI.

Tagging a version does not change what `github:` installs — it clones the
default branch. To let users pin code, they can add `#<sha>`; keep the tags for
the changelog and for GitHub Releases.

### To npm (prepared, not enabled)

`package.json` ships with `"private": true` on purpose, so an accidental
`npm publish` fails loudly. If you decide to publish:

1. Remove `"private": true`.
2. Confirm the packed contents actually match `files`:
   ```bash
   npm pack --dry-run
   ```
   Check that `README.md`, `LICENSE`, `SECURITY.md`, `RELEASING.md`,
   `docs/DETAIL.md`, `icon.svg`, and the whole `extensions/` tree are present,
   and that the draft icon sheets in `docs/` are not.
3. `npm publish --access public`.
4. **Verify the artifact, not the message.** A brand-new package name is not
   installable the moment `npm publish` returns: `registry.npmjs.org/<name>` must
   show `dist-tags.latest` equal to the published version **and** its
   `dist.tarball` must download. Until then `npm install` fails.
5. Put `"private": true` back and commit, so the next stray publish fails too.
6. Update the install line in `README.md` — it currently points at `github:`.

## Listing on the plugin market

The market (`dshmarket`, and DSH's own Discover tab) reads
`awesome-dsh-plugin.com/plugins.json`, which is generated from one YAML file per
plugin in the [awesome-dsh-plugin](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin)
repository. Listing is a pull request, not a publish.

Add exactly one file, `data/plugins/sujc666__dsh2agy.yml`:

```yaml
url: https://github.com/sujc666/dsh2agy
name: sujc666/dsh2agy
category: remote
description:
  en: Drives your local Antigravity coding agent from a DSH panel, phone extension, and tool call, with streaming replies and per-command approval.
  zh: 在 DSH 面板、手机扩展和工具调用里遥控本机 Antigravity 代理，流式回复，每条命令先审批。
```

Hard requirements, in the order they bite:

- The repo must be **at least one day old**. This is checked automatically and
  is the reason a freshly created repo cannot be listed yet.
- `package.json` must declare `dsh.bundle` — this one does. Declaring only
  `dsh.client` is the most common reason a submission is rejected.
- The filename must equal the slug the `url` produces: `owner__repo.yml`.
- `description.en` is the only required description; it must be one line and end
  with a period. Quote it if it contains `: `.
- The repo needs the `dsh-plugin` topic — this one has it.
- The description is checked against the code. Do not add numbers or API names
  the plugin does not actually have.

`category: remote` fits: the plugin's purpose is reaching a local agent from
elsewhere. `agi` or `dev` would also be defensible; a maintainer re-files rather
than rejects, so do not deliberate over it.

A prebuilt `tarball:` field is not needed here, because the repo installs from
source with no build step.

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
