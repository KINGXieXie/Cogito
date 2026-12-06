/**
 * 表情包文字安全过滤。
 * 离线运行：node scripts/test-sticker-safety.mjs
 */
import assert from 'node:assert/strict'
import { unsafeText, isStickerSafe } from '../src/stickerSafety.js'

assert.equal(unsafeText('杀杀杀杀杀杀'), true)
assert.equal(unsafeText('鸡巴碎了'), true)
assert.equal(unsafeText('色情图'), true)
assert.equal(unsafeText('可爱猫猫'), false)
assert.equal(unsafeText('无语、抓狂、表情包'), false)

assert.equal(isStickerSafe({ tag: '卖萌', desc: '抓狂', keywords: ['杀杀杀'] }), false)
assert.equal(isStickerSafe({ tag: '卖萌', desc: '可爱', keywords: ['猫猫', '撒娇'] }), true)
assert.equal(isStickerSafe({ tag: '生气', desc: '谴责', keywords: [] }), true)

console.log('test-sticker-safety passed')
