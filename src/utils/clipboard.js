import { ElMessage } from 'element-plus'

/**
 * 复制文本到剪贴板。
 *
 * <p>navigator.clipboard 只在 HTTPS / localhost 这类安全上下文里可用，
 * 站点走 HTTP 时会直接抛错，所以必须保留 execCommand 这条老路径兜底。</p>
 *
 * @returns {Promise<boolean>} 是否复制成功
 */
export async function copyToClipboard(text, { silent = false } = {}) {
  const value = String(text ?? '')
  if (!value) return false

  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(value)
      if (!silent) ElMessage.success('已复制')
      return true
    } catch {
      // 继续走下面的兜底
    }
  }

  const textarea = document.createElement('textarea')
  textarea.value = value
  // 固定定位 + 透明，避免页面跳动；readOnly 防止移动端弹出键盘
  textarea.style.position = 'fixed'
  textarea.style.top = '0'
  textarea.style.opacity = '0'
  textarea.setAttribute('readonly', 'readonly')
  document.body.appendChild(textarea)
  textarea.select()
  textarea.setSelectionRange(0, value.length)
  let ok = false
  try {
    ok = document.execCommand('copy')
  } catch {
    ok = false
  }
  document.body.removeChild(textarea)

  if (!silent) {
    if (ok) ElMessage.success('已复制')
    else ElMessage.warning('复制失败，请长按或选中后手动复制')
  }
  return ok
}
