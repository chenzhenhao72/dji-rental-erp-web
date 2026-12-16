import request from '@/utils/request'

export function getLogisticsBillPage(params) {
  return request.get('/api/logistics-bills/page', { params })
}

export function getLogisticsBill(id) {
  return request.get(`/api/logistics-bills/${id}`)
}

export function previewLogisticsBill(file) {
  const data = new FormData()
  data.append('file', file)
  return request.post('/api/logistics-bills/import/preview', data, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 60000
  })
}

export function bindLogisticsBill(id, rentalOrderId) {
  return request.put(`/api/logistics-bills/${id}/bind`, { rentalOrderId })
}

export function applyLogisticsBillBatch(batchId, itemIds) {
  return request.post(`/api/logistics-bills/batches/${batchId}/apply`, { itemIds })
}

export function getLogisticsBillBatches(params) {
  return request.get('/api/logistics-bills/batches', { params })
}

export function getLogisticsBillBatch(batchId) {
  return request.get(`/api/logistics-bills/batches/${batchId}`)
}

export function rollbackLogisticsBillBatch(batchId) {
  return request.post(`/api/logistics-bills/batches/${batchId}/rollback`)
}
