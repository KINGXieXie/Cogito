/**
 * 安静时段统一闸门：自定义指令 / 群内守护 / 拍一拍不能绕过。
 * 离线运行：node scripts/test-quiet-gate.mjs（假模型，不发 QQ）
 */
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { createBot } from '../src/bot.js'
import { MemoryStore } from '../src/memory.js'
import { MessageTimeline } from '../src/messageFreshness.js'

const dir = mkdtempSync(path.join(tmpdir(), 'cogito-quiet-'))
const logger = { info() {}, warn() {}, debug() {}, error() {} }
const group = 200000002, selfId = '200000010', user = 200000011

function harness(quietHours) {
  const time = Math.floor(Date.now() / 1000) * 1000
  const timeline = new MessageTimeline({ now: () => time }); timeline.begin()
  const memory = new MemoryStore({ file: path.join(dir, `m${Math.random()}.json`), limit: 50, logger })
  const sent = []
  const onebot = {
    selfId, messageTimeline: timeline,
    async sendGroup(g, t) { sent.push(t); return { message_id: sent.length } },
    async sendPrivate(u, t) { sent.push(t); return { message_id: sent.length } },
    async getMsg() { return null }, async getForwardMsg() { return { messages: [] } },
    async refreshStatus() { return { connected: true, online: true, qqOnline: true } },
  }
  const config = {
    whitelistGroups: new Set([group]), mutedGroups: new Set(), proactiveRate: 0, proactiveCooldownMs: 0,
    quietHours, quietHoursBlockAll: true, contextRememberAll: true, autoPlusOneEnabled: false,
    replyMaxLines: 2, replyLineMaxChars: 40, humanDelayMinMs: 0, humanDelayMaxMs: 0, lineGapMinMs: 0, lineGapMaxMs: 0,
    emojiKeepRate: 0, replyLengthMatch: true, maxTokens: 100, rateLimitPerHour: 100, rateLimitAtPerHour: 100,
    rateLimitMinGapMs: 0, rateLimitWaitMaxMs: 0, historyLimit: 10, historyLimitDirect: 10, stickerEnabled: false,
    recallEnabled: false, longMemoryEnabled: false, defenseEnabled: false, bookJoinEnabled: false, atEnabled: false,
    typingPerCharMs: 0, typingMaxMs: 100, understandEnabled: false, selfCheckEnabled: false, duplicateGuardEnabled: false,
    toneTiersEnabled: false, pokeEnabled: true, adminUsers: [], dataDir: dir,
  }
  const customCommands = {
    all: () => [],
    match: (text) => (text.trim() === '/测试' ? { name: '测试指令', trigger: '/测试', reply: '正常时的回执' } : null),
  }
  const bot = createBot({
    config, logger, onebot, memory, chatSettings: null, rateLimiter: null, customCommands,
    llm: { async chat() { return '不该走模型' } }, buildSystemPrompt: () => '你是思思', rand: () => 0.5,
  })
  return { bot, sent, timeline, time }
}

async function sendMessage(h, text) {
  const evt = {
    post_type: 'message', message_type: 'group', user_id: user, group_id: group,
    message_id: 900, time: h.time / 1000, sender: { nickname: '群友甲', role: 'member' },
    message: [{ type: 'text', data: { text } }],
  }
  evt.messageContext = h.timeline.receive(evt)
  await h.bot.handleMessage(evt)
}

try {
  // 安静时段：自定义指令不发送
  const quiet = harness('00:00-23:59')
  await sendMessage(quiet, '/测试')
  assert.equal(quiet.sent.length, 0, `安静时段不应发指令回执：${JSON.stringify(quiet.sent)}`)

  // 非安静时段：同一指令应正常回复（证明上面挡住的是"绕过"，不是功能坏了）
  const normal = harness('')
  await sendMessage(normal, '/测试')
  assert.ok(normal.sent.some((t) => t.includes('正常时的回执')), `非安静时段应回复：${JSON.stringify(normal.sent)}`)

  console.log('test-quiet-gate passed')
} finally {
  rmSync(dir, { recursive: true, force: true })
}
