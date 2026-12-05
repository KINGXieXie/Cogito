/**
 * codexRemote.js —— 让主人用自己的 QQ 私聊远程指挥本机的 codex CLI。
 *
 * 安全边界（缺一不可，改这里之前先读 windows-remote-access 技能）：
 *   1. 只认 config.ownerUserId 的**私聊**；群消息、别人的私聊一律不响应，连提示都不给。
 *   2. 不开放任意 shell：只跑 `codex exec "<任务>"`，工作目录写死。
 *   3. 默认关闭，`codex on` 才启用。
 *   4. 输出截断 + 超时强杀 + 每次调用写日志。
 *
 * 指令：
 *   codex on | off | status
 *   codex <任务描述>
 */
import { spawn, execFileSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync, appendFileSync, mkdirSync } from 'node:fs'
import path from 'node:path'

const CODEX_JS = process.env.CODEX_JS_PATH || 'D:\\Codex\\cli\\node_modules\\@openai\\codex\\bin\\codex.js'
const WORKDIR = process.env.CODEX_REMOTE_DIR || 'D:\\Codex\\work'
const TIMEOUT_MS = Number(process.env.CODEX_REMOTE_TIMEOUT_MS || 10 * 60 * 1000)
const MAX_OUT = Number(process.env.CODEX_REMOTE_MAX_OUT || 1500)
const SANDBOX = process.env.CODEX_REMOTE_SANDBOX || 'workspace-write'

