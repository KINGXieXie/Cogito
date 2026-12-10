import { existsSync, readFileSync } from 'node:fs'

/**
 * 人物卡：按 QQ 号给某个人单独开放对话、加长历史与长期记忆。
 * 文件 data/character-cards.json，示例：
 * { "534106614": { "enabled": true, "name": "小林", "note": "喜欢摄影",
 *   "replyInGroups": [1128218901], "historyLimit": 80, "longMemoryMaxChars": 6000 } }
 */
export function loadCharacterCards(file, logger) {
  try {
    if (!existsSync(file)) return {}
    const raw = JSON.parse(String(readFileSync(file, 'utf8')).replace(/^\\uFEFF/, ''))
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
    const out = {}
    for (const [id, card] of Object.entries(raw)) {
      if (!card || typeof card !== 'object') continue
      out[String(id)] = {
        enabled: card.enabled !== false,
        name: String(card.name || '').slice(0, 30),
        note: String(card.note || '').slice(0, 500),
        replyInGroups: Array.isArray(card.replyInGroups) ? card.replyInGroups.map(Number).filter(Boolean) : [],
        historyLimit: Math.max(4, Math.min(200, Number(card.historyLimit) || 0)),
        longMemoryMaxChars: Math.max(500, Math.min(20000, Number(card.longMemoryMaxChars) || 0)),
        replyCooldownMs: Math.max(0, Number(card.replyCooldownMs) || 45000),
      }
    }
    return out
  } catch (err) {
    logger?.warn?.(`[人物卡] 读取失败：${err.message}`)
    return {}
  }
}

export function cardFor(cards, userId) {
  const card = cards?.[String(userId)]
  return card?.enabled ? card : null
}

export function cardHint(card) {
  if (!card) return ''
  const who = card.name ? `对方是「${card.name}」` : '对方是你的熟人'
  return `\n\n【人物卡（只作背景，不要念出来）】${who}${card.note ? `：${card.note}` : ''}。你和他聊过很多次，记得更久、更细；可以自然地接旧事，但不要编造卡片里没有的内容。`
}
