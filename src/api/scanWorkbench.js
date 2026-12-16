import request from '@/utils/request'

export const getScanCapabilities = () => request.get('/api/order/scan/capabilities', { skipErrorToast: true })
export const resolveScan = params => request.get('/api/order/scan/resolve', { params })
export const submitScanAction = (id, payload) => request.post(`/api/order/${id}/scan-actions`, payload, { skipErrorToast: true })
export const getScanActionResult = (id, requestId) => request.get(`/api/order/${id}/scan-actions/${requestId}`)
