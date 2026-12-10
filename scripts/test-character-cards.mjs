/**
 * 人物卡：加载、启用判断、提示词。
 * 离线运行：node scripts/test-character-cards.mjs
 */
import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { loadCharacterCards, cardFor, cardHint } from '../src/characterCards.js'

const dir = mkdtempSync(path.join(tmpdir(), 'cogito-card-'))
const file = path.join(dir, 'cards.json')
writeFileSync(file, JSON.stringify({
  534106614: { enabled: true, name: '小林', note: '喜欢摄影，最近在准备考研', replyInGroups: [1128218901], historyLimit: 80, longMemoryMaxChars: 6000 },
  999: { enabled: false, name: '停用' },
}), 'utf8')
const logger = { warn() {} }

try {
  const cards = loadCharacterCards(file, logger)
  assert.equal(Object.keys(cards).length, 2)
  assert.equal(cards['534106614'].historyLimit, 80)
  assert.equal(typeof cards['534106614'].replyRate, 'number')
  assert.ok(cards['534106614'].replyMaxPerHour >= 1)

  const card = cardFor(cards, 534106614)
  assert.ok(card, '启用的卡应返回')
  assert.equal(cardFor(cards, 999), null, '停用的卡不生效')
  assert.equal(cardFor(cards, 123), null, '没有卡的人不生效')

  const hint = cardHint(card)
  assert.ok(hint.includes('人物卡'))
  assert.ok(hint.includes('小林'))
  assert.ok(hint.includes('摄影'))
  assert.ok(hint.includes('不要念出来'))

  console.log('test-character-cards passed')
} finally {
  rmSync(dir, { recursive: true, force: true })
}
