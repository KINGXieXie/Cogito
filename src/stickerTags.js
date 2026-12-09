/**
 * 表情包细分标签：主标签 + 关键词。
 * 之前的 10 个标签太粗，模型不确定时全被塞进"卖萌"；这里扩到 18 个，
 * 并允许一张图带多个标签（tags），匹配时都能命中。
 */
export const STICKER_TAGS = [
  { id: '开心', keywords: ['开心', '笑', '哈哈', '好耶', '庆祝', '撒花', '快乐', '兴奋'] },
  { id: '撒娇', keywords: ['撒娇', '贴贴', '抱', '黏', '求', '蹭', '亲亲', '摸摸', '要抱'] },
  { id: '害羞', keywords: ['害羞', '脸红', '被夸', '不好意思', '捂脸', '羞'] },
  { id: '委屈', keywords: ['委屈', '难过', '哭', '想哭', '伤心', '可怜', '受气'] },
  { id: '生气', keywords: ['生气', '愤怒', '炸毛', '气死', '凶', '威胁', '怒'] },
  { id: '无语', keywords: ['无语', '沉默', '嫌弃', '翻白眼', '白眼', '服了', '汗', '盯'] },
  { id: '困惑', keywords: ['问号', '懵', '疑惑', '没懂', '不懂', '啊', '发呆'] },
  { id: '震惊', keywords: ['震惊', '吓', '吃惊', '卧槽', '震撼', '惊'] },
  { id: '困倦', keywords: ['困', '睡', '打哈欠', '熬夜', '疲惫', '乏'] },
  { id: '馋', keywords: ['吃', '饭', '馋', '饿', '干饭', '零食', '鸡腿'] },
  { id: '安慰', keywords: ['安慰', '抱抱', '摸摸头', '加油', '别哭', '拍拍'] },
  { id: '拒绝', keywords: ['拒绝', '不要', '摆手', '不行', '打住', '不许'] },
  { id: '感谢', keywords: ['谢谢', '感谢', '比心', '爱你', '鞠躬', '多谢'] },
  { id: '调皮', keywords: ['坏笑', '调皮', '整活', '搞事', '嘿嘿', '奸笑', '捉弄'] },
  { id: '尴尬', keywords: ['尴尬', '流汗', '社死', '汗颜', '尬'] },
  { id: '打招呼', keywords: ['你好', '嗨', '早安', '晚安', '再见', '挥手', '拜拜'] },
  { id: '好奇', keywords: ['好奇', '探头', '打量', '看看', '观察', '盯上'] },
  { id: '其他', keywords: [] },
]

export const TAG_IDS = STICKER_TAGS.map((t) => t.id)

export const TAG_KEYWORDS = Object.fromEntries(STICKER_TAGS.map((t) => [t.id, t.keywords]))

/** 旧标签迁移：旧库里的粗标签先映射到新标签 */
export const LEGACY_TAG_MAP = {
  卖萌: '撒娇',
  发呆: '困惑',
  好奇: '好奇',
  拒绝: '拒绝',
  开玩笑: '调皮',
  委屈: '委屈',
  感谢: '感谢',
  吃东西: '馋',
  生气: '生气',
  安慰: '安慰',
  开心: '开心',
}

/** 按文字（关键词/描述/图中文字）猜一个最贴近的标签；猜不出返回空串 */
export function classifyByKeywords(text) {
  const s = String(text ?? '').toLowerCase()
  if (!s) return ''
  let best = ''
  let bestHits = 0
  for (const t of STICKER_TAGS) {
    let hits = 0
    for (const kw of t.keywords) if (s.includes(kw)) hits++
    if (hits > bestHits) { best = t.id; bestHits = hits }
  }
  return best
}
