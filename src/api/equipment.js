import request from '@/utils/request'

/**
 * 设备管理 API
 */
export function getEquipmentPage(params) {
  return request.get('/api/equipment/page', { params })
}

export function getEquipmentList() {
  return request.get('/api/equipment/list')
}

export function getEquipment(id) {
  return request.get(`/api/equipment/${id}`)
}

export function addEquipment(data) {
  return request.post('/api/equipment', data)
}

export function updateEquipment(data) {
  return request.put('/api/equipment', data)
}

export function deleteEquipment(id) {
  return request.delete(`/api/equipment/${id}`)
}

export function toggleEquipmentStatus(id, status) {
  return request.put(`/api/equipment/status/${id}`, null, { params: { status } })
}

export function sellEquipment(id, salePrice) {
  return request.post(`/api/equipment/${id}/sell`, { salePrice })
}

export function getSoldEquipmentPage(params) {
  return request.get('/api/equipment/sales/page', { params })
}

export function settleEquipmentSale(id, data) {
  return request.put(`/api/equipment/sales/${id}/settle`, data)
}

export function syncEquipmentStatus() {
  return request.post('/api/equipment/sync-status')
}

/**
 * 查询每台设备的可用性（带可用标识，订单表单用）
 */
export function getEquipmentAvailability(params) {
  return request.get('/api/equipment/availability', { params })
}

/** 按分类、租期、物流时效和相邻订单计算算法最优设备。 */
export function getEquipmentRecommendation(data) {
  return request.post('/api/equipment/recommendation', data)
}

/** 设备档期总览矩阵 */
export function getScheduleOverview(params) {
  return request.get('/api/equipment/schedule-overview', { params })
}

/** 空置率与定价建议 */
export function getVacancyInsights(params) {
  return request.get('/api/equipment/vacancy-insights', { params })
}

/** 历史表现（激活日起算占用/闲置率） */
export function getHistoryPerformance(params) {
  return request.get('/api/equipment/history-performance', { params })
}

/**
 * 查询指定设备的订单（用于租赁日程视图）
 * 对应后端 RentalOrderController: GET /api/order/equipment/{equipmentId}
 */
export function getOrdersByEquipment(equipmentId) {
  return request.get(`/api/order/equipment/${equipmentId}`)
}

/** 取设备二维码标识与扫码链接（后端没有则自动补发） */
export function getEquipmentQr(id) {
  return request.get(`/api/equipment/${id}/qr`)
}

/** 二维码图片地址，直接放进 img 的 src；走登录态由浏览器带 Cookie */
export function equipmentQrImageUrl(id, size = 320) {
  return `/api/equipment/${id}/qr.png?size=${size}`
}

/** 员工扫码：设备详情 + 当前订单 + 可执行操作 */
export function scanEquipment(token) {
  return request.get('/api/equipment/scan', { params: { token } })
}

/** 手输 / 扫码枪输入 SN 时，反查该设备的二维码标识 */
export function getEquipmentQrBySn(sn) {
  return request.get('/api/equipment/qr-by-sn', { params: { sn } })
}

/** 客户扫码（免登录）：机型说明、教程、参数 */
export function publicScanEquipment(token) {
  return request.get('/api/public/equipment-scan', { params: { token } })
}

/** 客户凭手机号后 4 位或快递单号查自己的归还时间（免登录） */
export function publicScanRental(token, credential) {
  return request.post('/api/public/equipment-scan/rental', { token, credential })
}
