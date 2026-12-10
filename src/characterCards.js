import { existsSync, readFileSync, writeFileSync } from 'node:fs'

/**
 * 人物卡：按 QQ 号给某个人单独开放对话、加长历史与长期记忆。
 * 数据文件 data/character-cards.json；auto 字段由 characterCardSummary 自动总结。
 */
export function loadCharacterCards(file, logger) {
  try {
    if (!existsSync(file)) return {}
    const raw = JSON.parse(String(readFileSync(file, 'utf8')).replace(/^\uFEFF/, ''))
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
    const out = {}
    for (const [id, card] of Object.entries(raw)) {
      if (!card || typeof card !== 'object') continue
      const auto = card.auto && typeof card.auto === 'object' ? {
        name: String(card.auto.name || '').slice(0, 20),
        summary: String(card.auto.summary || '').slice(0, 300),
        traits: Array.isArray(card.auto.traits) ? card.auto.traits.map(String).slice(0, 6) : [],
        recent: Array.isArray(card.auto.recent) ? card.auto.recent.map(String).slice(0, 4) : [],
        updatedAt: Number(card.auto.updatedAt) || 0,
        sample: Number(card.auto.sample) || 0,
      } : null
      out[String(id)] = {
        enabled: card.enabled !== false,
        name: String(card.name || '').slice(0, 30),
        note: String(card.note || '').slice(0, 500),
        replyInGroups: Array.isArray(card.replyInGroups) ? card.replyInGroups.map(Number).filter(Boolean) : [],
        historyLimit: Math.max(4, Math.min(200, Number(card.historyLimit) || 0)),
        longMemoryMaxChars: Math.max(500, Math.min(20000, Number(card.longMemoryMaxChars) || 0)),
        replyCooldownMs: Math.max(60000, Number(card.replyCooldownMs) || 180000),
        replyRate: Math.min(1, Math.max(0, Number.isFinite(Number(card.replyRate)) ? Number(card.replyRate) : 0.3)),
        replyMaxPerHour: Math.max(1, Math.min(60, Number(card.replyMaxPerHour) || 4)),
        auto,
      }
    }
    return out
  } catch (err) {
    logger?.warn?.(`[人物卡] 读取失败：${err.message}`)
    return {}
  }
}

export function saveCharacterCards(file, cards) {
  writeFileSync(file, JSON.stringify(cards, null, 2) + '\n', 'utf8')
}

export function cardFor(cards, userId) {
  const card = cards?.[String(userId)]
  return card?.enabled ? card : null
}

export function cardHint(card) {
  if (!card) return ''
  const auto = card.auto
  const name = card.name || auto?.name || ''
  const who = name ? `对方是「${name}」` : '对方是你的熟人'
  const summary = card.note || auto?.summary || ''
  const traits = auto?.traits?.length ? ` 你记得他：${auto.traits.join('、')}。` : ''
  const recent = auto?.recent?.length ? ` 最近他在意：${auto.recent.join('；')}。` : ''
  return `\n\n【人物卡（只作背景，不要念出来）】${who}${summary ? `：${summary}` : ''}${traits}${recent}你和他聊过很多次，记得更久、更细；可以自然地接旧事，但不要编造卡片里没有的内容。`
}
