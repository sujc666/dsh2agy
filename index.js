/**
 * Host half of dsh2agy.
 *
 * Owns one long-lived `agy acp` stdio process and exposes it to the Web client
 * over three named HTTP routes plus an SSE event stream. The panel talks to agy
 * directly; the DSH model is not in the path.
 *
 * Nothing here forwards requests to Google: agy builds and signs its own
 * traffic. We only spawn it, feed it prompts, and read what it reports.
 */

import { execFileSync, spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import {
  existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync,
} from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, sep } from 'node:path'
import { createRequire } from 'node:module'
import {
  appendEntry, buildEntry, buildJetboxWriteSummaryRequest, hasConversation, patchProjectInBuffer,
  patchProjectInMetadata, projectOfConversation, projectOfMetadata, roundTrips, setProjectInSummary,
} from './agy-summary-proto.js'

const require = createRequire(import.meta.url)

/**
 * The bundle version, read from the manifest rather than written twice.
 *
 * The phone page shows a version badge, and a hard-coded string there drifted
 * from this file on every release. Serving the value keeps one source of truth.
 */
const BUNDLE_VERSION = (() => {
  try {
    /*
     * Read the file, do not require it.
     *
     * Node caches a required JSON module for the life of the process, so a
     * hot-reloaded plugin kept serving the version it first saw — the panel
     * then claimed the old number after an update. A plain read always sees
     * the file on disk.
     */
    const manifest = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'))
    return String(manifest.version ?? '')
  } catch {
    return ''
  }
})()

export const name = 'dsh2agy'

/**
 * Route prefix. Deliberately outside `/api`: that prefix belongs to the
 * connection service, which answers unknown sub-paths itself before a named
 * route is consulted.
 */
const ROUTE_PREFIX = '/dsh2agy'

/**
 * Deadline for one JSON-RPC round trip, in milliseconds.
 *
 * A cold `agy` boot has to spawn the child, handshake, and enumerate every
 * stored conversation — several hundred of them on a busy machine — which can
 * legitimately take a minute. The deadline exists to turn a wedged child into a
 * visible error, not to hurry a slow one, so it is set well above the worst
 * observed cold start.
 */
const REQUEST_TIMEOUT_MS = 120000

/** Budget for a `session/prompt` turn, which may legitimately run for minutes. */
const TURN_TIMEOUT_MS = 30 * 60 * 1000

/** Keys forwarded to the child so agy can find its system libraries. */
const FORWARD_KEYS = [
  'SystemRoot', 'SYSTEMROOT', 'SystemDrive', 'windir', 'WINDIR',
  'COMSPEC', 'ComSpec', 'PATHEXT', 'PATH',
  'USERPROFILE', 'HOME', 'HOMEDRIVE', 'HOMEPATH',
  'USERNAME', 'USER', 'USERDOMAIN',
  'LOCALAPPDATA', 'APPDATA', 'TEMP', 'TMP', 'TMPDIR',
]

/**
 * Build the child environment.
 *
 * The default profile inherits the real HOME, so the plugin shares the same
 * conversation store the Antigravity desktop app and `agy` CLI already use:
 * a session started here shows up there, and vice versa. A `geminiDir` or
 * `accountHome` override exists for people who deliberately want an isolated
 * login; nothing is copied or impersonated either way.
 *
 * `ELECTRON_RUN_AS_NODE` is dropped: the parent is an Electron process and that
 * variable would corrupt the child.
 */
/**
 * Normalise a Windows `ProxyServer` registry value into a single proxy URL.
 *
 * Windows stores either a bare `host:port` (all protocols) or a semicolon list
 * such as `http=127.0.0.1:7890;https=127.0.0.1:7890`. Return empty when no
 * usable HTTP(S) proxy is present.
 */
function parseWindowsProxy(raw) {
  const text = String(raw ?? '').trim()
  if (text === '') return ''
  let target = text
  if (text.includes('=')) {
    const parts = Object.fromEntries(
      text.split(';').map((seg) => {
        const eq = seg.indexOf('=')
        return eq > 0 ? [seg.slice(0, eq).trim().toLowerCase(), seg.slice(eq + 1).trim()] : ['', '']
      }),
    )
    target = parts.https || parts.http || ''
  }
  if (target === '') return ''
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(target)) return target
  return `http://${target}`
}

/**
 * Discover the proxy `agy` should dial when `proxyUrl` is left empty.
 *
 * Order: explicit config -> inherited env vars -> Windows system proxy
 * (`HKCU\...\Internet Settings`). `agy` itself does not read the Windows
 * Internet Settings registry, so without this a machine behind a local system
 * proxy hangs for 120s on every `session/load` and `session/list`.
 */
function resolveProxy(configured) {
  const explicit = configured?.trim()
  if (explicit) return explicit
  for (const key of ['HTTPS_PROXY', 'HTTP_PROXY', 'https_proxy', 'http_proxy', 'ALL_PROXY', 'all_proxy']) {
    const val = process.env[key]?.trim()
    if (val) return val
  }
  if (process.platform === 'win32') {
    try {
      const regKey = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings'
      const out = execFileSync('reg', ['query', regKey], {
        encoding: 'utf8',
        timeout: 2000,
        windowsHide: true,
      })
      const enabled = /ProxyEnable\s+REG_DWORD\s+0x([0-9a-f]+)/i.exec(out)
      if (!enabled || Number.parseInt(enabled[1], 16) === 0) return ''
      const server = /ProxyServer\s+REG_SZ\s+(.+)/i.exec(out)
      if (!server) return ''
      return parseWindowsProxy(server[1])
    } catch {
      return ''
    }
  }
  return ''
}

function childEnv(config) {
  const env = {}
  for (const key of FORWARD_KEYS) {
    const value = process.env[key]
    if (value !== undefined && value !== '') env[key] = value
  }
  const home = config.accountHome?.trim()
  if (home) {
    const gemini = join(home, '.gemini')
    env.HOME = home
    env.USERPROFILE = home
    env.GEMINI_CLI_HOME = gemini
    env.ANTIGRAVITY_GEMINI_DIR = gemini
    env.ANTIGRAVITY_APP_DATA_DIR = join(gemini, 'antigravity-cli')
    const match = /^([A-Za-z]:)(.*)$/.exec(home)
    if (match) {
      env.HOMEDRIVE = match[1]
      env.HOMEPATH = match[2]
    }
  }
  const proxy = resolveProxy(config.proxyUrl)
  if (proxy) {
    env.HTTP_PROXY = proxy
    env.HTTPS_PROXY = proxy
    env.http_proxy = proxy
    env.https_proxy = proxy
    env.NO_PROXY = 'localhost,127.0.0.1,::1'
    env.no_proxy = 'localhost,127.0.0.1,::1'
  }
  delete env.ELECTRON_RUN_AS_NODE
  return env
}

/**
 * Command-line arguments for the `acp` subcommand.
 *
 * `--gemini-dir` / `--app-data-dir` let the process use an existing store, which
 * is how a session started here becomes visible in the Antigravity app. They
 * are only passed when configured, so the default keeps agy's own discovery.
 */
function childArgs(config) {
  const args = ['acp']
  const geminiDir = config.geminiDir?.trim()
  if (geminiDir) args.push('--gemini-dir', geminiDir)
  const appDataDir = config.appDataDir?.trim()
  if (appDataDir) args.push('--app-data-dir', appDataDir)
  return args
}

/** Collect the visible text of one ACP content block. */
function contentText(content) {
  if (content === null || typeof content !== 'object') return ''
  if (typeof content.text === 'string') return content.text
  return ''
}

/**
 * Where `agy` is installed, in the order worth trying.
 *
 * Ordered by likelihood on a fresh machine so the common case finds the binary
 * on the first probe and the reader never has to read an error.
 */
function agyCandidates() {
  const home = process.env.USERPROFILE ?? homedir()
  const appData = process.env.APPDATA ?? ''
  const list = []
  if (process.platform === 'win32') {
    if (home) list.push(join(home, '.gemini', 'bin', 'agy.exe'))
    if (appData) list.push(join(appData, 'Antigravity', 'agy.exe'))
    list.push('agy.exe', 'agy.cmd')
  } else {
    if (home) list.push(join(home, '.gemini', 'bin', 'agy'))
    list.push('/usr/local/bin/agy', '/opt/homebrew/bin/agy', 'agy')
  }
  return list
}

/**
 * Resolve the agent binary.
 *
 * An explicit `agyPath` always wins and is returned verbatim, so a deliberate
 * override is never silently replaced by a found copy. With no config the
 * candidates are probed and the first existing file wins; a bare command name
 * is returned last so PATH resolution still gets its chance.
 */
function resolveAgy(configured) {
  const explicit = configured?.trim()
  if (explicit) return explicit
  for (const candidate of agyCandidates()) {
    // A bare name is a PATH lookup, not a file to stat.
    if (!candidate.includes(sep) && !candidate.includes('/')) return candidate
    try {
      if (statSync(candidate).isFile()) return candidate
    } catch {
      // Not here; try the next location.
    }
  }
  return null
}

/** Explain a missing binary with the paths already searched. */
function missingAgyMessage() {
  const tried = agyCandidates()
    .filter((c) => c.includes(sep) || c.includes('/'))
    .map((c) => `  - ${c}`)
    .join('\n')
  return 'agy 未找到。请在插件配置里填写 agyPath（Antigravity CLI 的完整路径）。已尝试：\n' + tried
}

/**
 * One `agy acp` stdio connection framed as newline-delimited JSON-RPC.
 *
 * The agent speaks first on stdout only; every frame the panel needs arrives as
 * a `session/update` notification or a `session/request_permission` request.
 */
class AgyConnection {
  constructor(config, emit) {
    this.config = config
    this.emit = emit
    this.nextId = 1
    this.pending = new Map()
    this.buffer = ''
    this.child = null
    this.sessionId = null
    this.ready = null
    this.closed = false
    /** Text of the reply being assembled for the current turn. */
    this.lastAssistantText = ''
    /** Latest context-window reading reported by the agent. */
    this.lastUsage = null
    /** Title the agent gave the bound conversation, when it reported one. */
    this.lastTitle = ''
    /** Normalized workspace directory of the currently bound conversation. */
    this.lastCwd = ''
    /** Agent identity reported at handshake, e.g. name and version. */
    this.agentInfo = null
    /** Transcript captured while `session/load` replays a stored conversation. */
    this.replay = null
    /** True only while a replay is being captured. */
    this.replaying = false
    /** Session id currently being replayed by `session/load`. */
    this.replayingSessionId = null
    /** Serializes `session/load` replays so overlapping opens never clobber `this.replay`. */
    this.loadQueue = Promise.resolve()
    /** Serializes turns: agy handles one prompt at a time per session. */
    this.queue = Promise.resolve()
    /** Turns accepted but not yet started; 0 means the agent is idle. */
    this.pendingTurns = 0
    /** Session id currently executing a prompt turn inside this connection. */
    this.busySessionId = null
    /** Remembered normalized cwd per session id so fresh sessions never fall back to desktop. */
    this.sessionCwds = new Map()
    /** In-flight turn rows per session id so opening a running session never calls session/load. */
    this.liveTurns = new Map()
    /** Sessions created via session/new in this process before their first full cache entry. */
    this.freshSessions = new Set()
    /**
     * Directory the current child was spawned in, normalized.
     *
     * `agy acp` keeps ONE workspace set per process and every `session/new`
     * adds its cwd to that set, so a long-lived child stamps every new
     * conversation with every folder it has ever seen. Spawning in the target
     * directory and restarting on a workspace change keeps each conversation
     * on exactly the folder the reader picked.
     */
    this.processCwd = ''
    /** Directory the next child should be spawned in. */
    this.wantedCwd = ''
    /** Serializes process restarts so a workspace switch happens exactly once. */
    this.processQueue = Promise.resolve()
  }

