import { pokeMentions } from './pokeTarget.js'

/**
 * 主动戳人：群里被 @ / 私聊说"拍我/戳我/帮我戳@某人"时，真的调用 QQ 拍一拍。
 * 只用规则识别（不额外花模型调用），目标只取真实 @、引用作者或群成员昵称。
 */
export function createPokeActions({ onebot, config, logger, now = Date.now }) {
  const last = new Map()

  async function resolveTarget(evt, text, quotedRaw) {
    const ats = pokeMentions(evt.message ?? evt.raw_message, onebot.selfId)
    if (ats.length > 1) return null
    if (ats.length === 1) return String(ats[0])
    const wantsSelf = /我/u.test(text) && !/(?:他|她|@|这位|那位)/u.test(text)
    if (wantsSelf) return String(evt.user_id)
    if (quotedRaw) {
      const author = String(quotedRaw.user_id ?? quotedRaw.sender?.user_id ?? '')
      if (/^\d{1,15}$/.test(author)) return author
    }
    const name = (text.match(/(?:拍|戳)(?:一拍|一下|戳)?\s*([^\s，。！？!?]{1,12})/u) || [])[1]
    if (!name || /我|他|她|这位|那位/u.test(name)) return null
    try {
      const raw = await onebot.getGroupMemberList(evt.group_id, 8000)
      const members = raw?.data ?? raw
      if (!Array.isArray(members)) return null
      const hit = members.filter((m) => [m.card, m.nickname].some((n) => String(n || '').includes(name)))
      return hit.length === 1 ? String(hit[0].user_id) : null
    } catch { return null }
  }

  async function handle(evt, parsed, { atBot = false, replyToBot = false, quotedRaw = null } = {}) {
    if (!config.pokeActionEnabled) return null
    const text = String(parsed.text || '')
    if (!/拍|戳/u.test(text)) return null
    if (!(atBot || replyToBot || evt.message_type === 'private')) return null
    const target = await resolveTarget(evt, text, quotedRaw)
    if (!target || target === String(onebot.selfId)) return null
    const key = `${evt.group_id || 'p'}:${target}`
    if (now() - (last.get(key) || 0) < (config.pokeActionCooldownMs || 30000)) return { handled: true, text: '' }
    last.set(key, now())
    try {
      if (evt.message_type === 'private') await onebot.pokeFriend(Number(target))
      else await onebot.pokeGroupMember(Number(evt.group_id), Number(target))
    } catch (err) {
      logger?.warn?.(`[戳人] 失败：${err.message}`)
      return { handled: true, text: '这次没戳到，可能被 QQ 限制了，等会儿再试试叭～' }
    }
    logger?.info?.(`[戳人] ${evt.user_id} 让戳 ${target}`)
    return { handled: true, text: target === String(evt.user_id) ? '拍到你啦～' : '帮你戳了一下～' }
  }

  return { handle }
}
