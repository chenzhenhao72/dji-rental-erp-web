import request from '@/utils/request'

/** 配件档案列表，返回总数 / 在租 / 可用 */
export function getAccessoryList(params) {
  return request.get('/api/accessory/list', { params })
}

/**
 * 订单表单用的可选配件。
 * @param {number} categoryId    按所选设备的机型过滤，通用件始终返回
 * @param {number} excludeOrderId 编辑订单时必须传，否则这张单自己已占的数量会被算成别人的
 */
export function getAccessoryOptions(categoryId, excludeOrderId) {
  return request.get('/api/accessory/options', { params: { categoryId, excludeOrderId } })
}

export function getAccessory(id) {
  return request.get(`/api/accessory/${id}`)
}

export function addAccessory(data) {
  return request.post('/api/accessory', data)
}

export function updateAccessory(data) {
  return request.put('/api/accessory', data)
}

export function deleteAccessory(id) {
  return request.delete(`/api/accessory/${id}`)
}