  /**
   * Make sure the agent process is running in `cwd`.
   *
   * Restarting is the only way to reset agy's accumulated workspace set: the
   * ACP surface has no "forget this workspace" call, and `session/new` has no
   * project or directory-list parameter. A workspace change therefore means a
   * new child process. That is safe while idle and refused while a turn runs.
   */
  async #ensureProcess(cwd) {
    const wanted = normalizeCwd(cwd) || (typeof cwd === 'string' ? cwd : '')
    /*
     * Serialize: two callers arriving together must not both decide to reset.
     * The second waits, re-checks, and finds the process already correct.
     */
    const run = async () => {
      if (this.ready !== null && (wanted === '' || this.processCwd === wanted)) {
        await this.start()
        return
      }
      if (this.busySessionId !== null || this.pendingTurns > 0) {
        const error = new Error('当前有会话正在运行或排队中，为避免中断任务，暂不切换工作区。')
        error.statusCode = 409
        throw error
      }
      if (this.child !== null) this.#resetChild()
      this.wantedCwd = wanted
      await this.start()
    }
    const next = this.processQueue.then(run, run)
    this.processQueue = next.catch(() => undefined)
    return next
  }

  /** Kill the child and forget everything that belonged to it. */
  #resetChild() {
    if (this.child !== null) {
      try {
        this.child.kill()
      } catch {
        // A child that already exited needs no second kill.
      }
    }
    for (const { reject } of this.pending.values()) reject(new Error('agy connection reset'))
    this.pending.clear()
    this.child = null
    this.buffer = ''
    this.sessionId = null
    this.ready = null
    this.processCwd = ''
    this.busySessionId = null
    this.pendingTurns = 0
    this.lastTitle = ''
    this.lastUsage = null
    this.lastAssistantText = ''
    this.lastCwd = ''
    this.liveTurns.clear()
    this.freshSessions.clear()
    // `sessionCwds` is a cache of where each conversation lives, read from the
    // store; it stays valid across a child restart and is what makes the next
    // spawn land in the right directory.
    markSessionsStale()
  }

  /** Start the process and complete the ACP handshake. Idempotent once ready. */
  async start() {
    if (this.ready !== null) return this.ready
    this.ready = this.#boot()
    try {
      await this.ready
    } catch (error) {
      this.ready = null
      throw error
    }
    return this.ready
  }

  async #boot() {
    /*
     * Resolve the binary instead of demanding an absolute path.
     *
     * A published plugin must work on a machine that never saw the author's
     * profile: an empty config resolves `agy` from PATH, and the usual install
     * locations are tried next. Only when all of those miss is the reader told
     * to set `agyPath` — and the message names the places already searched, so
     * the fix is obvious rather than a guess.
     */
    const agy = resolveAgy(this.config.agyPath)
    if (agy === null) throw new Error(missingAgyMessage())

    /*
     * Spawn inside the workspace we intend to use.
     *
     * `agy acp` folds its own cwd into every conversation's workspace list, so
     * a child started in the profile directory stamps that directory onto each
     * new conversation — the extra workspace the reader sees.
     *
     * A UNC path is the exception: `agy` started with a `\\wsl.localhost\...`
     * working directory fails to read its own credentials here ("Authentication
     * required"), so UNC targets keep their previous behaviour — spawn locally
     * and let `session/new` carry the directory.
     */
    const wanted = this.wantedCwd || normalizeCwd(this.config.cwd) || process.cwd()
    let usableCwd = wanted
    try {
      const isUnc = /^\\\\/.test(wanted)
      if (isUnc || !(existsSync(usableCwd) && statSync(usableCwd).isDirectory())) {
        usableCwd = process.cwd()
      }
    } catch {
      usableCwd = process.cwd()
    }

    this.emit({ type: 'starting' })
    /*
     * A killed child still emits `exit`, and that event must never tear down
     * its replacement. Every handler below therefore compares the child it
     * fired for with the current one and ignores itself when superseded.
     */
    const child = spawn(agy, childArgs(this.config), {
      cwd: usableCwd,
      env: childEnv(this.config),
      stdio: ['pipe', 'pipe', 'pipe'],
      windowsHide: true,
    })
    this.child = child
    // Track the *requested* directory, not the fallback: a UNC workspace keeps
    // one long-lived process instead of restarting on every request.
    this.processCwd = wanted

    const current = () => this.child === child
    child.on('error', (error) => { if (current()) this.#fail(error) })
    child.on('exit', (code) => {
      if (!current()) return
      if (!this.closed) this.#fail(new Error(`agy exited with code ${code}`))
    })
    child.stderr.on('data', (chunk) => {
      if (!current()) return
      const text = chunk.toString('utf8')
      const line = text.trim().split('\n').pop() ?? ''
      if (line) this.emit({ type: 'log', text: line.slice(0, 400) })
    })
    child.stdout.on('data', (chunk) => { if (current()) this.#ingest(chunk) })

    const init = await this.#request('initialize', {
      protocolVersion: 1,
      clientCapabilities: {},
    })
    // Remember what the agent says about itself; the panel shows the version
    // and the input capabilities it advertised (image in, audio not).
    this.agentInfo = {
      name: init?.agentInfo?.name ?? 'agy',
      version: init?.agentInfo?.version ?? '',
      image: init?.agentCapabilities?.promptCapabilities?.image === true,
      audio: init?.agentCapabilities?.promptCapabilities?.audio === true,
      embeddedContext: init?.agentCapabilities?.promptCapabilities?.embeddedContext === true,
    }
    this.emit({
      type: 'log',
      text: `agy ${init?.agentInfo?.version ?? '?'} ready`,
    })
    return init
  }

  /**
   * List the conversations this agy store already holds, newest first.
   *
   * ACP reports only id/title/cwd/updatedAt, so the summary database beside it
   * is read (read-only) to learn each conversation's run state and workspace.
   * When that database is unavailable the list still works, just without the
   * extra columns.
   */
  async listSessions() {
    await this.start()
    const response = await this.#request('session/list', {})
    const rows = Array.isArray(response?.sessions) ? response.sessions : []
    const extra = readSummaryExtras(this.config)
    return rows
      .map((row) => {
        const meta = extra.get(row.sessionId) ?? {}
        const title = (typeof row.title === 'string' && row.title.trim() !== '')
          ? row.title.trim()
          : (typeof meta.title === 'string' && meta.title.trim() !== '' ? meta.title.trim() : row.sessionId)
        const cwd = normalizeCwd(meta.cwd) || normalizeCwd(row.cwd)
        if (cwd !== '') this.sessionCwds.set(row.sessionId, cwd)
        const workspace = meta.workspace || workspaceFromPath(cwd || row.cwd)
        const observed = meta.running === true || row.sessionId === this.busySessionId
        const usage = getSessionUsage(this.config, row.sessionId)
        return {
          sessionId: row.sessionId,
          title,
          cwd: cwd || row.cwd || '',
          updatedAt: row.updatedAt || meta.updatedAt || '',
          createdAt: meta.createdAt || '',
          usage,
          running: markRunning(row.sessionId, observed),
          workspace,
          steps: meta.steps ?? 0,
        }
      })
      .sort((a, b) => {
        // A running conversation sorts first: that is the one being watched.
        if (a.running !== b.running) return a.running ? -1 : 1
        return String(b.updatedAt).localeCompare(String(a.updatedAt))
      })
  }

  /** Look up the normalized workspace directory of an existing session. */
  resolveKnownCwd(sessionId) {
    if (sessionId && sessionId === this.sessionId && this.lastCwd !== '') {
      return this.lastCwd
    }
    const remembered = sessionId ? this.sessionCwds.get(sessionId) : ''
    if (remembered) return remembered
    const cached = sessionCache.rows?.find((row) => row.sessionId === sessionId)
    const cachedCwd = normalizeCwd(cached?.cwd)
    if (cachedCwd !== '') {
      if (sessionId) this.sessionCwds.set(sessionId, cachedCwd)
      return cachedCwd
    }
    const extraCwd = sessionId ? normalizeCwd(readSummaryExtras(this.config).get(sessionId)?.cwd) : ''
    if (extraCwd !== '') {
      this.sessionCwds.set(sessionId, extraCwd)
      return extraCwd
    }
    return normalizeCwd(this.config.cwd) || process.cwd()
  }

  /** Append or merge one live turn row for a running session. */
  #appendLiveRow(sessionId, row) {
    if (!sessionId || !row) return
    let rows = this.liveTurns.get(sessionId)
    if (rows === undefined) {
      rows = []
      this.liveTurns.set(sessionId, rows)
    }
    if (row.role === 'tool') {
      const idx = rows.findIndex((entry) => entry.role === 'tool' && entry.id === row.id)
      if (idx >= 0) rows[idx] = row
      else rows.push(row)
      return
    }
    const prev = rows[rows.length - 1]
    if (prev !== undefined && prev.role === row.role
      && (row.role === 'agent' || row.role === 'thought')) {
      prev.text += row.text
      return
    }
    rows.push({ ...row })
  }

  /** Return a shallow copy of the in-flight turn rows for `sessionId`. */
  getLiveRows(sessionId) {
    const rows = this.liveTurns.get(sessionId)
    return Array.isArray(rows) ? rows.map((row) => ({ ...row })) : []
  }

  /**
   * Adopt one conversation, creating a fresh one when `sessionId` is absent.
   *
   * A resumed conversation keeps its history on the agent side, so the panel
   * continues an existing Antigravity thread rather than starting over.
   * For a new conversation, an explicit `customCwd` overrides the default
   * working directory after verifying that the target directory exists.
   */
  async useSession(sessionId, customCwd) {
    const target = sessionId?.trim()
    let cwd
    if (target) {
      cwd = normalizeCwd(customCwd) || this.resolveKnownCwd(target)
    } else if (typeof customCwd === 'string' && customCwd.trim() !== '') {
      const resolved = normalizeCwd(customCwd)
      if (resolved === '') {
        const error = new Error('工作区路径无效')
        error.statusCode = 400
        throw error
      }
      let isDir = false
      try {
        isDir = existsSync(resolved) && statSync(resolved).isDirectory()
      } catch {
        isDir = false
      }
      if (!isDir) {
        const error = new Error(`工作区目录不存在：${resolved}`)
        error.statusCode = 400
        throw error
      }
      cwd = resolved
    } else {
      cwd = normalizeCwd(this.config.cwd) || process.cwd()
    }
    /*
     * Only a NEW conversation needs the process to sit in its folder.
     *
     * `session/new` records the process's cwd as the conversation's workspace,
     * so creating one in the wrong place pollutes the thread. Resuming or
     * loading an existing conversation already has its workspace stored, and
     * restarting the child just to match it makes `session/load` race its own
     * startup on large stores — so existing conversations keep the running
     * process and simply pass `cwd` in the request.
     */
    if (!target) await this.#ensureProcess(cwd)
    else await this.start()
    const response = target
      ? await this.#request('session/resume', { sessionId: target, cwd, mcpServers: [] })
      : await this.#request('session/new', { cwd, mcpServers: [] })
    const adopted = response?.sessionId ?? target
    if (adopted === undefined || adopted === null) throw new Error('agy returned no session id')
    if (this.sessionId !== adopted) {
      // Clear stale metadata from the previous conversation so /live and /state
      // never paint an old title or token count onto a fresh conversation.
      this.lastTitle = ''
      this.lastUsage = target ? getSessionUsage(this.config, adopted) : null
    }
    this.sessionId = adopted
    this.lastCwd = cwd
    this.sessionCwds.set(adopted, cwd)
    if (!target) {
      this.freshSessions.add(adopted)
      /*
       * A new conversation inherits the draft policy.
       *
       * The launchpad's pill edits `draftPermission`, which is what the next
       * conversation should start with. Without this the choice made before the
       * conversation existed would be silently discarded, and the new thread
       * would fall back to "ask" while the pill still showed something else.
       */
      const prefs = readPreferences(this.config)
      if (prefs.draftPermission === 'auto' || prefs.draftPermission === 'deny') {
        prefs.sessionPermissions[adopted] = prefs.draftPermission
        try {
          writePreferences(this.config, prefs)
        } catch {
          // A failed write must not fail the conversation itself.
        }
      }
      /*
       * File the conversation under the project that owns its folder.
       *
       * `agy acp` always records `default-cli-project`, which the desktop app
       * lists under "CLI Project" — so a conversation started here never showed
       * up under the folder it belongs to. The row is written once the summary
       * store has flushed it, so this is deferred briefly rather than raced.
       */
      this.#assignProjectWhenStored(adopted, cwd)
    }
    markSessionsStale()
    this.emit({
      type: 'session',
      sessionId: adopted,
      resumed: target !== undefined,
      cwd,
      workspace: workspaceFromPath(cwd),
    })
    return adopted
  }

  /**
   * Load an existing conversation and replay its transcript.
   *
   * `session/load` re-sends the stored turns as ordinary `session/update`
   * notifications, so the replay is captured into a transcript instead of
   * being forwarded as if it were live output. Calls are serialized so two
   * concurrent opens cannot overwrite each other's `replay` buffer.
   */
  loadHistory(sessionId) {
    const run = async () => {
      if (this.busySessionId !== null) {
        const error = new Error('当前有会话正在运行中，为避免中断任务，暂不调用 session/load。')
        error.statusCode = 409
        throw error
      }
      // Loading an existing conversation never needs a fresh process: its
      // workspace is already stored, and a restart here would race the replay.
      await this.start()
      const cwd = this.resolveKnownCwd(sessionId)
      const captured = []
      this.replay = captured
      this.replaying = true
      this.replayingSessionId = sessionId
      try {
        const response = await this.#request('session/load', {
          sessionId,
          cwd,
          mcpServers: [],
        })
        const adopted = response?.sessionId ?? sessionId
        if (this.sessionId !== adopted) {
          this.lastTitle = ''
          this.lastUsage = getSessionUsage(this.config, adopted)
        }
        this.sessionId = adopted
        this.lastCwd = cwd
        this.sessionCwds.set(adopted, cwd)
        this.freshSessions.delete(adopted)
      } finally {
        this.replaying = false
        this.replayingSessionId = null
        this.replay = null
      }
      this.emit({
        type: 'session',
        sessionId: this.sessionId,
        resumed: true,
        cwd,
        workspace: workspaceFromPath(cwd),
      })
      return captured
    }
    const next = this.loadQueue.then(run, run)
    this.loadQueue = next.catch(() => undefined)
    return next
  }

  /** Adopt a session if none is bound yet. */
  async #ensureSession() {
    if (this.sessionId !== null) return this.sessionId
    return this.useSession(undefined)
  }

  /**
   * Retry the project assignment until the summary row exists.
   *
   * `session/new` returns before agy has flushed the conversation into
   * `conversation_summaries`, so an immediate UPDATE would match nothing. A few
   * short retries are enough; after that the conversation simply keeps the
   * default project, which is what happened before this existed.
   */
  #assignProjectWhenStored(sessionId, cwd, options = {}) {
    const projectId = ensureProjectFor(this.config, cwd)
    if (projectId === '') return
    const forcePush = options?.forcePush === true
    /*
     * Keep after it until ALL durable stores agree AND the live hub has the
     * latest summary.
     *
     * Four things can undo or hide a single write:
     *   - `conversations/<id>.db` (`trajectory_metadata_blob`) may not exist yet
     *     when `session/new` returns, and loading the conversation later
     *     re-derives the summary from that blob;
     *   - `agy` rewrites both the conversation db and `conversation_summaries.db`
     *     when a turn finishes and again a few seconds later when the title is
     *     generated;
     *   - the live Antigravity Desktop hub (`language_server --subclient_type hub`)
     *     holds summaries in memory and never reloads `agyhub_summaries_proto.pb`
     *     from disk while running, so it must be updated via `JetboxWriteSummary`;
     *   - `jetbox_summaries_proto.pb` having the project id does NOT mean
     *     `agyhub_summaries_proto.pb` has it.
     */
    const delays = [600, 1500, 3500, 7000, 12000, 20000]
    let pushedAfterSettle = !forcePush
    let followUpDone = !forcePush
    const attempt = async (index) => {
      if (this.closed) return
      const metaProj = conversationMetadataProjectOf(this.config, sessionId)
      const hubProj = hubProjectOf(this.config, sessionId)
      const allAligned = metaProj === projectId && hubProj === projectId
      if (allAligned && pushedAfterSettle && followUpDone) {
        markSessionsStale()
        return
      }
      try {
        const ok = await assignProject(this.config, sessionId, projectId)
        if (ok) {
          if (!pushedAfterSettle) {
            pushedAfterSettle = true
          } else if (!followUpDone && index >= 2) {
            // One follow-up push ~4s after settle catches async title generation.
            followUpDone = true
          }
        }
      } catch {
        // Retry on the next tick.
      }
      if (index >= delays.length) return
      const timer = setTimeout(() => { void attempt(index + 1) }, delays[index])
      timer.unref?.()
    }
    void attempt(0)
  }

  #ingest(chunk) {
    this.buffer += chunk.toString('utf8')
    let index
    while ((index = this.buffer.indexOf('\n')) >= 0) {
      const line = this.buffer.slice(0, index).trim()
      this.buffer = this.buffer.slice(index + 1)
      if (!line) continue
      let frame
      try {
        frame = JSON.parse(line)
      } catch {
        continue
      }
      this.#route(frame)
    }
  }

  #route(frame) {
    if (frame.method === 'session/update') {
      this.#update(frame.params)
      return
    }
    if (frame.method === 'session/request_permission') {
      this.#permission(frame)
      return
    }
    if (frame.id !== undefined && this.pending.has(frame.id)) {
      const { resolve, reject } = this.pending.get(frame.id)
      this.pending.delete(frame.id)
      if (frame.error) reject(new Error(frame.error.message ?? 'agy request failed'))
      else resolve(frame.result)
    }
  }

  #update(params) {
    const update = params?.update
    if (update === null || typeof update !== 'object') return
    const kind = update.sessionUpdate

    // Capture context usage even during replay so every opened session records
    // its real token count into the persistent usage map.
    if (kind === 'usage_update') {
      const nextUsage = { used: Number(update.used) || 0, size: Number(update.size) || 0 }
      const targetId = this.replaying ? (this.replayingSessionId ?? this.sessionId) : (this.busySessionId ?? this.sessionId)
      if (targetId && nextUsage.size > 0) {
        recordSessionUsage(this.config, targetId, nextUsage)
      }
      if (!this.replaying || targetId === this.sessionId) {
        this.lastUsage = nextUsage
        this.emit({ type: 'usage', ...this.lastUsage })
      }
      return
    }

    // A replayed transcript is captured, not forwarded: the panel renders it as
    // history in one pass, and live subscribers must not see old turns arrive
    // as new output.
    if (this.replaying === true && this.replay !== null) {
      const record = this.#replayRecord(kind, update)
      if (record !== null) this.replay.push(record)
      return
    }

    if (kind === 'agent_message_chunk') {
      const text = contentText(update.content)
      if (text) {
        this.lastAssistantText += text
        if (this.busySessionId !== null) {
          this.#appendLiveRow(this.busySessionId, { role: 'agent', text })
        }
        this.emit({ type: 'chunk', text })
      }
      return
    }
    // Current agy (1.5.23) sends no thought chunks, but the field exists in the
    // protocol; forwarding it costs nothing and shows up if upstream adds it.
    if (kind === 'agent_thought_chunk') {
      const text = contentText(update.content)
      if (text) {
        if (this.busySessionId !== null) {
          this.#appendLiveRow(this.busySessionId, { role: 'thought', text })
        }
        this.emit({ type: 'thought', text })
      }
      return
    }
    if (kind === 'tool_call' || kind === 'tool_call_update') {
      const toolRow = {
        id: update.toolCallId ?? randomUUID(),
        title: update.title ?? update.name ?? 'tool',
        detail: update.rawInput ?? update.args ?? null,
        status: update.status ?? (kind === 'tool_call' ? 'pending' : 'completed'),
      }
      if (this.busySessionId !== null) {
        this.#appendLiveRow(this.busySessionId, { role: 'tool', ...toolRow })
      }
      this.emit({ type: 'tool', ...toolRow })
      return
    }
    if (kind === 'session_info_update') {
      this.lastTitle = update.title ?? ''
      this.emit({ type: 'title', title: this.lastTitle })
    }
  }

  /**
   * Turn one replayed update into a transcript row.
   *
   * The agent replays both sides as chunks, so consecutive chunks of the same
   * speaker are merged later by the panel; here a row keeps only what it needs.
   */
  #replayRecord(kind, update) {
    if (kind === 'user_message_chunk') {
      const text = contentText(update.content)
      return text ? { role: 'user', text } : null
    }
    if (kind === 'agent_message_chunk') {
      const text = contentText(update.content)
      return text ? { role: 'agent', text } : null
    }
    if (kind === 'agent_thought_chunk') {
      const text = contentText(update.content)
      return text ? { role: 'thought', text } : null
    }
    if (kind === 'tool_call' || kind === 'tool_call_update') {
      return {
        role: 'tool',
        id: update.toolCallId ?? randomUUID(),
        title: update.title ?? update.name ?? 'tool',
        detail: update.rawInput ?? update.args ?? null,
        status: update.status ?? (kind === 'tool_call' ? 'pending' : 'completed'),
      }
    }
    return null
  }

  /**
   * Surface a permission request to the panel and wait for its decision.
   *
   * The panel is outside a model turn, so `ctx.approval` cannot be used here.
   * The request is answered inline instead; an unanswered request fails closed
   * when its turn is abandoned.
   *
   * `allow_once` always wins over `allow_always`: a standing grant must never
   * ride on a click the user made for one command.
   */
  #permission(frame) {
    const requestId = randomUUID()
    const tool = frame.params?.toolCall ?? {}
    const options = frame.params?.options ?? []
    const allowOnce = options.find((option) => option.kind === 'allow_once')
    const allowAlways = options.find((option) => option.kind === 'allow_always')
    const allow = allowOnce ?? allowAlways
    const deny = options.find((option) => option.kind === 'reject_once')
      ?? options.find((option) => option.kind === 'reject_always')
    const title = tool.title ?? tool.name ?? 'Permission required'
    const detail = tool.rawInput ?? tool.args ?? null
    const allowLabel = allowOnce !== undefined ? 'Allow once' : 'Always allow'
    const standing = allowOnce === undefined && allowAlways !== undefined

    /*
     * Apply the conversation's own policy before pausing for manual input.
     *
     * The policy is per conversation, so the answer follows the thread the
     * request came from rather than the folder it happens to sit in.
     */
    const policy = getSessionPermission(readPreferences(this.config), this.busySessionId ?? this.sessionId)
    if (policy === 'auto' || policy === 'deny') {
      const chosen = policy === 'auto' ? allow : deny
      const decision = policy === 'auto' ? 'allowed' : 'denied'
      if (chosen === undefined) {
        this.#write({
          jsonrpc: '2.0',
          id: frame.id,
          result: { outcome: { outcome: 'cancelled' } },
        })
      } else {
        this.#write({
          jsonrpc: '2.0',
          id: frame.id,
          result: { outcome: { outcome: 'selected', optionId: chosen.optionId } },
        })
      }
      const event = {
        type: 'permission',
        requestId,
        title,
        detail,
        allowLabel,
        standing,
        resolved: decision,
        auto: true,
      }
      if (this.busySessionId !== null) {
        this.#appendLiveRow(this.busySessionId, { role: 'permission', ...event })
      }
      this.emit(event)
      return
    }

    this.emit({
      type: 'permission',
      requestId,
      title,
      detail,
      allowLabel,
      standing,
    })
    /*
     * The agent is now waiting on a human, which is the one moment a
     * notification is genuinely useful: nothing moves until someone answers.
     */
    this.emit({
      type: 'notify',
      kind: 'attention',
      sessionId: this.busySessionId,
      title: title || '',
      text: detail || '',
    })
    this.pendingPermissions ??= new Map()
    this.pendingPermissions.set(requestId, { frame, allow, deny })
  }

  /** Answer one pending permission request from the panel. */
  answerPermission(requestId, decision) {
    const entry = this.pendingPermissions?.get(requestId)
    if (entry === undefined) return false
    this.pendingPermissions.delete(requestId)
    const chosen = decision === 'allow' ? entry.allow : entry.deny
    this.emit({
      type: 'permission-resolved',
      requestId,
      decision: decision === 'allow' ? 'allowed' : 'denied',
    })
    if (chosen === undefined) {
      this.#write({
        jsonrpc: '2.0',
        id: entry.frame.id,
        result: { outcome: { outcome: 'cancelled' } },
      })
      return true
    }
    this.#write({
      jsonrpc: '2.0',
      id: entry.frame.id,
      result: { outcome: { outcome: 'selected', optionId: chosen.optionId } },
    })
    return true
  }

  /**
   * Send one prompt and resolve when the turn settles.
   *
   * Turns are serialized: agy rejects a second prompt while one is running, and
   * both the panel and the tool can arrive concurrently.
   */
  /**
   * Queue one turn behind whatever is already running.
   *
   * `agy` answers one `session/prompt` at a time, so a second message must wait
   * rather than be dropped or interleaved. The queue is what makes that safe;
   * `pendingTurns` exposes its depth so a surface can say "queued" instead of
   * pretending the message was lost.
   */
  async prompt(text) {
    this.pendingTurns += 1
    this.emit({ type: 'queued', depth: this.pendingTurns })
    const turn = this.queue.then(() => this.#runTurn(text))
    // A failed turn must not poison the queue for the next caller.
    this.queue = turn.catch(() => undefined)
    return turn.finally(() => {
      this.pendingTurns = Math.max(0, this.pendingTurns - 1)
      this.emit({ type: 'queued', depth: this.pendingTurns })
    })
  }

  async #runTurn(text) {
    const sessionId = await this.#ensureSession()
    /*
     * File a brand-new conversation under its folder's project.
     *
     * `/send` with `newSession` calls `useSession(undefined, cwd)`, which already
     * schedules this, but a conversation created by the launchpad draft or by
     * the tool path can reach here first. Doing it here as well covers both, and
     * `assignProject` is idempotent.
     */
    this.#assignProjectWhenStored(sessionId, this.lastCwd)
    // A reply is assembled from the chunks of exactly one turn; resetting here
    // keeps the tool path and the panel path from sharing a stale transcript.
    this.lastAssistantText = ''
    this.busySessionId = sessionId
    this.#appendLiveRow(sessionId, { role: 'user', text })
    this.emit({ type: 'turn-start', sessionId })
    try {
      const result = await this.#request('session/prompt', {
        sessionId,
        prompt: [{ type: 'text', text }],
      }, TURN_TIMEOUT_MS)
      if (result?.usage && typeof result.usage === 'object') {
        const used = Number(result.usage.used ?? result.usage.totalTokens ?? 0)
        const size = Number(result.usage.size ?? result.usage.contextSize ?? this.lastUsage?.size ?? 0)
        if (Number.isFinite(used) && Number.isFinite(size) && size > 0) {
          const nextUsage = { used, size }
          recordSessionUsage(this.config, sessionId, nextUsage)
          this.lastUsage = nextUsage
        }
      }
      invalidateSessions()
      this.emit({
        type: 'turn-end',
        stopReason: result?.stopReason ?? 'end_turn',
        usage: result?.usage ?? null,
      })
      return result
    } catch (error) {
      this.emit({ type: 'turn-end', stopReason: 'error', error: String(error?.message ?? error) })
      throw error
    } finally {
      const liveRows = this.getLiveRows(sessionId)
      if (liveRows.length > 0) {
        const cached = historyCache.get(sessionId)
        if (cached !== undefined && Array.isArray(cached.rows) && cached.rows.length > 0) {
          historyCache.set(sessionId, { rows: [...cached.rows, ...liveRows], at: Date.now() })
        } else if (this.freshSessions.has(sessionId)) {
          historyCache.set(sessionId, { rows: liveRows, at: Date.now() })
          this.freshSessions.delete(sessionId)
        }
      }
      this.liveTurns.delete(sessionId)
      this.busySessionId = null
      /*
       * Announce the finished turn.
       *
       * The panel may be closed, or on another conversation; a `notify` event
       * lets any open surface raise a system notification. It is emitted after
       * `turn-end` so a listener always sees the settled state first.
       */
      this.emit({
        type: 'notify',
        kind: 'done',
        sessionId,
        title: this.lastTitle || '',
        text: this.lastAssistantText ? this.lastAssistantText.slice(0, 160) : '',
      })
      /*
       * File and push the conversation AFTER the turn settles.
       *
       * `agy` rewrites both the conversation db and the summary row when a turn
       * completes (putting `project_id` back to `default-cli-project`), and then
       * updates the summary again a few seconds later with the generated title.
       * `forcePush` guarantees the live desktop hub receives the settled state
       * and title even when the project id already matched.
       */
      this.#assignProjectWhenStored(sessionId, this.lastCwd, { forcePush: true })
    }
  }

  /**
   * Cancel the turn currently running, if any.
   *
   * `session/cancel` is a notification: the agent answers by settling the
   * in-flight `session/prompt` with `stopReason: "cancelled"`, so this only
   * asks and reports whether there was anything to ask about.
   */
  cancelTurn() {
    const sessionId = this.busySessionId
    if (sessionId === null) return false
    this.#write({ jsonrpc: '2.0', method: 'session/cancel', params: { sessionId } })
    this.emit({ type: 'cancel-requested', sessionId })
    return true
  }

  #write(frame) {
    if (this.child === null || this.child.stdin.destroyed) return
    this.child.stdin.write(JSON.stringify(frame) + '\n')
  }

  /**
   * Send one JSON-RPC request and await its reply.
   *
   * Every request carries a deadline: a child that accepts a frame and then
   * wedges (or dies without flushing its stdio) would otherwise leave the
   * caller — a route handler or the `agy_ask` tool — awaiting a promise that
   * can never settle, with no error for the user to act on.
   */
  #request(method, params, timeoutMs = REQUEST_TIMEOUT_MS) {
    const id = this.nextId++
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        if (!this.pending.delete(id)) return
        reject(new Error(`${method} timed out after ${Math.round(timeoutMs / 1000)}s`))
      }, timeoutMs)
      // Do not hold the event loop open for the sole purpose of this deadline.
      timer.unref?.()
      this.pending.set(id, {
        resolve: (value) => { clearTimeout(timer); resolve(value) },
        reject: (error) => { clearTimeout(timer); reject(error) },
      })
      this.#write({ jsonrpc: '2.0', id, method, params })
    })
  }

  /**
   * Tear the child down and fail every waiter.
   *
   * The child must be killed here, not merely forgotten: leaving the reference
   * in place meant each crash spawned a second `agy` on the next request while
   * the orphan kept its model session and stdio pipes alive.
   *
   * `processCwd` is cleared too: the next `#ensureProcess` must not believe a
   * dead child is already sitting in the wanted directory.
   */
  #fail(error) {
    const message = String(error?.message ?? error)
    this.emit({ type: 'fatal', message })
    for (const { reject } of this.pending.values()) reject(new Error(message))
    this.pending.clear()
    if (this.child !== null) {
      try {
        this.child.kill()
      } catch {
        // A child that already exited needs no second kill.
      }
      this.child = null
    }
    this.buffer = ''
    this.sessionId = null
    this.ready = null
    this.busySessionId = null
    this.processCwd = ''
  }

  /** Terminate the child and drop every pending request. */
  dispose() {
    this.closed = true
    if (this.child !== null) {
      try {
        this.child.kill()
      } catch {
        // A child that already exited needs no cleanup.
      }
      this.child = null
    }
    for (const { reject } of this.pending.values()) reject(new Error('agy connection disposed'))
    this.pending.clear()
    this.pendingPermissions?.clear()
  }
}

