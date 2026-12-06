/**
 * Client half of dsh2agy.
 *
 * Registers one right-sidebar tab type whose body is the remote-control panel.
 * The panel talks to `agy` through the plugin's own routes; it never touches
 * DSH's model layer, so a prompt typed here costs no DeepSeek tokens.
 *
 * Design language: "agent telemetry console". Three depth levels, 92%+ neutral
 * colour, semantic colour bound one-to-one to meaning, and a 2:1 spacing rhythm
 * that keeps process noise compact while giving decisions room to breathe.
 *
 * Everything below is plain React plus a hand-written Markdown renderer: a
 * profile plugin must not import Harness Client packages, fonts, or icon sets.
 */

window.__ModuleLoader__.load({
  id: '@sujc666/dsh2agy',
  factory(require) {
    const React = require('react')
    const h = React.createElement

    const API = '/dsh2agy'
    /** Rows per history window; older rows load on demand. */
    const HISTORY_WINDOW = 30
    const NS = 'dsh2agy'
    /* Build marker: lets the host confirm which module generation is loaded. */
    const CLIENT_BUILD = '2026-12-05T20:20'

    /* ------------------------------------------------------------- copy */

    const zh = {
      guideTitle: 'dsh2agy',
      guideDescription: '直接和本机 agy 对话',
      placeholder: '给 Antigravity 发指令…',
      placeholderBusy: '输入补充指令…',
      placeholderOffline: '等待重新连接…',
      send: '发送',
      stop: '停止',
      working: '处理中',
      sessions: 'Antigravity 会话',
      close: '关闭',
      newConversation: '新建会话',
      loading: '加载中…',
      noSessions: '还没有保存过的会话',
      noMatch: '没有匹配的会话',
      searchSessions: '搜索会话',
      noConversation: 'Antigravity 代理',
      loadingSessions: '加载会话…',
      untitledConversation: '未命名会话',
      you: '你',
      agent: 'Antigravity',
      allowOnce: '允许',
      alwaysAllow: '永久允许',
      deny: '拒绝',
      permissionTitle: '等待确认',
      permissionNote: '命令执行前先审批',
      permissionNoDetail: '代理没有提供命令详情',
      allowed: '已允许',
      denied: '已拒绝',
      thinking: '思考中',
      thinkingDone: '已思考 {seconds}s',
      thoughtLabel: '思考过程',
      starting: '正在启动 Antigravity…',
      connecting: '连接中…',
      reconnecting: '重新连接中…',
      idle: '空闲',
      notStarted: '尚未启动',
      unavailable: '不可用',
      running: '运行中',
      pending: '待审批',
      introTitle: '直接遥控本机 Antigravity',
      pillDirect: '直连不耗 DSH Token',
      pillApprove: '命令执行前先审批',
      recentConversations: '最近会话',
      viewAll: '全部',
      historyLoaded: '已载入 {count} 条历史',
      queued: '排队中',
      scanSlow: '会话库较大，Antigravity 正在读取…',
      olderMore: '载入更早的消息（还有 {count} 条）',
      olderDone: '已到对话开头 · 共 {count} 条',
      panelCrashed: '面板渲染出错了。',
      scanAuthTitle: 'Antigravity 的登录凭据已过期。',
      scanAuthHint: '在 Antigravity 桌面应用中重新登录一次即可恢复。如果你装了 agy-powertools 并开了自动切换账号，切换后需要重新登录 ACP。',
      loadingTitle: '正在载入这段会话',
      loadingHint: '这段对话的历史较长，第一次打开需要一些时间。',
      loadingSlowHint: '这个会话历史很长，Antigravity 需要把它整个读一遍。请再等一会儿，载入完成后会自动显示。',
      loadingElapsed: '已等待 {seconds} 秒',
      loadingStepConnected: '已连接电脑',
      loadingStepReading: '正在读取会话历史',
      loadingStepDone: '载入完成后自动显示',
      loadingExit: '不想等？回到会话列表',
      historyEmpty: '这个会话没有可显示的历史',
      errorList: '无法列出会话：{error}',
      errorOpen: '无法打开会话：{error}',
      errorSend: '发送失败：{error}',
      errorPermission: '这条审批已过期',
      errorFatal: 'agy 启动失败：{error}',
      errorFatalHint: '检查 agyPath、登录状态与 proxyUrl',
      turnFailed: '失败：{error}',
      turnEndedEarly: '提前结束：{reason}',
      turnCancelled: '本轮已停止',
      copy: '复制',
      copied: '已复制',
      copyCode: '复制',
      expand: '展开',
      collapse: '收起',
      toolCalls: '{count} 个操作',
      steps: '{n} 步',
      otherWorkspace: '未归类',
      shortcutHint: 'Ctrl+↵ 发送',
      justNow: '刚刚',
      minutesAgo: '{n} 分钟前',
      hoursAgo: '{n} 小时前',
      daysAgo: '{n} 天前',
      monthsAgo: '{n} 个月前',
      runningOne: '{title} 运行中',
      runningMany: '{n} 个会话运行中',
      more: '更多',
      contextUsage: '上下文用量',
      remaining: '剩余空间',
      agentVersion: '代理版本',
      imageInput: '图片输入',
      supported: '支持',
      unsupported: '不支持',
      backToBottom: '回到底部',
      newOutput: '新输出',
      hide: '隐藏',
      restore: '恢复显示',
      restoreAll: '全部恢复',
      hiddenSessions: '已隐藏',
      hiddenHint: '这些会话已从列表收起，随时可以恢复。',
      collapseGroup: '收起该工作区',
      expandGroup: '展开该工作区',
      newInWorkspace: '在 {workspace} 新建会话',
      chooseWorkspace: '选择新建会话的工作区',
      workspaceMenuTitle: '新建会话工作区',
      customWorkspace: '其他目录…',
      customWorkspacePlaceholder: '输入完整目录路径（如 D:\\project）',
      confirm: '确定',
      copySession: '复制会话内容',
      copySessionId: '复制会话 ID',
      copyingSession: '正在读取会话…',
      copiedSession: '已复制会话内容',
      copiedSessionTruncated: '已复制会话内容（含最新部分）',
      copiedSessionId: '已复制会话 ID',
      copyFailed: '复制失败：{error}',
      updatedAt: '更新时间',
      createdAt: '创建时间',
      workspace: '工作区',
      workspacePerm: '工作区权限',
      sessionPerm: '命令权限',
      permForNext: '新建会话的命令权限',
      permAsk: '每次审批',
      permAuto: '自动允许',
      permDeny: '自动拒绝',
      permAskDesc: '执行命令前弹窗确认（默认）',
      permAutoDesc: '该工作区的命令自动放行',
      permDenyDesc: '该工作区的命令自动拒绝',
      permSaved: '权限已设为「{mode}」',
      notify: '提醒',
      notifyDone: '回复完成',
      notifyAttention: '需要你决定',
      notifyDoneBody: 'Antigravity 已经回复',
      notifyAttentionBody: 'Antigravity 在等待你批准一条命令',
      notifyEnable: '开启提醒',
      notifyEnableDesc: '完成回复或需要你决定时通知你',
      notifyDoneDesc: '一轮回答结束时通知',
      notifyAttentionDesc: '代理停下来等你批准命令时通知',
      notifyBlocked: '浏览器未授予通知权限',
      notifySaveFailed: '提醒设置保存失败',
      autoAllowed: '已自动允许',
      autoDenied: '已自动拒绝',
      noUsageYet: '打开或发消息后记录',
      sessionInfo: '会话详情',
      details: '详情',
      tokShort: '{n} tok',
    }

    const en = {
      guideTitle: 'dsh2agy',
      guideDescription: 'Talk to the local agy agent',
      placeholder: 'Message Antigravity…',
      placeholderBusy: 'Add an instruction…',
      placeholderOffline: 'Waiting to reconnect…',
      send: 'Send',
      stop: 'Stop',
      working: 'Working',
      sessions: 'Antigravity conversations',
      close: 'Close',
      newConversation: 'New conversation',
      loading: 'Loading…',
      noSessions: 'No saved conversations yet',
      noMatch: 'No matching conversation',
      searchSessions: 'Search conversations',
      noConversation: 'Antigravity agent',
      loadingSessions: 'Loading conversations…',
      untitledConversation: 'Untitled conversation',
      you: 'You',
      agent: 'Antigravity',
      allowOnce: 'Allow',
      alwaysAllow: 'Always allow',
      deny: 'Deny',
      permissionTitle: 'Waiting for approval',
      permissionNote: 'Approved before anything runs',
      permissionNoDetail: 'The agent did not describe the command',
      allowed: 'Allowed',
      denied: 'Denied',
      thinking: 'Thinking',
      thinkingDone: 'Thought for {seconds}s',
      thoughtLabel: 'Thought process',
      starting: 'Starting Antigravity…',
      connecting: 'Connecting…',
      reconnecting: 'Reconnecting…',
      idle: 'Idle',
      notStarted: 'Not started yet',
      unavailable: 'Unavailable',
      running: 'Running',
      pending: 'Needs approval',
      introTitle: 'Drive local Antigravity directly',
      pillDirect: 'Direct, no DSH tokens',
      pillApprove: 'Approval before running',
      recentConversations: 'Recent conversations',
      viewAll: 'All',
      historyLoaded: 'Loaded {count} earlier messages',
      queued: 'Queued',
      scanSlow: 'Antigravity is reading a large conversation store…',
      olderMore: 'Load earlier messages ({count} older)',
      olderDone: 'Start of conversation · {count} total',
      panelCrashed: 'The panel failed to render.',
      scanAuthTitle: 'The Antigravity sign-in has expired.',
      scanAuthHint: 'Sign in again in the Antigravity desktop app. If agy-powertools is switching accounts for you, ACP needs a fresh sign-in after a switch.',
      loadingTitle: 'Loading this conversation',
      loadingHint: 'This conversation has a long history; the first open takes a while.',
      loadingSlowHint: 'Antigravity has to read this whole conversation. It will appear on its own once that finishes.',
      loadingElapsed: 'Waiting {seconds}s',
      loadingStepConnected: 'Connected to the desktop',
      loadingStepReading: 'Reading conversation history',
      loadingStepDone: 'Appears automatically when ready',
      loadingExit: 'Skip the wait, back to conversations',
      historyEmpty: 'This conversation has no history to show',
      errorList: 'Could not list conversations: {error}',
      errorOpen: 'Could not open conversation: {error}',
      errorSend: 'Send failed: {error}',
      errorPermission: 'That approval expired',
      errorFatal: 'agy could not start: {error}',
      errorFatalHint: 'Check agyPath, login state, and proxyUrl',
      turnFailed: 'Failed: {error}',
      turnEndedEarly: 'Ended early: {reason}',
      turnCancelled: 'Turn stopped',
      copy: 'Copy',
      copied: 'Copied',
      copyCode: 'Copy',
      expand: 'Expand',
      collapse: 'Collapse',
      toolCalls: '{count} actions',
      steps: '{n} steps',
      otherWorkspace: 'Other',
      shortcutHint: 'Ctrl+↵ to send',
      justNow: 'just now',
      minutesAgo: '{n}m ago',
      hoursAgo: '{n}h ago',
      daysAgo: '{n}d ago',
      monthsAgo: '{n}mo ago',
      runningOne: '{title} is running',
      runningMany: '{n} conversations running',
      more: 'More',
      contextUsage: 'Context used',
      remaining: 'Remaining',
      agentVersion: 'Agent version',
      imageInput: 'Image input',
      supported: 'Yes',
      unsupported: 'No',
      backToBottom: 'Back to latest',
      newOutput: 'New output',
      hide: 'Hide',
      restore: 'Show again',
      restoreAll: 'Restore all',
      hiddenSessions: 'Hidden',
      hiddenHint: 'These are tucked away; restore any of them at any time.',
      collapseGroup: 'Collapse this workspace',
      expandGroup: 'Expand this workspace',
      newInWorkspace: 'New conversation in {workspace}',
      chooseWorkspace: 'Choose workspace for new conversation',
      workspaceMenuTitle: 'Workspace for new conversation',
      customWorkspace: 'Other folder…',
      customWorkspacePlaceholder: 'Full folder path (e.g. D:\\project)',
      confirm: 'Use',
      copySession: 'Copy conversation',
      copySessionId: 'Copy session ID',
      copyingSession: 'Loading conversation…',
      copiedSession: 'Conversation copied',
      copiedSessionTruncated: 'Conversation copied (latest portion)',
      copiedSessionId: 'Session ID copied',
      copyFailed: 'Copy failed: {error}',
      updatedAt: 'Updated',
      createdAt: 'Created',
      workspace: 'Workspace',
      workspacePerm: 'Workspace permission',
      sessionPerm: 'Command permission',
      permForNext: 'Permission for a new conversation',
      permAsk: 'Ask',
      permAuto: 'Auto-allow',
      permDeny: 'Auto-deny',
      permAskDesc: 'Prompt before running commands (default)',
      permAutoDesc: 'Automatically allow commands in this workspace',
      permDenyDesc: 'Automatically deny commands in this workspace',
      permSaved: 'Permission set to "{mode}"',
      notify: 'Notifications',
      notifyDone: 'Reply finished',
      notifyAttention: 'Waiting on you',
      notifyDoneBody: 'Antigravity has replied',
      notifyAttentionBody: 'Antigravity is waiting for you to approve a command',
      notifyEnable: 'Enable notifications',
      notifyEnableDesc: 'Notify when a reply finishes or your decision is needed',
      notifyDoneDesc: 'Notify when a turn ends',
      notifyAttentionDesc: 'Notify when the agent stops for approval',
      notifyBlocked: 'The browser did not grant notification permission',
      notifySaveFailed: 'Could not save the notification settings',
      autoAllowed: 'Auto-allowed',
      autoDenied: 'Auto-denied',
      noUsageYet: 'Recorded after opening or replying',
      sessionInfo: 'Session info',
      details: 'Info',
      tokShort: '{n} tok',
    }

    /** Interpolate `{name}` placeholders. */
    function fill(template, values) {
      return String(template).replace(/\{(\w+)\}/g, (whole, key) => (
        values !== undefined && values[key] !== undefined ? String(values[key]) : whole
      ))
    }

    /* ------------------------------------------------------------ theme */

    /**
     * Only variables the shipped theme actually defines.
     *
     * Fallbacks are a last resort for a Host that predates a token; they are
     * never the intended look. No literal colour appears outside them.
     */
    const T = {
      text: 'var(--dsw-alias-label-primary, #1f2328)',
      text2: 'var(--dsw-alias-label-secondary, #57606a)',
      text3: 'var(--dsw-alias-label-tertiary, #6e7781)',
      bg: 'var(--dsw-alias-bg-base, #ffffff)',
      /*
       * Surfaces are derived from ink over background, not read from the layer
       * tokens.
       *
       * In the shipped light theme --dsw-alias-bg-layer-1/2/3 all resolve to
       * #fff — identical to bg-base — so every card, code block and input
       * that relied on them was flat white on white, with no edge to read the
       * shape by. Mixing a few percent of the foreground ink into the page
       * gives a surface that separates in light and dark alike, because the ink
       * flips direction with the theme.
       */
      l1: 'color-mix(in srgb, var(--dsw-alias-label-primary, #1f2328) 4%, var(--dsw-alias-bg-base, #fff))',
      l2: 'color-mix(in srgb, var(--dsw-alias-label-primary, #1f2328) 8%, var(--dsw-alias-bg-base, #fff))',
      l3: 'color-mix(in srgb, var(--dsw-alias-label-primary, #1f2328) 12%, var(--dsw-alias-bg-base, #fff))',
      b1: 'var(--dsw-alias-border-l1, rgba(127,127,127,0.16))',
      b2: 'var(--dsw-alias-border-l2, rgba(127,127,127,0.24))',
      b3: 'var(--dsw-alias-border-l3, rgba(127,127,127,0.36))',
      warn: 'var(--dsw-alias-state-warn-primary, #9a6700)',
      error: 'var(--dsw-alias-state-error-primary, #cf222e)',
      success: 'var(--dsw-alias-state-success-primary, #1a7f37)',
      brand: 'var(--dsw-alias-brand-primary, #4b8dff)',
      focus: 'var(--dsw-focus-ring-color, #0969da)',
      /*
       * Type scale. One ramp, no gaps wider than 2px, and every step must be
       * legible on its own:
       *   display  24 / 21 / 19 / 17   headings, strictly decreasing
       *   body     17                  the transcript reads at this size
       *   dense    14                  tool strips, notes, approvals
       *   meta     12 / 11            timestamps, badges, hints
       *   mono     14 / 13            code blocks, inline code
       */
      h1: '24px',
      h2: '21px',
      h3: '19px',
      h4: '17px',
      body: '17px',
      dense: '14px',
      meta: '12px',
      hint: '11px',
      t1: 'var(--dsw-font-base-16-font-size, 16px)',
      t2: 'var(--dsw-font-xs-13-font-size, 13px)',
      t3: 'var(--dsw-font-xxs-12-font-size, 12px)',
      t4: 'var(--dsw-font-xxxs-11-font-size, 11px)',
      mono: 'var(--dsw-font-markdown-code-font-family, ui-monospace, SFMono-Regular, Menlo, monospace)',
      rS: 'var(--dsw-radius-sm, 6px)',
      rM: 'var(--dsw-radius-md, 8px)',
      rL: 'var(--dsw-radius-lg, 12px)',
      rXL: 'var(--dsw-radius-xl, 16px)',
    }

    /*
     * A real accent ramp.
     *
     * --dsw-alias-brand-primary is the *ink* colour of the app chrome: in the
     * light theme it is #0f1115, i.e. near-black, not a hue. Painting a bubble
     * with it produced a black blob. These are explicit blues that hold up on
     * both themes; `--agy-accent` picks the lighter one for dark surfaces.
     */
    const ACCENT = {
      light: '#2f6bff',
      dark: '#5b8cff',
      deep: '#1d4ed8',
    }
    const accent = `var(--agy-accent, ${ACCENT.light})`

    /** Semantic tints, derived from the theme so both themes stay legible. */
    const tint = (token, pct) => `color-mix(in srgb, ${token} ${pct}%, transparent)`

    /*
     * Visual language follows the ChatGPT / Codex school: almost no borders,
     * depth from whitespace and one soft elevation, larger type, and colour
     * reserved for meaning rather than structure. Hairlines appear only where a
     * surface boundary would otherwise be ambiguous.
     */
    const CSS = `
      .agy-root{--agy-accent:${ACCENT.light};
        position:relative;display:flex;flex-direction:column;height:100%;min-height:0;overflow:hidden;
        font-size:${T.t2};color:${T.text};background:${T.bg};line-height:1.55;
        -webkit-font-smoothing:antialiased;}

      /* native selection and scrollbars, restyled to match the surface */
      .agy-root ::selection{background:${tint(ACCENT.light, 24)};color:inherit;}
      .agy-root *{scrollbar-width:thin;scrollbar-color:${tint(T.text, 20)} transparent;}
      .agy-root ::-webkit-scrollbar{width:10px;height:10px;}
      .agy-root ::-webkit-scrollbar-track{background:transparent;}
      .agy-root ::-webkit-scrollbar-thumb{background:${tint(T.text, 18)};
        border-radius:9999px;border:3px solid transparent;background-clip:content-box;}
      .agy-root ::-webkit-scrollbar-thumb:hover{background:${tint(T.text, 32)};
        background-clip:content-box;}

      /* ============ header: borderless, generous ============ */
      .agy-head{flex:none;display:flex;align-items:center;gap:6px;height:44px;box-sizing:border-box;
        padding:0 8px 0 6px;}
      .agy-icon-btn{width:32px;height:32px;flex:none;display:inline-flex;align-items:center;justify-content:center;
        border:0;background:transparent;color:${T.text2};border-radius:9999px;cursor:pointer;padding:0;
        transition:background .15s ease-out,color .15s ease-out;}
      .agy-icon-btn:hover{background:${T.l2};color:${T.text};}
      .agy-icon-btn:focus-visible{outline:2px solid ${T.focus};outline-offset:1px;}
      .agy-icon-btn:active{transform:scale(.94);}
      .agy-head-mid{flex:1;min-width:0;display:flex;align-items:center;gap:7px;}
      .agy-conn{width:6px;height:6px;border-radius:50%;flex:none;background:${tint(T.success, 85)};}
      .agy-conn.off{background:${T.error};}
      /* the title is the second way into the drawer */
      .agy-head-title{flex:1;min-width:0;font-size:${T.t2};font-weight:600;color:${T.text};
        overflow:hidden;text-overflow:ellipsis;white-space:nowrap;
        border:0;background:none;padding:3px 4px;margin:0 -4px;text-align:left;
        font-family:inherit;cursor:pointer;border-radius:${T.rS};
        transition:background .15s ease-out;}
      .agy-head-title:hover{background:${T.l1};}
      .agy-head-title:focus-visible{outline:2px solid ${T.focus};outline-offset:1px;}
      .agy-head-title.empty{color:${T.text3};font-weight:500;}

      /* usage: a quiet pill, no border */
      .agy-pill-meter{flex:none;display:flex;align-items:center;gap:5px;height:26px;box-sizing:border-box;
        padding:0 9px 0 7px;border-radius:9999px;background:${T.l1};
        font-size:${T.t4};font-weight:500;color:${T.text2};font-variant-numeric:tabular-nums;}
      .agy-pill-meter svg{flex:none;display:block;}
      .agy-pill-meter.idle{opacity:.5;}
      .agy-meter-wrap{position:relative;flex:none;}
      /* usage detail: the panel that explains the ring + session info & actions */
      .agy-meter-panel{position:absolute;top:30px;right:0;z-index:61;width:272px;
        padding:12px 13px;border-radius:${T.rM};background:${T.bg};
        box-shadow:0 8px 28px ${tint(T.text, 20)},0 0 0 1px ${tint(T.text, 7)};
        animation:agy-menu-in 150ms cubic-bezier(.16,1,.3,1);transform-origin:top right;}
      .agy-meter-divider{height:1px;background:${T.b1};margin:8px 0;}
      .agy-meter-actions{display:grid;grid-template-columns:1fr auto;gap:6px;margin-top:9px;}
      /* notification switches, in the same quiet language as the meter rows */
      .agy-switch{position:relative;flex:none;width:34px;height:20px;padding:0;border:0;
        border-radius:9999px;background:${T.l3};cursor:pointer;
        transition:background .15s ease-out;}
      .agy-switch.on{background:${accent};}
      .agy-switch-knob{position:absolute;top:2px;left:2px;width:16px;height:16px;
        border-radius:9999px;background:${T.bg};box-shadow:0 1px 2px ${tint(T.text, 20)};
        transition:transform .15s cubic-bezier(.16,1,.3,1);}
      .agy-switch.on .agy-switch-knob{transform:translateX(14px);}
      .agy-switch:focus-visible{outline:2px solid ${T.focus};outline-offset:2px;}
      .agy-notify-list{display:flex;flex-direction:column;gap:2px;margin-top:2px;}
      .agy-check-row{display:flex;align-items:center;gap:7px;width:100%;padding:5px 6px;
        border:0;border-radius:${T.rS};background:none;color:${T.text3};font:inherit;
        font-size:11.5px;text-align:left;cursor:pointer;
        transition:background .12s ease-out,color .12s ease-out;}
      .agy-check-row:hover{background:${T.l1};}
      .agy-check-row.on{color:${T.text};}
      .agy-check-box{flex:none;width:14px;height:14px;display:inline-flex;
        align-items:center;justify-content:center;border-radius:3px;
        background:${T.l2};font-size:9px;color:${T.text3};}
      .agy-check-row.on .agy-check-box{background:${accent};color:${T.bg};}
      .agy-check-row:focus-visible{outline:2px solid ${T.focus};outline-offset:1px;}
      .agy-meter-act{display:inline-flex;align-items:center;justify-content:center;gap:5px;
        height:28px;padding:0 10px;border:0;border-radius:${T.rS};background:${T.l1};
        color:${T.text};font:inherit;font-size:12px;font-weight:500;cursor:pointer;
        transition:background .12s ease-out;}
      .agy-meter-act:hover{background:${T.l2};}
      .agy-meter-act:disabled{opacity:.5;cursor:default;}
      .agy-meter-act:focus-visible{outline:2px solid ${T.focus};outline-offset:1px;}
      .agy-meter-row{display:flex;align-items:center;justify-content:space-between;gap:10px;
        font-size:${T.t4};line-height:1.8;}
      .agy-meter-key{flex:none;color:${T.text3};}
      .agy-meter-val{flex:1;min-width:0;text-align:right;color:${T.text};
        font-variant-numeric:tabular-nums;
        overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
      .agy-meter-bar{height:4px;border-radius:2px;background:${T.l3};
        margin:7px 0 5px;overflow:hidden;}
      .agy-meter-fill{height:100%;border-radius:2px;background:${accent};
        transition:width .3s ease-out;}

      /* ============ running banner: tinted, borderless ============ */
      .agy-banner{flex:none;display:flex;align-items:center;gap:7px;height:34px;box-sizing:border-box;
        width:calc(100% - 16px);margin:0 8px 2px;padding:0 11px;border:0;border-radius:${T.rM};
        background:${tint(T.success, 9)};
        font:inherit;font-size:${T.t3};font-weight:500;color:${T.text};text-align:left;cursor:pointer;
        transition:background .15s ease-out;}
      .agy-banner:hover{background:${tint(T.success, 14)};}
      .agy-banner:focus-visible{outline:2px solid ${T.focus};outline-offset:1px;}
      .agy-banner.pending{background:${tint(T.warn, 11)};}
      .agy-banner.pending:hover{background:${tint(T.warn, 16)};}
      .agy-banner-name{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
      .agy-banner-ws{flex:none;max-width:72px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;
        font-size:${T.t4};color:${T.text3};}
      .agy-banner-state{flex:none;font-size:${T.t4};font-weight:600;color:${T.success};}
      .agy-banner.pending .agy-banner-state{color:${T.warn};}

      .agy-dot{position:relative;width:7px;height:7px;border-radius:50%;flex:none;background:${T.success};}
      .agy-banner.pending .agy-dot{background:${T.warn};}
      .agy-dot::after{content:'';position:absolute;inset:0;border-radius:50%;
        background:inherit;animation:agy-pulse 1800ms cubic-bezier(.2,.8,.2,1) infinite;}
      @keyframes agy-pulse{0%{transform:scale(1);opacity:.45}70%{transform:scale(2.2);opacity:0}100%{opacity:0}}

      /* ============ drawer: floating sheet, soft shadow ============ */
      .agy-backdrop{position:absolute;inset:0;z-index:40;
        background:${tint(T.text, 22)};animation:agy-fadein 200ms ease;}
      @keyframes agy-fadein{from{opacity:0}to{opacity:1}}
      .agy-drawer{position:absolute;top:6px;left:6px;bottom:6px;z-index:41;
        width:min(94%,312px);display:flex;flex-direction:column;
        background:${T.bg};border-radius:${T.rL};
        box-shadow:0 10px 40px ${tint(T.text, 22)},0 2px 8px ${tint(T.text, 10)};
        animation:agy-slidein 240ms cubic-bezier(.16,1,.3,1);overflow:hidden;}
      @keyframes agy-slidein{from{transform:translateX(-104%)}to{transform:translateX(0)}}
      .agy-drawer.closing{animation:agy-slideout 170ms cubic-bezier(.4,0,1,1) forwards;}
      @keyframes agy-slideout{from{transform:translateX(0)}to{transform:translateX(-104%)}}

      .agy-drawer-head{flex:none;display:flex;align-items:center;gap:6px;height:48px;box-sizing:border-box;
        padding:0 8px 0 16px;}
      .agy-drawer-title{flex:1;min-width:0;font-size:${T.t1};font-weight:700;letter-spacing:-.01em;
        overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
      .agy-search-wrap{flex:none;padding:0 12px 10px;}
      .agy-search{display:flex;align-items:center;gap:8px;height:36px;box-sizing:border-box;
        padding:0 12px;border-radius:9999px;background:${T.l1};border:1px solid transparent;
        transition:border-color .15s ease-out,background .15s ease-out;}
      .agy-search:focus-within{background:${T.bg};border-color:${T.b3};}
      .agy-search svg{flex:none;color:${T.text3};}
      .agy-search input{flex:1;min-width:0;border:0;background:transparent;color:${T.text};
        font:inherit;font-size:${T.t2};outline:none;padding:0;}
      .agy-search input::placeholder{color:${T.text3};}

      .agy-drawer-body{flex:1;min-height:0;overflow-y:auto;padding:0 0 12px;}

      .agy-group{display:flex;align-items:center;gap:6px;height:26px;box-sizing:border-box;
        padding:0 16px;margin-top:18px;font-size:${T.t4};font-weight:600;color:${T.text3};}
      .agy-group:first-child{margin-top:6px;}
      .agy-group svg{flex:none;color:${T.text3};}
      .agy-group-name{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
      .agy-group-count{flex:none;font-variant-numeric:tabular-nums;color:${T.text3};font-weight:500;}

      .agy-group-btn{width:100%;border:0;background:none;font:inherit;cursor:pointer;
        text-align:left;color:${T.text3};transition:color .15s ease-out;}
      .agy-group-btn:hover{color:${T.text2};}
      .agy-group-btn:focus-visible{outline:2px solid ${T.focus};outline-offset:-2px;}
      .agy-group-row{display:flex;align-items:center;gap:4px;margin-top:16px;padding:0 10px 0 16px;}
      .agy-group-row .agy-group-btn{flex:1;min-width:0;width:auto;margin-top:0;padding:0;}
      .agy-group-new{width:24px;height:24px;flex:none;display:inline-flex;align-items:center;
        justify-content:center;border:0;border-radius:9999px;background:transparent;
        color:${T.text3};cursor:pointer;opacity:.55;
        transition:opacity .15s ease-out,background .15s ease-out,color .15s ease-out;}
      .agy-group-row:hover .agy-group-new,.agy-group-row:focus-within .agy-group-new{opacity:1;}
      .agy-group-new:hover{background:${T.l2};color:${T.text};opacity:1;}
      .agy-group-new:focus-visible{opacity:1;outline:2px solid ${T.focus};outline-offset:1px;}
      .agy-group-caret{flex:none;font-size:8px;color:${T.text3};
        transition:transform .16s cubic-bezier(.2,0,0,1);}
      .agy-group-caret.open{transform:rotate(90deg);}
      /* rows settle in rather than appearing between frames */
      .agy-group-rows{animation:agy-group-open 150ms cubic-bezier(.16,1,.3,1);}
      @keyframes agy-group-open{
        from{opacity:0;transform:translateY(-4px)}
        to{opacity:1;transform:none}}
      .agy-group-live{flex:none;display:inline-flex;align-items:center;}
      .agy-group-live .agy-dot{width:5px;height:5px;}

      /* row: no chrome until hover, like the reference list */
      .agy-row-wrap{position:relative;display:flex;align-items:stretch;
        width:calc(100% - 16px);margin:1px 8px;border-radius:${T.rM};}
      .agy-row-wrap.current{background:${T.l2};}
      /* a short brand capsule marks the open conversation, not a full bar */
      .agy-row-wrap.current::before{content:'';position:absolute;left:0;top:24%;height:52%;
        width:2.5px;border-radius:9999px;background:${ACCENT.light};
        animation:agy-mark 180ms cubic-bezier(.16,1,.3,1);}
      @keyframes agy-mark{
        from{opacity:0;transform:scaleY(.25)}
        to{opacity:1;transform:scaleY(1)}}
      .agy-row{flex:1;min-width:0;display:block;margin:0;padding:9px 2px 9px 8px;
        box-sizing:border-box;text-align:left;border:0;background:transparent;color:${T.text};
        font:inherit;border-radius:${T.rM};cursor:pointer;
        transition:background .15s ease-out;}
      .agy-row:hover{background:${T.l1};}
      .agy-row:focus-visible{outline:2px solid ${T.focus};outline-offset:-2px;}
      .agy-row-wrap.current .agy-row{background:transparent;}
      .agy-row-wrap.current .agy-row:hover{background:${T.l3};}
      .agy-row-top{display:flex;align-items:center;gap:6px;min-width:0;}
      .agy-row-title{flex:1;min-width:0;font-size:15px;font-weight:500;
        overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
      .agy-row-wrap.current .agy-row-title{font-weight:600;}
      .agy-row-live{flex:none;display:inline-flex;align-items:center;gap:4px;
        font-size:${T.t4};font-weight:600;color:${T.success};}
      .agy-row-live .agy-dot{width:6px;height:6px;}
      .agy-row-meta{display:flex;align-items:center;justify-content:space-between;gap:8px;
        margin-top:2px;font-size:${T.t4};color:${T.text3};font-variant-numeric:tabular-nums;}
      .agy-row-actions{position:relative;flex:none;display:flex;align-items:center;padding-right:2px;}
      .agy-row-more{width:26px;height:26px;flex:none;display:inline-flex;align-items:center;
        justify-content:center;border:0;border-radius:9999px;background:transparent;
        color:${T.text3};font:inherit;font-size:15px;line-height:1;cursor:pointer;
        opacity:.6;transition:opacity .15s ease-out,background .15s ease-out,color .15s ease-out;}
      .agy-row-wrap:hover .agy-row-more,.agy-row-wrap:focus-within .agy-row-more,
      .agy-row-more[aria-expanded="true"]{opacity:1;color:${T.text};}
      .agy-row-more:hover{background:${T.l2};color:${T.text};}
      .agy-row-more:focus-visible{opacity:1;outline:2px solid ${T.focus};outline-offset:1px;}
      .agy-menu-scrim{position:fixed;inset:0;z-index:60;}
      /* grows out of the three-dot it belongs to */
      .agy-menu{position:absolute;top:28px;right:0;z-index:61;min-width:140px;
        padding:5px;border-radius:${T.rM};background:${T.bg};
        transform-origin:top right;
        box-shadow:0 6px 20px ${tint(T.text, 12)},0 0 0 1px ${tint(T.text, 6)};
        animation:agy-menu-in 150ms cubic-bezier(.16,1,.3,1);}
      @keyframes agy-menu-in{
        from{opacity:0;transform:scale(.94) translateY(-4px)}
        to{opacity:1;transform:scale(1) translateY(0)}}
      .agy-menu-item{display:block;width:100%;text-align:left;padding:7px 10px;
        border:0;border-radius:${T.rS};background:none;color:${T.text};
        font:inherit;font-size:${T.t3};cursor:pointer;white-space:nowrap;}
      .agy-menu-item:hover{background:${T.l2};}
      .agy-menu-item:focus-visible{outline:2px solid ${T.focus};outline-offset:-2px;}

      .agy-hidden-hint{padding:2px 16px 6px;font-size:${T.t4};color:${T.text3};line-height:1.5;}
      .agy-restore-all{display:block;width:calc(100% - 32px);margin:8px 16px 2px;
        height:32px;border-radius:${T.rM};border:1px dashed ${T.b3};background:none;
        color:${T.text3};font:inherit;font-size:${T.t4};cursor:pointer;
        transition:background .15s ease-out,color .15s ease-out;}
      .agy-restore-all:hover{background:${T.l1};color:${T.text2};}
      .agy-restore-all:focus-visible{outline:2px solid ${T.focus};outline-offset:1px;}

      .agy-drawer-foot{flex:none;padding:10px 12px 12px;}
      .agy-new-btn{display:flex;align-items:center;justify-content:center;gap:7px;width:100%;
        height:40px;box-sizing:border-box;border-radius:9999px;
        border:0;background:${T.l1};color:${T.text};
        font:inherit;font-size:${T.t3};font-weight:500;cursor:pointer;
        transition:background .15s ease-out;}
      .agy-new-btn:hover{background:${T.l2};}
      .agy-new-btn:focus-visible{outline:2px solid ${T.focus};outline-offset:1px;}

      /* ============ transcript: document flow, no card chrome ============ */
      .agy-stream-wrap{position:relative;flex:1;min-height:0;display:flex;}
      .agy-stream{flex:1;min-height:0;overflow-y:auto;padding:16px 14px 20px;
        display:flex;flex-direction:column;gap:24px;}

      /* feathering at the scroll edges: no content is ever cut mid-glyph */
      .agy-fade{position:absolute;left:0;right:0;height:18px;pointer-events:none;z-index:5;
        opacity:1;transition:opacity .16s ease-out;}
      .agy-fade.off{opacity:0;}
      .agy-fade-top{top:0;background:linear-gradient(to bottom,${T.bg} 15%,transparent);}
      .agy-fade-bottom{bottom:0;background:linear-gradient(to top,${T.bg} 15%,transparent);}

      /* jump-to-latest pill */
      .agy-jump{position:absolute;left:50%;bottom:10px;z-index:6;
        display:inline-flex;align-items:center;gap:6px;height:28px;box-sizing:border-box;
        padding:0 10px;border:0;border-radius:9999px;cursor:pointer;
        background:${T.bg};color:${T.text2};
        font:inherit;font-size:${T.t4};font-weight:500;
        box-shadow:0 2px 10px ${tint(T.text, 10)},0 0 0 1px ${tint(T.text, 6)};
        opacity:0;transform:translate(-50%,8px) scale(.92);pointer-events:none;
        transition:opacity .18s cubic-bezier(.16,1,.3,1),
          transform .18s cubic-bezier(.16,1,.3,1);}
      .agy-jump.shown{opacity:1;transform:translate(-50%,0) scale(1);pointer-events:auto;}
      .agy-jump:hover{color:${T.text};}
      .agy-jump:focus-visible{outline:2px solid ${T.focus};outline-offset:2px;}
      .agy-jump-label{display:inline-flex;align-items:center;gap:5px;white-space:nowrap;}
      .agy-jump-label::before{content:'';width:6px;height:6px;border-radius:50%;
        background:${ACCENT.light};}

      .agy-you-wrap{display:flex;justify-content:flex-end;}
      .agy-you{position:relative;max-width:84%;padding:11px 15px 12px;box-sizing:border-box;
        /* a filled bubble in real blue, lit from the top, with its own lift */
        background:linear-gradient(165deg,
          ${ACCENT.light} 0%,
          ${ACCENT.deep} 100%);
        color:#fff;border-radius:${T.rL} ${T.rL} 5px ${T.rL};
        font-size:17px;line-height:1.7;white-space:pre-wrap;overflow-wrap:anywhere;
        box-shadow:0 3px 14px ${tint(ACCENT.light, 38)},
          inset 0 1px 0 rgb(255 255 255 / 22%);
        animation:agy-launch-msg 180ms cubic-bezier(.16,1,.3,1);}
      .agy-you a{color:#fff;text-decoration:underline;}
      .agy-you.queued{opacity:.72;}
      .agy-you-queued{display:block;margin-top:5px;font-size:11.5px;
        color:rgb(255 255 255 / 78%);font-weight:500;letter-spacing:.01em;}
      /* the tail makes the direction unmistakable at a glance */
      .agy-you::after{content:'';position:absolute;right:-1px;bottom:0;
        width:11px;height:11px;
        background:linear-gradient(135deg,transparent 50%,${ACCENT.deep} 50%);
        border-bottom-right-radius:2px;}
      @keyframes agy-launch-msg{
        from{opacity:0;transform:translateY(6px) scale(.985)}
        to{opacity:1;transform:none}}

      .agy-agent{display:flex;flex-direction:column;gap:10px;
        animation:agy-settle 160ms ease-out;}
      @keyframes agy-settle{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}
      .agy-agent-actions{display:flex;align-items:center;gap:8px;font-size:12px;color:${T.text3};
        opacity:0;transition:opacity .15s ease-out;}
      .agy-agent:hover .agy-agent-actions,.agy-agent:focus-within .agy-agent-actions{opacity:1;}
      .agy-act{border:0;background:none;color:${T.text3};font:inherit;font-size:12px;
        cursor:pointer;padding:3px 6px;border-radius:6px;transition:background .15s,color .15s;}
      .agy-act:hover{background:${T.l1};color:${T.text2};}
      .agy-act:focus-visible{outline:2px solid ${T.focus};outline-offset:1px;}

      /* ---- markdown: larger, airier ---- */
      .agy-md{line-height:1.8;overflow-wrap:anywhere;font-size:17px;}
      .agy-md>*:first-child{margin-top:0;}
      .agy-md>*:last-child{margin-bottom:0;}
      .agy-md p{margin:0 0 12px;}
      .agy-md h1,.agy-md h2,.agy-md h3,.agy-md h4,.agy-md h5,.agy-md h6{
        margin:18px 0 8px;line-height:1.4;font-weight:600;letter-spacing:-.01em;
        font-size:17px;color:${T.text};}
      .agy-md h1{font-size:24px;line-height:1.3;}
      .agy-md h2{font-size:21px;line-height:1.32;}
      .agy-md h3{font-size:19px;line-height:1.35;}
      .agy-md h4,.agy-md h5,.agy-md h6{font-size:17px;color:${T.text2};}
      .agy-md ul,.agy-md ol{margin:0 0 12px;padding-left:18px;}
      .agy-md li{margin:4px 0;}
      .agy-md li>p{margin:0;}
      .agy-md blockquote{margin:0 0 12px;padding-left:12px;
        border-left:2px solid ${T.b3};color:${T.text2};}
      .agy-md hr{border:0;border-top:1px solid ${T.b1};margin:18px 0;}
      .agy-md strong{font-weight:600;color:${T.text};}
      .agy-md em{font-style:italic;}
      .agy-md a{color:${accent};text-decoration:none;}
      .agy-md a:hover{text-decoration:underline;}

      .agy-inline-code{font-family:${T.mono};font-size:.9em;padding:1px 5px;
        border-radius:5px;background:${T.l2};color:${T.text};}

      /* code: soft fill, no hard frame */
      .agy-code{position:relative;margin:10px 0;border-radius:${T.rM};background:${T.l1};overflow:hidden;}
      /* the copy control stays reachable while the body scrolls past it */
      .agy-code-head{position:sticky;top:0;z-index:2;
        display:flex;align-items:center;justify-content:space-between;gap:8px;
        height:28px;box-sizing:border-box;padding:0 8px 0 12px;
        background:${T.l2};}
      .agy-code-lang{font-family:${T.mono};font-size:${T.t4};color:${T.text3};
        text-transform:lowercase;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
      .agy-code-copy{position:relative;border:0;background:none;color:${T.text3};
        font:inherit;font-size:${T.t4};cursor:pointer;padding:3px 6px;border-radius:6px;
        transition:color .14s ease-out;}
      .agy-code-copy::before{content:'';position:absolute;inset:0;border-radius:6px;
        background:${tint(T.success, 12)};opacity:0;
        transition:opacity .14s ease-out;}
      .agy-code-copy.copied::before{opacity:1;}
      .agy-code-copy.copied{color:${T.success};}
      .agy-code-copy:hover{background:${T.l2};color:${T.text2};}
      .agy-code-copy>*{position:relative;}
      .agy-code-scroll{position:relative;}
      .agy-code pre{margin:0;padding:0 12px 12px;overflow-x:auto;
        font-family:${T.mono};font-size:14px;line-height:1.65;color:${T.text2};}
      /* right-edge hint that more code continues off-screen */
      .agy-code-edge{position:absolute;top:0;right:0;bottom:0;width:20px;pointer-events:none;
        background:linear-gradient(to left,${T.l1} 20%,transparent);
        opacity:0;transition:opacity .15s ease-out;}
      .agy-code-edge.on{opacity:1;}

      .agy-table-wrap{overflow-x:auto;max-width:100%;margin:10px 0;border-radius:${T.rM};
        background:${T.l1};}
      .agy-table{border-collapse:collapse;font-size:14.5px;min-width:100%;}
      .agy-table th,.agy-table td{padding:7px 10px;text-align:left;
        border-bottom:1px solid ${T.b1};white-space:nowrap;}
      .agy-table th{font-weight:600;color:${T.text2};}
      .agy-table tr:last-child td{border-bottom:0;}

      /* ---- L0 thought: ghost trace ---- */
      .agy-thought{border:0;background:none;}
      .agy-thought-btn{display:flex;align-items:center;gap:6px;height:28px;box-sizing:border-box;
        width:100%;padding:0;border:0;background:none;color:${T.text3};
        font:inherit;font-size:14px;cursor:pointer;text-align:left;
        transition:color .15s ease-out;}
      .agy-thought-btn:hover{color:${T.text2};}
      .agy-thought-btn:focus-visible{outline:2px solid ${T.focus};outline-offset:2px;}
      .agy-thought-body{margin-top:4px;padding-left:11px;
        border-left:1.5px solid ${T.b2};max-height:240px;overflow-y:auto;}
      .agy-thought-body .agy-md{font-size:14px;color:${T.text3};font-style:italic;}

      /* ---- L1 tool strip: borderless fill ---- */
      .agy-tool{position:relative;border-radius:${T.rS};background:${T.l1};overflow:hidden;}
      /* a running tool wears one quiet blue edge, then it goes away again */
      .agy-tool::after{content:'';position:absolute;inset:0;border-radius:inherit;
        pointer-events:none;box-shadow:inset 0 0 0 1px ${tint(ACCENT.light, 38)};
        opacity:0;transition:opacity .2s ease-out;}
      .agy-tool.running::after{opacity:1;}
      .agy-tool-btn{display:flex;align-items:center;gap:8px;height:32px;box-sizing:border-box;
        width:100%;padding:0 10px;border:0;background:none;color:${T.text};
        font:inherit;cursor:pointer;text-align:left;
        transition:background .15s ease-out;}
      .agy-tool-btn:hover{background:${T.l2};}
      .agy-tool-btn:focus-visible{outline:2px solid ${T.focus};outline-offset:-2px;}
      .agy-tool-state{flex:none;width:13px;height:13px;display:inline-flex;
        align-items:center;justify-content:center;}
      .agy-tool-spin{width:11px;height:11px;border-radius:50%;
        border:1.5px solid ${T.b2};border-top-color:${ACCENT.light};
        animation:agy-spin 900ms linear infinite;}
      @keyframes agy-spin{to{transform:rotate(360deg)}}
      .agy-tool-verb{flex:none;font-size:11.5px;font-weight:600;color:${T.text2};
        text-transform:uppercase;letter-spacing:.04em;}
      .agy-tool-arg{flex:1;min-width:0;font-family:${T.mono};font-size:13px;color:${T.text2};
        overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
      .agy-tool-caret{flex:none;color:${T.text3};font-size:8px;
        transition:transform .15s cubic-bezier(.2,0,0,1);}
      .agy-tool-caret.open{transform:rotate(90deg);}
      .agy-tool-body{background:${T.bg};padding:9px 11px;max-height:240px;overflow:auto;
        border-radius:0 0 ${T.rS} ${T.rS};}
      .agy-tool-body pre{margin:0;font-family:${T.mono};font-size:12px;line-height:1.6;
        color:${T.text2};white-space:pre-wrap;overflow-wrap:anywhere;}
      .agy-tool-step{font-size:${T.t4};color:${T.text3};text-transform:uppercase;
        letter-spacing:.05em;margin-top:9px;}
      .agy-tool-step:first-child{margin-top:0;}

      /* ---- L2 permission: the one card allowed to stand out ---- */
      .agy-perm{border-radius:${T.rM};background:${tint(T.warn, 10)};
        box-shadow:0 2px 14px ${tint(T.warn, 14)};
        animation:agy-drop 200ms cubic-bezier(.16,1,.3,1);}
      @keyframes agy-drop{from{opacity:0;transform:translateY(6px) scale(.985)}to{opacity:1;transform:none}}
      .agy-perm-head{display:flex;align-items:center;gap:8px;padding:11px 13px 8px;}
      .agy-perm-head svg{flex:none;color:${T.warn};}
      .agy-perm-title{flex:1;min-width:0;font-size:14px;font-weight:600;color:${T.text};}
      .agy-perm-cmd{margin:0 13px;padding:9px 11px;border-radius:${T.rS};
        background:${T.bg};font-family:${T.mono};font-size:14px;line-height:1.65;color:${T.text};
        white-space:pre-wrap;overflow-wrap:anywhere;max-height:140px;overflow:auto;}
      .agy-perm-foot{display:flex;gap:9px;padding:11px 13px 13px;}
      .agy-perm-btn{flex:1;height:34px;box-sizing:border-box;border-radius:9999px;
        font:inherit;font-size:${T.t3};cursor:pointer;
        transition:background .15s ease-out,opacity .15s ease-out;}
      .agy-perm-btn:focus-visible{outline:2px solid ${T.focus};outline-offset:1px;}
      .agy-perm-deny{background:${tint(T.text, 8)};border:0;color:${T.text2};}
      .agy-perm-deny:hover{background:${tint(T.error, 12)};color:${T.error};}
      /*
       * Filled amber needs dark ink, not the page background.
       *
       * --dsw-alias-state-warn-primary is #f59e0b in both themes; painting the
       * page background on it gave white-on-amber at 2.15:1 — the least legible
       * text in the product on its most consequential button. A near-black ink
       * reaches 7.36:1 and keeps the amber as the signal.
       */
      .agy-perm-allow{background:${T.warn};border:0;color:#1f2328;font-weight:600;}
      .agy-perm-allow:hover{opacity:.88;}

      .agy-perm-done{position:relative;display:flex;align-items:center;gap:8px;height:30px;box-sizing:border-box;
        padding:0 11px;border-radius:${T.rS};background:${T.l1};
        font-size:${T.t4};color:${T.text3};overflow:hidden;
        animation:agy-receipt 180ms cubic-bezier(.16,1,.3,1);}
      @keyframes agy-receipt{
        from{opacity:0;transform:translateY(-4px) scale(.985)}
        to{opacity:1;transform:none}}
      /* one-shot tint that fades out: the click was received */
      .agy-perm-done::after{content:'';position:absolute;inset:0;pointer-events:none;
        animation:agy-signoff 280ms ease-out forwards;}
      .agy-perm-done.ok::after{background:${tint(T.success, 16)};}
      .agy-perm-done.denied::after{background:${tint(T.error, 14)};}
      @keyframes agy-signoff{from{opacity:1}to{opacity:0}}
      .agy-perm-done .agy-perm-mark{display:inline-flex;
        animation:agy-pop 200ms cubic-bezier(.34,1.45,.64,1);}
      @keyframes agy-pop{from{opacity:0;transform:scale(.5)}to{opacity:1;transform:scale(1)}}
      .agy-perm-done.ok{color:${T.success};}
      .agy-perm-done .cmd{flex:1;min-width:0;font-family:${T.mono};color:${T.text2};
        overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}

      /* ---- L2 error ---- */
      .agy-err{display:flex;gap:9px;padding:10px 13px;border-radius:${T.rM};
        background:${tint(T.error, 9)};font-size:14px;color:${T.error};}
      .agy-err svg{flex:none;margin-top:2px;}
      .agy-err-body{flex:1;min-width:0;overflow-wrap:anywhere;}
      .agy-err-hint{margin-top:4px;color:${T.text3};font-size:${T.t4};}

      .agy-note{font-size:14px;color:${T.text3};font-style:italic;}

      /* ---- empty state: safely centred, sleek recent list ---- */
      .agy-launch{display:flex;flex-direction:column;flex:1 0 auto;
        min-height:100%;padding:8px 0 12px;box-sizing:border-box;}
      .agy-launch-inner{margin:auto;width:100%;max-width:440px;
        display:flex;flex-direction:column;gap:20px;}
      .agy-launch-head{display:flex;flex-direction:column;align-items:center;
        gap:8px;padding:6px 0 0;text-align:center;}
      .agy-badge{width:36px;height:36px;border-radius:11px;
        display:inline-flex;align-items:center;justify-content:center;
        background:${tint(ACCENT.light, 12)};color:${accent};}
      .agy-launch-title{font-size:18px;font-weight:600;line-height:1.3;
        color:${T.text};letter-spacing:-.015em;}
      .agy-pills{display:flex;flex-wrap:wrap;justify-content:center;gap:6px;margin-top:2px;}
      .agy-feature-pill{display:inline-flex;align-items:center;height:22px;box-sizing:border-box;
        padding:0 9px;border-radius:9999px;background:${T.l1};
        font-size:11px;color:${T.text3};}
      .agy-cards{display:flex;flex-direction:column;}
      .agy-cards-head{display:flex;align-items:center;justify-content:space-between;
        margin:0 3px 7px;}
      .agy-cards-label{font-size:11.5px;font-weight:600;letter-spacing:.04em;
        color:${T.text3};}
      .agy-cards-more{border:0;background:none;padding:2px 6px;margin:-2px -6px;
        border-radius:${T.rS};font:inherit;font-size:11.5px;color:${T.text3};
        cursor:pointer;display:inline-flex;align-items:center;gap:2px;
        transition:background .15s ease-out,color .15s ease-out;}
      .agy-cards-more:hover{background:${T.l1};color:${T.text};}
      .agy-cards-more:focus-visible{outline:2px solid ${T.focus};outline-offset:1px;}
      .agy-cards-list{display:flex;flex-direction:column;border-radius:${T.rM};
        background:${T.l1};border:1px solid ${tint(T.text, 6)};overflow:hidden;}
      .agy-card{position:relative;display:block;width:100%;text-align:left;
        padding:8px 12px;box-sizing:border-box;border:0;border-radius:0;
        background:transparent;color:${T.text};font:inherit;cursor:pointer;
        transition:background .14s ease-out;}
      .agy-card + .agy-card::before{content:'';position:absolute;top:0;left:12px;right:12px;
        height:1px;background:${tint(T.text, 6)};}
      .agy-card:hover{background:${T.l2};}
      .agy-card:focus-visible{outline:2px solid ${T.focus};outline-offset:-2px;}
      .agy-card:active{background:${T.l3};}
      .agy-card-top{display:flex;align-items:center;gap:6px;min-width:0;}
      .agy-card-title{flex:1;min-width:0;font-size:13px;font-weight:500;line-height:1.35;
        overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
      .agy-card-chev{flex:none;color:${T.text3};opacity:.45;font-size:13px;line-height:1;
        transition:transform .14s ease-out,opacity .14s ease-out;}
      .agy-card:hover .agy-card-chev{transform:translateX(2px);opacity:.8;}
      .agy-card-live{flex:none;display:inline-flex;align-items:center;gap:4px;
        height:18px;padding:0 7px;border-radius:9999px;
        background:${tint(T.success, 14)};font-size:10.5px;font-weight:600;color:${T.success};}
      .agy-card-meta{display:flex;align-items:center;justify-content:space-between;gap:8px;
        margin-top:2px;font-size:11.5px;color:${T.text3};font-variant-numeric:tabular-nums;}
      .agy-card-meta span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}

      /* ---- skeleton ---- */
      /* ---- older history: the affordance and the end marker ---- */
      .agy-older-more{display:block;width:100%;box-sizing:border-box;margin:0 0 4px;
        padding:10px 14px;border:0;border-radius:${T.rM};background:${T.l1};
        color:${accent};font:inherit;font-size:12.5px;font-weight:500;cursor:pointer;
        transition:background .15s ease-out;}
      .agy-older-more:hover{background:${T.l2};}
      .agy-older-more:focus-visible{outline:2px solid ${T.focus};outline-offset:1px;}
      .agy-older-done{padding:9px 4px 2px;text-align:center;font-size:11.5px;color:${T.text3};}

      /* a long store scan needs a label that moves, not a static "loading" */
      .agy-scan-note{display:flex;align-items:center;gap:9px;padding:14px;
        font-size:12.5px;line-height:1.5;color:${T.text3};}
      .agy-scan-note.agy-scan-fail{display:block;color:${T.error};font-size:12.5px;line-height:1.6;}
      .agy-scan-hint{margin-top:6px;color:${T.text3};}
      .agy-scan-spin{width:13px;height:13px;border-radius:50%;flex:none;
        border:1.5px solid ${tint(T.text, 14)};border-top-color:${accent};
        animation:agy-spin 900ms linear infinite;}

      /* ---- loading: an honest wait screen, not a fake transcript ---- */
      .agy-loading{display:flex;flex-direction:column;align-items:center;justify-content:center;
        gap:13px;min-height:60vh;padding:24px 12px;text-align:center;}
      .agy-loading-ring{width:32px;height:32px;border-radius:50%;flex:none;
        border:2.5px solid ${tint(T.text, 12)};border-top-color:${accent};
        animation:agy-spin 900ms linear infinite;}
      .agy-loading-title{font-size:15px;font-weight:600;color:${T.text};letter-spacing:-.01em;}
      .agy-loading-hint{font-size:13px;line-height:1.65;color:${T.text3};max-width:280px;}
      .agy-loading-elapsed{font-size:12px;color:${T.text3};opacity:.8;
        font-variant-numeric:tabular-nums;}
      .agy-loading-steps{display:flex;flex-direction:column;gap:6px;margin-top:2px;
        font-size:12.5px;color:${T.text3};text-align:left;}
      .agy-loading-step{display:flex;align-items:center;gap:8px;}
      .agy-loading-step::before{content:'';width:5px;height:5px;border-radius:50%;flex:none;
        background:${tint(T.text, 22)};}
      .agy-loading-step.done::before{background:${accent};}
      .agy-loading-step.done{color:${T.text2};}
      .agy-loading-exit{margin-top:6px;border:0;background:none;padding:7px 14px;
        border-radius:9999px;font:inherit;font-size:13px;color:${T.text3};cursor:pointer;
        transition:background .15s ease-out,color .15s ease-out;}
      .agy-loading-exit:hover{background:${T.l1};color:${T.text};}
      .agy-loading-exit:focus-visible{outline:2px solid ${T.focus};outline-offset:1px;}

      /* ---- busy row ---- */
      .agy-busy{display:flex;align-items:center;gap:8px;font-size:${T.t3};
        color:${T.text3};font-style:italic;}
      .agy-busy-spin{width:12px;height:12px;border-radius:50%;
        border:1.5px solid ${T.b2};border-top-color:${ACCENT.light};
        animation:agy-spin 900ms linear infinite;flex:none;}

      /* ============ composer: floating rounded field ============ */
      .agy-composer{flex:none;padding:6px 12px 12px;background:${T.bg};}
      .agy-input-card{display:flex;flex-direction:column;
        border-radius:22px;background:${T.l1};
        box-shadow:0 2px 12px ${tint(T.text, 7)};
        transition:background .15s ease-out,box-shadow .15s ease-out;}
      .agy-input-card:focus-within{background:${T.bg};
        box-shadow:0 2px 16px ${tint(T.text, 11)},0 0 0 1.5px ${tint(T.focus, 55)};}
      .agy-input{width:100%;box-sizing:border-box;min-height:42px;max-height:130px;
        resize:none;border:0;background:transparent;color:${T.text};
        font:inherit;font-size:16px;line-height:1.55;outline:none;
        padding:12px 16px 2px;}
      .agy-input::placeholder{color:${T.text3};}
      .agy-input-foot{display:flex;align-items:center;justify-content:space-between;gap:8px;
        height:38px;box-sizing:border-box;padding:0 8px 6px 12px;}
      .agy-input-status{flex:1;min-width:0;display:flex;align-items:center;gap:5px;
        font-size:${T.t4};color:${T.text3};padding-left:4px;
        overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
      /* the left half of the footer: pills stay outside the clipping span */
      .agy-foot-left{flex:1;min-width:0;display:flex;align-items:center;gap:6px;}
      .agy-foot-left > .agy-ws-wrap{flex:0 1 auto;}
      .agy-foot-left > .agy-input-status{flex:0 1 auto;}
      .agy-ws-wrap{position:relative;flex:0 1 auto;min-width:0;max-width:calc(100% - 44px);
        display:flex;align-items:center;}
      .agy-ws-pill{display:inline-flex;align-items:center;gap:5px;max-width:100%;height:26px;
        padding:0 9px;border:0;border-radius:9999px;background:${T.l2};color:${T.text2};
        font:inherit;font-size:${T.t4};font-weight:500;cursor:pointer;
        transition:background .15s ease-out,color .15s ease-out;}
      .agy-ws-pill:hover{background:${T.l3};color:${T.text};}
      .agy-ws-pill:focus-visible{outline:2px solid ${T.focus};outline-offset:1px;}
      .agy-ws-pill svg{flex:none;color:${T.text3};}
      .agy-ws-pill-name{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
      .agy-ws-pill-caret{flex:none;font-size:9px;color:${T.text3};}
      /* the permission pill takes the semantic colour of the mode it holds */
      .agy-ws-pill.auto{color:${T.success};}
      .agy-ws-pill.auto svg{color:${T.success};}
      .agy-ws-pill.deny{color:${T.error};}
      .agy-ws-pill.deny svg{color:${T.error};}
      .agy-input-hint{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
      .agy-ws-menu{position:absolute;bottom:calc(100% + 8px);left:0;z-index:61;
        width:min(300px,calc(100vw - 44px));padding:6px;border-radius:${T.rM};
        background:${T.bg};transform-origin:bottom left;
        box-shadow:0 8px 28px ${tint(T.text, 16)},0 0 0 1px ${tint(T.text, 7)};
        animation:agy-menu-in 150ms cubic-bezier(.16,1,.3,1);}
      .agy-ws-head{padding:4px 8px 6px;font-size:${T.t4};font-weight:600;color:${T.text3};}
      .agy-ws-list{max-height:220px;overflow-y:auto;display:flex;flex-direction:column;gap:2px;}
      .agy-ws-item{display:flex;align-items:center;gap:8px;width:100%;padding:7px 8px;
        border:0;border-radius:${T.rS};background:none;color:${T.text};font:inherit;
        text-align:left;cursor:pointer;transition:background .12s ease-out;}
      .agy-ws-item:hover{background:${T.l1};}
      .agy-ws-item.active{background:${T.l2};}
      .agy-ws-item:focus-visible{outline:2px solid ${T.focus};outline-offset:-2px;}
      .agy-ws-item svg{flex:none;color:${T.text3};}
      .agy-ws-item-body{flex:1;min-width:0;}
      .agy-ws-item-name{font-size:${T.t3};font-weight:500;color:${T.text};
        overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
      .agy-ws-item-path{font-size:11px;color:${T.text3};font-family:${T.mono};
        overflow:hidden;text-overflow:ellipsis;white-space:nowrap;margin-top:1px;}
      .agy-ws-check{flex:none;font-size:12px;font-weight:700;color:${accent};}
      .agy-ws-divider{height:1px;background:${T.b1};margin:5px 4px;}
      .agy-ws-custom{display:flex;gap:6px;padding:4px 4px 2px;}
      .agy-ws-custom input{flex:1;min-width:0;height:28px;box-sizing:border-box;
        padding:0 8px;border-radius:${T.rS};border:1px solid ${T.b2};background:${T.l1};
        color:${T.text};font:inherit;font-size:12px;font-family:${T.mono};outline:none;}
      .agy-ws-custom input:focus{background:${T.bg};border-color:${T.focus};}
      .agy-ws-custom button{flex:none;height:28px;padding:0 10px;border:0;border-radius:${T.rS};
        background:${accent};color:${T.bg};font:inherit;font-size:12px;font-weight:600;cursor:pointer;}
      .agy-ws-custom button:disabled{opacity:.4;cursor:default;}
      /* permission popover: shared by the composer pill (per conversation) */
      .agy-perm-menu{position:absolute;bottom:calc(100% + 8px);left:0;z-index:65;width:230px;padding:6px;
        border-radius:${T.rM};background:${T.bg};
        box-shadow:0 8px 28px ${tint(T.text, 20)},0 0 0 1px ${tint(T.text, 7)};
        animation:agy-menu-in 150ms cubic-bezier(.16,1,.3,1);transform-origin:bottom left;}
      .agy-perm-menu-head{padding:4px 8px 6px;font-size:11.5px;font-weight:600;color:${T.text3};
        overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
      .agy-perm-opt{display:flex;align-items:flex-start;gap:8px;width:100%;padding:7px 8px;
        border:0;border-radius:${T.rS};background:none;color:${T.text};font:inherit;
        text-align:left;cursor:pointer;transition:background .12s ease-out;}
      .agy-perm-opt:hover{background:${T.l1};}
      .agy-perm-opt.active{background:${T.l2};}
      .agy-perm-opt-body{flex:1;min-width:0;}
      .agy-perm-opt-name{font-size:12.5px;font-weight:500;color:${T.text};}
      .agy-perm-opt-name.auto{color:${T.success};}
      .agy-perm-opt-name.deny{color:${T.error};}
      .agy-perm-opt-desc{font-size:11px;color:${T.text3};line-height:1.35;margin-top:1px;}
      .agy-ws-badge{flex:none;padding:1px 6px;border-radius:9999px;font-size:10.5px;font-weight:600;}
      .agy-ws-badge.auto{background:${tint(T.success, 12)};color:${T.success};}
      .agy-ws-badge.deny{background:${tint(T.error, 12)};color:${T.error};}
      /* user bubble hover copy action */
      .agy-you-col{display:flex;flex-direction:column;align-items:flex-end;gap:2px;max-width:100%;}
      .agy-you-actions{display:flex;align-items:center;gap:4px;opacity:0;
        transition:opacity .15s ease-out;}
      .agy-you-wrap:hover .agy-you-actions,.agy-you-wrap:focus-within .agy-you-actions{opacity:1;}
      /* floating toast feedback */
      .agy-toast{position:absolute;left:50%;bottom:84px;transform:translateX(-50%);z-index:80;
        max-width:calc(100% - 32px);padding:7px 14px;border-radius:9999px;
        background:${T.text};color:${T.bg};font-size:12.5px;font-weight:500;
        box-shadow:0 6px 20px ${tint(T.text, 24)};pointer-events:none;
        white-space:nowrap;overflow:hidden;text-overflow:ellipsis;
        animation:agy-menu-in 150ms cubic-bezier(.16,1,.3,1);}
      .agy-input-status.busy{color:${T.success};}
      .agy-input-status.off{color:${T.error};}
      .agy-mini-dot{width:6px;height:6px;border-radius:50%;flex:none;background:currentColor;}
      /* send: a socket that ignites once, then goes quiet again */
      .agy-send{position:relative;width:32px;height:32px;flex:none;display:inline-flex;
        align-items:center;justify-content:center;
        border:0;border-radius:9999px;padding:0;cursor:pointer;background:transparent;
        transition:transform .12s ease-out;}
      .agy-send:focus-visible{outline:2px solid ${T.focus};outline-offset:2px;}
      .agy-send:active{transform:scale(.92);}
      /* the base disc */
      .agy-send::before{content:'';position:absolute;inset:0;border-radius:9999px;
        background:${T.l3};transition:opacity .18s cubic-bezier(.16,1,.3,1),
          transform .18s cubic-bezier(.16,1,.3,1);}
      .agy-send.ready::before,.agy-send.stop::before{background:${ACCENT.light};}
      .agy-send.stop::before{background:${T.error};}
      /* the ignition halo */
      .agy-send::after{content:'';position:absolute;inset:-3px;border-radius:9999px;
        box-shadow:0 0 0 3px ${tint(ACCENT.light, 20)};
        opacity:0;pointer-events:none;
        transition:opacity .2s ease-out;}
      .agy-send.ready::after{opacity:1;}
      .agy-send.stop::after{box-shadow:0 0 0 3px ${tint(T.error, 18)};opacity:1;}
      .agy-send.ready:hover{transform:scale(1.06);}
      .agy-send.ready:hover::before{opacity:.9;}
      .agy-send.idle{cursor:default;}
      .agy-send.idle::before{opacity:1;}
      .agy-send.idle{color:${T.text3};}
      .agy-send.ready{color:${T.bg};}
      .agy-send.stop{color:${T.bg};}
      /* both glyphs stay mounted; the swap is a rotate-and-fade, never a flash */
      .agy-send-glyph{position:absolute;inset:0;display:inline-flex;
        align-items:center;justify-content:center;
        transition:opacity .18s cubic-bezier(.2,.9,.3,1),
          transform .18s cubic-bezier(.2,.9,.3,1);}
      .agy-send-glyph.hidden{opacity:0;transform:scale(.55) rotate(-45deg);}
      .agy-send-glyph.shown{opacity:1;transform:scale(1) rotate(0deg);}

      /* dark surfaces need the lighter blue to keep the same contrast */
      body[data-ds-dark-theme] .agy-root{--agy-accent:${ACCENT.dark};}

      /* ============ motion preferences ============ */
      @media (prefers-reduced-motion: reduce){
        .agy-dot::after,.agy-tool-spin,.agy-busy-spin,.agy-skeleton-line{animation:none;}
        .agy-drawer,.agy-drawer.closing,.agy-backdrop,.agy-perm{animation:none;}
        .agy-tool-caret,.agy-thought-btn,.agy-card,.agy-row,.agy-send,.agy-icon-btn{transition:none;}
      }
    `

    /* ------------------------------------------------------------ icons */

    const svg = (children, size) => h('svg', {
      width: size, height: size, viewBox: '0 0 16 16', 'aria-hidden': 'true',
    }, children)

    const IconMenu = () => svg(h('path', {
      d: 'M2 4h12M2 8h12M2 12h12', stroke: 'currentColor', 'stroke-width': 1.6,
      'stroke-linecap': 'round', fill: 'none',
    }), 16)

    const IconClose = () => svg(h('path', {
      d: 'M4 4l8 8M12 4l-8 8', stroke: 'currentColor', 'stroke-width': 1.6,
      'stroke-linecap': 'round', fill: 'none',
    }), 14)

    const IconPlus = () => svg(h('path', {
      d: 'M8 3v10M3 8h10', stroke: 'currentColor', 'stroke-width': 1.6,
      'stroke-linecap': 'round', fill: 'none',
    }), 13)

    const IconSend = () => svg(h('path', {
      d: 'M8 13V3M4 7l4-4 4 4', stroke: 'currentColor', 'stroke-width': 1.8,
      'stroke-linecap': 'round', 'stroke-linejoin': 'round', fill: 'none',
    }), 14)

    const IconStop = () => svg(h('rect', {
      x: 4.5, y: 4.5, width: 7, height: 7, rx: 1.5, fill: 'currentColor',
    }), 13)

    const IconFolder = () => svg(h('path', {
      d: 'M2 4.5A1.5 1.5 0 0 1 3.5 3h2.3c.4 0 .8.16 1.06.44L7.9 4.5h4.6A1.5 1.5 0 0 1 14 6v6a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 2 12V4.5Z',
      stroke: 'currentColor', 'stroke-width': 1.3, fill: 'none', 'stroke-linejoin': 'round',
    }), 12)

    const IconSearch = () => svg(h('path', {
      d: 'M7 12A5 5 0 1 0 7 2a5 5 0 0 0 0 10Zm3.5-1.5L14 14',
      stroke: 'currentColor', 'stroke-width': 1.5, 'stroke-linecap': 'round', fill: 'none',
    }), 13)

    const IconShield = () => svg(h('path', {
      d: 'M8 2l5 2v4c0 3-2.2 5.2-5 6-2.8-.8-5-3-5-6V4l5-2Z',
      stroke: 'currentColor', 'stroke-width': 1.4, fill: 'none', 'stroke-linejoin': 'round',
    }), 14)

    const IconAlert = () => svg([
      h('circle', { key: 'c', cx: 8, cy: 8, r: 6, stroke: 'currentColor', 'stroke-width': 1.4, fill: 'none' }),
      h('path', { key: 'p', d: 'M8 5v3.5M8 10.6v.4', stroke: 'currentColor', 'stroke-width': 1.5, 'stroke-linecap': 'round' }),
    ], 14)

    /**
     * The product mark, drawn inline so the panel and the icon file agree.
     *
     * Same shape as `icon.svg`: a whale fluke carrying a four-point sparkle —
     * the local agent (DSH's mark) lifting the model (Antigravity's). Drawn in
     * `currentColor` so it inherits the surrounding text colour, and scaled
     * from the 36-unit artwork onto the 16-unit viewBox.
     */
    const IconMark = (size) => {
      const s = 16 / 36
      const p = (n) => +(n * s).toFixed(2)
      return h('svg', {
        width: size ?? 16, height: size ?? 16, viewBox: '0 0 16 16', 'aria-hidden': 'true',
      },
      h('path', {
        d: `M${p(17.9)} ${p(31.2)}c0-${p(3.0)}-${p(0.2)}-${p(5.0)}-${p(0.8)}-${p(6.9)}`,
        fill: 'none', stroke: 'currentColor', 'stroke-width': 1.35, 'stroke-linecap': 'round',
      }),
      h('path', {
        d: `M${p(17.4)} ${p(25.0)}C${p(13.1)} ${p(23.6)} ${p(8.0)} ${p(18.8)} ${p(5.0)} ${p(12.6)}`
          + `c${p(7.2)} ${p(0.7)} ${p(11.9)} ${p(4.4)} ${p(12.9)} ${p(9.6)}Z`,
        fill: 'currentColor',
      }),
      h('path', {
        d: `M${p(18.6)} ${p(25.0)}C${p(22.9)} ${p(23.6)} ${p(28.0)} ${p(18.8)} ${p(31.0)} ${p(12.6)}`
          + `c-${p(7.2)} ${p(0.7)}-${p(11.9)} ${p(4.4)}-${p(12.9)} ${p(9.6)}Z`,
        fill: 'currentColor', fillOpacity: 0.6,
      }),
      h('path', {
        d: (() => {
          const cx = p(18), cy = p(8.2), R = p(6.0), q = +(R * 0.26).toFixed(2)
          return `M${cx} ${(cy - R).toFixed(2)}`
            + `Q${(cx + q).toFixed(2)} ${(cy - q).toFixed(2)} ${(cx + R).toFixed(2)} ${cy}`
            + `Q${(cx + q).toFixed(2)} ${(cy + q).toFixed(2)} ${cx} ${(cy + R).toFixed(2)}`
            + `Q${(cx - q).toFixed(2)} ${(cy + q).toFixed(2)} ${(cx - R).toFixed(2)} ${cy}`
            + `Q${(cx - q).toFixed(2)} ${(cy - q).toFixed(2)} ${cx} ${(cy - R).toFixed(2)}Z`
        })(),
        fill: 'currentColor', fillOpacity: 0.92,
      }))
    }

    /** Kept as an alias so existing call sites keep reading naturally. */
    const IconTerminal = () => IconMark(16)

    /* --------------------------------------------------------- markdown */

    function splitRow(line) {
      let text = line.trim()
      if (text.startsWith('|')) text = text.slice(1)
      if (text.endsWith('|')) text = text.slice(0, -1)
      return text.split(/(?<!\\)\|/).map((cell) => cell.trim().replace(/\\\|/g, '|'))
    }

    /**
     * Render inline spans, recursing into emphasis and strong.
     *
     * Emphasis is not flat in real output: agents write **`55.29%`** and
     * *`x`* constantly, so a renderer that stops at the outer token leaves the
     * inner backticks visible. Code spans are the one terminal form — their
     * content is never re-parsed.
     */
    function renderInline(text, keyBase) {
      const nodes = []
      const pattern = /(`[^`]+`)|(\*\*[^*]+\*\*)|(\*[^*\n]+\*)|(\[[^\]]+\]\([^)\s]+\))/
      let rest = String(text)
      let index = 0
      while (rest.length > 0) {
        const match = pattern.exec(rest)
        if (match === null) {
          nodes.push(rest)
          break
        }
        if (match.index > 0) nodes.push(rest.slice(0, match.index))
        const token = match[0]
        const key = `${keyBase}-${index}`
        index += 1
        if (token.startsWith('`')) {
          nodes.push(h('code', { key, className: 'agy-inline-code' }, token.slice(1, -1)))
        } else if (token.startsWith('**')) {
          nodes.push(h('strong', { key }, renderInline(token.slice(2, -2), key)))
        } else if (token.startsWith('[')) {
          const link = /\[([^\]]+)\]\(([^)\s]+)\)/.exec(token)
          nodes.push(h('a', { key, href: link[2], target: '_blank', rel: 'noreferrer noopener' }, link[1]))
        } else {
          nodes.push(h('em', { key }, renderInline(token.slice(1, -1), key)))
        }
        rest = rest.slice(match.index + token.length)
      }
      return nodes
    }

    function parseBlocks(source) {
      const lines = String(source).replace(/\r\n/g, '\n').split('\n')
      const blocks = []
      let i = 0
      while (i < lines.length) {
        const loopStart = i
        const line = lines[i]

        /*
         * A fence opens on any run of three or more backticks, whatever info
         * string follows: ```js, ````markdown, ``` js, ```js title="x" are all
         * legal. Requiring the line to be exactly "```lang" left the longer and
         * annotated forms unmatched, and because the paragraph branch refuses
         * to consume a line starting with backticks, `i` never advanced and the
         * loop spun forever — freezing the panel on ordinary agent output.
         */
        const fence = /^(`{3,})\s*([^\s`]*)/.exec(line)
        if (fence !== null) {
          // The closing run must be at least as long as the opening one.
          const close = new RegExp('^`{' + fence[1].length + ',}\\s*$')
          const body = []
          i += 1
          while (i < lines.length && !close.test(lines[i])) {
            body.push(lines[i])
            i += 1
          }
          i += 1
          blocks.push({ type: 'code', lang: fence[2], text: body.join('\n') })
          continue
        }

        const heading = /^(#{1,6})\s+(.*)$/.exec(line)
        if (heading !== null) {
          blocks.push({ type: 'heading', level: heading[1].length, text: heading[2] })
          i += 1
          continue
        }

        if (/^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(line)) {
          blocks.push({ type: 'hr' })
          i += 1
          continue
        }

        if (/^\s*>/.test(line)) {
          const body = []
          while (i < lines.length && /^\s*>/.test(lines[i])) {
            body.push(lines[i].replace(/^\s*>\s?/, ''))
            i += 1
          }
          blocks.push({ type: 'quote', text: body.join('\n') })
          continue
        }

        if (line.includes('|') && i + 1 < lines.length
          && /^\s*\|?[\s:|-]+\|[\s:|-]*$/.test(lines[i + 1])
          && lines[i + 1].includes('-')) {
          const header = splitRow(line)
          i += 2
          const rows = []
          while (i < lines.length && lines[i].includes('|') && lines[i].trim() !== '') {
            rows.push(splitRow(lines[i]))
            i += 1
          }
          blocks.push({ type: 'table', header, rows })
          continue
        }

        const listItem = /^(\s*)([-*+]|\d+\.)\s+(.*)$/.exec(line)
        if (listItem !== null) {
          const ordered = /^\d/.test(listItem[2])
          const items = []
          while (i < lines.length) {
            const item = /^(\s*)([-*+]|\d+\.)\s+(.*)$/.exec(lines[i])
            if (item === null) break
            items.push({ indent: item[1].length, text: item[3] })
            i += 1
          }
          blocks.push({ type: 'list', ordered, items })
          continue
        }

        if (line.trim() === '') {
          i += 1
          continue
        }

        const paragraph = []
        while (i < lines.length
          && lines[i].trim() !== ''
          && !/^`{3,}/.test(lines[i])
          && !/^#{1,6}\s+/.test(lines[i])
          && !/^\s*([-*+]|\d+\.)\s+/.test(lines[i])
          && !/^\s*>/.test(lines[i])
          && !/^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(lines[i])) {
          paragraph.push(lines[i])
          i += 1
        }
        if (paragraph.length > 0) blocks.push({ type: 'paragraph', text: paragraph.join('\n') })

        // Progress guard: no branch claimed this line, so consume it rather
        // than spin. A renderer must never be able to hang the tab.
        if (i === loopStart) i += 1
      }
      return blocks
    }

    /** Copy text to the clipboard with a textarea fallback for restricted contexts. */
    async function copyToClipboard(text) {
      const value = String(text ?? '')
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        try {
          await navigator.clipboard.writeText(value)
          return true
        } catch {
          // Fall back to execCommand below.
        }
      }
      try {
        const el = document.createElement('textarea')
        el.value = value
        el.setAttribute('readonly', '')
        el.style.position = 'fixed'
        el.style.top = '-9999px'
        el.style.opacity = '0'
        document.body.appendChild(el)
        el.select()
        el.setSelectionRange(0, el.value.length)
        const ok = document.execCommand('copy')
        el.remove()
        return ok
      } catch {
        return false
      }
    }

    /** Copy-to-clipboard affordance reused by code blocks and messages. */
    function CopyButton({ text, label, className, t }) {
      const [done, setDone] = React.useState(false)
      const base = className ?? 'agy-act'
      return h('button', {
        type: 'button',
        className: done ? `${base} copied` : base,
        onClick: () => {
          void copyToClipboard(text).then((ok) => {
            if (!ok) return
            setDone(true)
            setTimeout(() => setDone(false), 1500)
          })
        },
      }, h('span', null, done ? t('copied') : (label ?? t('copy'))))
    }

    /** A code block with a sticky copy bar and a right-edge scroll hint. */
    function CodeBlock({ block, t }) {
      const [overflowing, setOverflowing] = React.useState(false)
      const scroller = React.useRef(null)

      const measure = () => {
        const node = scroller.current
        if (node === null) return
        const more = node.scrollWidth - node.clientWidth - node.scrollLeft > 4
        setOverflowing(more)
      }

      React.useEffect(() => {
        measure()
      }, [block.text])

      return h('div', { className: 'agy-code' },
        h('div', { className: 'agy-code-head' },
          h('span', { className: 'agy-code-lang' }, block.lang || 'text'),
          h(CopyButton, { text: block.text, label: t('copyCode'), className: 'agy-code-copy', t }),
        ),
        h('div', { className: 'agy-code-scroll' },
          h('pre', { ref: scroller, onScroll: measure },
            h('code', null, block.text)),
          h('div', { className: overflowing ? 'agy-code-edge on' : 'agy-code-edge' }),
        ),
      )
    }

    function renderBlocks(blocks, keyBase, t) {
      return blocks.map((block, index) => {
        const key = `${keyBase}-b${index}`
        if (block.type === 'code') {
          return h(CodeBlock, { key, block, t })
        }
        if (block.type === 'heading') {
          return h(`h${block.level}`, { key }, renderInline(block.text, key))
        }
        if (block.type === 'hr') return h('hr', { key })
        if (block.type === 'quote') {
          return h('blockquote', { key }, renderBlocks(parseBlocks(block.text), key, t))
        }
        if (block.type === 'table') {
          return h('div', { key, className: 'agy-table-wrap' },
            h('table', { className: 'agy-table' },
              h('thead', null, h('tr', null,
                block.header.map((cell, c) => h('th', { key: `${key}-h${c}` },
                  renderInline(cell, `${key}-h${c}`))))),
              h('tbody', null, block.rows.map((row, r) => h('tr', { key: `${key}-r${r}` },
                row.map((cell, c) => h('td', { key: `${key}-r${r}c${c}` },
                  renderInline(cell, `${key}-r${r}c${c}`)))))),
            ),
          )
        }
        if (block.type === 'list') {
          const tag = block.ordered ? 'ol' : 'ul'
          return h(tag, { key }, block.items.map((item, n) => h('li', {
            key: `${key}-i${n}`,
            style: item.indent >= 2 ? { marginLeft: 12 } : undefined,
          }, renderInline(item.text, `${key}-i${n}`))))
        }
        return h('p', { key }, renderInline(block.text, key))
      })
    }

    function Markdown({ text, t }) {
      const blocks = React.useMemo(() => parseBlocks(text), [text])
      return h('div', { className: 'agy-md' }, renderBlocks(blocks, 'md', t))
    }

    /* ---------------------------------------------------------- helpers */

    /** The one-line label a tool shows while collapsed. */
    function toolSummary(item) {
      const detail = item.detail
      if (detail !== null && typeof detail === 'object') {
        if (typeof detail.toolSummary === 'string' && detail.toolSummary.trim() !== '') {
          return detail.toolSummary.trim()
        }
        if (typeof detail.CommandLine === 'string' && detail.CommandLine.trim() !== '') {
          return detail.CommandLine.trim()
        }
        if (typeof detail.Path === 'string') return detail.Path
      }
      return item.title ?? ''
    }

    /** A short verb for the tool strip, derived from the tool name. */
    function toolVerb(item) {
      const raw = String(item.title ?? '').toLowerCase()
      if (/command|shell|bash|exec|run/.test(raw)) return 'shell'
      if (/read|open|cat|view/.test(raw)) return 'read'
      if (/write|edit|create|patch/.test(raw)) return 'write'
      if (/search|grep|find|glob/.test(raw)) return 'search'
      if (/fetch|http|web|browser/.test(raw)) return 'fetch'
      return 'tool'
    }

    function detailText(detail) {
      if (detail === null || detail === undefined) return ''
      return typeof detail === 'string' ? detail : JSON.stringify(detail, null, 2)
    }

    function formatTokens(value) {
      const n = Number(value)
      if (!Number.isFinite(n)) return '—'
      if (n >= 1000000) return `${(n / 1000000).toFixed(2)}M`
      if (n >= 1000) return `${(n / 1000).toFixed(1)}k`
      return String(n)
    }

    function relativeTime(value, t) {
      const stamp = Date.parse(value)
      if (!Number.isFinite(stamp)) return ''
      const minutes = Math.floor((Date.now() - stamp) / 60000)
      if (minutes < 1) return t('justNow')
      if (minutes < 60) return fill(t('minutesAgo'), { n: minutes })
      const hours = Math.floor(minutes / 60)
      if (hours < 24) return fill(t('hoursAgo'), { n: hours })
      const days = Math.floor(hours / 24)
      if (days < 30) return fill(t('daysAgo'), { n: days })
      return fill(t('monthsAgo'), { n: Math.floor(days / 30) })
    }

    /** Full local timestamp for tooltips and detail panels (`YYYY-MM-DD HH:mm`). */
    function formatDateTime(value) {
      const stamp = Date.parse(value)
      if (!Number.isFinite(stamp)) return ''
      const d = new Date(stamp)
      const pad = (n) => String(n).padStart(2, '0')
      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} `
        + `${pad(d.getHours())}:${pad(d.getMinutes())}`
    }

    /** Compact local timestamp for list rows (`HH:mm` today, `MM-DD HH:mm` this year, else `YY-MM-DD`). */
    function formatCompactTime(value) {
      const stamp = Date.parse(value)
      if (!Number.isFinite(stamp)) return ''
      const d = new Date(stamp)
      const now = new Date()
      const pad = (n) => String(n).padStart(2, '0')
      const sameYear = d.getFullYear() === now.getFullYear()
      const sameDay = sameYear && d.getMonth() === now.getMonth() && d.getDate() === now.getDate()
      if (sameDay) return `${pad(d.getHours())}:${pad(d.getMinutes())}`
      if (sameYear) return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
      return `${String(d.getFullYear()).slice(-2)}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
    }

    /* ------------------------------------------------------- components */

    /** Usage ring inside the header pill. */
    function UsageRing({ percent }) {
      const radius = 6
      const circumference = 2 * Math.PI * radius
      const filled = (Math.min(Math.max(percent, 0), 100) / 100) * circumference
      const stroke = percent >= 90 ? T.error : (percent >= 70 ? T.warn : T.text2)
      return h('svg', { width: 14, height: 14, viewBox: '0 0 16 16', 'aria-hidden': 'true' },
        h('circle', { cx: 8, cy: 8, r: radius, fill: 'none', stroke: T.b2, 'stroke-width': 2 }),
        h('circle', {
          cx: 8, cy: 8, r: radius, fill: 'none', stroke,
          'stroke-width': 2, 'stroke-linecap': 'round',
          'stroke-dasharray': `${filled} ${circumference}`,
          transform: 'rotate(-90 8 8)',
          style: { transition: 'stroke-dasharray .3s ease-out, stroke .3s' },
        }),
      )
    }

    /** L0 — thought: a ghost trace with no frame at all. */
    function ThoughtStrip({ item, t }) {
      const [open, setOpen] = React.useState(false)
      const label = item.seconds !== undefined
        ? fill(t('thinkingDone'), { seconds: item.seconds })
        : t('thoughtLabel')
      return h('div', { className: 'agy-thought' },
        h('button', {
          type: 'button',
          className: 'agy-thought-btn',
          'aria-expanded': open,
          onClick: () => setOpen((value) => !value),
        },
        h('span', { className: open ? 'agy-tool-caret open' : 'agy-tool-caret' }, '▸'),
        h('span', null, label),
        ),
        open ? h('div', { className: 'agy-thought-body' }, h(Markdown, { text: item.text, t })) : null,
      )
    }

    /** L1 — tool call: a slim structural strip, one line until expanded. */
    function ToolStrip({ item, t }) {
      const [open, setOpen] = React.useState(false)
      const running = item.status === 'in_progress' || item.status === 'pending'
      const failed = item.status === 'failed' || item.status === 'error'
      return h('div', { className: running ? 'agy-tool running' : 'agy-tool' },
        h('button', {
          type: 'button',
          className: 'agy-tool-btn',
          'aria-expanded': open,
          onClick: () => setOpen((value) => !value),
        },
        h('span', { className: 'agy-tool-state' },
          running
            ? h('span', { className: 'agy-tool-spin' })
            : failed
              ? h('span', { style: { color: T.error, fontSize: 11 } }, '✕')
              : h('span', { style: { color: T.success, fontSize: 11 } }, '✓'),
        ),
        h('span', { className: 'agy-tool-verb' }, toolVerb(item)),
        h('span', { className: 'agy-tool-arg' }, toolSummary(item)),
        h('span', { className: open ? 'agy-tool-caret open' : 'agy-tool-caret' }, '▸'),
        ),
        open
          ? h('div', { className: 'agy-tool-body' },
            h('div', { className: 'agy-tool-step' }, item.title ?? 'tool'),
            h('pre', null, detailText(item.detail) || '—'))
          : null,
      )
    }

    /** L2 — permission: the only card allowed to interrupt. */
    function PermissionCard({ item, onAnswer, t }) {
      const detail = detailText(item.detail)
      if (item.resolved !== undefined) {
        const allowed = item.resolved === 'allowed'
        const statusText = allowed
          ? (item.auto ? t('autoAllowed') : t('allowed'))
          : (item.auto ? t('autoDenied') : t('denied'))
        return h('div', { className: allowed ? 'agy-perm-done ok' : 'agy-perm-done denied' },
          h('span', { className: 'agy-perm-mark' }, allowed ? '✓' : '✕'),
          h('span', null, statusText),
          h('span', { className: 'cmd' }, toolSummary(item) || item.title || ''),
        )
      }
      return h('div', { className: 'agy-perm' },
        h('div', { className: 'agy-perm-head' },
          h(IconShield),
          h('span', { className: 'agy-perm-title' }, t('permissionTitle')),
        ),
        h('div', { className: 'agy-perm-cmd' }, detail || t('permissionNoDetail')),
        h('div', { className: 'agy-perm-foot' },
          h('button', {
            type: 'button',
            className: 'agy-perm-btn agy-perm-deny',
            onClick: () => onAnswer(item.requestId, 'deny'),
          }, t('deny')),
          h('button', {
            type: 'button',
            className: 'agy-perm-btn agy-perm-allow',
            onClick: () => onAnswer(item.requestId, 'allow'),
          }, item.standing === true ? t('alwaysAllow') : t('allowOnce')),
        ),
      )
    }

    /** L2 — error: a red rail with no action bar. */
    function ErrorRow({ item }) {
      return h('div', { className: 'agy-err' },
        h(IconAlert),
        h('div', { className: 'agy-err-body' },
          h('div', null, item.text),
          item.hint ? h('div', { className: 'agy-err-hint' }, item.hint) : null,
        ),
      )
    }

    /**
     * One conversation row inside the drawer.
     *
     * The row's actions live behind a three-dot menu so nothing overlaps the
     * title: a bare glyph pinned to the edge used to sit on top of long names.
     */
    function SessionRow({ row, current, t, onPick, onHide, onShow, onCopyTranscript, onCopyId }) {
      const [menuOpen, setMenuOpen] = React.useState(false)
      const meta = []
      if (row.steps > 0) meta.push(fill(t('steps'), { n: row.steps }))
      if (row.usage && row.usage.size > 0) {
        meta.push(fill(t('tokShort'), { n: formatTokens(row.usage.used) }))
      }
      const hidden = row.hidden === true
      const compactTime = formatCompactTime(row.updatedAt)
      const fullTimeParts = []
      if (row.updatedAt) fullTimeParts.push(`${t('updatedAt')}: ${formatDateTime(row.updatedAt)}`)
      if (row.createdAt) fullTimeParts.push(`${t('createdAt')}: ${formatDateTime(row.createdAt)}`)
      if (row.usage && row.usage.size > 0) {
        const pct = Math.min(100, Math.round((row.usage.used / row.usage.size) * 1000) / 10)
        fullTimeParts.push(`${t('contextUsage')}: ${formatTokens(row.usage.used)} / ${formatTokens(row.usage.size)} (${pct}%)`)
      }
      const rowTitleTip = fullTimeParts.join('\n')
      return h('div', { className: current ? 'agy-row-wrap current' : 'agy-row-wrap' },
        h('button', {
          type: 'button',
          className: current ? 'agy-row current' : 'agy-row',
          title: rowTitleTip || undefined,
          onClick: () => onPick(row.sessionId),
        },
          h('div', { className: 'agy-row-top' },
            h('span', { className: 'agy-row-title' }, row.title),
            row.running
              ? h('span', { className: 'agy-row-live' }, h('span', { className: 'agy-dot' }), t('running'))
              : null,
          ),
          h('div', { className: 'agy-row-meta' },
            h('span', null, meta.join(' · ')),
            h('span', { title: row.updatedAt ? `${formatDateTime(row.updatedAt)} (${relativeTime(row.updatedAt, t)})` : undefined },
              compactTime || relativeTime(row.updatedAt, t)),
          ),
        ),
        h('div', { className: 'agy-row-actions' },
          h('button', {
            type: 'button',
            className: 'agy-row-more',
            title: t('more'),
            'aria-label': t('more'),
            'aria-expanded': menuOpen,
            onClick: (event) => {
              event.stopPropagation()
              setMenuOpen((value) => !value)
            },
          }, '⋯'),
          menuOpen
            ? [
              h('div', {
                key: 'scrim',
                className: 'agy-menu-scrim',
                onClick: () => setMenuOpen(false),
              }),
              h('div', { key: 'menu', className: 'agy-menu', role: 'menu' },
                onCopyTranscript
                  ? h('button', {
                    type: 'button',
                    className: 'agy-menu-item',
                    role: 'menuitem',
                    onClick: (event) => {
                      event.stopPropagation()
                      setMenuOpen(false)
                      onCopyTranscript(row.sessionId)
                    },
                  }, t('copySession'))
                  : null,
                onCopyId
                  ? h('button', {
                    type: 'button',
                    className: 'agy-menu-item',
                    role: 'menuitem',
                    onClick: (event) => {
                      event.stopPropagation()
                      setMenuOpen(false)
                      onCopyId(row.sessionId)
                    },
                  }, t('copySessionId'))
                  : null,
                h('button', {
                  type: 'button',
                  className: 'agy-menu-item',
                  role: 'menuitem',
                  onClick: (event) => {
                    event.stopPropagation()
                    setMenuOpen(false)
                    if (hidden) onShow(row.sessionId)
                    else onHide(row.sessionId)
                  },
                }, hidden ? t('restore') : t('hide')),
              ),
            ]
            : null,
        ),
      )
    }

    /* ------------------------------------------------------------- panel */

    function Panel({ t }) {
      const [items, setItems] = React.useState([])
      const [phase, setPhase] = React.useState('connecting')
      const [draft, setDraft] = React.useState('')
      const [usage, setUsage] = React.useState(null)
      const [agent, setAgent] = React.useState(null)
      const [meterOpen, setMeterOpen] = React.useState(false)
      const [title, setTitle] = React.useState('')
      const [sessionId, setSessionId] = React.useState(null)
      const [sessions, setSessions] = React.useState(null)
      const [groups, setGroups] = React.useState([])
      const [workspaces, setWorkspaces] = React.useState([])
      const [defaultCwd, setDefaultCwd] = React.useState('')
      const [draftCwd, setDraftCwd] = React.useState(() => {
        try {
          return window.localStorage.getItem('dsh2agy:draftCwd') || ''
        } catch {
          return ''
        }
      })
      const [wsMenuOpen, setWsMenuOpen] = React.useState(false)
      const [customWsOpen, setCustomWsOpen] = React.useState(false)
      const [customWsValue, setCustomWsValue] = React.useState('')
      const [permMenuFor, setPermMenuFor] = React.useState(null)
      /** Notification switches, mirrored from the host's preferences. */
      const [notifyPrefs, setNotifyPrefs] = React.useState({ enabled: false, done: true, attention: true })
      /** Policy of the open conversation, mirrored from /state for the composer. */
      const [sessionPermission, setSessionPermissionState] = React.useState('ask')
      /** Policy the next conversation will inherit, set on the launchpad. */
      const [draftPermission, setDraftPermission] = React.useState('ask')
      const [copyingSession, setCopyingSession] = React.useState(false)
      const [toast, setToast] = React.useState('')
      const toastTimerRef = React.useRef(null)
      const [hiddenSessions, setHiddenSessions] = React.useState([])
      const [collapsedGroups, setCollapsedGroups] = React.useState([])
      const [hiddenOpen, setHiddenOpen] = React.useState(false)
      const [runningSessions, setRunningSessions] = React.useState([])
      const [pickerError, setPickerError] = React.useState('')
      const [drawerOpen, setDrawerOpen] = React.useState(false)
      const [query, setQuery] = React.useState('')
      const [historyBusy, setHistoryBusy] = React.useState(false)
      const [thoughtStartedAt, setThoughtStartedAt] = React.useState(0)
      const [atTop, setAtTop] = React.useState(true)
      const [atBottom, setAtBottom] = React.useState(true)
      const [newOutput, setNewOutput] = React.useState(false)
      const scroller = React.useRef(null)
      const inputRef = React.useRef(null)
      /* When the current load began, so the waiting screen can count up. */
      const [loadingStartedAt, setLoadingStartedAt] = React.useState(0)
      /* Turns accepted by the host but not yet started. */
      const [queueDepth, setQueueDepth] = React.useState(0)
      /*
       * History is fetched one window at a time, newest first.
       *
       * A long conversation can hold hundreds of rows; rendering them all to
       * show the last screenful costs both transfer and paint time.
       */
      const [historyWindow, setHistoryWindow] = React.useState({ start: 0, hasMore: false, total: 0 })
      /* Whether the host is still scanning agy's store for the conversation list. */
      const [scanState, setScanState] = React.useState({ pending: false, slow: false, error: '' })
      const sessionIdRef = React.useRef(null)
      const busyRef = React.useRef(false)
      const historySeqRef = React.useRef(0)
      /* True while the host is replaying and the rows will arrive as an event. */
      const pendingFromHostRef = React.useRef(false)
      /* One older-window request at a time. */
      const olderBusyRef = React.useRef(false)
      const busy = phase === 'starting' || phase === 'working'
      const offline = phase === 'failed' || phase === 'reconnecting'
      sessionIdRef.current = sessionId
      busyRef.current = busy

      React.useEffect(() => {
        const tag = document.createElement('style')
        tag.textContent = CSS
        document.head.appendChild(tag)
        return () => {
          tag.remove()
        }
      }, [])

      /*
       * Bound the transcript.
       *
       * A long turn appends indefinitely, and every row is a live element
       * whose Markdown is re-rendered on each stream tick. Dropping the oldest
       * rows past this limit keeps the panel responsive through a multi-hour
       * session; the conversation itself is untouched on disk and reloads whole
       * on reopen.
       */
      const MAX_ITEMS = 400
      const capItems = (list) => (list.length > MAX_ITEMS ? list.slice(list.length - MAX_ITEMS) : list)
      const push = (item) => setItems((previous) => capItems([...previous, item]))

      const headerTitle = React.useMemo(() => {
        if (sessionId === null) return t('noConversation')
        const row = (sessions ?? []).find((entry) => entry.sessionId === sessionId)
        if (row !== undefined && row.title !== '') return row.title
        if (title !== '') return title
        // A bare id means nothing to the reader; say the list is still loading.
        if (sessions === null) return t('loadingSessions')
        return t('untitledConversation')
      }, [sessions, title, sessionId, t])

      /**
       * Re-read the conversation list.
       *
       * Resolves to the currently bound session id (or null), so a caller can
       * chain a transcript load without re-deriving it from state.
       */
      /**
       * Re-read the conversation list.
       *
       * Resolves to the currently bound session id (or null), so a caller can
       * chain a transcript load without re-deriving it from state.
       */
      const refreshSessions = React.useCallback(async () => {
        try {
          const response = await fetch(`${API}/sessions`)
          const body = await response.json().catch(() => ({}))
          if (!response.ok) {
            setSessions([])
            setGroups([])
            setPickerError(String(body.error ?? `HTTP ${response.status}`))
            return null
          }
          /*
           * 202: agy is still scanning its store. Keep whatever rows are already
           * shown, report the wait, and try again shortly.
           */
          if (body.pending === true) {
            setScanState({
              pending: true,
              slow: body.slow === true,
              error: typeof body.scanError === 'string' ? body.scanError : '',
            })
            window.setTimeout(() => { void refreshSessions() }, body.slow === true ? 3000 : 1500)
            return null
          }
          setScanState({ pending: false, slow: false, error: '' })
          setPickerError('')
          setSessions(Array.isArray(body.sessions) ? body.sessions : [])
          setGroups(Array.isArray(body.groups) ? body.groups : [])
          const wsList = Array.isArray(body.workspaces) ? body.workspaces : []
          setWorkspaces(wsList)
          if (typeof body.defaultCwd === 'string') setDefaultCwd(body.defaultCwd)
          setDraftCwd((current) => {
            if (current && current.trim() !== '') return current
            const preferred = wsList.find((ws) => ws.cwd && String(ws.name || '').toLowerCase() !== 'desktop')
              || wsList.find((ws) => ws.cwd)
            if (preferred?.cwd) return preferred.cwd
            return typeof body.defaultCwd === 'string' ? body.defaultCwd : ''
          })
          setHiddenSessions((Array.isArray(body.sessions) ? body.sessions : []).filter((row) => row.hidden === true))
          setCollapsedGroups(Array.isArray(body.collapsed) ? body.collapsed : [])
          if (typeof body.draftPermission === 'string') setDraftPermission(body.draftPermission)
          if (Array.isArray(body.runningSessions)) setRunningSessions(body.runningSessions)
          if (body.agent) setAgent(body.agent)
          return body.current ?? null
        } catch (error) {
          setSessions([])
          setGroups([])
          setPickerError(String(error?.message ?? error))
          return null
        }
      }, [])

      const showToast = React.useCallback((message) => {
        setToast(message)
        if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current)
        toastTimerRef.current = window.setTimeout(() => {
          toastTimerRef.current = null
          setToast('')
        }, 2200)
      }, [])

      /**
       * Persist one view preference on the host, then re-read the list.
       */
      const setPreference = React.useCallback(async (action, target, extra) => {
        try {
          const response = await fetch(`${API}/preferences`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ action, target, ...(extra ?? {}) }),
          })
          if (!response.ok) return false
          await refreshSessions()
          return true
        } catch {
          // A failed preference write leaves the previous state in place.
          return false
        }
      }, [refreshSessions])

      /**
       * Save the approval policy of ONE conversation.
       *
       * An empty target is the launchpad draft: the choice the next
       * conversation inherits, so the composer can offer the control before the
       * conversation exists.
       */
      const setSessionPermission = React.useCallback(async (target, value) => {
        setPermMenuFor(null)
        const ok = await setPreference('session-permission', target, { value })
        if (ok) {
          const modeLabel = value === 'auto'
            ? t('permAuto')
            : (value === 'deny' ? t('permDeny') : t('permAsk'))
          showToast(fill(t('permSaved'), { workspace: modeLabel, mode: '' }))
        }
      }, [setPreference, showToast, t])

      /**
       * Raise a desktop notification for a finished turn or a pending approval.
       *
       * Only when the page is hidden: the panel already shows both facts, so
       * notifying while it is on screen is noise. Permission is requested lazily
       * on the first event that would actually notify.
       */
      const raiseNotification = React.useCallback((event) => {
        const prefs = notifyPrefsRef.current
        if (!prefs.enabled) return
        if (event.kind === 'done' && !prefs.done) return
        if (event.kind === 'attention' && !prefs.attention) return
        if (typeof document !== 'undefined' && !document.hidden) return
        if (typeof Notification === 'undefined') return
        if (Notification.permission === 'denied') return
        if (Notification.permission !== 'granted') {
          try { Notification.requestPermission() } catch { /* ignore */ }
          return
        }
        const title = event.kind === 'attention' ? t('notifyAttention') : t('notifyDone')
        let body = event.kind === 'attention'
          ? (event.title || t('notifyAttentionBody'))
          : (event.text || event.title || t('notifyDoneBody'))
        if (body.length > 120) body = `${body.slice(0, 117)}…`
        try {
          const note = new Notification(title, {
            body,
            tag: `dsh2agy:${event.sessionId ?? 'x'}:${event.kind}`,
          })
          note.onclick = () => {
            try { window.focus() } catch { /* ignore */ }
            note.close()
          }
        } catch {
          // Some environments expose Notification but refuse to construct one.
        }
      }, [t])

      /** Latest switches, so the SSE callback never closes over stale state. */
      const notifyPrefsRef = React.useRef(notifyPrefs)
      React.useEffect(() => { notifyPrefsRef.current = notifyPrefs }, [notifyPrefs])

      /**
       * Save the notification switches.
       *
       * Turning the master switch on asks the browser for permission first: a
       * switch that reads "on" while the platform has refused would be a lie.
       */
      const saveNotify = React.useCallback(async (patch) => {
        const next = {
          enabled: patch.enabled === undefined ? notifyPrefs.enabled : patch.enabled,
          done: patch.done === undefined ? notifyPrefs.done : patch.done,
          attention: patch.attention === undefined ? notifyPrefs.attention : patch.attention,
        }
        if (patch.enabled === true && typeof Notification !== 'undefined' && Notification.permission === 'default') {
          try {
            const result = await Notification.requestPermission()
            if (result !== 'granted') {
              showToast(t('notifyBlocked'))
              return
            }
          } catch {
            showToast(t('notifyBlocked'))
            return
          }
        }
        setNotifyPrefs(next)
        const ok = await setPreference('notify', '', next)
        if (!ok) showToast(t('notifySaveFailed'))
      }, [notifyPrefs, setPreference, showToast, t])

      const copySessionId = React.useCallback(async (targetId) => {
        if (!targetId) return
        const ok = await copyToClipboard(targetId)
        showToast(ok ? t('copiedSessionId') : fill(t('copyFailed'), { error: 'clipboard' }))
      }, [showToast, t])

      const copySessionTranscript = React.useCallback(async (targetId) => {
        if (!targetId) return
        setCopyingSession(true)
        showToast(t('copyingSession'))
        try {
          const response = await fetch(`${API}/export?sessionId=${encodeURIComponent(targetId)}`)
          const body = await response.json().catch(() => ({}))
          if (!response.ok || typeof body.markdown !== 'string') {
            showToast(fill(t('copyFailed'), { error: body.error ?? `HTTP ${response.status}` }))
            return
          }
          const ok = await copyToClipboard(body.markdown)
          if (!ok) {
            showToast(fill(t('copyFailed'), { error: 'clipboard' }))
            return
          }
          showToast(body.truncated ? t('copiedSessionTruncated') : t('copiedSession'))
        } catch (error) {
          showToast(fill(t('copyFailed'), { error: String(error?.message ?? error) }))
        } finally {
          setCopyingSession(false)
        }
      }, [showToast, t])

      const loadHistory = React.useCallback(async (target) => {
        const seq = ++historySeqRef.current
        pendingFromHostRef.current = false
        setLoadingStartedAt(Date.now())
        setHistoryBusy(true)
        try {
          const response = await fetch(
            `${API}/history?limit=${HISTORY_WINDOW}&sessionId=${encodeURIComponent(target)}`)
          const body = await response.json().catch(() => ({}))
          if (seq !== historySeqRef.current || sessionIdRef.current !== target) return
          if (!response.ok) {
            push({ role: 'error', text: fill(t('errorOpen'), { error: body.error ?? response.status }) })
            return
          }
          // 202: the host is still replaying; the rows come as a `history` event.
          // Keep historyBusy set so the waiting screen stays up.
          if (body.pending === true) {
            pendingFromHostRef.current = true
            return
          }
          if (body.busy === true) {
            busyRef.current = true
            setPhase('working')
          }
          const rows = Array.isArray(body.messages) ? body.messages : []
          if (rows.length === 0) {
            if (body.busy !== true) push({ role: 'note', text: t('historyEmpty') })
            return
          }
          // Remember where this window starts so scrolling up can ask for more.
          setHistoryWindow({
            start: typeof body.start === 'number' ? body.start : 0,
            hasMore: body.hasMore === true,
            total: typeof body.total === 'number' ? body.total : rows.length,
          })
          const merged = []
          for (const row of rows) {
            const previous = merged[merged.length - 1]
            if (previous !== undefined && previous.role === row.role
              && (row.role === 'user' || row.role === 'agent' || row.role === 'thought')) {
              previous.text += row.text
              continue
            }
            merged.push({ ...row, at: '' })
          }
          setItems((previous) => [
            { role: 'note', text: fill(t('historyLoaded'), { count: merged.length }) },
            ...merged,
            ...previous,
          ])
        } catch (error) {
          if (seq !== historySeqRef.current || sessionIdRef.current !== target) return
          push({ role: 'error', text: fill(t('errorOpen'), { error: String(error) }) })
        } finally {
          if (seq === historySeqRef.current && !pendingFromHostRef.current) {
            setHistoryBusy(false)
            setLoadingStartedAt(0)
          }
        }
      }, [t])

      /**
       * Fetch the window before the one on screen and prepend it.
       *
       * The scroll offset is shifted by the height the new rows occupy so the
       * content under the reader does not jump.
       */
      const loadOlder = React.useCallback(async () => {
        const target = sessionIdRef.current
        const cursor = historyWindow.start
        if (target === null || cursor <= 0 || !historyWindow.hasMore || olderBusyRef.current) return
        olderBusyRef.current = true
        const node = scroller.current
        const anchor = node === null ? 0 : node.scrollHeight - node.scrollTop
        try {
          const response = await fetch(
            `${API}/history?limit=${HISTORY_WINDOW}&before=${cursor}&sessionId=${encodeURIComponent(target)}`)
          const body = await response.json().catch(() => ({}))
          if (sessionIdRef.current !== target) return
          if (!response.ok || body.pending === true) return
          const rows = Array.isArray(body.messages) ? body.messages : []
          setHistoryWindow({
            start: typeof body.start === 'number' ? body.start : 0,
            hasMore: body.hasMore === true,
            total: typeof body.total === 'number' ? body.total : historyWindow.total,
          })
          if (rows.length === 0) return
          const merged = []
          for (const row of rows) {
            const previous = merged[merged.length - 1]
            if (previous !== undefined && previous.role === row.role
              && (row.role === 'user' || row.role === 'agent' || row.role === 'thought')) {
              previous.text += row.text
              continue
            }
            merged.push({ ...row, at: '' })
          }
          setItems((previous) => [
            ...merged,
            ...previous.filter((entry) => !(entry.role === 'note'
              && typeof entry.text === 'string' && entry.text.startsWith('已载入'))),
          ])
          // Restore the reading position after React has painted the new rows.
          window.requestAnimationFrame(() => {
            const box = scroller.current
            if (box !== null) box.scrollTop = box.scrollHeight - anchor
          })
        } catch {
          // A failed window leaves the cursor where it was; the reader can retry.
        } finally {
          olderBusyRef.current = false
        }
      }, [historyWindow])

      const rememberDraftCwd = React.useCallback((nextCwd) => {
        const cleaned = typeof nextCwd === 'string' ? nextCwd.trim() : ''
        if (cleaned === '') return
        setDraftCwd(cleaned)
        try {
          window.localStorage.setItem('dsh2agy:draftCwd', cleaned)
        } catch {
          // Storage disabled; in-memory choice still works for this session.
        }
      }, [])

      const chooseSession = React.useCallback(async (nextId, nextCwd) => {
        setDrawerOpen(false)
        setMeterOpen(false)
        setWsMenuOpen(false)
        setCustomWsOpen(false)
        setPermMenuFor(null)
        setQuery('')
        if (nextId !== undefined && nextId !== null && nextId === sessionIdRef.current) {
          return
        }
        setItems([])
        const known = nextId ? (sessions ?? []).find((entry) => entry.sessionId === nextId) : undefined
        setUsage(known?.usage && known.usage.size > 0 ? known.usage : null)
        setTitle(known?.title || '')
        historySeqRef.current += 1

        /*
         * Starting a new conversation returns directly to the launchpad without
         * minting an empty shell session on the host. The real session is
         * created when the user actually sends their first prompt.
         */
        if (nextId === undefined || nextId === null) {
          if (typeof nextCwd === 'string' && nextCwd.trim() !== '') {
            rememberDraftCwd(nextCwd)
          }
          sessionIdRef.current = null
          setSessionId(null)
          setHistoryBusy(false)
          setPhase('ready')
          setAtTop(true)
          setAtBottom(true)
          setNewOutput(false)
          window.requestAnimationFrame(() => { inputRef.current?.focus() })
          return
        }

        sessionIdRef.current = nextId
        setSessionId(nextId)
        setHistoryWindow({ start: 0, hasMore: false, total: 0 })
        olderBusyRef.current = false
        setHistoryBusy(true)
        setPhase('starting')
        /*
         * The host answers 202 immediately and adopts the conversation in the
         * background: `session/resume` can take over a minute on a large store,
         * and holding the request open made every caller time out first. The
         * history request below is the real evidence that the bind worked.
         */
        try {
          const response = await fetch(`${API}/session`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ sessionId: nextId, skipResume: true }),
          })
          const body = await response.json().catch(() => ({}))
          if (sessionIdRef.current !== nextId) return
          if (!response.ok) {
            setHistoryBusy(false)
            setPhase('ready')
            push({ role: 'error', text: fill(t('errorOpen'), { error: body.error ?? response.status }) })
            return
          }
          const adopted = body.sessionId ?? nextId
          sessionIdRef.current = adopted
          setSessionId(adopted)
          setPhase('ready')
          void refreshSessions()
          void loadHistory(adopted)
        } catch (error) {
          if (sessionIdRef.current !== nextId) return
          // A timeout does not mean the bind failed; let the replay decide.
          setPhase('ready')
          void loadHistory(nextId)
        }
      }, [refreshSessions, loadHistory, rememberDraftCwd, t])

      /**
       * Hide one conversation.
       *
       * Hiding the one currently open would leave the panel bound to something
       * the drawer no longer lists, so it also starts a fresh conversation.
       */
      const hideSession = React.useCallback((target) => {
        void setPreference('hide', target)
        if (target === sessionId) void chooseSession(undefined)
      }, [setPreference, sessionId, chooseSession])

      const showSession = React.useCallback((target) => {
        void setPreference('show', target)
      }, [setPreference])

      React.useEffect(() => {
        let cancelled = false
        const es = new EventSource(`${API}/events`)
        es.onopen = () => {
          if (cancelled) return
          setPhase((current) => (current === 'connecting' || current === 'reconnecting' ? 'ready' : current))
          void refreshSessions()
        }
        es.onerror = () => {
          if (cancelled) return
          setPhase('reconnecting')
          fetch(`${API}/state`)
            .then((response) => (response.ok ? response.json() : null))
            .then((state) => {
              if (cancelled || state === null) return
              if (state.agent) setAgent(state.agent)
              if (Array.isArray(state.runningSessions)) setRunningSessions(state.runningSessions)
              if (typeof state.draftPermission === 'string') setDraftPermission(state.draftPermission)
              if (state.notify && typeof state.notify === 'object') {
                setNotifyPrefs({
                  enabled: state.notify.enabled === true,
                  done: state.notify.done !== false,
                  attention: state.notify.attention !== false,
                })
              }
              if (sessionIdRef.current !== null && state.sessionId === sessionIdRef.current) {
                setPhase(state.busy === true ? 'working' : (state.running ? 'ready' : 'idle'))
                if (state.usage) setUsage(state.usage)
                if (typeof state.permission === 'string') setSessionPermissionState(state.permission)
              } else {
                setPhase('ready')
              }
            })
            .catch(() => undefined)
        }
        es.onmessage = (message) => {
          let event
          try {
            event = JSON.parse(message.data)
          } catch {
            return
          }
          if (event.type === 'notify') {
            raiseNotification(event)
            return
          }
          apply(event)
        }
        return () => {
          cancelled = true
          es.close()
        }
      }, [])

      /**
       * Follow the stream only while the reader is already at the bottom.
       *
       * Scrolling a long transcript back to read a tool call must not be yanked
       * away by the next token, so a reader who has scrolled up gets the jump
       * pill instead of an autoscroll.
       */
      React.useEffect(() => {
        const node = scroller.current
        if (node === null) return
        if (items.length === 0 && !busy) {
          node.scrollTop = 0
          setAtTop(true)
          setAtBottom(true)
          setNewOutput(false)
          return
        }
        if (atBottom) {
          node.scrollTop = node.scrollHeight
          setNewOutput(false)
        } else if (busy) {
          setNewOutput(true)
        }
      }, [items, phase, historyBusy, atBottom, busy])

      /** Track how far the reader is from either edge. */
      const onStreamScroll = () => {
        const node = scroller.current
        if (node === null) return
        // Reaching the top asks for the next older window.
        if (node.scrollTop <= 60 && historyWindow.hasMore) void loadOlder()
        const top = node.scrollTop <= 8
        const bottom = node.scrollTop + node.clientHeight >= node.scrollHeight - 16
        setAtTop(top)
        setAtBottom(bottom)
        if (bottom) setNewOutput(false)
      }

      /*
       * Mark the trailing user bubbles that are still waiting.
       *
       * Derived rather than stored per item: the host owns the queue, and
       * recomputing from its depth keeps the marker correct even if an event is
       * missed.
       */
      React.useEffect(() => {
        setItems((previous) => {
          const users = previous.filter((entry) => entry.role === 'user')
          if (users.length === 0) return previous
          const want = Math.min(queueDepth, users.length)
          const marked = new Set(users.slice(users.length - want))
          let changed = false
          const next = previous.map((entry) => {
            if (entry.role !== 'user') return entry
            const shouldQueue = marked.has(entry)
            if (Boolean(entry.queued) === shouldQueue) return entry
            changed = true
            return { ...entry, queued: shouldQueue }
          })
          return changed ? next : previous
        })
      }, [queueDepth, items.length])

      /* Repaint once a second during a load: a moving clock proves it is alive. */
      const [, setLoadTick] = React.useState(0)
      React.useEffect(() => {
        if (!historyBusy) return undefined
        const timer = setInterval(() => setLoadTick((n) => n + 1), 1000)
        return () => clearInterval(timer)
      }, [historyBusy])

      React.useEffect(() => {
        if (!drawerOpen && !wsMenuOpen && !meterOpen && permMenuFor === null) return undefined
        const onKey = (event) => {
          if (event.key === 'Escape') {
            setDrawerOpen(false)
            setWsMenuOpen(false)
            setCustomWsOpen(false)
            setMeterOpen(false)
            setPermMenuFor(null)
          }
        }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
      }, [drawerOpen, wsMenuOpen, meterOpen, permMenuFor])

      const finishThinking = () => {
        if (thoughtStartedAt === 0) return
        const seconds = Math.max(1, Math.round((Date.now() - thoughtStartedAt) / 1000))
        setThoughtStartedAt(0)
        setItems((previous) => previous.map((entry) => (
          entry.role === 'thought' && entry.seconds === undefined ? { ...entry, seconds } : entry
        )))
      }

      const apply = (event) => {
        if (event.type === 'running-sessions') {
          if (Array.isArray(event.sessions)) setRunningSessions(event.sessions)
          return
        }
        /*
         * While resting on the launchpad (no conversation opened and no turn
         * started here), ignore stray events from other clients so the
         * launchpad stays calm and un-hijacked.
         */
        if (sessionIdRef.current === null && !busyRef.current) return
        switch (event.type) {
          case 'starting':
            setPhase('starting')
            return
          case 'chunk':
            setPhase('working')
            finishThinking()
            setItems((previous) => {
              const last = previous[previous.length - 1]
              if (last !== undefined && last.role === 'agent' && last.streaming === true) {
                return capItems([...previous.slice(0, -1), { ...last, text: last.text + event.text }])
              }
              return capItems([...previous, {
                role: 'agent', text: event.text, streaming: true, at: new Date().toISOString(),
              }])
            })
            return
          case 'thought':
            setPhase('working')
            if (thoughtStartedAt === 0) setThoughtStartedAt(Date.now())
            setItems((previous) => {
              const last = previous[previous.length - 1]
              if (last !== undefined && last.role === 'thought') {
                return capItems([...previous.slice(0, -1), { ...last, text: last.text + event.text }])
              }
              return [...previous, { role: 'thought', text: event.text }]
            })
            return
          case 'usage':
            setUsage({ used: event.used, size: event.size })
            return
          case 'title':
            setTitle(event.title)
            return
          case 'session':
            sessionIdRef.current = event.sessionId
            setSessionId(event.sessionId)
            void refreshSessions()
            return
          case 'tool':
            setItems((previous) => {
              const index = previous.findIndex((item) => item.role === 'tool' && item.id === event.id)
              const record = {
                role: 'tool',
                id: event.id,
                title: event.title,
                detail: event.detail,
                status: event.status,
              }
              if (index < 0) return [...previous, record]
              const next = previous.slice()
              next[index] = record
              return next
            })
            return
          case 'permission':
            push({ role: 'permission', ...event })
            return
          case 'permission-resolved':
            setItems((previous) => previous.map((item) => (
              item.requestId === event.requestId ? { ...item, resolved: event.decision } : item
            )))
            return
          case 'queued':
            /*
             * `depth` counts accepted turns that have not started. Those are
             * exactly the newest user bubbles, so the last `depth` of them
             * carry the "queued" marker.
             */
            setQueueDepth(typeof event.depth === 'number' ? event.depth : 0)
            return
          case 'turn-start':
            setPhase('working')
            setThoughtStartedAt(Date.now())
            return
          case 'turn-end':
            setPhase('ready')
            finishThinking()
            setItems((previous) => {
              const next = previous.map((item) => (
                item.role === 'agent' && item.streaming === true ? { ...item, streaming: false } : item
              ))
              if (event.stopReason === 'cancelled') {
                next.push({ role: 'note', text: t('turnCancelled') })
              } else if (event.stopReason !== 'end_turn') {
                next.push({
                  role: 'error',
                  text: event.error !== undefined
                    ? fill(t('turnFailed'), { error: event.error })
                    : fill(t('turnEndedEarly'), { reason: event.stopReason }),
                })
              }
              return next
            })
            return
          case 'fatal':
            setPhase('failed')
            push({
              role: 'error',
              text: fill(t('errorFatal'), { error: event.message }),
              hint: t('errorFatalHint'),
            })
            return
          /*
           * A replay that had to be fetched arrives here, because the host
           * answered 202 rather than holding the request open for a minute.
           */
          case 'history': {
            if (event.sessionId !== sessionIdRef.current) return
            pendingFromHostRef.current = false
            setHistoryBusy(false)
            setLoadingStartedAt(0)
            if (typeof event.error === 'string' && event.error !== '') {
              push({ role: 'error', text: fill(t('errorOpen'), { error: event.error }) })
              return
            }
            setHistoryWindow({
              start: typeof event.start === 'number' ? event.start : 0,
              hasMore: event.hasMore === true,
              total: typeof event.total === 'number' ? event.total : 0,
            })
            const rows = Array.isArray(event.messages) ? event.messages : []
            if (rows.length === 0) {
              push({ role: 'note', text: t('historyEmpty') })
              return
            }
            const merged = []
            for (const row of rows) {
              const previous = merged[merged.length - 1]
              if (previous !== undefined && previous.role === row.role
                && (row.role === 'user' || row.role === 'agent' || row.role === 'thought')) {
                previous.text += row.text
                continue
              }
              merged.push({ ...row, at: '' })
            }
            setItems((previous) => [
              { role: 'note', text: fill(t('historyLoaded'), { count: merged.length }) },
              ...merged,
              ...previous.filter((entry) => !(entry.role === 'note'
                && typeof entry.text === 'string' && entry.text.startsWith('已载入'))),
            ])
            return
          }
          case 'log':
            push({ role: 'note', text: event.text })
            return
          default:
        }
      }

      const answer = async (requestId, decision) => {
        try {
          const response = await fetch(`${API}/permission`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ requestId, decision }),
          })
          if (!response.ok) {
            push({ role: 'error', text: t('errorPermission') })
            setItems((previous) => previous.filter((item) => item.requestId !== requestId))
          }
        } catch {
          push({ role: 'error', text: t('errorPermission') })
        }
      }

      const send = async () => {
        const text = draft.trim()
        // A turn in flight does not block a new message: the host queues it.
        if (text === '') return
        const startFresh = sessionIdRef.current === null
        const targetCwd = draftCwd || defaultCwd || ''
        setWsMenuOpen(false)
        setCustomWsOpen(false)
        setDraft('')
        push({ role: 'user', text })
        busyRef.current = true
        setPhase('starting')
        try {
          const payload = startFresh
            ? { text, newSession: true, ...(targetCwd ? { cwd: targetCwd } : {}) }
            : { text, sessionId: sessionIdRef.current }
          const response = await fetch(`${API}/send`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify(payload),
          })
          const body = await response.json().catch(() => ({}))
          if (!response.ok) {
            busyRef.current = false
            setPhase('ready')
            if (startFresh && response.status === 400) setDraft(text)
            push({ role: 'error', text: fill(t('errorSend'), { error: body.error ?? response.status }) })
            return
          }
          if (body.sessionId) {
            sessionIdRef.current = body.sessionId
            setSessionId(body.sessionId)
          }
        } catch (error) {
          busyRef.current = false
          setPhase('ready')
          push({ role: 'error', text: fill(t('errorSend'), { error: String(error) }) })
        }
      }

      const stopTurn = async () => {
        try {
          await fetch(`${API}/cancel`, { method: 'POST' })
        } catch {
          push({ role: 'error', text: t('errorSend').replace('{error}', 'cancel') })
        }
      }

      const onKeyDown = (event) => {
        if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
          event.preventDefault()
          void send()
        }
      }

      const currentRow = sessionId !== null
        ? (sessions ?? []).find((entry) => entry.sessionId === sessionId)
        : undefined
      const effectiveUsage = (usage !== null && usage.size > 0)
        ? usage
        : (currentRow?.usage && currentRow.usage.size > 0 ? currentRow.usage : null)
      const percent = effectiveUsage !== null && effectiveUsage.size > 0
        ? Math.min(100, Math.round((effectiveUsage.used / effectiveUsage.size) * 1000) / 10)
        : null

      /* --- running banner: dual state, no approval signal available --- */
      const bannerSession = runningSessions[0]
      const banner = bannerSession !== undefined
        ? h('button', {
          type: 'button',
          className: 'agy-banner',
          onClick: () => {
            if (bannerSession.sessionId !== sessionId) void chooseSession(bannerSession.sessionId)
            else setDrawerOpen(true)
          },
        },
        h('span', { className: 'agy-dot' }),
        h('span', { className: 'agy-banner-name' },
          runningSessions.length === 1
            ? bannerSession.title
            : fill(t('runningMany'), { n: runningSessions.length })),
        bannerSession.workspace
          ? h('span', { className: 'agy-banner-ws' }, bannerSession.workspace)
          : null,
        h('span', { className: 'agy-banner-state' }, t('running')),
        )
        : null

      /** Find the workspace directory of the currently open conversation, if known. */
      const currentSessionCwd = () => {
        if (sessionId === null) return ''
        for (const grp of groups) {
          if ((grp.sessions ?? []).some((row) => row.sessionId === sessionId)) {
            if (grp.cwd) return grp.cwd
            const found = workspaces.find((ws) => ws.name === grp.workspace)
            if (found?.cwd) return found.cwd
          }
        }
        const row = (sessions ?? []).find((entry) => entry.sessionId === sessionId)
        if (row?.workspace) {
          const found = workspaces.find((ws) => ws.name === row.workspace)
          if (found?.cwd) return found.cwd
        }
        return ''
      }

      /** Short display label for a workspace path. */
      const workspaceNameOf = (cwd) => {
        if (!cwd) return t('otherWorkspace')
        const found = workspaces.find((ws) => ws.cwd && ws.cwd.toLowerCase() === cwd.toLowerCase())
        if (found?.name) return found.name
        const parts = String(cwd).replace(/\\/g, '/').replace(/\/+$/, '').split('/').filter(Boolean)
        return parts[parts.length - 1] || cwd
      }

      /* --- drawer --- */
      const needle = query.trim().toLowerCase()
      const matches = (row) => needle === ''
        || String(row.title).toLowerCase().includes(needle)
        || String(row.workspace || '').toLowerCase().includes(needle)
      const runningRows = runningSessions.filter(matches)
      const visibleGroups = groups
        .map((group) => ({ ...group, sessions: (group.sessions ?? []).filter(matches) }))
        .filter((group) => group.sessions.length > 0)
      const hiddenRows = (hiddenSessions ?? []).filter(matches)
      const collapsedSet = new Set(collapsedGroups)

      /** Toggle one workspace group's collapsed state on the host. */
      const toggleGroup = (workspace) => {
        const key = workspace ?? ''
        const action = collapsedSet.has(key) ? 'expand' : 'collapse'
        void setPreference(action, key)
      }

      const drawer = drawerOpen
        ? [
          h('div', { key: 'bd', className: 'agy-backdrop', onClick: () => setDrawerOpen(false) }),
          h('aside', { key: 'dr', className: 'agy-drawer' },
            h('div', { className: 'agy-drawer-head' },
              h('span', { className: 'agy-drawer-title' }, t('sessions')),
              h('button', {
                type: 'button',
                className: 'agy-icon-btn',
                title: t('close'),
                'aria-label': t('close'),
                onClick: () => setDrawerOpen(false),
              }, h(IconClose)),
            ),
            h('div', { className: 'agy-search-wrap' },
              h('div', { className: 'agy-search' },
                h(IconSearch),
                h('input', {
                  type: 'search',
                  value: query,
                  placeholder: t('searchSessions'),
                  onChange: (event) => setQuery(event.target.value),
                }),
              ),
            ),
            h('div', { className: 'agy-drawer-body' },
              sessions === null
                ? (/auth/i.test(scanState.error ?? '')
                  ? h('div', { className: 'agy-scan-note agy-scan-fail' },
                    h('div', null, t('scanAuthTitle')),
                    h('div', { className: 'agy-scan-hint' }, t('scanAuthHint')))
                  : h('div', { className: 'agy-scan-note' },
                    h('span', { className: 'agy-scan-spin' }),
                    h('span', null, scanState.slow ? t('scanSlow') : t('loading'))))
                : pickerError !== ''
                  ? h('div', { className: 'agy-err', style: { margin: '10px 10px 0' } },
                    h('div', { className: 'agy-err-body' }, fill(t('errorList'), { error: pickerError })))
                  : runningRows.length === 0 && visibleGroups.length === 0 && hiddenRows.length === 0
                    ? h('div', { className: 'agy-note', style: { padding: '10px 14px' } }, t('noMatch'))
                    : [
                      runningRows.length > 0
                        ? h('div', { key: 'rg' },
                          h('div', { className: 'agy-group' },
                            h('span', { className: 'agy-dot' }),
                            h('span', { className: 'agy-group-name' }, t('running')),
                            h('span', { className: 'agy-group-count' }, String(runningRows.length)),
                          ),
                          runningRows.map((row) => h(SessionRow, {
                            key: `run-${row.sessionId}`,
                            row: {
                              sessionId: row.sessionId,
                              title: row.title,
                              workspace: row.workspace,
                              steps: row.steps ?? 0,
                              updatedAt: row.updatedAt || '',
                              createdAt: row.createdAt || '',
                              usage: row.usage || null,
                              running: true,
                            },
                            current: row.sessionId === sessionId,
                            t,
                            onPick: chooseSession,
                            onHide: hideSession,
                            onShow: showSession,
                            onCopyTranscript: copySessionTranscript,
                            onCopyId: copySessionId,
                          })),
                        )
                        : null,
                      visibleGroups.map((group) => {
                        const key = group.workspace ?? ''
                        const closed = collapsedSet.has(key)
                        const groupCwd = group.cwd
                          || workspaces.find((ws) => ws.name === key)?.cwd
                          || ''
                        /*
                         * No permission control on the group header: the policy
                         * is per conversation, so it lives in the composer. A
                         * folder-wide switch here silently changed every thread
                         * in the folder.
                         */
                        return h('div', { key: `g-${key || '_'}` },
                          h('div', { className: 'agy-group-row' },
                            h('button', {
                              type: 'button',
                              className: 'agy-group agy-group-btn',
                              'aria-expanded': !closed,
                              onClick: () => toggleGroup(key),
                            },
                              h('span', { className: closed ? 'agy-group-caret' : 'agy-group-caret open' }, '▸'),
                              h(IconFolder),
                              h('span', { className: 'agy-group-name' },
                                key === '' ? t('otherWorkspace') : key),
                              group.running > 0
                                ? h('span', { className: 'agy-group-live' }, h('span', { className: 'agy-dot' }))
                                : null,
                              h('span', { className: 'agy-group-count' }, String(group.sessions.length)),
                            ),
                            groupCwd !== ''
                              ? h('button', {
                                type: 'button',
                                className: 'agy-group-new',
                                title: fill(t('newInWorkspace'), { workspace: key || workspaceNameOf(groupCwd) }),
                                'aria-label': fill(t('newInWorkspace'), { workspace: key || workspaceNameOf(groupCwd) }),
                                onClick: () => void chooseSession(undefined, groupCwd),
                              }, h(IconPlus))
                              : null,
                          ),
                          closed
                            ? null
                            : h('div', { className: 'agy-group-rows' },
                              group.sessions.map((row) => h(SessionRow, {
                                key: row.sessionId,
                                row,
                                current: row.sessionId === sessionId,
                                t,
                                onPick: chooseSession,
                                onHide: hideSession,
                                onShow: showSession,
                                onCopyTranscript: copySessionTranscript,
                                onCopyId: copySessionId,
                              }))),
                        )
                      }),
                      hiddenRows.length > 0
                        ? h('div', { key: 'hidden' },
                          h('button', {
                            type: 'button',
                            className: 'agy-group agy-group-btn',
                            'aria-expanded': hiddenOpen,
                            onClick: () => setHiddenOpen((value) => !value),
                          },
                            h('span', { className: hiddenOpen ? 'agy-group-caret open' : 'agy-group-caret' }, '▸'),
                            h('span', { className: 'agy-group-name' }, t('hiddenSessions')),
                            h('span', { className: 'agy-group-count' }, String(hiddenRows.length)),
                          ),
                          hiddenOpen
                            ? h('div', null,
                              h('div', { className: 'agy-hidden-hint' }, t('hiddenHint')),
                              hiddenRows.map((row) => h(SessionRow, {
                                key: `h-${row.sessionId}`,
                                row: { ...row, hidden: true },
                                current: row.sessionId === sessionId,
                                t,
                                onPick: chooseSession,
                                onHide: hideSession,
                                onShow: showSession,
                                onCopyTranscript: copySessionTranscript,
                                onCopyId: copySessionId,
                              })),
                              h('button', {
                                type: 'button',
                                className: 'agy-restore-all',
                                onClick: () => void setPreference('show-all', ''),
                              }, t('restoreAll')),
                            )
                            : null,
                        )
                        : null,
                    ],
            ),
            h('div', { className: 'agy-drawer-foot' },
              h('button', {
                type: 'button',
                className: 'agy-new-btn',
                onClick: () => void chooseSession(undefined, currentSessionCwd() || undefined),
              }, h(IconPlus), t('newConversation')),
            ),
          ),
        ]
        : null

      /* --- transcript --- */
      const rendered = []
      let group = null
      const flushTools = () => {
        if (group === null) return
        const list = group
        group = null
        rendered.push(h('div', { key: `tg-${rendered.length}`, style: { display: 'flex', flexDirection: 'column', gap: 4 } },
          list.map((item, index) => h(ToolStrip, { key: `${item.id ?? index}`, item, t }))))
      }

      for (let index = 0; index < items.length; index += 1) {
        const item = items[index]
        if (item.role === 'tool') {
          group ??= []
          group.push(item)
          continue
        }
        flushTools()
        if (item.role === 'thought') {
          rendered.push(h(ThoughtStrip, { key: `t${index}`, item, t }))
          continue
        }
        if (item.role === 'user') {
          rendered.push(h('div', { key: `u${index}`, className: 'agy-you-wrap' },
            h('div', { className: 'agy-you-col' },
              h('div', { className: item.queued ? 'agy-you queued' : 'agy-you' }, item.text,
                item.queued ? h('span', { className: 'agy-you-queued' }, t('queued')) : null),
              h('div', { className: 'agy-you-actions' },
                h(CopyButton, { text: item.text, t })),
            )))
          continue
        }
        if (item.role === 'note') {
          rendered.push(h('div', { key: `n${index}`, className: 'agy-note' }, item.text))
          continue
        }
        if (item.role === 'error') {
          rendered.push(h(ErrorRow, { key: `e${index}`, item }))
          continue
        }
        if (item.role === 'permission') {
          rendered.push(h(PermissionCard, { key: `p${index}`, item, onAnswer: answer, t }))
          continue
        }
        rendered.push(h('div', { key: `a${index}`, className: 'agy-agent' },
          h(Markdown, { text: item.text, t }),
          item.at
            ? h('div', { className: 'agy-agent-actions' },
              h(CopyButton, { text: item.text, t }),
              h('span', null, relativeTime(item.at, t)))
            : null,
        ))
      }
      flushTools()

      /* --- empty state: launchpad --- */
      const recentCards = (sessions ?? []).slice(0, 4)
      /*
       * A bound conversation with no rows yet is not empty while its
       * transcript is still arriving, so it gets skeleton rows instead of the
       * launchpad.
       */
      const awaitingHistory = items.length === 0 && !busy && sessionId !== null && historyBusy
      /*
       * A first open can take over a minute while agy walks its store. A
       * shimmering skeleton implies the data is imminent and then reads as a
       * hang; this says what is happening, counts the wait, and offers a way
       * back, so a long load is a load the reader chose to sit through.
       */
      const waitedSeconds = loadingStartedAt > 0 ? Math.round((Date.now() - loadingStartedAt) / 1000) : 0
      const skeleton = awaitingHistory
        ? h('div', { className: 'agy-loading' },
          h('div', { className: 'agy-loading-ring' }),
          h('div', { className: 'agy-loading-title' }, t('loadingTitle')),
          h('div', { className: 'agy-loading-hint' },
            waitedSeconds >= 25 ? t('loadingSlowHint') : t('loadingHint')),
          waitedSeconds > 0
            ? h('div', { className: 'agy-loading-elapsed' },
              fill(t('loadingElapsed'), { seconds: waitedSeconds }))
            : null,
          h('div', { className: 'agy-loading-steps' },
            h('div', { className: 'agy-loading-step done' }, t('loadingStepConnected')),
            h('div', { className: 'agy-loading-step done' }, t('loadingStepReading')),
            h('div', { className: 'agy-loading-step' }, t('loadingStepDone')),
          ),
          h('button', {
            type: 'button',
            className: 'agy-loading-exit',
            onClick: () => void chooseSession(undefined),
          }, t('loadingExit')),
        )
        : null
      /*
       * The "older messages" affordance.
       *
       * Scrolling to the top also loads, but nothing on screen says more exists,
       * so the state is made visible: what is still behind, or the total once
       * everything is loaded.
       */
      const olderAffordance = sessionId !== null && historyWindow.total > 0 && items.length > 0
        ? (historyWindow.hasMore
          ? h('button', {
            type: 'button',
            className: 'agy-older-more',
            onClick: () => void loadOlder(),
          }, fill(t('olderMore'), { count: historyWindow.start }))
          : h('div', { className: 'agy-older-done' },
            fill(t('olderDone'), { count: historyWindow.total })))
        : null

      const launch = items.length === 0 && !busy && !historyBusy && sessionId === null
        ? h('div', { className: 'agy-launch' },
          h('div', { className: 'agy-launch-inner' },
            h('div', { className: 'agy-launch-head' },
              h('div', { className: 'agy-badge' }, h(IconTerminal)),
              h('div', { className: 'agy-launch-title' }, t('introTitle')),
              h('div', { className: 'agy-pills' },
                h('span', { className: 'agy-feature-pill' }, t('pillDirect')),
                h('span', { className: 'agy-feature-pill' }, t('pillApprove')),
              ),
            ),
            recentCards.length > 0
              ? h('div', { className: 'agy-cards' },
                h('div', { className: 'agy-cards-head' },
                  h('div', { className: 'agy-cards-label' }, t('recentConversations')),
                  (sessions ?? []).length > recentCards.length
                    ? h('button', {
                      type: 'button',
                      className: 'agy-cards-more',
                      onClick: () => setDrawerOpen(true),
                    }, `${t('viewAll')} ›`)
                    : null,
                ),
                h('div', { className: 'agy-cards-list' },
                  recentCards.map((row) => h('button', {
                    key: row.sessionId,
                    type: 'button',
                    className: 'agy-card',
                    onClick: () => void chooseSession(row.sessionId),
                  },
                  h('div', { className: 'agy-card-top' },
                    h('span', { className: 'agy-card-title' }, row.title),
                    row.running
                      ? h('span', { className: 'agy-card-live' }, h('span', { className: 'agy-dot' }), t('running'))
                      : h('span', { className: 'agy-card-chev', 'aria-hidden': 'true' }, '›'),
                  ),
                  h('div', { className: 'agy-card-meta' },
                    h('span', null, [
                      row.workspace || t('otherWorkspace'),
                      row.steps > 0 ? fill(t('steps'), { n: row.steps }) : '',
                    ].filter((part) => part !== '').join(' · ')),
                    h('span', null, relativeTime(row.updatedAt, t)),
                  ),
                  )),
                ),
              )
              : null,
          ),
        )
        : null

      const activeDraftCwd = draftCwd || defaultCwd
      const applyCustomWorkspace = () => {
        const next = customWsValue.trim()
        if (next === '') return
        rememberDraftCwd(next)
        setCustomWsValue('')
        setCustomWsOpen(false)
        setWsMenuOpen(false)
        window.requestAnimationFrame(() => { inputRef.current?.focus() })
      }
      /*
       * The workspace pill stays visible inside a conversation too: it reports
       * where the open conversation lives, and picking another folder retargets
       * the NEXT conversation. Hiding it once a conversation was open meant the
       * folder could only be chosen before saying anything.
       */
      const composerCwd = sessionId === null ? activeDraftCwd : (currentSessionCwd() || activeDraftCwd)
      const workspacePicker = !offline && composerCwd !== ''
        ? h('div', { className: 'agy-ws-wrap' },
          h('button', {
            type: 'button',
            className: 'agy-ws-pill',
            title: `${t('chooseWorkspace')} · ${composerCwd}`,
            'aria-label': t('chooseWorkspace'),
            'aria-expanded': wsMenuOpen,
            onClick: () => {
              setWsMenuOpen((open) => !open)
              setCustomWsOpen(false)
            },
          },
            h(IconFolder),
            h('span', { className: 'agy-ws-pill-name' }, workspaceNameOf(composerCwd)),
            h('span', { className: 'agy-ws-pill-caret', 'aria-hidden': 'true' }, '▾'),
          ),
          wsMenuOpen
            ? [
              h('div', {
                key: 'ws-scrim',
                className: 'agy-menu-scrim',
                onClick: () => { setWsMenuOpen(false); setCustomWsOpen(false) },
              }),
              h('div', { key: 'ws-menu', className: 'agy-ws-menu', role: 'menu' },
                h('div', { className: 'agy-ws-head' }, t('workspaceMenuTitle')),
                h('div', { className: 'agy-ws-list' },
                  workspaces.map((ws) => {
                    const selected = ws.cwd.toLowerCase() === activeDraftCwd.toLowerCase()
                    return h('button', {
                      key: ws.cwd,
                      type: 'button',
                      className: selected ? 'agy-ws-item active' : 'agy-ws-item',
                      role: 'menuitemradio',
                      'aria-checked': selected,
                      onClick: () => {
                        rememberDraftCwd(ws.cwd)
                        setWsMenuOpen(false)
                        setCustomWsOpen(false)
                        window.requestAnimationFrame(() => { inputRef.current?.focus() })
                      },
                    },
                      h(IconFolder),
                      h('div', { className: 'agy-ws-item-body' },
                        h('div', { className: 'agy-ws-item-name' }, ws.name),
                        h('div', { className: 'agy-ws-item-path' }, ws.cwd),
                      ),
                      ws.permission === 'auto' || ws.permission === 'deny'
                        ? h('span', { className: `agy-ws-badge ${ws.permission}` },
                          ws.permission === 'auto' ? t('permAuto') : t('permDeny'))
                        : null,
                      selected ? h('span', { className: 'agy-ws-check', 'aria-hidden': 'true' }, '✓') : null,
                    )
                  }),
                ),
                h('div', { className: 'agy-ws-divider' }),
                customWsOpen
                  ? h('div', { className: 'agy-ws-custom' },
                    h('input', {
                      type: 'text',
                      value: customWsValue,
                      placeholder: t('customWorkspacePlaceholder'),
                      autoFocus: true,
                      onChange: (event) => setCustomWsValue(event.target.value),
                      onKeyDown: (event) => {
                        if (event.key === 'Enter') {
                          event.preventDefault()
                          applyCustomWorkspace()
                        }
                      },
                    }),
                    h('button', {
                      type: 'button',
                      disabled: customWsValue.trim() === '',
                      onClick: applyCustomWorkspace,
                    }, t('confirm')),
                  )
                  : h('button', {
                    type: 'button',
                    className: 'agy-menu-item',
                    onClick: () => {
                      setCustomWsValue(activeDraftCwd)
                      setCustomWsOpen(true)
                    },
                  }, t('customWorkspace')),
              ),
            ]
            : null,
        )
        : null

      /*
       * The approval policy belongs to the conversation, so its control lives
       * with the composer that sends into it — beside the workspace pill, in the
       * same quiet pill language. On the launchpad it edits the draft that the
       * next conversation inherits.
       */
      const composerPerm = sessionId === null ? draftPermission : sessionPermission
      const composerPermLabel = composerPerm === 'auto'
        ? t('permAuto')
        : (composerPerm === 'deny' ? t('permDeny') : t('permAsk'))
      const permOpen = permMenuFor === 'composer'
      const permissionPicker = offline
        ? null
        : h('div', { className: 'agy-ws-wrap' },
          h('button', {
            type: 'button',
            className: composerPerm === 'ask' ? 'agy-ws-pill' : `agy-ws-pill ${composerPerm}`,
            title: sessionId === null
              ? `${t('sessionPerm')}：${composerPermLabel}`
              : `${t('sessionPerm')}：${composerPermLabel}`,
            'aria-label': `${t('sessionPerm')}：${composerPermLabel}`,
            'aria-expanded': permOpen,
            onClick: () => setPermMenuFor((curr) => (curr === 'composer' ? null : 'composer')),
          },
            h(IconShield),
            h('span', { className: 'agy-ws-pill-name' }, composerPermLabel),
          ),
          permOpen
            ? [
              h('div', {
                key: 'perm-scrim',
                className: 'agy-menu-scrim',
                onClick: () => setPermMenuFor(null),
              }),
              h('div', { key: 'perm-menu', className: 'agy-perm-menu', role: 'menu' },
                h('div', { className: 'agy-perm-menu-head' },
                  sessionId === null ? t('permForNext') : t('sessionPerm')),
                [
                  { id: 'ask', name: t('permAsk'), desc: t('permAskDesc') },
                  { id: 'auto', name: t('permAuto'), desc: t('permAutoDesc') },
                  { id: 'deny', name: t('permDeny'), desc: t('permDenyDesc') },
                ].map((opt) => h('button', {
                  key: opt.id,
                  type: 'button',
                  className: composerPerm === opt.id ? 'agy-perm-opt active' : 'agy-perm-opt',
                  role: 'menuitemradio',
                  'aria-checked': composerPerm === opt.id,
                  onClick: (event) => {
                    event.stopPropagation()
                    void setSessionPermission(sessionId ?? '', opt.id)
                  },
                },
                  h('div', { className: 'agy-perm-opt-body' },
                    h('div', { className: `agy-perm-opt-name ${opt.id}` }, opt.name),
                    h('div', { className: 'agy-perm-opt-desc' }, opt.desc),
                  ),
                  composerPerm === opt.id ? h('span', { className: 'agy-ws-check' }, '✓') : null,
                )),
              ),
            ]
            : null,
        )

      /*
       * The status text is the only thing that changes with phase; it must not
       * replace the pills. Previously "thinking" swapped out the whole slot,
       * which made the permission control vanish for the entire duration of a
       * turn — exactly when a reader may want to loosen it.
       */
      const statusSlot = offline
        ? h('span', { className: 'agy-input-status off' },
          h('span', { className: 'agy-mini-dot' }), t('reconnecting'))
        : busy
          ? h('span', { className: 'agy-input-status busy' },
            h('span', { className: 'agy-mini-dot' }), t('thinking'))
          : h('span', { className: 'agy-input-status' },
            h('span', { className: 'agy-input-hint' }, t('shortcutHint')))


      return h('div', { className: 'agy-root' },
        h('header', { className: 'agy-head' },
          h('button', {
            type: 'button',
            className: 'agy-icon-btn',
            title: t('sessions'),
            'aria-label': t('sessions'),
            'aria-expanded': drawerOpen,
            onClick: () => setDrawerOpen(true),
          }, h(IconMenu)),
          h('div', { className: 'agy-head-mid' },
            h('span', { className: offline ? 'agy-conn off' : 'agy-conn' }),
            h('button', {
              type: 'button',
              className: sessionId === null ? 'agy-head-title empty' : 'agy-head-title',
              title: headerTitle,
              'aria-label': t('sessions'),
              onClick: () => setDrawerOpen(true),
            }, headerTitle),
          ),
          sessionId !== null
            ? (() => {
              const activeCwd = currentSessionCwd()
              const activeWsName = currentRow?.workspace || workspaceNameOf(activeCwd) || ''
              // The policy belongs to this conversation, not to its folder.
              const activePerm = currentRow?.permission
                || sessionPermission
                || 'ask'
              const permTarget = sessionId
              return h('div', { className: 'agy-meter-wrap' },
                h('button', {
                  type: 'button',
                  className: percent === null ? 'agy-pill-meter idle' : 'agy-pill-meter',
                  title: effectiveUsage !== null
                    ? `${formatTokens(effectiveUsage.used)} / ${formatTokens(effectiveUsage.size)} tok`
                    : t('sessionInfo'),
                  'aria-expanded': meterOpen,
                  onClick: () => setMeterOpen((value) => !value),
                },
                percent !== null ? h(UsageRing, { percent }) : null,
                h('span', null, percent !== null ? `${percent}%` : t('details')),
                ),
                meterOpen
                  ? [
                    h('div', {
                      key: 'scrim',
                      className: 'agy-menu-scrim',
                      onClick: () => setMeterOpen(false),
                    }),
                    h('div', { key: 'panel', className: 'agy-meter-panel' },
                      effectiveUsage !== null
                        ? [
                          h('div', { key: 'u-row', className: 'agy-meter-row' },
                            h('span', { className: 'agy-meter-key' }, t('contextUsage')),
                            h('span', { className: 'agy-meter-val' },
                              `${formatTokens(effectiveUsage.used)} / ${formatTokens(effectiveUsage.size)} tok`),
                          ),
                          h('div', { key: 'u-bar', className: 'agy-meter-bar' },
                            h('div', {
                              className: 'agy-meter-fill',
                              style: { width: `${Math.min(percent ?? 0, 100)}%` },
                            }),
                          ),
                          h('div', { key: 'u-rem', className: 'agy-meter-row' },
                            h('span', { className: 'agy-meter-key' }, t('remaining')),
                            h('span', { className: 'agy-meter-val' },
                              `${formatTokens(Math.max(effectiveUsage.size - effectiveUsage.used, 0))} tok`),
                          ),
                        ]
                        : h('div', { className: 'agy-meter-row' },
                          h('span', { className: 'agy-meter-key' }, t('contextUsage')),
                          h('span', { className: 'agy-meter-val' }, t('noUsageYet')),
                        ),
                      currentRow?.updatedAt
                        ? h('div', { className: 'agy-meter-row' },
                          h('span', { className: 'agy-meter-key' }, t('updatedAt')),
                          h('span', { className: 'agy-meter-val' }, formatDateTime(currentRow.updatedAt)),
                        )
                        : null,
                      currentRow?.createdAt
                        ? h('div', { className: 'agy-meter-row' },
                          h('span', { className: 'agy-meter-key' }, t('createdAt')),
                          h('span', { className: 'agy-meter-val' }, formatDateTime(currentRow.createdAt)),
                        )
                        : null,
                      activeWsName !== ''
                        ? h('div', { className: 'agy-meter-row' },
                          h('span', { className: 'agy-meter-key' }, t('workspace')),
                          h('span', { className: 'agy-meter-val', title: activeCwd || activeWsName }, activeWsName),
                        )
                        : null,
                      /*
                       * The meter panel used to carry a permission segmented
                       * control. The policy is per conversation and now lives in
                       * the composer, so the panel just reports it.
                       */
                      permTarget !== ''
                        ? [
                          h('div', { key: 'p-div', className: 'agy-meter-divider' }),
                          h('div', { key: 'p-lbl', className: 'agy-meter-row' },
                            h('span', { className: 'agy-meter-key' }, t('sessionPerm')),
                            h('span', { className: 'agy-meter-val' }, activePerm === 'auto'
                              ? t('permAuto')
                              : (activePerm === 'deny' ? t('permDeny') : t('permAsk'))),
                          ),
                        ]
                        : null,
                      /*
                       * Notification switches live here because this panel is the
                       * one place that already gathers "how should this behave"
                       * settings, and they apply to the whole panel, not to one
                       * conversation.
                       */
                      h('div', { key: 'n-div', className: 'agy-meter-divider' }),
                      h('div', { key: 'n-head', className: 'agy-meter-row' },
                        h('span', { className: 'agy-meter-key' }, t('notify')),
                        h('button', {
                          type: 'button',
                          className: notifyPrefs.enabled ? 'agy-switch on' : 'agy-switch',
                          role: 'switch',
                          'aria-checked': notifyPrefs.enabled,
                          'aria-label': t('notifyEnable'),
                          onClick: () => { void saveNotify({ enabled: !notifyPrefs.enabled }) },
                        }, h('span', { className: 'agy-switch-knob' })),
                      ),
                      notifyPrefs.enabled
                        ? h('div', { key: 'n-list', className: 'agy-notify-list' }, [
                          h('button', {
                            key: 'n-done',
                            type: 'button',
                            className: notifyPrefs.done ? 'agy-check-row on' : 'agy-check-row',
                            role: 'checkbox',
                            'aria-checked': notifyPrefs.done,
                            onClick: () => { void saveNotify({ done: !notifyPrefs.done }) },
                          },
                            h('span', { className: 'agy-check-box', 'aria-hidden': 'true' }, notifyPrefs.done ? '✓' : ''),
                            h('span', null, t('notifyDoneDesc')),
                          ),
                          h('button', {
                            key: 'n-attn',
                            type: 'button',
                            className: notifyPrefs.attention ? 'agy-check-row on' : 'agy-check-row',
                            role: 'checkbox',
                            'aria-checked': notifyPrefs.attention,
                            onClick: () => { void saveNotify({ attention: !notifyPrefs.attention }) },
                          },
                            h('span', { className: 'agy-check-box', 'aria-hidden': 'true' }, notifyPrefs.attention ? '✓' : ''),
                            h('span', null, t('notifyAttentionDesc')),
                          ),
                        ])
                        : null,
                      h('div', { className: 'agy-meter-actions' },
                        h('button', {
                          type: 'button',
                          className: 'agy-meter-act',
                          disabled: copyingSession,
                          onClick: () => {
                            setMeterOpen(false)
                            void copySessionTranscript(sessionId)
                          },
                        }, copyingSession ? t('copyingSession') : t('copySession')),
                        h('button', {
                          type: 'button',
                          className: 'agy-meter-act',
                          onClick: () => {
                            setMeterOpen(false)
                            void copySessionId(sessionId)
                          },
                        }, 'ID'),
                      ),
                      agent !== null
                        ? [
                          h('div', { key: 'a-div', className: 'agy-meter-divider' }),
                          h('div', { key: 'a-ver', className: 'agy-meter-row' },
                            h('span', { className: 'agy-meter-key' }, t('agentVersion')),
                            h('span', { className: 'agy-meter-val' },
                              `${agent.name} ${agent.version}`.trim()),
                          ),
                          h('div', { key: 'a-img', className: 'agy-meter-row' },
                            h('span', { className: 'agy-meter-key' }, t('imageInput')),
                            h('span', { className: 'agy-meter-val' },
                              agent.image ? t('supported') : t('unsupported')),
                          ),
                        ]
                        : null,
                    ),
                  ]
                  : null,
              )
            })()
            : null,
          sessionId !== null
            ? h('button', {
              type: 'button',
              className: 'agy-icon-btn',
              title: t('newConversation'),
              'aria-label': t('newConversation'),
              onClick: () => void chooseSession(undefined, currentSessionCwd() || undefined),
            }, h(IconPlus))
            : null,
        ),
        banner,
        h('div', { className: 'agy-stream-wrap' },
          h('div', {
            className: atTop ? 'agy-fade agy-fade-top off' : 'agy-fade agy-fade-top',
          }),
          h('div', { className: 'agy-stream', ref: scroller, onScroll: onStreamScroll },
            launch,
            skeleton,
            olderAffordance,
            rendered,
            busy || (historyBusy && !awaitingHistory)
              ? h('div', { className: 'agy-busy' },
                h('span', { className: 'agy-busy-spin' }),
                h('span', null, historyBusy
                  ? t('loading')
                  : phase === 'starting' ? t('starting') : t('thinking')))
              : null,
          ),
          h('div', {
            className: atBottom ? 'agy-fade agy-fade-bottom off' : 'agy-fade agy-fade-bottom',
          }),
          h('button', {
            type: 'button',
            className: atBottom ? 'agy-jump' : 'agy-jump shown',
            title: t('backToBottom'),
            'aria-label': t('backToBottom'),
            onClick: () => {
              const node = scroller.current
              if (node !== null) node.scrollTop = node.scrollHeight
            },
          }, [
            h('span', { key: 'arrow' }, '↓'),
            newOutput && !atBottom
              ? h('span', { key: 'label', className: 'agy-jump-label' }, t('newOutput'))
              : null,
          ]),
        ),
        h('div', { className: 'agy-composer' },
          h('div', { className: 'agy-input-card' },
            h('textarea', {
              ref: inputRef,
              className: 'agy-input',
              rows: 1,
              value: draft,
              placeholder: offline
                ? t('placeholderOffline')
                : (busy ? t('placeholderBusy') : t('placeholder')),
              onChange: (event) => setDraft(event.target.value),
              onKeyDown,
            }),
            h('div', { className: 'agy-input-foot' },
              /*
               * Pills sit directly in the footer, not inside the status span:
               * the status span clips its content, which hid these buttons and
               * cut off their popovers. They are rendered regardless of phase,
               * so a running turn no longer takes the permission control away.
               */
              h('div', { className: 'agy-foot-left' },
                workspacePicker,
                permissionPicker,
                statusSlot,
              ),
              h('button', {
                type: 'button',
                className: busy ? 'agy-send stop' : (draft.trim() === '' ? 'agy-send idle' : 'agy-send ready'),
                title: busy ? t('stop') : t('send'),
                'aria-label': busy ? t('stop') : t('send'),
                disabled: !busy && draft.trim() === '',
                onClick: () => { if (busy) void stopTurn(); else void send() },
              }, [
                h('span', {
                  key: 'send',
                  className: busy ? 'agy-send-glyph hidden' : 'agy-send-glyph shown',
                }, h(IconSend)),
                h('span', {
                  key: 'stop',
                  className: busy ? 'agy-send-glyph shown' : 'agy-send-glyph hidden',
                }, h(IconStop)),
              ]),
            ),
          ),
        ),
        drawer,
        toast !== '' ? h('div', { className: 'agy-toast', role: 'status' }, toast) : null,
      )
    }

    /** Bind the panel to the locale service, falling back to Chinese copy. */
    function bindCopy(ctx) {
      if (ctx.locale !== undefined) {
        try {
          ctx.locale.register(NS, { zh, en })
          const translate = ctx.locale.bind(NS)
          return (key) => translate(key)
        } catch {
          // A Host without this namespace's dictionaries still gets readable copy.
        }
      }
      return (key) => (zh[key] !== undefined ? zh[key] : key)
    }

    return {
      inject: ['slots', 'sidebarRightTabs', 'locale'],
      apply(ctx) {
        const t = bindCopy(ctx)

        /*
         * Record that this generation actually ran.
         *
         * Wrapped twice on purpose: a beacon that throws must not be able to
         * prevent the tab from registering, because a missing entry looks like
         * a broken plugin rather than a broken probe.
         */
        try {
          const beacon = fetch(`${API}/client-hello?build=${encodeURIComponent(CLIENT_BUILD)}`)
          if (beacon !== undefined && typeof beacon.catch === 'function') beacon.catch(() => undefined)
        } catch {
          // Ignored: the probe is diagnostic only.
        }

        const disposeType = ctx.sidebarRightTabs.register({
          id: 'dsh2agy',
          kind: 'dsh2agy',
          multiple: false,
          keepMounted: true,
          title: () => t('guideTitle'),
          guide: [{
            id: 'dsh2agy',
            order: 45,
            title: () => t('guideTitle'),
            description: () => t('guideDescription'),
          }],
        })

        /*
         * An error boundary around the panel body.
         *
         * Without one, any exception while rendering the panel unmounts the tab
         * and the entry disappears from the sidebar with no message. Catching it
         * keeps the entry visible and shows what went wrong instead.
         */
        class PanelBoundary extends React.Component {
          constructor(props) {
            super(props)
            this.state = { error: null }
          }

          static getDerivedStateFromError(error) {
            return { error }
          }

          componentDidCatch(error) {
            console.error('[dsh2agy] panel render failed', error)
          }

          render() {
            if (this.state.error !== null) {
              return h('div', { className: 'agy-root' },
                h('div', { className: 'agy-err', style: { margin: '14px' } },
                  h('div', { className: 'agy-err-body' },
                    h('div', null, t('panelCrashed')),
                    h('div', { className: 'agy-err-hint' },
                      String(this.state.error?.message ?? this.state.error)))))
            }
            return this.props.children
          }
        }

        const disposeBody = ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register({
          name: 'sidebar.right.pane.tab',
          key: 'dsh2agy',
        }, () => h(PanelBoundary, null, h(Panel, { t }))))

        ctx.effect(() => () => {
          for (const dispose of [disposeBody, disposeType]) {
            try {
              dispose()
            } catch {
              // An already-disposed registration needs no second teardown.
            }
          }
        }, 'dsh2agy: panel registrations')
      },
    }
  },
})
