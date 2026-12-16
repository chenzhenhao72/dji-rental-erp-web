import request from '@/utils/request'

/** 查询所有闲管家店铺（多店铺同步） */
export function listXianguanjiaAccounts() {
  return request({ url: '/api/xianguanjia/account', method: 'get' })
}

export function listXianguanjiaSyncHealth() {
  return request({ url: '/api/xianguanjia/account/sync-health', method: 'get' })
}

/** 新建闲管家店铺 */
export function createXianguanjiaAccount(data) {
  return request({ url: '/api/xianguanjia/account', method: 'post', data })
}

/** 编辑闲管家店铺（运营商户/商家ID/启用/定时同步/自动转租赁单开关） */
export function updateXianguanjiaAccount(id, data) {
  return request({ url: `/api/xianguanjia/account/${id}`, method: 'put', data })
}

/** 更新店铺 AppKey/AppSecret（加密落库，不回显明文） */
export function updateXianguanjiaCredential(id, appKey, appSecret) {
  return request({ url: `/api/xianguanjia/account/${id}/credential`, method: 'post', data: { appKey, appSecret } })
}

/** 删除闲管家店铺 */
export function deleteXianguanjiaAccount(id) {
  return request({ url: `/api/xianguanjia/account/${id}`, method: 'delete' })
}

/** 立即批量同步全部未停用店铺 */
export function syncEnabledXianguanjiaAccounts() {
  return request({ url: '/api/xianguanjia/account/sync-enabled', method: 'post' })
}

/** 立即同步指定店铺 */
export function syncXianguanjiaAccount(id) {
  return request({ url: `/api/xianguanjia/account/${id}/sync`, method: 'post' })
}

/** 查询闲管家店铺可绑定的运营商户（按运营平台分组）。 */
export function listXianguanjiaMerchantOptions(accountId) {
  return request({ url: '/api/xianguanjia/account/merchant-options', method: 'get', params: accountId ? { accountId } : {} })
}