/**
 * Sessions recently observed as running, keyed by conversation id.
 *
 * The desktop app commits an idle summary between steps, so a single read can
 * miss an actively running conversation. Remembering the last observation for a
 * short window keeps the running banner steady instead of flickering.
 */
/*
 * Cached conversation list.
 *
 * `session/list` makes agy scan its own store, which took ~90 s on a machine
 * with 352 conversations — far too long to block a panel open on. The rows are
 * cached, so only the first call after a cold boot pays that cost; the panel
 * paints from cache immediately and refreshes in the background.
 */
/*
 * Cached conversation list.
 *
 * `session/list` makes agy walk every stored conversation, and this store is
 * 191 MB across 41 files, so a cold call can exceed a minute. The cache is
 * therefore never allowed to expire in a way that blocks a reader: once any
 * rows are known they are served forever, and refreshes happen behind them.
 */
const sessionCache = { rows: null, at: 0, lastError: '' }
/** How long a copy is considered fresh enough to skip a background refresh. */
const SESSION_CACHE_MS = 60000
/** A refresh that has run this long is reported as "still reading" to callers. */
const SESSION_SLOW_MS = 30000

/**
 * Persist the conversation list beside the preferences.
 *
 * The cold `session/list` costs over a minute on a large store, so paying it on
 * every restart would make the plugin feel broken. Writing the rows to disk
 * lets the next boot paint immediately and refresh in the background.
 */
function sessionCacheFile(config) {
  const base = config.dataDir?.trim() || join(homedir(), '.dsh', 'dsh2agy')
  return join(base, 'sessions.json')
}

function readSessionCache(config) {
  try {
    const file = sessionCacheFile(config)
    if (!existsSync(file)) return null
    const parsed = JSON.parse(readFileSync(file, 'utf8'))
    if (!Array.isArray(parsed?.rows)) return null
    return { rows: parsed.rows, at: Number(parsed.at) || 0 }
  } catch {
    return null
  }
}

function writeSessionCache(config, rows) {
  try {
    const file = sessionCacheFile(config)
    mkdirSync(dirname(file), { recursive: true })
    const temp = `${file}.tmp`
    writeFileSync(temp, JSON.stringify({ at: Date.now(), rows }), 'utf8')
    renameSync(temp, file)
  } catch {
    // A cache that cannot be written only costs a future cold read.
  }
}

/** One in-flight refresh at a time: concurrent opens join the same fetch. */
let sessionRefresh = null
/** When the current refresh started, so a slow one can be reported. */
let sessionRefreshStartedAt = 0

/**
 * Start a refresh if one is not already running.
 *
 * Never throws and never blocks: the promise is only used to know when the
 * cache has been updated, not to answer a caller.
 */
function startSessionRefresh(agent, config) {
  if (sessionRefresh !== null) return sessionRefresh
  sessionRefreshStartedAt = Date.now()
  sessionRefresh = agent.listSessions().then((rows) => {
    sessionCache.rows = rows
    sessionCache.at = Date.now()
    sessionCache.lastError = ''
    writeSessionCache(config, rows)
    return rows
  }).catch((error) => {
    /*
     * Keep the reason. `agy` reports an expired ACP credential as
     * "Authentication required" only after a long retry, and without saying so
     * the panel just looks like it never loads.
     */
    sessionCache.lastError = String(error?.message ?? error)
  }).finally(() => {
    sessionRefresh = null
    sessionRefreshStartedAt = 0
  })
  return sessionRefresh
}

/**
 * Read the conversation list without ever making a caller wait for agy.
 *
 * Returns `{ rows, pending, slow }`. With any cache at all — memory or disk —
 * the rows are returned immediately and a refresh runs behind them. Only a
 * completely empty cache returns `rows: null`, and even then the caller is told
 * a refresh is in flight rather than being held until it finishes.
 */
function readSessions(agent, config) {
  if (sessionCache.rows === null) {
    const stored = readSessionCache(config)
    if (stored !== null) {
      sessionCache.rows = stored.rows
      sessionCache.at = stored.at
    }
  }

  const stale = sessionCache.rows !== null
    && Date.now() - sessionCache.at >= SESSION_CACHE_MS
  if (sessionCache.rows === null || stale) startSessionRefresh(agent, config)

  const pending = sessionRefresh !== null
  const slow = pending && sessionRefreshStartedAt > 0
    && Date.now() - sessionRefreshStartedAt > SESSION_SLOW_MS

  return { rows: sessionCache.rows, pending, slow, error: sessionCache.lastError ?? '' }
}

/**
 * Warm the cache at startup.
 *
 * Opening the panel is the moment the reader is least willing to wait, so the
 * scan starts as soon as the plugin activates rather than on the first request.
 */
function warmSessionCache(agent, config) {
  if (sessionCache.rows !== null) return
  const stored = readSessionCache(config)
  if (stored !== null) {
    sessionCache.rows = stored.rows
    sessionCache.at = stored.at
    return
  }
  startSessionRefresh(agent, config)
}

/** Mark the cached list stale so the next read refreshes in the background without blanking the UI. */
function markSessionsStale() {
  sessionCache.at = 0
}

/** Drop the cache so the next read reflects a changed conversation. */
function invalidateSessions() {
  sessionCache.rows = null
  sessionCache.at = 0
  sessionCache.lastError = ''
}

