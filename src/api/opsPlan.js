import request from '@/utils/request'

export function getOpsPlan(scope, options = {}) {
  return request.get('/api/ops-plan', { ...options, params: { scope, ...(options.params || {}) } })
}

export function getOpsLogs(params) {
  return request.get('/api/ops-plan/logs', { params })
}

export function getOpsPlanDirectShipContext(id, params = {}) {
  return request.get(`/api/ops-plan/${id}/direct-ship-context`, { params })
}
