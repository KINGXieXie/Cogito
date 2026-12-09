/**
 * 低频表情包清理：只动学来的、久未使用、次数不超阈值的图；移入 trash 不直接删。
 * 离线运行：node scripts/test-sticker-cleanup.mjs
 */
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, readFileSync, existsSync, utimesSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { planCleanup, applyCleanup } from '../src/stickerCleanup.js'
import { createStickerUsage } from '../src/stickerUsage.js'

const dir = mkdtempSync(path.join(tmpdir(), 'cogito-cleanup-'))
const stickerDir = path.join(dir, 'stickers')
mkdirSync(stickerDir, { recursive: true })
const old = new Date(Date.now() - 30 * 86400000)
const manifestFile = path.join(stickerDir, 'manifest.json')
const manifest = {
  'a.png': { tag: '撒娇', origin: 'learned', keywords: ['猫'] },
  'b.png': { tag: '开心', origin: 'upload', keywords: ['笑'] },
  'c.png': { tag: '无语', origin: 'learned', keywords: ['汗'] },
}
for (const name of Object.keys(manifest)) {
  const f = path.join(stickerDir, name)
  writeFileSync(f, 'x')
  utimesSync(f, old, old)
}
writeFileSync(manifestFile, JSON.stringify(manifest), 'utf8')
const logger = { info() {}, warn() {} }

try {
  const usage = { 'c.png': { count: 3, lastAt: Date.now() } }
  const names = planCleanup({ dataDir: dir, manifest, usage, minUses: 0, minAgeDays: 14, onlyLearned: true })
  assert.deepEqual(names.sort(), ['a.png'], `只应清理学来的、没被用过的：${JSON.stringify(names)}`)

  const res = applyCleanup({ dataDir: dir, logger, names, manifestFile })
  assert.equal(res.moved, 1)
  assert.ok(existsSync(path.join(dir, 'sticker-trash', 'a.png')), '应移动到 trash')
  const after = JSON.parse(readFileSync(manifestFile, 'utf8'))
  assert.equal(after['a.png'], undefined)
  assert.equal(after['b.png']?.tag, '开心', '手动上传的不动')
  assert.equal(after['c.png']?.tag, '无语', '用过的也不动')

  // 使用统计：note 后计数递增
  const u = createStickerUsage({ file: path.join(dir, 'usage.json'), logger })
  u.note('x.png', '撒娇')
  u.note('x.png', '撒娇')
  assert.equal(u.stats()['x.png'].count, 2)
  assert.equal(u.stats()['x.png'].tag, '撒娇')

  console.log('test-sticker-cleanup passed')
} finally {
  rmSync(dir, { recursive: true, force: true })
}