/** Forget both the memory and disk copies; the next read refetches. */
function dropSessionCache(config) {
  invalidateSessions()
  try {
    const file = sessionCacheFile(config)
    if (existsSync(file)) rmSync(file, { force: true })
  } catch {
    // A cache file that cannot be removed is only a stale hint.
  }
}

/*
 * Replayed transcripts, keyed by conversation.
 *
 * A single replay cost ~90 s for an 889-message conversation, because
 * `session/load` makes the agent walk its whole store. Keeping the last replay
 * lets a reopen answer instantly; the copy is refreshed out of band so a
 * conversation that grew still catches up.
 */
const historyCache = new Map()
const HISTORY_CACHE_LIMIT = 8
const HISTORY_CACHE_MS = 120000

/**
 * Read the window request off a URL.
 *
 * `tail` is kept as an alias for `limit` so older callers keep working; `before`
 * is the cursor a reader sends when scrolling back.
 */
function windowOf(req) {
  const params = new URL(String(req.url ?? '/'), 'http://localhost').searchParams
  const rawLimit = params.get('limit') ?? params.get('tail')
  const rawBefore = params.get('before')
  /*
   * Guard against null/empty before calling `Number(...)`: in JavaScript
   * `Number(null)` is `0`, which made every initial request (no `before` param)
   * slice `[0, 0)` and return an empty array even when `total` had 1000+ rows.
   */
  const limit = rawLimit !== null && rawLimit !== '' ? Number(rawLimit) : Number.NaN
  const before = rawBefore !== null && rawBefore !== '' ? Number(rawBefore) : Number.NaN
  return {
    limit: Number.isFinite(limit) && limit > 0 ? Math.floor(limit) : 0,
    before: Number.isFinite(before) && before >= 0 ? Math.floor(before) : Number.NaN,
  }
}

/**
 * Write one replay as the standard history payload.
 *
 * A long conversation can be hundreds of KB, which the phone's request bridge
 * will not deliver, so `tail` keeps only the newest rows and `total` reports
 * what was left behind. Individual rows are clipped too: a replay is for
 * orientation, not for re-reading every old tool dump.
 */
function shapeHistory(sessionId, all, query) {
  const MAX_ROW = 4000
  const total = all.length
  /*
   * Serve one window, newest first.
   *
   * `before` is the index to stop at (exclusive) and `limit` the window size,
   * so a long conversation can be read backwards a screenful at a time instead
   * of shipping and rendering hundreds of rows the reader never asked for.
   * Omitting `before` starts from the newest end.
   */
  const end = Number.isFinite(query.before) && query.before >= 0
    ? Math.min(Math.floor(query.before), total)
    : total
  const limit = query.limit > 0 ? Math.floor(query.limit) : total
  const start = Math.max(0, end - limit)
  const window = all.slice(start, end)

  let clipped = false
  const messages = window.map((row) => {
    if (typeof row.text === 'string' && row.text.length > MAX_ROW) {
      clipped = true
      return { ...row, text: row.text.slice(0, MAX_ROW) + '\n\n…（历史较长，已截断）' }
    }
    return row
  })

  return {
    sessionId,
    messages,
    total,
    /** Index of the first row in this window; pass it as `before` to go back. */
    start,
    end,
    /** Whether older rows exist before `start`. */
    hasMore: start > 0,
    truncated: clipped,
  }
}

/** Answer a history request with one window. */
function sendHistory(res, sessionId, all, query) {
  sendJson(res, 200, shapeHistory(sessionId, all, query))
}

/** Refill one conversation's replay in the background, coalescing callers. */
function refreshHistory(agent, sessionId) {
  const entry = historyCache.get(sessionId)
  if (entry !== undefined && entry.pending !== undefined) return entry.pending
  const pending = agent.loadHistory(sessionId).then((rows) => {
    historyCache.set(sessionId, { rows, at: Date.now() })
    // Keep the map small; the oldest entry is the least likely to be reopened.
    if (historyCache.size > HISTORY_CACHE_LIMIT) {
      const oldest = [...historyCache.entries()].sort((a, b) => a[1].at - b[1].at)[0]
      if (oldest !== undefined) historyCache.delete(oldest[0])
    }
    return { rows, error: null }
  }).catch((error) => {
    // Clear the in-flight marker so a subsequent open can retry cleanly.
    const current = historyCache.get(sessionId)
    if (current !== undefined && current.pending === pending) {
      if (current.rows.length === 0) historyCache.delete(sessionId)
      else delete current.pending
    }
    return { rows: null, error: String(error?.message ?? error) }
  })
  if (entry !== undefined) entry.pending = pending
  else historyCache.set(sessionId, { rows: [], at: 0, pending })
  return pending
}

const runningMemory = new Map()
const RUNNING_MEMORY_MS = 30000

/** Record one observation and report whether the session counts as running now. */
function markRunning(sessionId, observed) {
  const now = Date.now()
  if (observed) {
    runningMemory.set(sessionId, now)
    return true
  }
  const seen = runningMemory.get(sessionId)
  if (seen !== undefined && now - seen < RUNNING_MEMORY_MS) return true
  if (seen !== undefined) runningMemory.delete(sessionId)
  return false
}

/**
 * Normalize a file URI, URL-encoded path, or WSL path into a host filesystem
 * directory suitable for passing as `cwd` to `agy`.
 *
 * Skips internal `.dsh/agy-link/*` scratch directories so helper links never
 * disguise themselves as real project workspaces.
 */
