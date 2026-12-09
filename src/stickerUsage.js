import { readFileSync, existsSync } from 'node:fs'
import { writeJsonAtomic } from './stateFile.js'

/** 表情包使用统计：每发一次记一次，供"低频清理"用。 */
export function createStickerUsage({ file, logger, now = Date.now }) {
  let data = {}
  try {
    if (existsSync(file)) {
      const raw = JSON.parse(readFileSync(file, 'utf8'))
      if (raw && typeof raw === 'object' && !Array.isArray(raw)) data = raw
    }
  } catch (err) { logger?.warn?.(`[表情包统计] 读取失败：${err.message}`) }

  function note(name, tag = '') {
    const key = String(name || '')
    if (!key) return
    const prev = data[key] || { count: 0, lastAt: 0 }
    data[key] = { count: (prev.count || 0) + 1, lastAt: now(), tag: tag || prev.tag || '' }
    try { writeJsonAtomic(file, data) } catch (err) { logger?.warn?.(`[表情包统计] 写入失败：${err.message}`) }
  }
  function stats() { return data }
  return { note, stats, file }
}
