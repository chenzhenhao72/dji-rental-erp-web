import request from '@/utils/request'

export function getNiuniuOrders(params) {
  return request.get('/api/niuniu/orders', { params })
}

export function getNiuniuOrderDetail(id) {
  return request.get(`/api/niuniu/orders/${id}/detail`)
}

export function getNiuniuOrderDetailByOrderNo(orderNo, accountId) {
  return request.get(`/api/niuniu/orders/by-no/${orderNo}/detail`, { params: { accountId } })
}

/** 完结（解冻）免押订单。不可逆：牛牛侧完结后不能再发起扣款 */
export function completeNiuniuOrder(id) {
  return request.post(`/api/niuniu/orders/${id}/complete`)
}

/** 按免押号完结，供只知道 niuniuDepositNo 的页面（运营计划等）调用 */
export function completeNiuniuOrderByNo(orderNo, accountId, snapshotId) {
  return request.post(`/api/niuniu/orders/by-no/${orderNo}/complete`, null, { params: { accountId, snapshotId }, skipErrorToast: true })
}

/** 清除账号配置，回到未配置状态（配错或密码失效时的退路） */
export function clearNiuniuConfig() {
  return request.delete('/api/niuniu/config')
}

export function getNiuniuSharedRisk(id) {
  return request.get(`/api/niuniu/orders/${id}/shared-risk`)
}

export function getNiuniuRiskHistory(id) {
  return request.get(`/api/niuniu/orders/${id}/risk-history`)
}

export function getNiuniuStatus() {
  return request.get('/api/niuniu/status')
}

export function getNiuniuConfig() {
  return request.get('/api/niuniu/config')
}

export function testNiuniuConfig(data) {
  return request.post('/api/niuniu/config/test', data)
}

export function saveNiuniuConfig(data) {
  return request.put('/api/niuniu/config', data)
}

// 旧实时接口仅供兼容；控制台使用以下本地快照接口，避免切换账号时等待第三方。
export function getNiuniuDashboard(params) {
  return request.get('/api/niuniu/dashboard', { params })
}

export function getNiuniuDashboardOverview(params) {
  return request.get('/api/niuniu/dashboard/overview', { params })
}

export function getNiuniuDashboardSnapshots(params) {
  return request.get('/api/niuniu/dashboard/snapshots', { params })
}

export function refreshNiuniuDashboardSnapshot(accountId) {
  return request.post('/api/niuniu/dashboard/refresh', null, { params: { accountId } })
}

export function syncNiuniuOrders() {
  return request.post('/api/niuniu/sync')
}

export function createNiuniuQrCode(data) {
  return request.post('/api/niuniu/qrcode', data)
}

export function getNiuniuQrCodeHistory(params) {
  return request.get('/api/niuniu/qrcode/history', { params })
}

export function linkNiuniuOrder(id, rentalOrderId) {
  return request.put(`/api/niuniu/orders/${id}/link`, { rentalOrderId })
}

export function getNiuniuRentalOrderCandidates(id, params) {
  return request.get(`/api/niuniu/orders/${id}/rental-order-candidates`, { params })
}

export function unlinkNiuniuOrder(id) {
  return request.delete(`/api/niuniu/orders/${id}/link`)
}

export const getNiuniuAccounts = () => request.get('/api/niuniu/accounts')
export const getNiuniuSyncHealth = () => request.get('/api/niuniu/accounts/sync-health')
export const getNiuniuMerchantOptions = (editingAccountId) => request.get('/api/niuniu/accounts/merchant-options', { params: { editingAccountId } })
export const createNiuniuAccount = (data) => request.post('/api/niuniu/accounts', data)
export const updateNiuniuAccount = (id, data) => request.put(`/api/niuniu/accounts/${id}`, data)
export const testNiuniuAccount = (data) => request.post('/api/niuniu/accounts/test', data)
export const setNiuniuAccountEnabled = (id, enabled) => request.put(`/api/niuniu/accounts/${id}/enabled`, null, { params: { enabled } })
export const setNiuniuDefaultAccount = (id) => request.put(`/api/niuniu/accounts/${id}/default`)
export const deleteNiuniuAccount = (id) => request.delete(`/api/niuniu/accounts/${id}`)
export const syncNiuniuAccount = (id) => request.post(`/api/niuniu/accounts/${id}/sync`)