function normalizeCwd(raw, platform = process.platform) {
  if (typeof raw !== 'string' || raw.trim() === '') return ''
  let text = raw.trim()
  if (/^file:\/\//i.test(text)) text = text.slice('file://'.length)
  try {
    text = decodeURIComponent(text)
  } catch {
    // A malformed escape is not worth failing the whole listing over.
  }
  const slash = text.replace(/\\/g, '/')
  if (/\/\.dsh\/agy-link(\/|$)/i.test(slash)) return ''
  if (platform === 'win32') {
    const wslMatch = slash.match(/^\/{0,2}(wsl(?:\.localhost|\$)\/.+)$/i)
    if (wslMatch) {
      return '\\\\' + wslMatch[1].replace(/\/+$/, '').replace(/\//g, '\\')
    }
    const uncMatch = slash.match(/^\/\/([^/]+\/.+)$/)
    if (uncMatch) {
      return '\\\\' + uncMatch[1].replace(/\/+$/, '').replace(/\//g, '\\')
    }
    const driveMatch = slash.match(/^\/?([a-zA-Z]):(\/.*)?$/)
    if (driveMatch) {
      const drive = driveMatch[1].toUpperCase()
      const rest = (driveMatch[2] || '/').replace(/\/+$/, '') || '/'
      return `${drive}:${rest.replace(/\//g, '\\')}`
    }
    return text.replace(/[\\/]+$/, '')
  }
  return slash.length > 1 ? slash.replace(/\/+$/, '') : slash
}

/** Normalize a file URI or filesystem path into a recognizable folder name. */
function workspaceFromPath(raw) {
  if (typeof raw !== 'string' || raw.trim() === '') return ''
  let path = raw.trim()
  if (path.startsWith('file://')) path = path.slice('file://'.length)
  try {
    path = decodeURIComponent(path)
  } catch {
    // A malformed escape is not worth failing the whole listing over.
  }
  path = path.replace(/\\/g, '/')
  if (/\/\.dsh\/agy-link\//i.test(path)) return ''
  const parts = path.replace(/^\/+/, '').split('/').filter((part) => part !== '')
  if (parts.length === 0) return ''
  if (/^wsl/i.test(parts[0]) && parts.length > 1) return parts[parts.length - 1]
  return parts[parts.length - 1] || parts[0]
}

/**
 * Extract the first real project directory from a stored `workspace_uris`
 * JSON array, normalized to a host filesystem path.
 */
function workspaceCwdFromUris(raw) {
  if (typeof raw !== 'string' || raw.trim() === '') return ''
  let list
  try {
    list = JSON.parse(raw)
  } catch {
    return normalizeCwd(raw)
  }
  if (!Array.isArray(list) || list.length === 0) return ''
  for (const entry of list) {
    const cwd = normalizeCwd(String(entry))
    if (cwd !== '') return cwd
  }
  return ''
}

/**
 * Turn a stored `workspace_uris` JSON array into a display folder name.
 *
 * Skips internal `.dsh/agy-link/*` helper directories so real project folders
 * win over bridge scratch paths.
 */
function workspaceLabel(raw) {
  if (typeof raw !== 'string' || raw.trim() === '') return ''
  let list
  try {
    list = JSON.parse(raw)
  } catch {
    return workspaceFromPath(raw)
  }
  if (!Array.isArray(list) || list.length === 0) return ''
  for (const entry of list) {
    const label = workspaceFromPath(String(entry))
    if (label !== '') return label
  }
  return ''
}

/*
 * Project assignment.
 *
 * Antigravity 1.5.24 groups its sidebar by PROJECT, and a project is a file:
 * `~/.gemini/config/projects/<id>.json` carrying a name and the folder URIs it
 * owns. The ACP surface has no parameter for choosing one, so every
 * conversation it creates lands in `default-cli-project` ("CLI Project") and the
 * desktop app shows it under that heading — or, for a folder that already has a
 * real project, does not show it under the folder at all.
 *
 * The fix is to write the same file the app writes and point the conversation's
 * `project_id` at it. Both are plain on-disk state, so this is a normal write,
 * not a private protocol.
 */
function projectsDir(config) {
  const geminiDir = config?.geminiDir?.trim() || join(homedir(), '.gemini')
  return join(geminiDir, 'config', 'projects')
}

/** The URI form the desktop writes into a project's `resources`. */
function folderUriOf(cwd) {
  if (typeof cwd !== 'string' || cwd.trim() === '') return ''
  const slash = cwd.trim().replace(/\\/g, '/')
  const drive = /^([a-zA-Z]):\/(.*)$/.exec(slash)
  if (drive) {
    const rest = drive[2].split('/').filter((s) => s !== '').map((s) => encodeURIComponent(s)).join('/')
    return `file:///${drive[1].toLowerCase()}%3A/${rest}`
  }
  const unc = /^\/\/([^/]+)\/(.*)$/.exec(slash)
  if (unc) {
    const rest = unc[2].split('/').filter((s) => s !== '').map((s) => encodeURIComponent(s)).join('/')
    return `file://${unc[1]}/${rest}`
  }
  return 'file://' + slash
}

/** Normalize a folder URI for case- and percent-encoding-tolerant comparison. */
function normalizeFolderUriKey(raw) {
  if (typeof raw !== 'string' || raw.trim() === '') return ''
  let decoded = raw.trim()
  try {
    decoded = decodeURIComponent(decoded)
  } catch {
    // Keep the raw form if malformed percent-escapes exist.
  }
  decoded = decoded.replace(/\/+$/, '')
  return process.platform === 'win32' ? decoded.toLowerCase() : decoded
}

/**
 * Find or create the project that owns `cwd`.
 *
 * Matching is by folder URI, so a project the user already created in the
 * desktop app is reused rather than duplicated. Returns the project id, or ''
 * when the folder cannot be represented.
 */
function ensureProjectFor(config, cwd) {
  const uri = folderUriOf(cwd)
  if (uri === '') return ''
  const uriKey = normalizeFolderUriKey(uri)
  /*
   * Scratch directories are not projects.
   *
   * A conversation created while the process sat in a temp folder should stay
   * unfiled rather than inventing a "Temp" project in the desktop app's sidebar.
   */
  const normalized = cwd.replace(/\\/g, '/').toLowerCase()
  const tmp = (process.env.TEMP || process.env.TMP || '').replace(/\\/g, '/').toLowerCase()
  if (tmp !== '' && normalized.startsWith(tmp)) return ''
  if (/\/appdata\/local\/temp(\/|$)/.test(normalized)) return ''
  if (/\/\.dsh\/agy-link(\/|$)/.test(normalized)) return ''
  const dir = projectsDir(config)
  try {
    if (existsSync(dir)) {
      for (const name of readdirSync(dir)) {
        if (!name.endsWith('.json')) continue
        let parsed
        try {
          parsed = JSON.parse(readFileSync(join(dir, name), 'utf8'))
        } catch {
          continue
        }
        const resources = parsed?.projectResources?.resources
        if (!Array.isArray(resources)) continue
        for (const resource of resources) {
          const candidate = resource?.folderUri ?? resource?.gitFolder?.folderUri
          if (typeof candidate === 'string' && normalizeFolderUriKey(candidate) === uriKey) {
            return typeof parsed.id === 'string' && parsed.id !== '' ? parsed.id : name.replace(/\.json$/, '')
          }
        }
      }
    }
    const id = randomUUID()
    const name = workspaceFromPath(cwd) || 'workspace'
    const payload = {
      id,
      name,
      projectResources: { resources: [{ folderUri: uri }] },
      permissionGrants: { v2Migrated: true },
      settings: {},
      isWorkspaceOnly: false,
    }
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, `${id}.json`), JSON.stringify(payload, null, 2), 'utf8')
    return id
  } catch {
    // A read-only or missing config directory is not worth failing a turn over:
    // the conversation still exists, it just keeps the default project.
    return ''
  }
}

/** True when a local PID still exists. */
function isPidAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false
  try {
    process.kill(pid, 0)
    return true
  } catch (error) {
    return error?.code === 'EPERM'
  }
}

/** Resolve the Antigravity data directory (`~/.gemini/antigravity` by default). */
function antigravityDataDir(config) {
  const geminiDir = config?.geminiDir?.trim() || join(homedir(), '.gemini')
  const appData = config?.appDataDir?.trim() || 'antigravity'
  return join(geminiDir, appData)
}

/**
 * Discover currently running Antigravity Desktop hub daemons (`language_server --subclient_type hub`).
 *
 * Each launch writes `~/.gemini/antigravity/daemon/hub_<port>.json` with its
 * PID, local HTTP port, and CSRF token. Stale files from exited launches stay
 * behind, so every candidate is checked against `isPidAlive(pid)`.
 */
function findLiveHubDaemons(config) {
  const daemonDir = join(antigravityDataDir(config), 'daemon')
  if (!existsSync(daemonDir)) return []
  const live = []
  try {
    for (const name of readdirSync(daemonDir)) {
      if (!name.startsWith('hub_') || !name.endsWith('.json')) continue
      const full = join(daemonDir, name)
      try {
        const parsed = JSON.parse(readFileSync(full, 'utf8'))
        const pid = Number(parsed?.pid)
        const httpPort = Number(parsed?.httpPort)
        const csrfToken = typeof parsed?.csrfToken === 'string' ? parsed.csrfToken : ''
        if (!isPidAlive(pid) || !Number.isInteger(httpPort) || httpPort <= 0 || csrfToken === '') continue
        const mtimeMs = statSync(full).mtimeMs
        live.push({ pid, httpPort, csrfToken, mtimeMs })
      } catch {
        // Ignore unreadable or half-written daemon files.
      }
    }
  } catch {
    return []
  }
  live.sort((a, b) => b.mtimeMs - a.mtimeMs)
  return live
}

/**
 * Push a patched `CascadeTrajectorySummary` directly into the live Antigravity
 * Desktop hub via `LanguageServerService/JetboxWriteSummary`.
 *
 * While Antigravity Desktop is running, `language_server --subclient_type hub`
 * holds all summaries in memory, streams them to the sidebar over
 * `JetboxSubscribeToSummaries`, and writes `agyhub_summaries_proto.pb` itself.
 * Calling this RPC updates the sidebar immediately (no restart needed) and
 * persists the entry through the hub so it is never overwritten on flush.
 */
async function pushSummaryToLiveHub(config, sessionId, summaryBuffer) {
  const daemons = findLiveHubDaemons(config)
  if (daemons.length === 0) return { live: false, pushed: 0 }
  const payload = buildJetboxWriteSummaryRequest(sessionId, summaryBuffer)
  let pushed = 0
  for (const daemon of daemons) {
    try {
      const response = await fetch(
        `http://127.0.0.1:${daemon.httpPort}/exa.language_server_pb.LanguageServerService/JetboxWriteSummary`,
        {
          method: 'POST',
          headers: {
            'content-type': 'application/proto',
            'connect-protocol-version': '1',
            'x-codeium-csrf-token': daemon.csrfToken,
          },
          body: payload,
          signal: AbortSignal.timeout(2500),
        },
      )
      if (response.ok) pushed += 1
    } catch {
      // A daemon that is shutting down or refusing connections falls back to disk.
    }
  }
  return { live: true, pushed }
}

/**
 * Read the `project_id` stored inside `conversations/<id>.db`'s
 * `trajectory_metadata_blob`, which is the true source of truth when
 * Antigravity loads a conversation.
 */
function conversationMetadataProjectOf(config, sessionId) {
  if (typeof sessionId !== 'string' || sessionId === '') return ''
  const convDbPath = join(antigravityDataDir(config), 'conversations', `${sessionId}.db`)
  if (!existsSync(convDbPath)) return ''
  try {
    const { DatabaseSync } = require('node:sqlite')
    const db = new DatabaseSync(convDbPath, { readOnly: true })
    try {
      db.exec('PRAGMA busy_timeout = 1000')
      const row = db.prepare("SELECT data FROM trajectory_metadata_blob WHERE id = 'main'").get()
      if (!row || !row.data) return ''
      return projectOfMetadata(Buffer.from(row.data))
    } finally {
      db.close()
    }
  } catch {
    return ''
  }
}

/**
 * Patch `trajectory_metadata_blob.data` (`field 18 = project_id`) inside
 * `conversations/<id>.db`.
 *
 * Loading a conversation in Antigravity Desktop re-derives its summary from
 * this blob; if `field 18` still says `default-cli-project`, opening the
 * conversation reverts both the live hub and `conversation_summaries.db`.
 */
function patchConversationMetadataDb(config, sessionId, projectId) {
  const convDbPath = join(antigravityDataDir(config), 'conversations', `${sessionId}.db`)
  if (!existsSync(convDbPath)) return { exists: false, ok: false }
  try {
    const { DatabaseSync } = require('node:sqlite')
    const db = new DatabaseSync(convDbPath)
    try {
      db.exec('PRAGMA busy_timeout = 1500')
      const row = db.prepare("SELECT data FROM trajectory_metadata_blob WHERE id = 'main'").get()
      if (!row || !row.data) return { exists: true, ok: false }
      const raw = Buffer.from(row.data)
      if (projectOfMetadata(raw) === projectId) return { exists: true, ok: true }
      const patched = patchProjectInMetadata(raw, projectId)
      if (patched === null) return { exists: true, ok: false }
      db.prepare("UPDATE trajectory_metadata_blob SET data = ? WHERE id = 'main'").run(patched)
      return { exists: true, ok: true }
    } finally {
      db.close()
    }
  } catch {
    return { exists: true, ok: false }
  }
}

/** Read the effective `project_id` of `sessionId` from `agyhub_summaries_proto.pb`. */
function hubProjectOf(config, sessionId) {
  if (typeof sessionId !== 'string' || sessionId === '') return ''
  const hubFile = join(antigravityDataDir(config), 'agyhub_summaries_proto.pb')
  if (!existsSync(hubFile)) return ''
  try {
    return projectOfConversation(readFileSync(hubFile), sessionId)
  } catch {
    return ''
  }
}

/**
 * Point one stored conversation at `projectId` across every layer Antigravity reads:
 *
 *   1. `conversations/<id>.db` (`trajectory_metadata_blob`) — true source of
 *      truth; loading the conversation re-derives the summary from here;
 *   2. `conversation_summaries.db` (both `project_id` AND `raw_summary`) —
 *      SQLite cache used by `dsh2agy` and `agy`;
 *   3. the live Antigravity Desktop hub (`JetboxWriteSummary` RPC) when
 *      running, which updates the sidebar immediately and persists to
 *      `agyhub_summaries_proto.pb`; or `agyhub_summaries_proto.pb` on disk
 *      directly when the desktop app is closed;
 *   4. `jetbox_summaries_proto.pb` and `cache/conversation_metadata.json`.
 */
async function assignProject(config, sessionId, projectId) {
  if (typeof sessionId !== 'string' || sessionId === '' || projectId === '') return false
  const dir = antigravityDataDir(config)

  // Step 1: Patch the conversation's own trajectory_metadata_blob first.
  // Require the conversation db to exist so ghost/deleted rows are never pushed.
  const metaResult = patchConversationMetadataDb(config, sessionId, projectId)
  if (!metaResult.exists) return false

  // Step 2: Patch BOTH project_id AND raw_summary in conversation_summaries.db.
  let patchedSummary = null
  const sumDbPath = join(dir, 'conversation_summaries.db')
  if (existsSync(sumDbPath)) {
    try {
      const { DatabaseSync } = require('node:sqlite')
      const db = new DatabaseSync(sumDbPath)
      try {
        db.exec('PRAGMA busy_timeout = 1500')
        const row = db.prepare('SELECT raw_summary FROM conversation_summaries WHERE conversation_id = ?').get(sessionId)
        if (row && row.raw_summary) {
          const raw = Buffer.from(row.raw_summary)
          const next = setProjectInSummary(raw, projectId)
          if (next !== null) {
            patchedSummary = next
            db.prepare('UPDATE conversation_summaries SET project_id = ?, raw_summary = ? WHERE conversation_id = ?')
              .run(projectId, next, sessionId)
          }
        }
      } finally {
        db.close()
      }
    } catch {
      // Fall through: if SQLite is briefly busy, the caller's retry schedule retries.
    }
  }

  // Step 3: Push to the live Antigravity Desktop hub (updates sidebar live +
  // persists to agyhub_summaries_proto.pb), or patch/append agyhub on disk when
  // the desktop app is not running.
  let updatedHub = false
  if (patchedSummary !== null) {
    const liveHub = await pushSummaryToLiveHub(config, sessionId, patchedSummary)
    if (liveHub.pushed > 0) {
      updatedHub = true
    } else if (!liveHub.live) {
      updatedHub = writeSummaryToProtoFile(join(dir, 'agyhub_summaries_proto.pb'), sessionId, projectId, patchedSummary)
    }
  }

  // Step 4: Keep jetbox_summaries_proto.pb aligned when present.
  const jetboxFile = join(dir, 'jetbox_summaries_proto.pb')
  if (existsSync(jetboxFile)) {
    try {
      const buffer = readFileSync(jetboxFile)
      if (hasConversation(buffer, sessionId)) {
        const patched = patchProjectInBuffer(buffer, sessionId, projectId)
        if (patched !== null && !patched.equals(buffer)) {
          const temp = `${jetboxFile}.tmp`
          writeFileSync(temp, patched)
          renameSync(temp, jetboxFile)
        }
      }
    } catch {
      // Best effort.
    }
  }

  // Step 5: Best-effort nudge to the desktop render cache.
  mirrorProjectToCache(config, sessionId, projectId)

  return updatedHub || metaResult.ok
}

/**
 * Offline fallback: patch or append `sessionId` inside a `*_summaries_proto.pb`
 * file when the live Antigravity Desktop hub is not running.
 */
function writeSummaryToProtoFile(file, sessionId, projectId, patchedSummary) {
  if (!existsSync(file) || patchedSummary === null) return false
  try {
    const buffer = readFileSync(file)
    if (!roundTrips(buffer)) return false
    let next
    if (hasConversation(buffer, sessionId)) {
      next = patchProjectInBuffer(buffer, sessionId, projectId)
      if (next === null) return false
      if (next.equals(buffer)) return true
    } else {
      if (!roundTrips(patchedSummary)) return false
      next = appendEntry(buffer, buildEntry(sessionId, patchedSummary))
      if (!roundTrips(next)) return false
    }
    const temp = `${file}.tmp`
    writeFileSync(temp, next)
    renameSync(temp, file)
    return true
  } catch {
    return false
  }
}

/**
 * Mirror one conversation's project id into the desktop app's render cache.
 *
 * `cache/conversation_metadata.json` is what the sidebar draws from. The app
 * rewrites it on its own schedule, so this is a best-effort nudge rather than a
 * source of truth: a stale entry makes the conversation appear under the old
 * heading until the app refreshes, and the app refreshes from the durable store
 * this module already updated.
 */
function mirrorProjectToCache(config, sessionId, projectId) {
  if (typeof sessionId !== 'string' || sessionId === '' || projectId === '') return false
  try {
    const file = join(antigravityDataDir(config), 'cache', 'conversation_metadata.json')
    if (!existsSync(file)) return false
    const parsed = JSON.parse(readFileSync(file, 'utf8'))
    const entries = parsed?.conversations ?? parsed
    if (entries === null || typeof entries !== 'object') return false
    const entry = Array.isArray(entries)
      ? entries.find((e) => e && (e.id === sessionId || e.summary?.ID === sessionId))
      : entries[sessionId]
    if (!entry || !entry.summary) return false
    if (entry.summary.ProjectID === projectId) return false
    entry.summary.ProjectID = projectId
    const temp = `${file}.tmp`
    writeFileSync(temp, JSON.stringify(parsed), 'utf8')
    renameSync(temp, file)
    return true
  } catch {
    // The app owns this file; failing to nudge it is not an error.
    return false
  }
}

/**
 * Re-file conversations that still sit in `default-cli-project` in ANY layer
 * (SQLite, `conversations/<id>.db`, or `agyhub_summaries_proto.pb`).
 *
 * Only conversations with an existing `conversations/<id>.db` file are touched,
 * so deleted or ghost rows are never resurrected into Antigravity Desktop.
 */
async function backfillProjects(config) {
  const dir = antigravityDataDir(config)
  const file = join(dir, 'conversation_summaries.db')
  if (!existsSync(file)) return { moved: 0, created: 0 }
  const convDir = join(dir, 'conversations')
  const hubFile = join(dir, 'agyhub_summaries_proto.pb')
  const hubBuf = existsSync(hubFile) ? (() => { try { return readFileSync(hubFile) } catch { return null } })() : null
  let moved = 0
  const seen = new Map()
  let rows = []
  try {
    const { DatabaseSync } = require('node:sqlite')
    const db = new DatabaseSync(file, { readOnly: true })
    try {
      db.exec('PRAGMA busy_timeout = 1000')
      rows = db.prepare(
        'SELECT conversation_id, project_id, workspace_uris FROM conversation_summaries'
        + ' ORDER BY last_modified_time DESC',
      ).all()
    } finally {
      db.close()
    }
  } catch {
    return { moved: 0, created: 0 }
  }

  for (const row of rows) {
    const id = typeof row.conversation_id === 'string' ? row.conversation_id : ''
    if (id === '' || !existsSync(join(convDir, `${id}.db`))) continue
    const sqlProj = typeof row.project_id === 'string' ? row.project_id : ''
    if (sqlProj === 'outside-of-project') continue

    let targetProjectId = sqlProj
    if (targetProjectId === '' || targetProjectId === 'default-cli-project') {
      const raw = row.workspace_uris instanceof Uint8Array
        ? Buffer.from(row.workspace_uris).toString('utf8')
        : String(row.workspace_uris ?? '')
      const cwd = workspaceCwdFromUris(raw)
      if (cwd === '') continue
      targetProjectId = seen.get(cwd)
      if (targetProjectId === undefined) {
        targetProjectId = ensureProjectFor(config, cwd)
        seen.set(cwd, targetProjectId)
      }
    }
    if (targetProjectId === '') continue

    const metaProj = conversationMetadataProjectOf(config, id)
    const hubProj = hubBuf !== null ? projectOfConversation(hubBuf, id) : ''
    if (sqlProj === targetProjectId && metaProj === targetProjectId && hubProj === targetProjectId) continue
    if (await assignProject(config, id, targetProjectId)) moved += 1
  }
  return { moved, created: seen.size }
}

/** Normalize a SQLite or ISO timestamp string into an ISO-8601 string when valid. */
function normalizeIsoTime(raw) {
  if (typeof raw !== 'string') return ''
  const trimmed = raw.trim()
  if (trimmed === '') return ''
  const parsed = Date.parse(trimmed)
  if (!Number.isFinite(parsed)) return trimmed
  return new Date(parsed).toISOString()
}

/**
 * Decode the protobuf `Timestamp` at field 7 of `conversation_summaries.raw_summary`.
 *
 * Antigravity stores `created_at` inside `raw_summary` (field 7 → message with
 * varint `seconds` at field 1). Returns an ISO-8601 string or `''` on any
 * malformed or unexpected bytes.
 */
function parseCreatedAt(rawSummary) {
  if (!(rawSummary instanceof Uint8Array) || rawSummary.length === 0) return ''
  const buf = rawSummary
  const readVarint = (start) => {
    let pos = start
    let value = 0n
    let shift = 0n
    while (pos < buf.length && shift < 64n) {
      const byte = buf[pos++]
      value |= BigInt(byte & 0x7f) << shift
      if ((byte & 0x80) === 0) return { value, next: pos }
      shift += 7n
    }
    return null
  }
  let pos = 0
  while (pos < buf.length) {
    const tagRes = readVarint(pos)
    if (tagRes === null) return ''
    pos = tagRes.next
    const field = Number(tagRes.value >> 3n)
    const wire = Number(tagRes.value & 7n)
    if (wire === 0) {
      const v = readVarint(pos)
      if (v === null) return ''
      pos = v.next
    } else if (wire === 1) {
      pos += 8
    } else if (wire === 2) {
      const lenRes = readVarint(pos)
      if (lenRes === null) return ''
      const len = Number(lenRes.value)
      pos = lenRes.next
      if (len < 0 || pos + len > buf.length) return ''
      if (field === 7) {
        let sub = pos
        const end = pos + len
        while (sub < end) {
          const subTag = readVarint(sub)
          if (subTag === null) break
          sub = subTag.next
          const subField = Number(subTag.value >> 3n)
          const subWire = Number(subTag.value & 7n)
          if (subWire === 0) {
            const sv = readVarint(sub)
            if (sv === null) break
            sub = sv.next
            if (subField === 1) {
              const sec = Number(sv.value)
              if (Number.isFinite(sec) && sec > 1_500_000_000 && sec < 4_102_444_800) {
                return new Date(sec * 1000).toISOString()
              }
            }
          } else if (subWire === 1) {
            sub += 8
          } else if (subWire === 2) {
            const sl = readVarint(sub)
            if (sl === null) break
            sub = sl.next + Number(sl.value)
          } else if (subWire === 5) {
            sub += 4
          } else {
            break
          }
        }
      }
      pos += len
    } else if (wire === 5) {
      pos += 4
    } else {
      return ''
    }
  }
  return ''
}

/**
 * Read run state, title, timestamps, and workspace from the summary database beside the agent store.
 *
 * The file is opened read-only and every failure degrades to an empty map: the
 * conversation list must survive a locked, missing, or schema-changed database.
 */
function readSummaryExtras(config) {
  const extras = new Map()
  try {
    const geminiDir = config.geminiDir?.trim()
      || join(config.accountHome?.trim() || homedir(), '.gemini')
    const appData = config.appDataDir?.trim() || 'antigravity'
    const file = join(geminiDir, appData, 'conversation_summaries.db')
    if (!existsSync(file)) return extras

    // `node:sqlite` is experimental; the warning would land in the agent log.
    const { DatabaseSync } = require('node:sqlite')
    const db = new DatabaseSync(file, { readOnly: true })
    try {
      let rows
      try {
        rows = db.prepare(
          'SELECT conversation_id, title, status, not_fully_idle, step_count, workspace_uris, last_modified_time, raw_summary'
          + ' FROM conversation_summaries',
        ).all()
      } catch {
        rows = db.prepare(
          'SELECT conversation_id, title, status, not_fully_idle, step_count, workspace_uris'
          + ' FROM conversation_summaries',
        ).all()
      }
      for (const row of rows) {
        const status = typeof row.status === 'string' ? row.status : ''
        extras.set(row.conversation_id, {
          title: typeof row.title === 'string' ? row.title.trim() : '',
          running: status === 'CASCADE_RUN_STATUS_RUNNING' || Number(row.not_fully_idle) === 1,
          workspace: workspaceLabel(row.workspace_uris),
          cwd: workspaceCwdFromUris(row.workspace_uris),
          steps: Number(row.step_count) || 0,
          updatedAt: normalizeIsoTime(row.last_modified_time),
          createdAt: parseCreatedAt(row.raw_summary),
        })
      }
    } finally {
      db.close()
    }
  } catch {
    // No sqlite, a different schema, or a locked file: keep the plain list.
  }
  return extras
}

/** Collect currently running conversations from the summary DB plus our own in-flight turn. */
function collectRunningSessions(config, connection) {
  const extra = readSummaryExtras(config)
  const list = []
  const seen = new Set()
  for (const [sessionId, meta] of extra.entries()) {
    const observed = meta.running === true || sessionId === connection?.busySessionId
    if (markRunning(sessionId, observed)) {
      seen.add(sessionId)
      list.push({
        sessionId,
        title: meta.title || sessionId.slice(0, 8),
        workspace: meta.workspace || '',
        steps: meta.steps || 0,
      })
    }
  }
  const activeId = connection?.busySessionId
  if (activeId && !seen.has(activeId)) {
    markRunning(activeId, true)
    list.push({
      sessionId: activeId,
      title: connection.lastTitle || activeId.slice(0, 8),
      workspace: workspaceFromPath(connection.lastCwd || config.cwd) || '',
      steps: 0,
    })
  }
  return list
}

/** Write one JSON response. */
function sendJson(res, status, body) {
  const payload = JSON.stringify(body)
  res.statusCode = status
  res.setHeader('content-type', 'application/json; charset=utf-8')
  res.setHeader('cache-control', 'no-store')
  res.end(payload)
}

/** Read a JSON request body under a size ceiling. */
async function readJson(req, limit = 65536) {
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > limit) throw new Error('body too large')
    chunks.push(chunk)
  }
  if (chunks.length === 0) return {}
  return JSON.parse(Buffer.concat(chunks).toString('utf8'))
}

