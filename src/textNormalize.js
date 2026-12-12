/**
 * 出站文本清理：把容易在 QQ 字体里显示成方块/乱码的字符换成常见字符。
 * 典型来源：颜文字里的半角日文标点 `･`、昵称里的组合音标（U+0300 等）。
 */
export function normalizeOutgoingText(text) {
  return String(text ?? '')
    // 组合音标/变音符（"星̶河̶"这类昵称会带）在部分客户端渲染成方块
    .replace(/[\u0300-\u036F\u20D0-\u20FF\uFE20-\uFE2F]/g, '')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    // 半角日文标点 → 常见中文/间隔号
    .replace(/[･•・]/g, '·')
    .replace(/｡/g, '。')
    .replace(/｢/g, '「')
    .replace(/｣/g, '」')
    .replace(/､/g, '、')
}
