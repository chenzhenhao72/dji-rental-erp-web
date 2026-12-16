import request from '@/utils/request'

/** 查询店铺全部发货地址（含停用） */
export function listXianguanjiaSenderAddresses(accountId) {
  return request({ url: `/api/xianguanjia/account/${accountId}/sender-address`, method: 'get' })
}

/** 新增发货地址 */
export function createXianguanjiaSenderAddress(accountId, data) {
  return request({ url: `/api/xianguanjia/account/${accountId}/sender-address`, method: 'post', data })
}

/** 编辑发货地址 */
export function updateXianguanjiaSenderAddress(accountId, id, data) {
  return request({ url: `/api/xianguanjia/account/${accountId}/sender-address/${id}`, method: 'put', data })
}

/** 设为该店铺的默认发货地址 */
export function setDefaultXianguanjiaSenderAddress(accountId, id) {
  return request({ url: `/api/xianguanjia/account/${accountId}/sender-address/${id}/default`, method: 'put' })
}

/** 删除发货地址 */
export function deleteXianguanjiaSenderAddress(accountId, id) {
  return request({ url: `/api/xianguanjia/account/${accountId}/sender-address/${id}`, method: 'delete' })
}
