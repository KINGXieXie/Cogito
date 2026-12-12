/**
 * 长消息分片不能切开 CQ 码（尤其 base64 图片）。
 * 离线运行：node scripts/test-long-message.mjs
 */
import assert from 'node:assert/strict'
import { splitLongMessage } from '../src/bot.js'

// 1) 普通长文本照常拆分
const normal = '啊'.repeat(4000)
assert.ok(splitLongMessage(normal, 1800).length > 1)
assert.equal(splitLongMessage(normal, 1800).join(''), normal)

// 2) 超长 CQ 图片：整条保留，绝不切成多段字面量
const cq = `[CQ:image,file=base64://${'A'.repeat(5000)}]`
const cqParts = splitLongMessage(cq, 1800)
assert.equal(cqParts.length, 1, `CQ 图片不应被拆分：${cqParts.length} 段`)
assert.equal(cqParts[0], cq)

// 3) CQ 在中间：切点不能落在 CQ 里面
const mixed = '开头文字'.repeat(200) + cq + '结尾文字'.repeat(200)
const parts = splitLongMessage(mixed, 1800)
for (const p of parts) {
  assert.ok(!/\[CQ:[^\]]*$/.test(p), `不能留下未闭合的 CQ 开头：${p.slice(-80)}`)
  assert.ok(!/^[^[]*\]$/.test(p) || p.includes('[CQ:'), '不能出现孤立的 CQ 结尾')
}

console.log('test-long-message passed')
