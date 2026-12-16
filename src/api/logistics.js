import request from '@/utils/request'

// 物流公司管理
export function getLogisticsPage(params) {
  return request.get('/api/logistics-company/page', { params })
}

export function getLogisticsList() {
  return request.get('/api/logistics-company/list')
}

export function getLogistics(id) {
  return request.get(`/api/logistics-company/${id}`)
}

export function addLogistics(data) {
  return request.post('/api/logistics-company', data)
}

export function updateLogistics(data) {
  return request.put('/api/logistics-company', data)
}

export function deleteLogistics(id) {
  return request.delete(`/api/logistics-company/${id}`)
}

export function toggleLogisticsStatus(id, status) {
  return request.put(`/api/logistics-company/status/${id}`, null, { params: { status } })
}

// 物流追踪（顺丰/京东）
export function trackLogistics(trackingNo, phoneLast4 = null, sandbox = false) {
  const params = { sandbox }
  if (phoneLast4) {
    params.phoneLast4 = phoneLast4
  }
  return request.get(`/api/logistics/query/${trackingNo}`, { params })
}

export function queryDeliveryTimeAndPrice(data) {
  return request.post('/api/logistics/delivery-query', data)
}

export function createJdSession(trackingNo) {
  return request.post('/api/logistics/jd/session', { trackingNo })
}

// 京东 Playwright 弹窗内验证（本地/高配服务器可选）
export function startJdPlaywrightSession(trackingNo, orderId = null) {
  const body = { trackingNo }
  if (orderId != null) body.orderId = orderId
  return request.post('/api/logistics/jd/session/start', body, { timeout: 45000 })
}

export function getJdCaptcha(sessionId) {
  return request.get(`/api/logistics/jd/session/${sessionId}/captcha`, { timeout: 65000 })
}

export function refreshJdCaptcha(sessionId) {
  return request.post(`/api/logistics/jd/session/${sessionId}/refresh`, {}, { timeout: 30000 })
}

export function verifyJdCaptcha(sessionId, payload) {
  return request.post(`/api/logistics/jd/session/${sessionId}/verify`, payload, { timeout: 30000 })
}

export function getJdSessionResult(sessionId, orderId = null) {
  const params = {}
  if (orderId != null) params.orderId = orderId
  return request.get(`/api/logistics/jd/session/${sessionId}/result`, { params })
}

export function closeJdSession(sessionId) {
  return request.delete(`/api/logistics/jd/session/${sessionId}`)
}

export function queryJdTrack(trackingNo) {
  return request.get(`/api/logistics/jd/query/${trackingNo}`)
}

export function getJdPlaywrightStatus() {
  return request.get('/api/logistics/jd/playwright/status')
}
