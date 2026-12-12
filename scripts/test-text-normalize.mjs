/**
 * 出站文本清理：半角日文标点/组合音标显示成方块的问题。
 * 离线运行：node scripts/test-text-normalize.mjs
 */
import assert from 'node:assert/strict'
import { normalizeOutgoingText } from '../src/textNormalize.js'

assert.equal(normalizeOutgoingText('好耶 =^･ω･^='), '好耶 =^·ω·^=')
assert.equal(normalizeOutgoingText('星\u0306河\u0306'), '星河')
assert.equal(normalizeOutgoingText('零宽\u200B字符'), '零宽字符')
assert.equal(normalizeOutgoingText('正常一句话，没有怪字符'), '正常一句话，没有怪字符')

console.log('test-text-normalize passed')
