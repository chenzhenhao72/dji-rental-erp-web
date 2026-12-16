import request from '@/utils/request'

export function getCashFlowPage(params) {
  return request.get('/api/cash-flow/page', { params })
}

export function getCashFlow(id) {
  return request.get(`/api/cash-flow/${id}`)
}

export function addCashFlow(data) {
  return request.post('/api/cash-flow', data)
}

export function updateCashFlow(data) {
  return request.put('/api/cash-flow', data)
}

export function deleteCashFlow(id) {
  return request.delete(`/api/cash-flow/${id}`)
}

export function getCashFlowSummary(params) {
  return request.get('/api/cash-flow/summary', { params })
}