/**
 * Persistent view preferences: hidden conversations, collapsed workspaces, and
 * per-conversation permission policies (`ask` | `auto` | `deny`).
 *
 * The policy belongs to ONE conversation, not to a folder: two conversations in
 * the same project can legitimately want different answers (a read-only audit
 * versus a refactor), and a folder-wide switch silently changed the behaviour of
 * every other thread in it. `draftPermission` carries the choice made on the
 * launchpad, before the conversation exists.
 *
 * Stored beside the plugin's own data rather than in the agent's store, because
 * these are this panel's opinions, not Antigravity's. A missing or corrupt file
 * degrades to empty sets so the panel always opens.
 */
const VALID_PERMISSIONS = new Set(['ask', 'auto', 'deny'])

function dataBaseDir(config) {
  return config?.dataDir?.trim() || join(homedir(), '.dsh', 'dsh2agy')
}

function preferencesFile(config) {
  return join(dataBaseDir(config), 'preferences.json')
}

/** Normalize a conversation id into the key used by the permission map. */
function sessionPermKey(raw) {
  return typeof raw === 'string' ? raw.trim() : ''
}

/**
 * Resolve the effective permission policy (`ask` | `auto` | `deny`) for one
 * conversation. Without an id the draft choice applies, so the launchpad can
 * show what the next conversation will use.
 */
function getSessionPermission(prefs, sessionId) {
  const key = sessionPermKey(sessionId)
  if (key === '') {
    const draft = prefs?.draftPermission
    return draft === 'auto' || draft === 'deny' ? draft : 'ask'
  }
  const val = prefs?.sessionPermissions?.[key]
  return val === 'auto' || val === 'deny' ? val : 'ask'
}

/** Read the preference sets, tolerating any failure. */
function readPreferences(config) {
  const empty = {
    hidden: new Set(), collapsed: new Set(), sessionPermissions: {}, draftPermission: 'ask',
    notify: { enabled: false, done: true, attention: true },
  }
  try {
    const file = preferencesFile(config)
    if (!existsSync(file)) return empty
    const parsed = JSON.parse(readFileSync(file, 'utf8'))
    const sessionPermissions = {}
    if (parsed.sessionPermissions && typeof parsed.sessionPermissions === 'object') {
      for (const [k, v] of Object.entries(parsed.sessionPermissions)) {
        const key = sessionPermKey(k)
        if (key !== '' && (v === 'auto' || v === 'deny')) sessionPermissions[key] = v
      }
    }
    const draft = parsed.draftPermission
    const notify = parsed.notify && typeof parsed.notify === 'object' ? parsed.notify : {}
    return {
      hidden: new Set(Array.isArray(parsed.hidden) ? parsed.hidden.filter((v) => typeof v === 'string') : []),
      collapsed: new Set(Array.isArray(parsed.collapsed) ? parsed.collapsed.filter((v) => typeof v === 'string') : []),
      sessionPermissions,
      draftPermission: draft === 'auto' || draft === 'deny' ? draft : 'ask',
      notify: {
        enabled: notify.enabled === true,
        done: notify.done !== false,
        attention: notify.attention !== false,
      },
    }
  } catch {
    return empty
  }
}

/** Write the preference sets atomically; a failed write leaves the old file. */
function writePreferences(config, prefs) {
  const file = preferencesFile(config)
  const cleanPerms = {}
  if (prefs.sessionPermissions && typeof prefs.sessionPermissions === 'object') {
    for (const key of Object.keys(prefs.sessionPermissions).sort()) {
      const val = prefs.sessionPermissions[key]
      if (key !== '' && (val === 'auto' || val === 'deny')) cleanPerms[key] = val
    }
  }
  const draft = prefs.draftPermission === 'auto' || prefs.draftPermission === 'deny'
    ? prefs.draftPermission
    : 'ask'
  const notify = prefs.notify && typeof prefs.notify === 'object' ? prefs.notify : {}
  const payload = JSON.stringify({
    hidden: [...prefs.hidden].sort(),
    collapsed: [...prefs.collapsed].sort(),
    sessionPermissions: cleanPerms,
    draftPermission: draft,
    notify: {
      enabled: notify.enabled === true,
      done: notify.done !== false,
      attention: notify.attention !== false,
    },
  }, null, 2)
  mkdirSync(dirname(file), { recursive: true })
  const temp = `${file}.tmp`
  writeFileSync(temp, payload, 'utf8')
  renameSync(temp, file)
}

/*
 * Per-session token usage persistence (`usage-cache.json`).
 *
 * Antigravity does not store token counts in `conversation_summaries.db`, only
 * emitting `usage_update` during `session/load` replay and live turns. Saving
 * each observed `{ used, size }` lets the drawer and info panel show token
 * usage across switches and restarts without re-replaying every conversation.
 */
const usageStore = {
  file: '',
  map: new Map(),
}

function usageFile(config) {
  return join(dataBaseDir(config), 'usage-cache.json')
}

function ensureUsageStore(config) {
  const file = usageFile(config)
  if (usageStore.file === file) return usageStore.map
  const map = new Map()
  try {
    if (existsSync(file)) {
      const parsed = JSON.parse(readFileSync(file, 'utf8'))
      if (parsed && typeof parsed === 'object') {
        for (const [id, entry] of Object.entries(parsed)) {
          const used = Number(entry?.used)
          const size = Number(entry?.size)
          if (typeof id === 'string' && id !== '' && Number.isFinite(used) && Number.isFinite(size) && size > 0) {
            map.set(id, { used, size, updatedAt: typeof entry?.updatedAt === 'string' ? entry.updatedAt : '' })
          }
        }
      }
    }
  } catch {
    // A corrupt cache starts empty rather than failing the plugin.
  }
  usageStore.file = file
  usageStore.map = map
  return map
}

function getSessionUsage(config, sessionId) {
  if (typeof sessionId !== 'string' || sessionId === '') return null
  const entry = ensureUsageStore(config).get(sessionId)
  return entry ? { used: entry.used, size: entry.size } : null
}

function recordSessionUsage(config, sessionId, usage) {
  if (typeof sessionId !== 'string' || sessionId === '' || !usage) return
  const used = Number(usage.used)
  const size = Number(usage.size)
  if (!Number.isFinite(used) || used < 0 || !Number.isFinite(size) || size <= 0) return
  const map = ensureUsageStore(config)
  const prev = map.get(sessionId)
  if (prev && prev.used === used && prev.size === size) return
  map.set(sessionId, { used, size, updatedAt: new Date().toISOString() })
  if (Array.isArray(sessionCache.rows)) {
    const cachedRow = sessionCache.rows.find((row) => row.sessionId === sessionId)
    if (cachedRow) cachedRow.usage = { used, size }
  }
  try {
    const file = usageFile(config)
    const obj = {}
    for (const [id, entry] of map.entries()) obj[id] = entry
    mkdirSync(dirname(file), { recursive: true })
    const temp = `${file}.tmp`
    writeFileSync(temp, JSON.stringify(obj, null, 2), 'utf8')
    renameSync(temp, file)
  } catch {
    // Disk write failures should never break a live turn.
  }
}

/** Compact token count label for Markdown exports (e.g. `397.3k`). */
function formatTokensShort(n) {
  const num = Number(n) || 0
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(2)}M`
  if (num >= 1_000) return `${(num / 1_000).toFixed(1)}k`
  return String(num)
}

/** Format an ISO timestamp in local readable form (`YYYY-MM-DD HH:mm:ss`). */
function formatLocalDateTime(iso) {
  if (typeof iso !== 'string' || iso.trim() === '') return ''
  const ms = Date.parse(iso)
  if (!Number.isFinite(ms)) return iso
  const d = new Date(ms)
  const pad = (v) => String(v).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} `
    + `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

/** Collect metadata (title, workspace, timestamps, usage, permission) for one session. */
function sessionMetaFor(config, agent, sessionId) {
  const cached = Array.isArray(sessionCache.rows)
    ? sessionCache.rows.find((row) => row.sessionId === sessionId)
    : undefined
  const extra = readSummaryExtras(config).get(sessionId)
  const isCurrent = agent?.sessionId === sessionId
  const cwd = normalizeCwd(isCurrent ? agent.lastCwd : '')
    || normalizeCwd(cached?.cwd)
    || normalizeCwd(extra?.cwd)
    || (isCurrent ? normalizeCwd(config.cwd) : '')
  const workspace = cached?.workspace || extra?.workspace || workspaceFromPath(cwd)
  const title = (isCurrent && agent.lastTitle)
    || cached?.title
    || extra?.title
    || (sessionId ? sessionId.slice(0, 8) : '')
  const createdAt = cached?.createdAt || extra?.createdAt || ''
  const updatedAt = cached?.updatedAt || extra?.updatedAt || ''
  const usage = (isCurrent && agent.lastUsage && agent.lastUsage.size > 0 ? agent.lastUsage : null)
    || getSessionUsage(config, sessionId)
    || cached?.usage
    || null
  const steps = extra?.steps ?? cached?.steps ?? 0
  const prefs = readPreferences(config)
  const permission = getSessionPermission(prefs, sessionId)
  return {
    sessionId,
    title,
    cwd,
    workspace,
    createdAt,
    updatedAt,
    steps,
    usage,
    permission,
  }
}

/** Format one conversation's transcript rows into clean, copy-ready Markdown. */
function formatTranscriptMarkdown(meta, rows, maxBytes = 0) {
  const list = Array.isArray(rows) ? rows : []
  const headerLines = [`# ${meta?.title || meta?.sessionId || 'Antigravity 会话'}`, '']
  if (meta?.sessionId) headerLines.push(`- **会话 ID**: \`${meta.sessionId}\``)
  if (meta?.workspace || meta?.cwd) {
    const ws = meta.workspace && meta.cwd
      ? `${meta.workspace} (\`${meta.cwd}\`)`
      : (meta.workspace || `\`${meta.cwd}\``)
    headerLines.push(`- **工作区**: ${ws}`)
  }
  if (meta?.createdAt) headerLines.push(`- **创建时间**: ${formatLocalDateTime(meta.createdAt)}`)
  if (meta?.updatedAt) headerLines.push(`- **更新时间**: ${formatLocalDateTime(meta.updatedAt)}`)
  if (meta?.usage && meta.usage.size > 0) {
    const pct = Math.min(100, (meta.usage.used / meta.usage.size) * 100).toFixed(1)
    headerLines.push(
      `- **上下文用量**: ${formatTokensShort(meta.usage.used)} / ${formatTokensShort(meta.usage.size)} tok (${pct}%)`,
    )
  }
  headerLines.push(`- **消息条数**: ${list.length}`)
  headerLines.push('', '---', '')
  const header = headerLines.join('\n')

  // Merge consecutive agent/thought chunks so exported prose reads cleanly.
  const merged = []
  for (const row of list) {
    if (!row || typeof row !== 'object') continue
    const prev = merged[merged.length - 1]
    if (prev && prev.role === row.role && (row.role === 'agent' || row.role === 'thought')) {
      prev.text = `${prev.text || ''}${row.text || ''}`
    } else {
      merged.push({ ...row })
    }
  }

  const sections = []
  for (const row of merged) {
    if (row.role === 'user') {
      sections.push(`## 用户\n\n${(row.text || '').trim()}\n`)
    } else if (row.role === 'agent') {
      sections.push(`## Antigravity\n\n${(row.text || '').trim()}\n`)
    } else if (row.role === 'thought') {
      const body = (row.text || '').trim()
      if (body !== '') sections.push(`<details>\n<summary>思考过程</summary>\n\n${body}\n\n</details>\n`)
    } else if (row.role === 'tool') {
      const status = row.status ? ` (${row.status})` : ''
      const out = typeof row.output === 'string' && row.output.trim() !== ''
        ? `\n\n\`\`\`\n${row.output.trim().slice(0, 600)}\n\`\`\``
        : ''
      sections.push(`> **[工具]** ${row.title || 'tool'}${status}${out}\n`)
    } else if (row.role === 'permission') {
      const decision = row.resolved === 'allowed'
        ? (row.auto ? '已自动允许' : '已允许')
        : (row.resolved === 'denied' ? (row.auto ? '已自动拒绝' : '已拒绝') : '待审批')
      sections.push(`> **[审批]** ${row.title || '命令'} — ${decision}\n`)
    } else if (row.role === 'note') {
      const note = (row.text || '').trim()
      if (note !== '') sections.push(`> *${note}*\n`)
    }
  }

  const full = header + sections.join('\n')
  if (!(maxBytes > 0) || Buffer.byteLength(full, 'utf8') <= maxBytes) {
    return { markdown: full, truncated: false }
  }

  const notice = '> ⚠️ 会话较长，已自动保留最新部分（完整内容请在桌面端复制）。\n\n'
  const budget = Math.max(0, maxBytes - Buffer.byteLength(header + notice, 'utf8'))
  const kept = []
  let usedBytes = 0
  for (let i = sections.length - 1; i >= 0; i--) {
    const piece = sections[i] + '\n'
    const bytes = Buffer.byteLength(piece, 'utf8')
    if (usedBytes + bytes > budget) {
      if (kept.length === 0 && budget > 120) {
        // Slice tail of the newest section so even one huge message fits safely.
        let tail = sections[i]
        while (Buffer.byteLength(tail, 'utf8') > budget - 32 && tail.length > 64) {
          tail = tail.slice(Math.floor(tail.length * 0.25))
        }
        kept.push('…\n' + tail)
      }
      break
    }
    kept.unshift(sections[i])
    usedBytes += bytes
  }
  return {
    markdown: header + notice + kept.join('\n'),
    truncated: true,
  }
}

/**
 * Register the routes and the long-lived agent connection.
 * @param ctx - Host plugin context.
 * @param config - row configuration from `cordis.patch.yml`.
 */
