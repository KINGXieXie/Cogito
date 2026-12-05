/**
 * 主动戳人：规则识别 + 只取真实目标。
 * 离线运行：node scripts/test-poke-actions.mjs
 */
import assert from 'node:assert/strict'
import { createPokeActions } from '../src/pokeActions.js'

function harness() {
  const pokes = []
  const onebot = {
    selfId: '9',
    async pokeGroupMember(groupId, userId) { pokes.push(['group', groupId, userId]); return { ok: true } },
    async pokeFriend(userId) { pokes.push(['private', userId]); return { ok: true } },
    async getGroupMemberList() { return { data: [{ user_id: 5, card: '甲', nickname: '甲甲' }, { user_id: 7, card: '乙', nickname: '乙乙' }] } },
  }
  const actions = createPokeActions({ onebot, config: { pokeActionEnabled: true, pokeActionCooldownMs: 0 }, logger: { warn() {}, info() {} } })
  return { pokes, actions, onebot }
}

try {
  // 1) 群里 @ 机器人说"拍拍我" → 拍申请人
  let h = harness()
  let r = await h.actions.handle({
    message_type: 'group', group_id: 100, user_id: 5, message_id: 1,
    message: [{ type: 'at', data: { qq: '9' } }, { type: 'text', data: { text: '拍拍我' } }],
  }, { text: '拍拍我' }, { atBot: true })
  assert.ok(r?.handled)
  assert.deepEqual(h.pokes, [['group', 100, 5]])

  // 2) 私聊"戳我" → friend_poke
  h = harness()
  r = await h.actions.handle({ message_type: 'private', user_id: 5, message: [{ type: 'text', data: { text: '戳我' } }] }, { text: '戳我' })
  assert.ok(r?.handled)
  assert.deepEqual(h.pokes, [['private', 5]])

  // 3) 拍别人：@ 了乙 → 拍乙
  h = harness()
  r = await h.actions.handle({
    message_type: 'group', group_id: 100, user_id: 5, message_id: 2,
    message: [{ type: 'at', data: { qq: '7' } }, { type: 'text', data: { text: '拍一下' } }],
  }, { text: '拍一下' }, { atBot: true })
  assert.ok(r?.handled)
  assert.deepEqual(h.pokes, [['group', 100, 7]])

  // 4) 没被 @ 的群消息不拍
  h = harness()
  r = await h.actions.handle({ message_type: 'group', group_id: 100, user_id: 5, message: [{ type: 'text', data: { text: '拍我' } }] }, { text: '拍我' }, { atBot: false })
  assert.equal(r, null)
  assert.equal(h.pokes.length, 0)

  // 5) 不在戳人语境（普通聊天）不动作
  h = harness()
  r = await h.actions.handle({ message_type: 'group', group_id: 100, user_id: 5, message: [{ type: 'text', data: { text: '今天好热' } }] }, { text: '今天好热' }, { atBot: true })
  assert.equal(r, null)

  console.log('test-poke-actions passed')
} catch (err) {
  console.error(err)
  process.exit(1)
}
