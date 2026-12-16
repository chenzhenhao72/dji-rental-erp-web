export const MAX_SEND_COST = 20

/**
 * Parse and validate the shipping cost immediately before shipment.
 * Callers choose the value used when the field is blank so existing
 * zero/default and nullable scan workflows keep their current payload shape.
 */
export const parseSendCost = (rawValue, emptyValue = null) => {
  if (rawValue === '' || rawValue == null) {
    return { valid: true, value: emptyValue }
  }

  const value = Number(rawValue)
  if (!Number.isFinite(value)) {
    return { valid: false, message: '请输入正确的寄件成本' }
  }
  if (value < 0) {
    return { valid: false, message: '寄件成本不能为负数' }
  }
  if (value > MAX_SEND_COST) {
    return { valid: false, message: '寄件成本不能超过20元' }
  }
  return { valid: true, value }
}
