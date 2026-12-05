/**
 * 撤回权限判定（纯函数）。
 * 离线运行：node scripts/test-recall.mjs
 */
import assert from 'node:assert/strict'
import { canRecall } from '../src/recallAction.js'

assert.equal(canRecall({ quotedAuthor: 5, requester: 5, senderRole: 'member' }).ok, true, '普通成员可撤自己的')
assert.equal(canRecall({ quotedAuthor: 5, requester: 6, senderRole: 'member' }).ok, false, '普通成员不能撤别人的')
assert.equal(canRecall({ quotedAuthor: 5, requester: 9, senderRole: 'owner' }).ok, true, '群主可撤他人')
assert.equal(canRecall({ quotedAuthor: 5, requester: 9, senderRole: 'admin', botIsGroupAdmin: false, requesterIsBotAdmin: true }).ok, false, '机器人不是管理员时不可撤')
assert.equal(canRecall({ quotedAuthor: 5, requester: 9, senderRole: 'admin', botIsGroupAdmin: true, requesterIsBotAdmin: true }).ok, true, '群管理员+机器人管理员可撤')
assert.equal(canRecall({ quotedAuthor: null, requester: 9 }).ok, false)

console.log('test-recall passed')
