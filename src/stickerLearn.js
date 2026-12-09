import { createHash } from 'node:crypto'
import { readManifest, saveSticker, updateSticker } from './stickerLibrary.js'
import { DEFAULT_TOPIC_KEYWORDS } from './stickers.js'
import { unsafeText } from './stickerSafety.js'
import { TAG_IDS, classifyByKeywords } from './stickerTags.js'

const MAX_BYTES = 2 * 1024 * 1024
const TAGS = TAG_IDS
const json = (raw) => { try { return JSON.parse(/\{[\s\S]*\}/.exec(String(raw || ''))?.[0] || '') } catch { return null } }
const PERSONA_ASK = `只输出JSON：{"isSticker":true/false,"safe":true/false,"fitsPersona":true/false,"text":"图中文字","tag":"标签","keywords":["关键词"],"desc":"一句用法"}。露骨、性暗示、裸露、血腥、暴力、违法、侮辱性内容一律 safe=false。`

/**
 * 群表情包学习：只学指定群，且必须同时满足"是聊天表情包"和"符合她的人设"。
 * 图片只来自群消息；私聊永远不学。
 */
export function createStickerLearner({ config, logger, visionLLM, onebot, dataDir, fetchImpl = fetch, now = () => Date.now() }) {
  let windowStart = now(), used = 0
  const hashes = new Map() // hash -> name（进程内去重）

  function allowed(chatKey) {
    if (!config.stickerLearnEnabled || !visionLLM?.describeImages) return false
    const key = String(chatKey || '')
    if (!key.startsWith('g')) return false // 私聊不学
    return config.stickerLearnGroups?.has(Number(key.slice(1)))
  }

  function extOf(mime) {
    return mime === 'image/png' ? '.png' : mime === 'image/gif' ? '.gif' : mime === 'image/webp' ? '.webp' : '.jpg'
  }

  async function download(image) {
    let url = String(image?.url || '').trim()
    if (!url && image?.file && onebot?.api) {
      try { const res = await onebot.api('get_image', { file: String(image.file) }); url = String(res?.data?.url || res?.url || '') } catch { return null }
    }
    if (!/^https?:\/\//i.test(url)) return null
    const controller = new AbortController(), timer = setTimeout(() => controller.abort(), 15000)
    try {
      const res = await fetchImpl(url, { signal: controller.signal })
      if (!res.ok) return null
      const mime = String(res.headers?.get?.('content-type') || '').split(';')[0].trim().toLowerCase()
      if (!/^image\//.test(mime)) return null
      const buf = Buffer.from(await res.arrayBuffer())
      if (buf.length < 1024 || buf.length > MAX_BYTES) return null
      return { buf, mime, base64: buf.toString('base64'), hash: createHash('sha256').update(buf).digest('hex') }
    } catch { return null } finally { clearTimeout(timer) }
  }

  async function learn({ images, chatKey, senderName, text }) {
    if (!allowed(chatKey) || !images?.length) return null
    if (now() - windowStart >= 3600000) { windowStart = now(); used = 0 }
    if (used >= Math.max(0, config.stickerLearnPerHour || 6)) return null
    const manifest = readManifest(dataDir)
    const persona = String(config.persona || '').slice(0, 1200)
    for (const image of images.slice(0, 2)) {
      if (!allowed(chatKey)) return null
      const loaded = await download(image)
      if (!loaded) continue
      if (hashes.has(loaded.hash)) return null
      // 已有库里同样的图就不再学
      const existing = Object.entries(manifest).find(([, v]) => v?.hash === loaded.hash)
      if (existing) { hashes.set(loaded.hash, existing[0]); return null }
      used++
      const dataUrl = `data:${loaded.mime};base64,${loaded.base64}`
      const part = { type: 'image_url', image_url: { url: dataUrl } }
      try {
        const first = json(await visionLLM.describeImages(
          `${PERSONA_ASK}\n先判断是不是聊天用的表情包（截图、文档、商品、普通照片、纯插画都不算）。`,
          JSON.stringify({ persona, sender: senderName, text: String(text || '').slice(0, 80) }),
          [part], { maxTokens: 400, temperature: 0.2 },
        ))
        if (first?.isSticker !== true || first?.fitsPersona !== true) { logger?.info?.(`[表情包学习] 跳过：${first?.isSticker !== true ? '不是表情包' : '不符合人设'}`); continue }
        const tag = TAGS.includes(String(first.tag)) ? String(first.tag) : (classifyByKeywords([first.text, first.desc, ...(Array.isArray(first.keywords) ? first.keywords : [])].filter(Boolean).join(' ')) || '其他')
        const keywords = (Array.isArray(first.keywords) ? first.keywords : String(first.keywords || '').split(/[,，\s]+/)).map((s) => String(s).trim()).filter(Boolean).slice(0, 12)
        const name = `${tag}_${loaded.hash.slice(0, 8)}${extOf(loaded.mime)}`
        saveSticker({ dataDir, name, data: loaded.base64, tag, logger })
        updateSticker({ dataDir, name, tag, desc: String(first.desc || '').slice(0, 40), keywords, allowStandalone: true, weight: 1, logger, meta: { hash: loaded.hash, origin: 'learned', source: `${chatKey} ${senderName || ''}`.trim() } })
        hashes.set(loaded.hash, name)
        logger?.info?.(`[表情包学习] 收录「${name}」（${tag}）`)
        return { name, tag }
      } catch (err) {
        logger?.warn?.(`[表情包学习] 未收录：${err.message}`)
      }
    }
    return null
  }

  return { learn, allowed }
}
