import { existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { stickerDir } from './stickers.js'

/**
 * 低频表情包清理：把"学来的、很久没用过、几乎没被发过"的图移入 trash，不直接删。
 * 手动上传的图默认不动（onlyLearned=true）。
 */
export function planCleanup({ dataDir, manifest, usage = {}, minUses = 0, minAgeDays = 14, onlyLearned = true, now = Date.now() }) {
  const dir = stickerDir(dataDir)
  const cutoff = now - Math.max(0, Number(minAgeDays) || 0) * 86400000
  const names = []
  for (const [name, meta] of Object.entries(manifest || {})) {
    if (onlyLearned && meta?.origin !== 'learned') continue
    const u = usage[name] || {}
    if ((Number(u.count) || 0) > Math.max(0, Number(minUses) || 0)) continue
    let born = Number(meta?.learnedAt) || 0
    if (!born) {
      try { born = statSync(path.join(dir, name)).mtimeMs } catch { born = 0 }
    }
    const last = Math.max(Number(u.lastAt) || 0, born)
    if (last && last > cutoff) continue // 太新，先留着
    names.push(name)
  }
  return names
}

export function applyCleanup({ dataDir, logger, names, manifestFile }) {
  const dir = stickerDir(dataDir)
  const trash = path.join(dataDir, 'sticker-trash')
  mkdirSync(trash, { recursive: true })
  const manifest = JSON.parse(readFileSync(manifestFile, 'utf8'))
  let moved = 0
  for (const name of names) {
    const src = path.join(dir, name)
    if (existsSync(src)) {
      try { renameSync(src, path.join(trash, name)); moved++ } catch { continue }
    }
    if (manifest[name]) delete manifest[name]
  }
  writeFileSync(manifestFile, JSON.stringify(manifest, null, 2) + '\n', 'utf8')
  logger?.info?.(`[表情包清理] 移动到 data/sticker-trash：${moved} 张（${names.slice(0, 8).join('、')}${names.length > 8 ? '…' : ''}）`)
  return { moved, names }
}
