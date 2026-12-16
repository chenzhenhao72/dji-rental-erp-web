import request from '@/utils/request'

export function getDashboardStats() {
  return request.get('/api/dashboard/stats')
}

export function getRevenueChart() {
  return request.get('/api/dashboard/revenue-chart')
}

export function getRevenueChartByDate(startDate, endDate) {
  return request.get('/api/dashboard/revenue-chart', { params: { startDate, endDate } })
}

export function getRecentOrders(current = 1, size = 5) {
  return request.get('/api/dashboard/recent-orders', { params: { current, size } })
}
