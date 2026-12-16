import request from '@/utils/request'

/**
 * 经营分析 API。
 * 统计口径：按租期开始日归属、待确认仅计意向、已完成与进行中预计分开返回。
 */

export function getBiTrend(params) {
  return request.get('/api/bi/trend', { params })
}

export function getBiBreakdown(params) {
  return request.get('/api/bi/breakdown', { params })
}

export function getBiEquipmentRoi(params) {
  return request.get('/api/bi/equipment-roi', { params })
}

export function getBiRentalProfile(params) {
  return request.get('/api/bi/rental-profile', { params })
}

export function getBiCustomer(params) {
  return request.get('/api/bi/customer', { params })
}

export function getBiFilterOptions() {
  return request.get('/api/bi/filter-options')
}

/** 当前累计总览：不接收区间筛选参数。 */
export function getBiOverview() {
  return request.get('/api/bi/overview')
}
