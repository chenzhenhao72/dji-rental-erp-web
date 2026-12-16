/**
 * 通用格式化工具
 */

/**
 * 金额格式化（千分位，保留3位小数）
 * @param {number|null|undefined} value
 * @param {number} decimals 保留小数位数，默认 3
 * @returns {string}
 */
export function formatMoney(value, decimals = 3) {
  if (value == null || value === '') return decimals > 0 ? '0.000' : '0'
  return Number(value).toLocaleString('zh-CN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals
  })
}

/**
 * 日期格式化
 * @param {Date|string|number} date
 * @param {string} fmt 如 'YYYY-MM-DD'
 */
export function formatDate(date, fmt = 'YYYY-MM-DD') {
  if (!date) return ''
  const d = new Date(date)
  const o = {
    'Y+': d.getFullYear(),
    'M+': String(d.getMonth() + 1).padStart(2, '0'),
    'D+': String(d.getDate()).padStart(2, '0'),
    'h+': String(d.getHours()).padStart(2, '0'),
    'm+': String(d.getMinutes()).padStart(2, '0'),
    's+': String(d.getSeconds()).padStart(2, '0')
  }
  for (const k in o) {
    fmt = fmt.replace(new RegExp(k, 'g'), o[k])
  }
  return fmt
}

/**
 * 将 Date 对象转为 YYYY-MM-DD 字符串
 */
export function toDateString(date) {
  if (!date) return ''
  const d = new Date(date)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/**
 * 计算两个日期之间的天数（含首尾）
 */
export function daysBetween(start, end) {
  if (!start || !end) return 1
  const s = new Date(start)
  const e = new Date(end)
  const days = Math.ceil((e - s) / (1000 * 60 * 60 * 24)) + 1
  return days > 0 ? days : 1
}
