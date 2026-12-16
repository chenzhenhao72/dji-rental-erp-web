import request from '@/utils/request'

export function getPlatformList() {
  return request.get('/api/platform/list')
}

export function getPlatformTree() {
  return request.get('/api/platform/tree')
}

export function reorderPlatforms(data) {
  return request.put('/api/platform/reorder', data)
}

export function addPlatformMerchant(platformId, data) {
  return request.post(`/api/platform/${platformId}/merchants`, data)
}

export function updatePlatformMerchant(data) {
  return request.put('/api/platform/merchants', data)
}

export function setDefaultPlatformMerchant(id) {
  return request.put(`/api/platform/merchants/${id}/default`)
}

export function deletePlatformMerchant(id) {
  return request.delete(`/api/platform/merchants/${id}`)
}

export function getPlatform(id) {
  return request.get(`/api/platform/${id}`)
}

export function addPlatform(data) {
  return request.post('/api/platform', data)
}

export function updatePlatform(data) {
  return request.put('/api/platform', data)
}

export function deletePlatform(id) {
  return request.delete(`/api/platform/${id}`)
}

export function backfillOrders() {
  return request.post('/api/platform/backfill')
}
