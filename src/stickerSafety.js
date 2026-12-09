/**
 * 表情包内容安全：按文字黑名单过滤标签/描述/关键词/图中文字。
 * 视觉模型会漏判（把"杀杀杀""鸡巴"当成普通梗图），所以文字必须再过一道硬规则。
 */
const BANNED = /(?:色情|裸露|露点|做爱|性交|鸡巴|屌|骚逼|骚货|妓|强奸|迷奸|幼女|强奸|傻逼|操你|妈的|婊|杀杀杀|杀死|砍死|去死|死全家|打死|弄死|揍|掐|滚蛋|滚开|血腥|肢解|自杀|自残|虐杀|变态)/iu

export function unsafeText(text) {
  return BANNED.test(String(text ?? ''))
}

export function isStickerSafe(meta = {}) {
  const text = [meta.tag, meta.desc, ...(Array.isArray(meta.keywords) ? meta.keywords : [meta.keywords]), meta.source, meta.text]
    .filter(Boolean).join(' ')
  return !unsafeText(text)
}
