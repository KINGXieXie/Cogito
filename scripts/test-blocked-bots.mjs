/**
 * 机器人屏蔽名单。
 * 离线运行：node scripts/test-blocked-bots.mjs
 */
import assert from 'node:assert/strict'
import { isBlockedBotSender } from '../src/bot.js'

const config = {
  blockedBotsEnabled: true,
  blockedBots: new Set([12345]),
  blockedBotNames: ['机器人', 'bot'],
}

// QQ 号命中
assert.equal(isBlockedBotSender({ user_id: 12345, sender: { nickname: '小助手' } }, config), true)
// 昵称含"机器人"/"bot"
assert.equal(isBlockedBotSender({ user_id: 1, sender: { nickname: '摸鱼机器人' } }, config), true)
assert.equal(isBlockedBotSender({ user_id: 2, sender: { card: 'MyBot' } }, config), true)
// 普通群友不误伤
assert.equal(isBlockedBotSender({ user_id: 3, sender: { nickname: '小林', card: '林林' } }, config), false)
// 显式 is_robot 标记
assert.equal(isBlockedBotSender({ user_id: 4, sender: { is_robot: true } }, config), true)
// 总开关关闭
assert.equal(isBlockedBotSender({ user_id: 12345, sender: {} }, { ...config, blockedBotsEnabled: false }), false)
// 名单为空时不误伤
assert.equal(isBlockedBotSender({ user_id: 5, sender: { nickname: '机器人' } }, { blockedBotsEnabled: true, blockedBots: new Set(), blockedBotNames: [] }), false)

console.log('test-blocked-bots passed')
