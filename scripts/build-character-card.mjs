/**
 * 从历史群聊记录回填人物卡：node scripts/build-character-card.mjs <QQ> [--limit=240]
 * 只读 data/daily/*.jsonl，不修改聊天记录；总结结果写回 data/character-cards.json 的 auto。
 */
import fs from 'node:fs'
import path from 'node:path'
import { loadConfig } from '../src/config.js'
import { DeepSeekClient } from '../src/deepseek.js'
import { loadCharacterCards, saveCharacterCards, cardFor } from '../src/characterCards.js'
import { summarizeCard } from '../src/characterCardSummary.js'

const qq = String(process.argv[2] || '').trim()
if (!/^\d{5,15}$/.test(qq)) { console.error('用法：node scripts/build-character-card.mjs <QQ> [--limit=240]'); process.exit(1) }
const limitArg = process.argv.find((a) => a.startsWith('--limit='))
const limit = Math.max(20, Math.min(600, Number(limitArg?.split('=')[1]) || 240))

const config = loadConfig()
const logger = { info: console.log, warn: console.warn, debug() {}, error: console.error }
const cardsFile = path.join(config.dataDir, 'character-cards.json')
const cards = loadCharacterCards(cardsFile, logger)
const card = cardFor(cards, qq)
if (!card) { console.error(`QQ ${qq} 没有启用的人物卡，请先在 character-cards.json 里添加`); process.exit(1) }

// 收集历史消息（只取这个人发的文字）
const records = []
let total = 0
const dailyRoot = path.join(config.dataDir, 'daily')
if (fs.existsSync(dailyRoot)) {
  for (const g of fs.readdirSync(dailyRoot)) {
    const dir = path.join(dailyRoot, g)
    if (!fs.statSync(dir).isDirectory()) continue
    for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.jsonl')).sort()) {
      for (const line of fs.readFileSync(path.join(dir, f), 'utf8').split('\n')) {
        if (!line.trim()) continue
        let r
        try { r = JSON.parse(line) } catch { continue }
        if (String(r.userId || r.user_id || '') !== qq) continue
        const text = String(r.text || '').replace(/\s+/g, ' ').trim()
        if (!text || /^\[(图片|表情|语音|视频|文件|合并聊天记录)\]/.test(text) || text.startsWith('[@')) continue
        total++
        records.push({ at: Number(r.time) * 1000 || 0, content: text.slice(0, 160) })
      }
    }
  }
}
records.sort((a, b) => a.at - b.at)
const sample = records.slice(-limit)
console.log(`QQ ${qq}：历史文字 ${total} 条，取最近 ${sample.length} 条总结`)

const llm = new DeepSeekClient({
  apiKey: config.deepseekApiKey, baseUrl: config.deepseekBaseUrl, model: config.deepseekModel,
  temperature: 0.3, maxTokens: 900, timeoutMs: 90000, maxRetries: 1, maxConcurrency: 1, logger,
})
const auto = await summarizeCard({ llm, records: sample, old: card })
if (!auto) { console.error('总结失败：模型没有返回可用 JSON'); process.exit(1) }
auto.sample = total
auto.source = 'history'
card.auto = auto
cards[qq] = card
saveCharacterCards(cardsFile, cards)
console.log('已写入人物卡：')
console.log(JSON.stringify(auto, null, 2))
