import { createHash } from 'node:crypto'
import { readManifest, saveSticker, updateSticker } from './stickerLibrary.js'
import { unsafeText } from './stickerSafety.js'
import { TAG_IDS, classifyByKeywords } from './stickerTags.js'

const MAX_BYTES = 2 * 1024 * 1024
const TAGS = TAG_IDS
const json = (raw) => { try { return JSON.parse(/\{[\s\S]*\}/.exec(String(raw || ''))?.[0] || '') } catch { return null } }

const SCREEN_ASK = `你是表情包初筛助手。只输出JSON：{"isSticker":true/false,"safe":true/false,"text":"图中文字","reason":"一句话"}。
isSticker：必须是适合聊天里表达情绪/反应/玩梗的表情包；截图、文档、商品、二维码、广告、普通照片、纯插画都不算。
safe：露骨、性暗示、裸露、血腥、暴力、违法、侮辱、恐怖、令人不适一律 false。`

const PERSONA_ASK = (persona) => `你是角色表情包审核员。角色设定：${persona}
只输出JSON：{"fitsPersona":true/false,"confidence":0到1,"tag":"主标签","tags":["次标签"],"keywords":["关键词3到6个"],"desc":"一句用法","reason":"一句话"}。
只收符合这个角色调性的图：温柔、黏人、有点害羞的二次元少女。下列一律 fitsPersona=false：
1) 真人照片、真人梗图；
2) 政治、新闻、宗教、地域攻击；
3) 低俗、性暗示、荤段子、抽烟喝酒；
4) 血腥、暴力、恐怖、武器威胁；
5) 辱骂、攻击性、阴阳怪气、嘲讽他人；
6) 广告、二维码、截图、纯文字长图；
7) 过于猥琐、恶心、让人不适。
拿不准就 fitsPersona=false，confidence 给低分。tag 只能从这些里选：${TAGS.filter((t) => t !== '其他').join('、')}；都不合适就写"其他"。`

/**
 * 群表情包学习：只学指定群，且必须同时通过"初筛（是表情包且安全）"和
 * "人设审核（调性符合、置信度达标）"两道独立判断。私聊永远不学。
 */
export function createStickerLearner({ config, logger, visionLLM, onebot, dataDir, fetchImpl = fetch, now = () => Date.now() }) {
  let windowStart = now(), used = 0
  const hashes = new Map()

  function allowed(chatKey) {
    if (!config.stickerLearnEnabled || !visionLLM?.describeImages) return false
    const key = String(chatKey || '')
    if (!key.startsWith('g')) return false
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
    const minConfidence = Math.max(0.5, Math.min(1, Number(config.stickerLearnMinConfidence) || 0.75))
    for (const image of images.slice(0, 2)) {
      if (!allowed(chatKey)) return null
      const loaded = await download(image)
      if (!loaded) continue
      if (hashes.has(loaded.hash)) return null
      const existing = Object.entries(manifest).find(([, v]) => v?.hash === loaded.hash)
      if (existing) { hashes.set(loaded.hash, existing[0]); return null }
      used++
      const part = { type: 'image_url', image_url: { url: `data:${loaded.mime};base64,${loaded.base64}` } }
      try {
        // 第一道：是不是表情包、安不安全（不通过直接拒绝）
        const screen = json(await visionLLM.describeImages(SCREEN_ASK, '', [part], { maxTokens: 300, temperature: 0.1 }))
        if (screen?.isSticker !== true || screen?.safe !== true) {
          logger?.info?.(`[表情包学习] 跳过：${screen?.isSticker !== true ? '不是表情包' : '安全审核未通过'}`)
          continue
        }
        // 第二道：是否符合人设（独立判断 + 置信度门槛）
        const fit = json(await visionLLM.describeImages(PERSONA_ASK(persona), JSON.stringify({ text: String(text || '').slice(0, 60) }), [part], { maxTokens: 400, temperature: 0.1 }))
        const confidence = Number(fit?.confidence)
        if (fit?.fitsPersona !== true || !Number.isFinite(confidence) || confidence < minConfidence) {
          logger?.info?.(`[表情包学习] 跳过：不符合人设或置信度不足（${Number.isFinite(confidence) ? confidence : '?'} < ${minConfidence}）`)
          continue
        }
        const judgeText = [screen?.text, fit?.tag, fit?.desc, ...(Array.isArray(fit?.keywords) ? fit.keywords : [])].filter(Boolean).join(' ')
        if (unsafeText(judgeText)) { logger?.info?.('[表情包学习] 跳过：图中文字/标签含不雅内容'); continue }
        const tag = TAGS.includes(String(fit.tag)) ? String(fit.tag) : (classifyByKeywords(judgeText) || '其他')
        const keywords = (Array.isArray(fit.keywords) ? fit.keywords : String(fit.keywords || '').split(/[,，\s]+/)).map((s) => String(s).trim()).filter(Boolean).slice(0, 12)
        const name = `${tag}_${loaded.hash.slice(0, 8)}${extOf(loaded.mime)}`
        saveSticker({ dataDir, name, data: loaded.base64, tag, logger })
        updateSticker({
          dataDir, name, tag, desc: String(fit.desc || '').slice(0, 40), keywords,
          allowStandalone: true, weight: 1, logger,
          meta: { hash: loaded.hash, origin: 'learned', confidence, source: `${chatKey} ${senderName || ''}`.trim() },
        })
        hashes.set(loaded.hash, name)
        logger?.info?.(`[表情包学习] 收录「${name}」（${tag}，置信度 ${confidence}）`)
        return { name, tag }
      } catch (err) {
        logger?.warn?.(`[表情包学习] 未收录：${err.message}`)
      }
    }
    return null
  }

  return { learn, allowed }
}
