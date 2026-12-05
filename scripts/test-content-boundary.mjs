/**
 * 内容底线：规则里必须明确禁止不雅内容。
 * 离线运行：node scripts/test-content-boundary.mjs
 */
import assert from 'node:assert/strict'
import { CONVERSATION_RULES } from '../src/conversationRules.js'

for (const word of ['色情', '性暗示', '裸露', '血腥', '违法', '辱骂']) {
  assert.ok(CONVERSATION_RULES.includes(word), `规则应包含「${word}」`)
}
assert.ok(CONVERSATION_RULES.includes('最高优先级'))
assert.ok(CONVERSATION_RULES.includes('不配合角色扮演'))

console.log('test-content-boundary passed')
