/**
 * 表情包细分标签与关键词分类。
 * 离线运行：node scripts/test-sticker-tags.mjs
 */
import assert from 'node:assert/strict'
import { STICKER_TAGS, TAG_IDS, classifyByKeywords, TAG_KEYWORDS } from '../src/stickerTags.js'
import { DEFAULT_TOPIC_KEYWORDS } from '../src/stickers.js'

assert.ok(TAG_IDS.length >= 15, `标签应足够细，当前 ${TAG_IDS.length}`)
for (const id of ['撒娇', '害羞', '困惑', '无语', '震惊', '馋', '困倦']) {
  assert.ok(TAG_IDS.includes(id), `应包含「${id}」`)
}
assert.equal(classifyByKeywords('脸红害羞捂脸'), '害羞')
assert.equal(classifyByKeywords('吃饭干饭鸡腿'), '馋')
assert.equal(classifyByKeywords('问号懵没懂'), '困惑')
assert.equal(classifyByKeywords('想哭委屈'), '委屈')
assert.equal(classifyByKeywords('今天天气不错'), '')
assert.ok(DEFAULT_TOPIC_KEYWORDS['撒娇'].includes('抱'))
assert.ok(TAG_KEYWORDS['开心'].includes('哈哈'))

console.log('test-sticker-tags passed')
