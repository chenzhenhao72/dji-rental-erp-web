/**
 * 订单/设备状态相关的颜色和文案映射
 * 供 EquipmentList、OrderList、Console 等页面共用
 */

/** 订单状态（用于下拉选择） */
export const ORDER_STATUSES = [
  { value: 'PENDING', label: '待确认', color: '#e6a23c' },
  { value: 'CONFIRMED', label: '已确认', color: '#409eff' },
  { value: 'SHIPPED', label: '已发货', color: '#029688' },
  { value: 'DELIVERED', label: '已送达', color: '#23b064' },
  { value: 'RETURNING', label: '退货中', color: '#f0ad4e' },
  { value: 'COMPLETED', label: '已完成', color: '#67c23a' },
  { value: 'CANCELLED', label: '已取消', color: '#f56c6c' }
]

/** 设备状态 */
export const EQUIPMENT_STATUS = {
  AVAILABLE: { color: '#23b064', text: '可租' },
  RENTED: { color: '#e6a23c', text: '已租' },
  MAINTENANCE: { color: '#909399', text: '维修中' },
  BROKEN: { color: '#f56c6c', text: '报废' },
  DISABLED: { color: '#7c3aed', text: '已禁用' },
  SOLD: { color: '#64748b', text: '已售出' }
}

/** 订单状态 */
export const ORDER_STATUS = {
  PENDING: { color: '#e6a23c', text: '待确认', tagType: 'warning' },
  CONFIRMED: { color: '#409eff', text: '已确认', tagType: 'primary' },
  SHIPPED: { color: '#029688', text: '已发货', tagType: 'success' },
  DELIVERED: { color: '#23b064', text: '已送达', tagType: 'success' },
  RETURNING: { color: '#f0ad4e', text: '退货中', tagType: 'warning' },
  COMPLETED: { color: '#67c23a', text: '已完成', tagType: 'success' },
  CANCELLED: { color: '#f56c6c', text: '已取消', tagType: 'danger' }
}

/** 获取设备状态颜色 */
export function getEquipmentStatusColor(status) {
  return EQUIPMENT_STATUS[status]?.color || '#999'
}

/** 获取设备状态文案 */
export function getEquipmentStatusText(status) {
  return EQUIPMENT_STATUS[status]?.text || status
}

/** 获取订单状态颜色 */
export function getOrderStatusColor(status) {
  return ORDER_STATUS[status]?.color || '#999'
}

/** 获取订单状态文案 */
export function getOrderStatusText(status) {
  return ORDER_STATUS[status]?.text || status
}

/** 获取订单状态 tag 类型 */
export function getOrderStatusTagType(status) {
  return ORDER_STATUS[status]?.tagType || ''
}

/** 共享状态徽标语义，确保卡片、表格和工作台使用同一套颜色。 */
export function getOrderStatusTone(status) {
  const tone = ORDER_STATUS[status]?.tagType
  return ['primary', 'success', 'warning', 'danger'].includes(tone) ? tone : 'neutral'
}

/** 牛牛免押订单状态，与牛牛订单列表保持同一映射。 */
export function getNiuniuStatusMeta(status, orderStatus) {
  if (status == null || status === '') return { label: '状态未同步', type: 'info' }
  if (Number(status) === 1 && Number(orderStatus) === 1) {
    return { label: '待审核', type: 'warning' }
  }
  const map = {
    0: { label: '未生效', type: 'info' },
    1: { label: '进行中', type: 'success' },
    2: { label: '已完结', type: '' }
  }
  return map[Number(status)] || { label: '未知', type: 'info' }
}
