import request from '@/utils/request'

/** 全国省市区字典（xgj_region），需登录 + region:list 权限 */
export function getProvinces(params) {
  return request.get('/api/region/provinces', { params })
}

export function getCities(params) {
  return request.get('/api/region/cities', { params })
}

export function getAreas(params) {
  return request.get('/api/region/areas', { params })
}
