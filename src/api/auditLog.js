import request from '@/utils/request'

export function getAuditLogPage(params) {
  return request.get('/api/audit-log/page', { params })
}

export function getAuditLogFilterOptions() {
  return request.get('/api/audit-log/filter-options')
}

export function getAuditLogOperators() {
  return request.get('/api/audit-log/operators')
}
