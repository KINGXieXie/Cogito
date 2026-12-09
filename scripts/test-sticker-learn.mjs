/**
 * 表情包学习：只学群、两阶段（初筛 + 人设/置信度）、同图去重。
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

function makeVision({ screen = { isSticker: true, safe: true, text: '' }, fit = {} } = {}) {
  return {
    describeImages: async (systemPrompt) => {
      if (String(systemPrompt).includes('初筛')) return JSON.stringify(screen)
      return JSON.stringify(fit)
    },
  }
}
const goodFit = { fitsPersona: true, confidence: 0.95, tag: '撒娇', keywords: ['猫猫', '可爱'], desc: '想撒娇时用' }

try {
  const config = {
    stickerLearnEnabled: true, stickerLearnGroups: new Set([1128218901]), stickerLearnPerHour: 6,
    stickerLearnMinConfidence: 0.8, persona: '温柔、黏人的二次元少女',
  }
  const learner = createStickerLearner({ config, logger, visionLLM: makeVision({ fit: goodFit }), dataDir: dir, fetchImpl })

  // 1) 两阶段都过 → 收录
  const ok = await learner.learn({ images: [{ url: 'https://example.com/a.png' }], chatKey: 'g1128218901', senderName: '甲', text: '可爱' })
  assert.ok(ok?.name, `应收录：${JSON.stringify(ok)}`)
  assert.ok(existsSync(path.join(dir, 'stickers', ok.name)))
  const m = readManifest(dir)
  assert.ok(m[ok.name].keywords.includes('猫猫'))
  assert.ok(Number(m[ok.name].confidence) >= 0.8, '应记录置信度')

  // 2) 同图再学 → 去重
  assert.equal(await learner.learn({ images: [{ url: 'https://example.com/a.png' }], chatKey: 'g1128218901', senderName: '甲', text: '可爱' }), null)

  // 3) 初筛判不安全 → 不学
  const unsafe = createStickerLearner({ config, logger, visionLLM: makeVision({ screen: { isSticker: true, safe: false }, fit: goodFit }), dataDir: dir, fetchImpl })
  assert.equal(await unsafe.learn({ images: [{ url: 'https://example.com/b.png' }], chatKey: 'g1128218901', senderName: '甲', text: 'x' }), null)

  // 3b) 不符合人设 → 不学
  const badFit = createStickerLearner({ config, logger, visionLLM: makeVision({ fit: { fitsPersona: false, confidence: 0.9, tag: '卖萌' } }), dataDir: dir, fetchImpl })
  assert.equal(await badFit.learn({ images: [{ url: 'https://example.com/c.png' }], chatKey: 'g1128218901', senderName: '甲', text: 'x' }), null)

  // 3c) 置信度不足 → 不学
  const low = createStickerLearner({ config, logger, visionLLM: makeVision({ fit: { ...goodFit, confidence: 0.5 } }), dataDir: dir, fetchImpl })
  assert.equal(await low.learn({ images: [{ url: 'https://example.com/d.png' }], chatKey: 'g1128218901', senderName: '甲', text: 'x' }), null)

  // 3d) 文字含不雅 → 不学
  const badText = createStickerLearner({ config, logger, visionLLM: makeVision({ screen: { isSticker: true, safe: true, text: '杀杀杀' }, fit: goodFit }), dataDir: dir, fetchImpl })
  assert.equal(await badText.learn({ images: [{ url: 'https://example.com/e.png' }], chatKey: 'g1128218901', senderName: '甲', text: 'x' }), null)

  // 4) 私聊不学
  assert.equal(await learner.learn({ images: [{ url: 'https://example.com/f.png' }], chatKey: 'p12345', senderName: '甲', text: 'x' }), null)
  // 5) 非指定群不学
  assert.equal(await learner.learn({ images: [{ url: 'https://example.com/g.png' }], chatKey: 'g999', senderName: '甲', text: 'x' }), null)

  console.log('test-sticker-learn passed')
} finally {
  rmSync(dir, { recursive: true, force: true })
}
