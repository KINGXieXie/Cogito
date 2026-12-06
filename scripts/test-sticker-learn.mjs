/**
 * 表情包学习：只学群、必须"是表情包 + 符合人设"、同图去重。
 * 离线运行：node scripts/test-sticker-learn.mjs
 */
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, existsSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { createStickerLearner } from '../src/stickerLearn.js'
import { readManifest } from '../src/stickerLibrary.js'

const dir = mkdtempSync(path.join(tmpdir(), 'cogito-learn-'))
const logger = { info() {}, warn() {}, debug() {}, error() {} }
const png = Buffer.alloc(2048)
Buffer.from([0x89, 0x50, 0x4e, 0x47]).copy(png, 0)
const fetchImpl = async () => ({ ok: true, headers: { get: () => 'image/png' }, arrayBuffer: async () => png })

function makeVision(verdict) {
  return { describeImages: async () => JSON.stringify(verdict) }
}

try {
  const config = {
    stickerLearnEnabled: true, stickerLearnGroups: new Set([1128218901]), stickerLearnPerHour: 6,
    persona: '温柔、黏人的二次元少女',
  }
  const learner = createStickerLearner({ config, logger, visionLLM: makeVision({ isSticker: true, fitsPersona: true, tag: '卖萌', keywords: ['猫猫', '可爱'], desc: '想撒娇时用' }), dataDir: dir, fetchImpl })

  // 1) 符合人设 → 收录
  const ok = await learner.learn({ images: [{ url: 'https://example.com/a.png' }], chatKey: 'g1128218901', senderName: '甲', text: '可爱' })
  assert.ok(ok?.name, `应收录：${JSON.stringify(ok)}`)
  assert.ok(existsSync(path.join(dir, 'stickers', ok.name)))
  const m = readManifest(dir)
  assert.ok(m[ok.name].keywords.includes('猫猫'), '关键词应写入 manifest')
  assert.ok(String(m[ok.name].hash || '').length >= 8, '应记录 hash')

  // 2) 同图再学 → 跳过（去重）
  const again = await learner.learn({ images: [{ url: 'https://example.com/a.png' }], chatKey: 'g1128218901', senderName: '甲', text: '可爱' })
  assert.equal(again, null)

  // 3) 不符合人设 → 不学
  const bad = createStickerLearner({ config, logger, visionLLM: makeVision({ isSticker: true, fitsPersona: false, tag: '卖萌' }), dataDir: dir, fetchImpl })
  assert.equal(await bad.learn({ images: [{ url: 'https://example.com/b.png' }], chatKey: 'g1128218901', senderName: '甲', text: 'x' }), null)
  assert.equal(Object.keys(readManifest(dir)).length, 1, '不应新增')

  // 3b) 不安全/不雅图 → 不学\n  const unsafe = createStickerLearner({ config, logger, visionLLM: makeVision({ isSticker: true, safe: false, fitsPersona: true, tag: '卖萌' }), dataDir: dir, fetchImpl })\n  assert.equal(await unsafe.learn({ images: [{ url: 'https://example.com/e.png' }], chatKey: 'g1128218901', senderName: '甲', text: 'x' }), null)\n  assert.equal(Object.keys(readManifest(dir)).length, 1, '不雅图不应入库')\n\n  // 3c) 模型说安全但文字含不雅词 → 仍拒绝\n  const badText = createStickerLearner({ config, logger, visionLLM: makeVision({ isSticker: true, safe: true, fitsPersona: true, tag: '卖萌', keywords: ['杀杀杀'], desc: '抓狂' }), dataDir: dir, fetchImpl })\n  assert.equal(await badText.learn({ images: [{ url: 'https://example.com/f.png' }], chatKey: 'g1128218901', senderName: '甲', text: 'x' }), null)\n\n  // 4) 私聊不学
  assert.equal(await learner.learn({ images: [{ url: 'https://example.com/c.png' }], chatKey: 'p12345', senderName: '甲', text: 'x' }), null)

  // 5) 非指定群不学
  assert.equal(await learner.learn({ images: [{ url: 'https://example.com/d.png' }], chatKey: 'g999', senderName: '甲', text: 'x' }), null)

  console.log('test-sticker-learn passed')
} finally {
  rmSync(dir, { recursive: true, force: true })
}
