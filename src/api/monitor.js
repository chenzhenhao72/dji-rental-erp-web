import request from '@/utils/request'

export function getMonitorOverview(params) {
  return request.get('/api/monitor/overview', { params })
}

export function getMonitorApis(params) {
  return request.get('/api/monitor/apis', { params })
}

export function getMonitorTasks(params) {
  return request.get('/api/monitor/tasks', { params })
}

export function getMonitorSlowSql(params) {
  return request.get('/api/monitor/slow-sql', { params })
}

export function getMonitorAlerts(params) {
  return request.get('/api/monitor/alerts', { params })
}

export function exportMonitorSnapshot(params) {
  return request.get('/api/monitor/export', { params, responseType: 'blob' })
}
