import request from '@/utils/request'

/** 预览单个未发货订单换机；此请求不修改已有订单。 */
export function previewEquipmentDisplacement(data) {
  return request.post('/api/equipment/schedule-optimizations/displacement/preview', data)
}

/** 明确确认后独立移动已有订单；不保存、选中或预留新草稿设备。 */
export function applyEquipmentDisplacement(data) {
  return request.post('/api/equipment/schedule-optimizations/displacement/apply', data)
}
