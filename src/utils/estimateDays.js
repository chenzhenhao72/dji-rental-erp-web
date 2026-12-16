/**
 * 物流时效：0 表示当天；只有空值才回落到 1 天。
 * 非整数或负数返回 NaN，交给表单校验提示。
 */
export function normalizeEstimateDays(value) {
  if (value === '' || value === null || value === undefined) return 1
  const days = Number(value)
  return Number.isInteger(days) && days >= 0 ? days : Number.NaN
}
