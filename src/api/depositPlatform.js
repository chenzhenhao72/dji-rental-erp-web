import request from '@/utils/request'

export function getDepositPlatformList() {
  return request.get('/api/deposit-platform/list')
}

export function getDepositPlatformTree() {
  return request.get('/api/deposit-platform/tree')
}

export function reorderDepositPlatforms(data) {
  return request.put('/api/deposit-platform/reorder', data)
}

export function addDepositPlatformMerchant(platformId, data) {
  return request.post(`/api/deposit-platform/${platformId}/merchants`, data)
}

export function updateDepositPlatformMerchant(data) {
  return request.put('/api/deposit-platform/merchants', data)
}

export function setDefaultDepositPlatformMerchant(id) {
  return request.put(`/api/deposit-platform/merchants/${id}/default`)
}

export function deleteDepositPlatformMerchant(id) {
  return request.delete(`/api/deposit-platform/merchants/${id}`)
}

export function getDepositPlatform(id) {
  return request.get(`/api/deposit-platform/${id}`)
}

export function addDepositPlatform(data) {
  return request.post('/api/deposit-platform', data)
}

export function updateDepositPlatform(data) {
  return request.put('/api/deposit-platform', data)
}

export function deleteDepositPlatform(id) {
  return request.delete(`/api/deposit-platform/${id}`)
}

export function backfillDepositOrders() {
  return request.post('/api/deposit-platform/backfill')
}