export function createCodexRemote({ file, logFile, logger, ownerId }) {
  let enabled = false
  let running = false

  function load() {
    try {
      if (!existsSync(file)) return
      const d = JSON.parse(readFileSync(file, 'utf8'))
      enabled = !!d.enabled
      logger?.info?.(`[codex] 远程指令状态：${enabled ? '已开启' : '关闭'}`)
    } catch (err) {
      logger?.warn?.(`[codex] 状态读取失败：${err.message}`)
    }
  }

  function save() {
    try {
      mkdirSync(path.dirname(file), { recursive: true })
      writeFileSync(file, JSON.stringify({ enabled, updatedAt: new Date().toISOString() }, null, 1))
    } catch (err) {
      logger?.warn?.(`[codex] 状态写入失败：${err.message}`)
    }
  }

  function note(msg) {
    try {
      mkdirSync(path.dirname(logFile), { recursive: true })
      appendFileSync(logFile, `[${new Date().toISOString()}] ${msg}\n`)
    } catch {}
  }

  function clip(s) {
    const t = String(s || '').trim()
    return t.length <= MAX_OUT ? t : t.slice(0, MAX_OUT) + `\n…（截断，共 ${t.length} 字）`
  }

  /** 官方远程访问要求 ChatGPT 桌面应用在运行；这里负责把它拉起来。 */
  function gptAppState() {
    try {
      const r = execFileSync('powershell', ['-NoProfile', '-Command',
        "(Get-Process -Name ChatGPT -ErrorAction SilentlyContinue | Measure-Object).Count"],
        { encoding: 'utf8', timeout: 30000, windowsHide: true })
      return Number(String(r).trim() || 0)
    } catch {
      return -1
    }
  }

  function ensureGptApp() {
    const before = gptAppState()
    if (before > 0) return { running: true, started: false, count: before }
    try {
      execFileSync('explorer.exe', ['shell:AppsFolder\\OpenAI.Codex_2p2nqsd0c76g0!App'],
        { timeout: 20000, windowsHide: true })
    } catch {}
    for (let i = 0; i < 12; i++) {
      execFileSync('powershell', ['-NoProfile', '-Command', 'Start-Sleep -Milliseconds 1500'],
        { timeout: 10000, windowsHide: true })
      const n = gptAppState()
      if (n > 0) return { running: true, started: true, count: n }
    }
    return { running: false, started: false, count: 0 }
  }

  async function runTask(task, send) {
    running = true
    const started = Date.now()
    note(`RUN cwd=${WORKDIR} sandbox=${SANDBOX} task=${task.slice(0, 300)}`)
    let out = ''
    let err = ''
    let code = null
    try {
      const child = spawn(process.execPath, [CODEX_JS, 'exec', '--skip-git-repo-check', '-s', SANDBOX, task], {
        cwd: WORKDIR,
        windowsHide: true,
        env: process.env,
        stdio: ['ignore', 'pipe', 'pipe'],
      })
      child.stdout?.on('data', (d) => { out += d.toString('utf8') })
      child.stderr?.on('data', (d) => { err += d.toString('utf8') })
      const timer = setTimeout(() => {
        note('TIMEOUT kill')
        try { child.kill('SIGKILL') } catch {}
      }, TIMEOUT_MS)
      code = await new Promise((res) => child.on('close', (c) => res(c)))
      clearTimeout(timer)
    } catch (e) {
      err += String(e?.message || e)
      note(`SPAWN ERROR ${e?.message || e}`)
    } finally {
      running = false
    }
    const ms = Date.now() - started
    note(`DONE code=${code} ms=${ms} out=${out.length} err=${err.length}`)
    const body = (out || '').trim() || (err || '').trim() || '（没有输出）'
    await send(`[codex ${code === 0 ? '完成' : '退出码 ' + code}] ${Math.round(ms / 1000)}s\n${clip(body)}`)
  }

  return {
    load,
    /**
     * 返回 true 表示这条消息已被处理（主链路应停止继续）。
     */
    async handle({ evt, parsed, send }) {
      if (String(evt.message_type) !== 'private') return false
      if (String(evt.user_id) !== String(ownerId)) return false
      const text = String(parsed?.text || '').trim()
      if (!text) return false

      // gpt：把 ChatGPT 桌面应用拉起来（官方远程访问要求它在运行）
      const g = text.match(/^gpt(?:\s+([\s\S]*))?$/i)
      if (g) {
        const sub = (g[1] || '').trim()
        if (/^(status|状态)$/i.test(sub)) {
          const n = gptAppState()
          await send(n > 0 ? `ChatGPT 桌面应用：运行中（${n} 个进程）` : 'ChatGPT 桌面应用：没在运行')
          return true
        }
        const st = ensureGptApp()
        note(`GPT ${st.started ? 'START' : 'ALREADY'} count=${st.count}`)
        if (st.running && st.started) {
          await send('ChatGPT 桌面应用已启动。等它连上网络后，手机 ChatGPT App 里的 Codex（或 Remote）就能看到这台电脑。')
        } else if (st.running) {
          await send(`ChatGPT 桌面应用本来就在跑（${st.count} 个进程）。`)
        } else {
          await send('启动 ChatGPT 桌面应用失败（20 秒内没起来），可能需要你在电脑上手动开一次。')
        }
        return true
      }
      const m = text.match(/^codex(?:\s+([\s\S]*))?$/i)
      if (!m) return false
      const arg = (m[1] || '').trim()

      if (/^on$/i.test(arg)) {
        enabled = true
        save()
        note('ENABLE')
        await send(`远程 codex 已开启。工作目录：${WORKDIR}\n直接发「codex <任务>」。用完发「codex off」。`)
        return true
      }
      if (/^off$/i.test(arg)) {
        enabled = false
        save()
        note('DISABLE')
        await send('远程 codex 已关闭。')
        return true
      }
      if (/^(status|状态)$/i.test(arg) || arg === '') {
        await send(`远程 codex：${enabled ? '已开启' : '关闭'}\n目录：${WORKDIR}\n沙箱：${SANDBOX}\n${running ? '正在跑一个任务' : '空闲'}`)
        return true
      }
      if (!enabled) {
        await send('远程 codex 没开。先发「codex on」。')
        return true
      }
      if (running) {
        await send('上一个任务还在跑，等它结束再发。')
        return true
      }
      await send(`收到，开始跑（最多 ${Math.round(TIMEOUT_MS / 60000)} 分钟，完成会发结果）。`)
      runTask(arg, send).catch((e) => note(`RUN FAIL ${e?.message || e}`))
      return true
    },
  }
}
