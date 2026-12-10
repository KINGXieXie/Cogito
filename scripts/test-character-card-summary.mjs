/**
 * 人物卡自动总结：从对话记录收集、总结、写回提示词。
 * 离线运行：node scripts/test-character-card-summary.mjs
 */
import assert from 'node:assert/strict'
import { collectCardRecords, summarizeCard } from '../src/characterCardSummary.js'
import { cardHint } from '../src/characterCards.js'

const memory = {
  get(key) {
    return {
      p7: [{ role: 'user', content: '我最近在准备考研', time: 1 }, { role: 'assistant', content: '加油', time: 2 }],
      g100: [
        { role: 'user', content: '【小林】今天拍到一只猫', userId: 7, time: 3 },
        { role: 'user', content: '【别人】无关', userId: 8, time: 4 },
      ],
    }[key] || []
  },
}
const records = collectCardRecords({ memory, userId: 7, groupIds: [100] })
assert.equal(records.length, 2, `应收集私聊 1 条 + 群聊 1 条，实际 ${records.length}`)
assert.ok(records.some((r) => r.content.includes('考研')))
assert.ok(records.some((r) => r.content.includes('猫')))

const fakeLlm = {
  async chat() {
    return JSON.stringify({ name: '小林', summary: '喜欢摄影、在准备考研，说话直接', traits: ['摄影', '考研', '直接'], recent: ['备考压力', '拍猫'] })
  },
}
const auto = await summarizeCard({ llm: fakeLlm, records })
assert.equal(auto.name, '小林')
assert.ok(auto.summary.includes('摄影'))
assert.ok(auto.traits.includes('考研'))

const hint = cardHint({ enabled: true, auto })
assert.ok(hint.includes('小林'))
assert.ok(hint.includes('摄影'))
assert.ok(hint.includes('最近他在意'))
assert.ok(hint.includes('不要念出来'))

console.log('test-character-card-summary passed')