export function apply(ctx, config = {}) {
  const settings = {
    agyPath: typeof config.agyPath === 'string' ? config.agyPath : '',
    accountHome: typeof config.accountHome === 'string' ? config.accountHome : '',
    geminiDir: typeof config.geminiDir === 'string' ? config.geminiDir : '',
    appDataDir: typeof config.appDataDir === 'string' ? config.appDataDir : '',
    proxyUrl: typeof config.proxyUrl === 'string' ? config.proxyUrl : '',
    cwd: typeof config.cwd === 'string' ? config.cwd : '',
    dataDir: typeof config.dataDir === 'string' ? config.dataDir : '',
  }

  /**
   * Rolling event log for poll-based clients.
   *
   * The phone extension runs inside a WebView whose host bridge cannot carry
   * SSE or WebSocket, so that surface polls `/live` with a cursor instead. A
   * bounded ring keeps memory flat while still covering a long turn: a client
   * that falls behind the window is told to resync rather than silently missing
   * output.
   */
  const EVENT_LOG_LIMIT = 600
  const eventLog = []
  let eventSeq = 0

  /** SSE subscribers for the current plugin life. */
  const subscribers = new Set()
  const emit = (event) => {
    eventSeq += 1
    eventLog.push({ seq: eventSeq, event })
    if (eventLog.length > EVENT_LOG_LIMIT) eventLog.splice(0, eventLog.length - EVENT_LOG_LIMIT)
    const payload = `data: ${JSON.stringify(event)}\n\n`
    for (const res of subscribers) {
      try {
        res.write(payload)
      } catch {
        subscribers.delete(res)
      }
    }
  }

  let connection = null
  const ensure = () => {
    connection ??= new AgyConnection(settings, emit)
    return connection
  }

  /**
   * Poll `conversation_summaries.db` lightly while at least one client is open
   * so the desktop panel and mobile app notice sessions running in the desktop
   * Antigravity app without manual refreshes.
   */
  let runningTimer = null
  let lastRunningDigest = ''
  const pollRunning = (force = false) => {
    if (subscribers.size === 0) return
    const list = collectRunningSessions(settings, connection)
    const digest = JSON.stringify(list)
    if (force || digest !== lastRunningDigest) {
      lastRunningDigest = digest
      emit({ type: 'running-sessions', sessions: list })
    }
  }
  const syncRunningWatcher = () => {
    if (subscribers.size > 0 && runningTimer === null) {
      runningTimer = setInterval(() => pollRunning(false), 8000)
    } else if (subscribers.size === 0 && runningTimer !== null) {
      clearInterval(runningTimer)
      runningTimer = null
      lastRunningDigest = ''
    }
  }

  ctx.effect(() => () => {
    if (runningTimer !== null) {
      clearInterval(runningTimer)
      runningTimer = null
    }
    connection?.dispose()
    connection = null
    for (const res of subscribers) {
      try {
        res.end()
      } catch {
        // A subscriber that already left needs no teardown.
      }
    }
    subscribers.clear()
  }, 'dsh2agy: agent process')

  /*
   * Warm the conversation cache at activation.
   *
   * The first `session/list` on this store takes over a minute, and the reader
   * is least willing to wait at the moment they open the panel. Starting the
   * scan now means the rows are usually ready before anyone asks for them.
   * Failure is expected when agy is not installed yet; the next request retries.
   */
  setTimeout(() => {
    try {
      warmSessionCache(ensure(), settings)
    } catch {
      // A cold start that cannot find agy is reported on first use instead.
    }
  }, 500)

  /*
   * Re-file conversations that predate the per-folder project assignment.
   *
   * Runs once shortly after activation, off the request path. A failure here is
   * cosmetic: the conversations still exist, they just keep the default project.
   */
  setTimeout(() => {
    void backfillProjects(settings).then((result) => {
      if (result.moved > 0) {
        markSessionsStale()
        console.log(`[dsh2agy] filed ${result.moved} conversation(s) under ${result.created} project(s)`)
      }
    }).catch(() => {
      // Bookkeeping only; never surface this to the panel.
    })
  }, 2500)

  /* The last client build that announced itself, for diagnosing stale modules. */
  let clientBuild = ''

  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: `${ROUTE_PREFIX}/client-hello`,
    handler: (req, res) => {
      if (guard(req, res)) return
      const url = new URL(String(req.url ?? '/'), 'http://localhost')
      clientBuild = url.searchParams.get('build') ?? ''
      res.statusCode = 204
      res.end()
    },
  }), 'dsh2agy: GET client-hello')

  const guard = (req, res) => {
    const rejection = ctx.connection.requestRejection(req)
    if (rejection === undefined) return false
    res.statusCode = rejection
    res.end()
    return true
  }

  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: `${ROUTE_PREFIX}/events`,
    handler: (req, res) => {
      if (guard(req, res)) return
      res.statusCode = 200
      res.setHeader('content-type', 'text/event-stream; charset=utf-8')
      res.setHeader('cache-control', 'no-store')
      res.setHeader('connection', 'keep-alive')
      res.write(': connected\n\n')
      subscribers.add(res)
      syncRunningWatcher()
      // Send initial running-session snapshot immediately to the new client.
      try {
        const list = collectRunningSessions(settings, connection)
        lastRunningDigest = JSON.stringify(list)
        res.write(`data: ${JSON.stringify({ type: 'running-sessions', sessions: list })}\n\n`)
      } catch {
        // Ignore initial snapshot errors; stream remains live.
      }
      const keepAlive = setInterval(() => {
        try {
          res.write(': ping\n\n')
        } catch {
          clearInterval(keepAlive)
          subscribers.delete(res)
          syncRunningWatcher()
        }
      }, 15000)
      req.on('close', () => {
        clearInterval(keepAlive)
        subscribers.delete(res)
        syncRunningWatcher()
      })
    },
  }), 'dsh2agy: GET events')

  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: `${ROUTE_PREFIX}/send`,
    handler: async (req, res) => {
      if (guard(req, res)) return
      if (req.method !== 'POST') {
        sendJson(res, 405, { error: 'method not allowed' })
        return
      }
      let body
      try {
        body = await readJson(req)
      } catch (error) {
        sendJson(res, 400, { error: String(error?.message ?? error) })
        return
      }
      const text = typeof body.text === 'string' ? body.text.trim() : ''
      if (text === '') {
        sendJson(res, 400, { error: 'text is required' })
        return
      }
      try {
        const agent = ensure()
        const requestedCwd = typeof body.cwd === 'string' ? body.cwd : undefined
        const targetId = typeof body.sessionId === 'string' ? body.sessionId.trim() : ''
        if (agent.busySessionId !== null) {
          if (body.newSession === true || (targetId !== '' && targetId !== agent.busySessionId)) {
            sendJson(res, 409, { error: '当前有会话正在运行中，请等待完成或先点击停止后再切换或新建会话。' })
            return
          }
        }
        if (body.newSession === true) {
          await agent.useSession(undefined, requestedCwd)
        } else if (targetId !== '' && agent.sessionId !== targetId) {
          await agent.useSession(targetId, requestedCwd)
        }
        void agent.prompt(text).catch(() => {
          // The turn already reported its failure over the event stream.
        })
        sendJson(res, 202, {
          accepted: true,
          sessionId: agent.sessionId,
          cwd: agent.lastCwd,
          workspace: workspaceFromPath(agent.lastCwd),
        })
      } catch (error) {
        const status = error?.statusCode === 400 ? 400 : (error?.statusCode === 409 ? 409 : 502)
        sendJson(res, status, { error: String(error?.message ?? error) })
      }
    },
  }), 'dsh2agy: POST send')

  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: `${ROUTE_PREFIX}/permission`,
    handler: async (req, res) => {
      if (guard(req, res)) return
      if (req.method !== 'POST') {
        sendJson(res, 405, { error: 'method not allowed' })
        return
      }
      let body
      try {
        body = await readJson(req)
      } catch (error) {
        sendJson(res, 400, { error: String(error?.message ?? error) })
        return
      }
      // The panel is the only party that may answer: an unknown id is a miss,
      // never a silent allow.
      const answered = connection?.answerPermission(body.requestId, body.decision) ?? false
      sendJson(res, answered ? 200 : 404, { answered })
    },
  }), 'dsh2agy: POST permission')

  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: `${ROUTE_PREFIX}/state`,
    handler: (req, res) => {
      if (guard(req, res)) return
      const runningSessions = collectRunningSessions(settings, connection)
      const activeId = connection?.sessionId ?? null
      const meta = activeId ? sessionMetaFor(settings, connection, activeId) : null
      const activeCwd = connection?.lastCwd || meta?.cwd || ''
      const activeWs = workspaceFromPath(activeCwd) || meta?.workspace || ''
      const prefs = readPreferences(settings)
      sendJson(res, 200, {
        running: activeId !== null,
        busy: connection?.busySessionId !== null,
        queueDepth: connection?.pendingTurns ?? 0,
        sessionId: activeId,
        cwd: activeCwd,
        workspace: activeWs,
        agyPath: settings.agyPath,
        usage: connection?.lastUsage ?? meta?.usage ?? null,
        title: connection?.lastTitle || meta?.title || '',
        createdAt: meta?.createdAt ?? '',
        updatedAt: meta?.updatedAt ?? '',
        permission: getSessionPermission(prefs, activeId),
        draftPermission: getSessionPermission(prefs, null),
        notify: prefs.notify,
        agent: connection?.agentInfo ?? null,
        version: BUNDLE_VERSION,
        clientBuild,
        runningSessions,
      })
    },
  }), 'dsh2agy: GET state')

  /**
   * Poll endpoint for surfaces that cannot open an SSE stream.
   *
   * Returns the same state snapshot plus every event after the caller's cursor.
   * `resync: true` means the cursor fell out of the ring buffer, so the client
   * should drop its transcript and reload rather than render a gap.
   */
  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: `${ROUTE_PREFIX}/live`,
    handler: (req, res) => {
      if (guard(req, res)) return
      const requestUrl = new URL(String(req.url ?? '/'), 'http://localhost')
      const rawCursor = Number(requestUrl.searchParams.get('cursor'))
      const cursor = Number.isFinite(rawCursor) && rawCursor > 0 ? Math.floor(rawCursor) : 0

      let resync = false
      let events = []
      if (cursor === 0) {
        // A fresh client starts at the head: it has no transcript to reconcile.
        events = []
      } else if (eventLog.length > 0 && cursor < eventLog[0].seq - 1) {
        resync = true
      } else {
        events = eventLog.filter((entry) => entry.seq > cursor).map((entry) => entry.event)
      }

      const activeId = connection?.sessionId ?? null
      const meta = activeId ? sessionMetaFor(settings, connection, activeId) : null
      const activeCwd = connection?.lastCwd || meta?.cwd || ''
      const activeWs = workspaceFromPath(activeCwd) || meta?.workspace || ''
      const prefs = readPreferences(settings)

      sendJson(res, 200, {
        cursor: eventSeq,
        events,
        resync,
        version: BUNDLE_VERSION,
        running: activeId !== null,
        busy: connection?.busySessionId !== null,
        queueDepth: connection?.pendingTurns ?? 0,
        sessionId: activeId,
        cwd: activeCwd,
        workspace: activeWs,
        usage: connection?.lastUsage ?? meta?.usage ?? null,
        title: connection?.lastTitle || meta?.title || '',
        createdAt: meta?.createdAt ?? '',
        updatedAt: meta?.updatedAt ?? '',
        permission: getSessionPermission(prefs, activeId),
        draftPermission: getSessionPermission(prefs, null),
        notify: prefs.notify,
        agent: connection?.agentInfo ?? null,
        runningSessions: collectRunningSessions(settings, connection),
      })
    },
  }), 'dsh2agy: GET live')

  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: `${ROUTE_PREFIX}/cancel`,
    handler: (req, res) => {
      if (guard(req, res)) return
      if (req.method !== 'POST') {
        sendJson(res, 405, { error: 'method not allowed' })
        return
      }
      // A turn that already finished is a miss, not a failure.
      const cancelled = connection?.cancelTurn() ?? false
      sendJson(res, cancelled ? 200 : 409, { cancelled })
    },
  }), 'dsh2agy: POST cancel')

  // The conversation picker: what agy already holds, plus which one is bound.
  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: `${ROUTE_PREFIX}/sessions`,
    handler: async (req, res) => {
      if (guard(req, res)) return
      try {
        const agent = ensure()
        /*
         * Never await agy here: this store is 191 MB and a cold `session/list`
         * takes over a minute. When nothing is cached yet the response says so
         * instead of holding the connection open until the scan finishes.
         */
        const defaultCwd = normalizeCwd(settings.cwd) || process.cwd()
        const { rows: all, pending, slow, error: scanError } = readSessions(agent, settings)
        if (all === null) {
          sendJson(res, 202, {
            pending: true,
            slow,
            scanError,
            groups: [],
            workspaces: [],
            defaultCwd,
            hidden: [],
            collapsed: [],
            sessionPermissions: readPreferences(settings).sessionPermissions,
            draftPermission: readPreferences(settings).draftPermission,
            totalSessions: 0,
          })
          return
        }
        const prefs = readPreferences(settings)
        // Hidden conversations stay out of the working list but keep flowing
        // through the "hidden" array so the panel can offer a restore list.
        const sessions = all.map((row) => ({
          ...row,
          hidden: prefs.hidden.has(row.sessionId),
        }))
        // Collect all known workspaces across the full session list so even
        // mobile's `limit=40` window can start a new conversation in any project.
        const wsMap = new Map()
        for (const row of sessions) {
          const normCwd = normalizeCwd(row.cwd)
          const key = row.workspace || workspaceFromPath(normCwd)
          if (key === '') continue
          let entry = wsMap.get(key)
          if (!entry) {
            entry = {
              name: key,
              cwd: '',
              count: 0,
              latestAt: row.updatedAt || '',
            }
            wsMap.set(key, entry)
          }
          if (row.hidden !== true) entry.count += 1
          if (String(row.updatedAt || '').localeCompare(String(entry.latestAt || '')) > 0) {
            entry.latestAt = row.updatedAt
          }
          if (normCwd !== '') {
            const matches = workspaceFromPath(normCwd).toLowerCase() === key.toLowerCase()
            if (entry.cwd === '' || (matches && workspaceFromPath(entry.cwd).toLowerCase() !== key.toLowerCase())) {
              entry.cwd = normCwd
            }
          }
        }
        const defaultWsName = workspaceFromPath(defaultCwd)
        if (defaultWsName !== '' && !wsMap.has(defaultWsName)) {
          wsMap.set(defaultWsName, { name: defaultWsName, cwd: defaultCwd, count: 0, latestAt: '' })
        }
        const workspaces = [...wsMap.values()]
          .filter((ws) => ws.cwd !== '')
          .map((ws) => ({ ...ws }))
          .sort((a, b) => String(b.latestAt).localeCompare(String(a.latestAt)))

        const visible = sessions.filter((row) => row.hidden !== true)
        /*
         * Query options are read before they are used: `limit` decides how many
         * rows survive into the grouped payload below.
         *
         * The phone's request bridge fails on large bodies, and a 350-row list
         * is ~56 KB. `limit=N` keeps only the newest N conversations and
         * reports the true total so the drawer can say how many were left out.
         */
        const reqUrl = new URL(String(req.url ?? '/'), 'http://localhost')
        const slimOnly = reqUrl.searchParams.get('slim') === '1'
        const rawLimit = Number(reqUrl.searchParams.get('limit'))
        const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.floor(rawLimit) : 0
        /*
         * Trim to the newest N before grouping, so the phone pulls a body it
         * can actually receive. A conversation that is running is always kept:
         * dropping it would hide exactly the thing the banner is telling the
         * reader about.
         */
        let windowed = visible
        if (limit > 0 && visible.length > limit) {
          const keep = visible.filter((row) => row.running === true)
          const rest = visible.filter((row) => row.running !== true).slice(0, Math.max(limit - keep.length, 0))
          windowed = [...keep, ...rest]
        }
        // Group by workspace so the panel can show folders instead of one list.
        const groups = []
        const index = new Map()
        for (const row of windowed) {
          const key = row.workspace || ''
          if (!index.has(key)) {
            index.set(key, {
              workspace: key,
              running: 0,
              latestAt: row.updatedAt || '',
              sessions: [],
            })
            groups.push(index.get(key))
          }
          const group = index.get(key)
          if (row.running) group.running += 1
          if (String(row.updatedAt || '').localeCompare(String(group.latestAt || '')) > 0) {
            group.latestAt = row.updatedAt
          }
          group.sessions.push(row)
        }
        groups.sort((a, b) => {
          // Unassigned ("") workspace always goes last unless it is running.
          if ((a.running > 0) !== (b.running > 0)) return a.running > 0 ? -1 : 1
          if ((a.workspace === '') !== (b.workspace === '')) return a.workspace === '' ? 1 : -1
          return String(b.latestAt).localeCompare(String(a.latestAt))
        })
        const runningSessions = visible
          .filter((row) => row.running)
          .map((row) => ({
            sessionId: row.sessionId,
            title: row.title,
            workspace: row.workspace,
            steps: row.steps,
          }))
        /*
         * One copy of each row, not three.
         *
         * `sessions` already carries the `hidden` flag, and `visible` /
         * `hidden` were the same objects again — on the phone that tripled the
         * payload for no gain, and every request crosses the desktop bridge.
         * `cwd` is dropped too: `workspace` is the same information, formatted.
         */
        /*
         * Rows inside a group already know their workspace from the group key,
         * so repeating it 350 times only bloats the payload the phone has to
         * pull across its request bridge.
         */
        const slim = (row, withWorkspace) => {
          const usage = row.usage && row.usage.size > 0
            ? { used: row.usage.used, size: row.usage.size }
            : getSessionUsage(settings, row.sessionId)
          return {
            sessionId: row.sessionId,
            title: row.title,
            ...(withWorkspace ? { workspace: row.workspace } : {}),
            steps: row.steps,
            updatedAt: row.updatedAt,
            ...(row.createdAt ? { createdAt: row.createdAt } : {}),
            ...(usage && usage.size > 0 ? { usage } : {}),
            // The row's own policy, so a surface can show it without a second call.
            permission: getSessionPermission(prefs, row.sessionId),
            running: row.running === true,
            hidden: row.hidden === true,
          }
        }
        /*
         * `groups` already carries every row, so sending `sessions` as well
         * doubles the payload. With 350+ conversations that reached 126 KB,
         * which the phone's request bridge failed on. `slim=1` asks for the
         * grouped form only; the desktop panel still gets both.
         */
        const grouped = groups.map((group) => {
          const groupCwd = wsMap.get(group.workspace)?.cwd || ''
          return {
            workspace: group.workspace,
            cwd: groupCwd,
            running: group.running,
            latestAt: group.latestAt,
            // The group key is the workspace; repeating it per row is dead weight.
            sessions: (group.sessions ?? []).map((row) => slim(row, false)),
          }
        })
        const hiddenRows = sessions.filter((row) => row.hidden === true)
        const body = {
          groups: grouped,
          workspaces,
          defaultCwd,
          hidden: hiddenRows.map((row) => slim(row, true)),
          hiddenIds: hiddenRows.map((row) => row.sessionId),
          collapsed: [...prefs.collapsed],
          sessionPermissions: prefs.sessionPermissions,
          draftPermission: prefs.draftPermission,
          notify: prefs.notify,
          current: agent.sessionId,
          running: runningSessions.length,
          runningSessions,
          version: BUNDLE_VERSION,
          pending,
          slow,
          scanError,
          totalSessions: visible.length,
          shownSessions: windowed.length,
        }
        if (!slimOnly) body.sessions = sessions.map((row) => slim(row, true))
        sendJson(res, 200, body)
      } catch (error) {
        sendJson(res, 502, { error: String(error?.message ?? error) })
      }
    },
  }), 'dsh2agy: GET sessions')

  /**
   * Update one view preference: hide/show a conversation, or collapse/expand a
   * workspace group. Both are the panel's own state, so a single route covers
   * them and either surface (desktop or phone) sees the change immediately.
   */
  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: `${ROUTE_PREFIX}/preferences`,
    handler: async (req, res) => {
      if (guard(req, res)) return
      if (req.method !== 'POST') {
        sendJson(res, 405, { error: 'method not allowed' })
        return
      }
      let body
      try {
        body = await readJson(req)
      } catch (error) {
        sendJson(res, 400, { error: String(error?.message ?? error) })
        return
      }
      const action = typeof body.action === 'string' ? body.action : ''
      const target = typeof body.target === 'string' ? body.target.trim() : ''
      const prefs = readPreferences(settings)
      if (action === 'hide' && target !== '') {
        prefs.hidden.add(target)
      } else if (action === 'show' && target !== '') {
        prefs.hidden.delete(target)
      } else if (action === 'collapse' && target !== '') {
        prefs.collapsed.add(target)
      } else if (action === 'expand' && target !== '') {
        prefs.collapsed.delete(target)
      } else if (action === 'show-all') {
        prefs.hidden.clear()
      } else if (action === 'session-permission') {
        /*
         * One conversation's approval policy.
         *
         * An empty target means the launchpad draft: the choice made before any
         * conversation exists, applied to the next one that starts.
         */
        const value = typeof body.value === 'string' ? body.value.trim() : ''
        if (!VALID_PERMISSIONS.has(value)) {
          sendJson(res, 400, { error: 'invalid permission (expected ask, auto, or deny)' })
          return
        }
        const key = sessionPermKey(target)
        if (key === '') {
          prefs.draftPermission = value
        } else if (value === 'ask') {
          delete prefs.sessionPermissions[key]
        } else {
          prefs.sessionPermissions[key] = value
        }
      } else if (action === 'notify') {
        /*
         * Notification switches.
         *
         * `enabled` is the master switch; `done` and `attention` narrow it to
         * one kind each. Absent fields keep their current value so a surface can
         * flip one toggle without sending the whole object.
         */
        if (typeof body.enabled === 'boolean') prefs.notify.enabled = body.enabled
        if (typeof body.done === 'boolean') prefs.notify.done = body.done
        if (typeof body.attention === 'boolean') prefs.notify.attention = body.attention
      } else {
        sendJson(res, 400, { error: 'unknown action' })
        return
      }
      try {
        writePreferences(settings, prefs)
      } catch (error) {
        sendJson(res, 500, { error: String(error?.message ?? error) })
        return
      }
      sendJson(res, 200, {
        hidden: [...prefs.hidden].sort(),
        collapsed: [...prefs.collapsed].sort(),
        sessionPermissions: prefs.sessionPermissions,
        draftPermission: prefs.draftPermission,
        notify: prefs.notify,
      })
    },
  }), 'dsh2agy: POST preferences')

  // Adopt one conversation, or start a new one when the body names none.
  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: `${ROUTE_PREFIX}/session`,
    handler: async (req, res) => {
      if (guard(req, res)) return
      if (req.method !== 'POST') {
        sendJson(res, 405, { error: 'method not allowed' })
        return
      }
      let body
      try {
        body = await readJson(req)
      } catch (error) {
        sendJson(res, 400, { error: String(error?.message ?? error) })
        return
      }
      try {
        const agent = ensure()
        const target = typeof body.sessionId === 'string' ? body.sessionId : undefined
        const requestedCwd = typeof body.cwd === 'string' ? body.cwd : undefined
        /*
         * Adopt asynchronously and answer immediately.
         *
         * `session/resume` has to reload the conversation on the agent side and
         * took ~79 s on a 350-conversation store. Holding the response open that
         * long makes every caller time out first — the phone's request bridge
         * gives up at 20 s, so the page sat on skeleton rows while the host was
         * still working. The bind now runs in the background and reports over
         * the event stream; the reply only says the request was accepted.
         */
        if (target !== undefined) {
          if (agent.busySessionId !== null) {
            if (target === agent.busySessionId || body.skipResume === true) {
              sendJson(res, 202, {
                accepted: true,
                sessionId: target,
                busy: target === agent.busySessionId,
              })
              return
            }
            sendJson(res, 409, { error: '当前有会话正在运行中，请等待完成或先点击停止后再切换会话。' })
            return
          }
          /*
           * When the caller is immediately going to call `/history`, `session/load`
           * already adopts the conversation on `agy` and replays its transcript in
           * one RPC. Skipping a separate `session/resume` avoids loading a huge
           * conversation twice in a row.
           */
          if (body.skipResume !== true && agent.sessionId !== target) {
            void agent.useSession(target, requestedCwd).catch((error) => {
              agent.emit({
                type: 'log',
                text: '无法打开该会话：' + String(error?.message ?? error),
              })
            })
          }
          sendJson(res, 202, { accepted: true, sessionId: target })
          return
        }
        if (agent.busySessionId !== null) {
          sendJson(res, 409, { error: '当前有会话正在运行中，请等待完成或先点击停止后再新建会话。' })
          return
        }
        const sessionId = await agent.useSession(undefined, requestedCwd)
        sendJson(res, 200, {
          sessionId,
          cwd: agent.lastCwd,
          workspace: workspaceFromPath(agent.lastCwd),
        })
      } catch (error) {
        const status = error?.statusCode === 400 ? 400 : (error?.statusCode === 409 ? 409 : 502)
        sendJson(res, status, { error: String(error?.message ?? error) })
      }
    },
  }), 'dsh2agy: POST session')

  // Replay a stored conversation as history rows.
  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: `${ROUTE_PREFIX}/history`,
    handler: async (req, res) => {
      if (guard(req, res)) return
      const requestUrl = new URL(String(req.url ?? '/'), 'http://localhost')
      const sessionId = requestUrl.searchParams.get('sessionId')
      if (sessionId === null || sessionId === '') {
        sendJson(res, 400, { error: 'sessionId is required' })
        return
      }
      try {
        const agent = ensure()
        /*
         * `session/load` aborts an in-flight `session/prompt` inside `agy` with
         * `stopReason: "cancelled"`. Never invoke it while a turn is running:
         * - For the running session itself, serve cached pre-turn rows plus the
         *   live in-memory turn rows so re-attaching from phone/desktop works
         *   without cancelling the job.
         * - For any other session while busy, serve from cache if present and
         *   refuse uncached loads cleanly with 409 instead of killing the turn.
         */
        const cached = historyCache.get(sessionId)
        if (agent.busySessionId !== null) {
          if (agent.busySessionId === sessionId) {
            const base = Array.isArray(cached?.rows) ? cached.rows : []
            const live = agent.getLiveRows(sessionId)
            const combined = [...base, ...live]
            sendJson(res, 200, {
              ...shapeHistory(sessionId, combined, windowOf(req)),
              busy: true,
              live: true,
            })
            return
          }
          if (cached !== undefined && Array.isArray(cached.rows) && cached.rows.length > 0) {
            sendHistory(res, sessionId, cached.rows, windowOf(req))
            return
          }
          sendJson(res, 409, {
            error: '另一段会话正在运行中，为避免中断任务，请等待完成或先点击停止后再载入该会话历史。',
            busySessionId: agent.busySessionId,
          })
          return
        }
        /*
         * `session/load` scans the whole conversation on the agent side and took
         * ~90 s on a 889-message history. A caller cannot wait that long — the
         * phone's bridge gives up at 20 s — so a replay is served from a cache
         * when one exists, and the fetch that fills it runs out of band.
         */
        if (cached !== undefined && Array.isArray(cached.rows) && cached.rows.length > 0) {
          // Serve what we have immediately; only refresh behind it when stale so
          // scrolling back through older pages does not trigger redundant loads.
          if (Date.now() - cached.at >= HISTORY_CACHE_MS) {
            void refreshHistory(agent, sessionId)
          }
          sendHistory(res, sessionId, cached.rows, windowOf(req))
          return
        }
        /*
         * A first open has no cache to serve. Coalesce concurrent requests for
         * the same session onto one `session/load`. Wait briefly inline (6s)
         * because a healthy `session/load` finishes in ~2–3s and can answer 200
         * immediately; if it takes longer, return 202 and push a `history`
         * event once it settles (including errors so clients never spin forever).
         */
        const win = windowOf(req)
        const pending = refreshHistory(agent, sessionId)
        const SENTINEL = Symbol('pending')
        const inline = await Promise.race([
          pending,
          new Promise((resolve) => {
            const timer = setTimeout(() => resolve(SENTINEL), 6000)
            if (typeof timer.unref === 'function') timer.unref()
          }),
        ])
        if (inline !== SENTINEL) {
          if (!inline || !Array.isArray(inline.rows)) {
            sendJson(res, 502, { error: inline?.error || '历史载入失败，请稍后重试。' })
            return
          }
          sendHistory(res, sessionId, inline.rows, win)
          return
        }
        void pending.then((result) => {
          if (!result || !Array.isArray(result.rows)) {
            agent.emit({
              type: 'history',
              sessionId,
              error: result?.error || '历史载入失败，请稍后重试。',
              messages: [],
              total: 0,
              start: 0,
              end: 0,
              hasMore: false,
              truncated: false,
            })
            return
          }
          const payload = shapeHistory(sessionId, result.rows, win)
          agent.emit({ type: 'history', ...payload })
        })
        sendJson(res, 202, { pending: true, sessionId })
      } catch (error) {
        sendJson(res, 502, { error: String(error?.message ?? error) })
      }
    },
  }), 'dsh2agy: GET history')

  // Export one conversation as copy-ready Markdown, respecting any running turn.
  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: `${ROUTE_PREFIX}/export`,
    handler: async (req, res) => {
      if (guard(req, res)) return
      const requestUrl = new URL(String(req.url ?? '/'), 'http://localhost')
      const sessionId = (requestUrl.searchParams.get('sessionId') ?? '').trim()
      if (sessionId === '') {
        sendJson(res, 400, { error: 'sessionId is required' })
        return
      }
      const rawMaxBytes = Number(requestUrl.searchParams.get('maxBytes'))
      const maxBytes = Number.isFinite(rawMaxBytes) && rawMaxBytes > 512 ? Math.floor(rawMaxBytes) : 0
      try {
        const agent = ensure()
        const cached = historyCache.get(sessionId)
        let rows = null
        if (agent.busySessionId !== null) {
          if (agent.busySessionId === sessionId) {
            const base = Array.isArray(cached?.rows) ? cached.rows : []
            rows = [...base, ...agent.getLiveRows(sessionId)]
          } else if (cached !== undefined && Array.isArray(cached.rows) && cached.rows.length > 0) {
            rows = cached.rows
          } else {
            sendJson(res, 409, {
              error: '另一段会话正在运行中，暂无法载入未缓存会话的内容；请等待完成或先点击停止。',
              busySessionId: agent.busySessionId,
            })
            return
          }
        } else if (cached !== undefined && Array.isArray(cached.rows) && cached.rows.length > 0) {
          rows = cached.rows
        } else {
          const loaded = await refreshHistory(agent, sessionId)
          if (!loaded || !Array.isArray(loaded.rows)) {
            sendJson(res, 502, { error: loaded?.error || '会话内容载入失败，请稍后重试。' })
            return
          }
          rows = loaded.rows
        }
        const meta = sessionMetaFor(settings, agent, sessionId)
        const { markdown, truncated } = formatTranscriptMarkdown(meta, rows, maxBytes)
        sendJson(res, 200, {
          sessionId,
          title: meta.title,
          workspace: meta.workspace,
          cwd: meta.cwd,
          createdAt: meta.createdAt,
          updatedAt: meta.updatedAt,
          usage: meta.usage,
          total: rows.length,
          truncated,
          markdown,
        })
      } catch (error) {
        sendJson(res, 502, { error: String(error?.message ?? error) })
      }
    },
  }), 'dsh2agy: GET export')

  // One operation, two callers: the model reaches the same agent through this
  // tool, and the panel reaches it through the routes above. Neither path
  // rewrites the text, so a request costs the same either way.
  //
  // The definition is a plain object rather than `defineTool(...)`: a profile
  // plugin cannot import `@deepseek-ai/dsh-tools` (it is supplied by the running
  // Harness, not resolved from the profile's node_modules), and only its schema
  // sugar is skipped by doing so.
  if (ctx.tools !== undefined) {
    ctx.effect(() => ctx.tools.register({
      name: 'agy_ask',
      description:
        'Send one message to the local Antigravity (agy) agent and return its final reply. '
        + 'Use it when the user asks you to reach their Antigravity session; it is not a model. '
        + 'The agent may request permission to run a command, which the user answers in the '
        + 'Antigravity side panel.',
      parameters: {
        type: 'object',
        properties: {
          text: {
            type: 'string',
            description: 'The message to send verbatim. Do not summarise or rewrite the user request.',
          },
        },
        required: ['text'],
        additionalProperties: false,
      },
      output: {
        schema: { type: 'string' },
        render: (_args, value) => [{ type: 'text', text: value }],
      },
      async execute(args, exec) {
        const text = typeof args?.text === 'string' ? args.text : ''
        if (text.trim() === '') throw new Error('text is required')
        const agent = ensure()
        const result = await agent.prompt(text)
        if (exec.signal?.aborted) throw new Error('agy turn cancelled')
        const stopReason = result?.stopReason ?? 'end_turn'
        if (stopReason !== 'end_turn') {
          throw new Error(`agy stopped without finishing (${stopReason})`)
        }
        return agent.lastAssistantText.trim() || '(agy returned no text)'
      },
    }), 'dsh2agy: agy_ask tool')
  }
}
