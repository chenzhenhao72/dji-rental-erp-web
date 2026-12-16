import request from '@/utils/request'

/**
 * 设备分类管理 API
 */
export function getCategoryPage(params) {
  return request.get('/api/category/page', { params })
}

export function getCategoryList() {
  return request.get('/api/category/list')
}

export function getCategory(id) {
  return request.get(`/api/category/${id}`)
}

export function addCategory(data) {
  return request.post('/api/category', data)
}

export function updateCategory(data) {
  return request.put('/api/category', data)
}

export function deleteCategory(id) {
  return request.delete(`/api/category/${id}`)
}

export function toggleCategoryStatus(id, status) {
  return request.put(`/api/category/status/${id}`, null, { params: { status } })
}

/** 根据分类与天数计算租赁价格 */
export function calcPrice(categoryId, days) {
  return request.get('/api/category/calc-price', { params: { categoryId, days } })
}
