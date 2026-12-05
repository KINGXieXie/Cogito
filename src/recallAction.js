/**
 * "帮你撤回上一条"的权限判定（纯函数，便于测试）。
 * 普通成员只能撤自己发的；撤他人消息需要群主，或"群管理员 + 机器人管理员"。
 */
export function canRecall({ quotedAuthor, requester, senderRole = 'member', botIsGroupAdmin = false, requesterIsBotAdmin = false }) {
  if (!quotedAuthor || !requester) return { ok: false, reason: '没核对到原消息的作者' }
  if (String(quotedAuthor) === String(requester)) return { ok: true }
  if (senderRole === 'owner') return { ok: true }
  if (senderRole === 'admin' && botIsGroupAdmin && requesterIsBotAdmin) return { ok: true }
  return { ok: false, reason: '普通成员只能撤回自己发的消息；撤他人需要群主，或群管理员兼机器人管理员' }
}
