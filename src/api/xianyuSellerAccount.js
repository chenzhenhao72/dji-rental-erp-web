import request from '@/utils/request'

/** 查询所有闲鱼卖家账号（多账号同步） */
export function listSellerAccounts() {
  return request({ url: '/api/xianyu/seller/account', method: 'get' })
}

export function listSellerSyncHealth() {
  return request({ url: '/api/xianyu/seller/account/sync-health', method: 'get' })
}

/** 新建闲鱼卖家账号 */
export function createSellerAccount(data) {
  return request({ url: '/api/xianyu/seller/account', method: 'post', data })
}

/** 编辑闲鱼卖家账号（运营商户/启用/定时同步/自动转租赁单开关） */
export function updateSellerAccount(id, data) {
  return request({ url: `/api/xianyu/seller/account/${id}`, method: 'put', data })
}

/** 更新账号 Cookie */
export function updateSellerAccountCookie(id, cookie) {
  return request({ url: `/api/xianyu/seller/account/${id}/cookie`, method: 'post', data: { cookie } })
}

/** 删除闲鱼卖家账号 */
export function deleteSellerAccount(id) {
  return request({ url: `/api/xianyu/seller/account/${id}`, method: 'delete' })
}

/** 立即批量同步所有已启用账号 */
export function syncEnabledSellerAccounts() {
  return request({ url: '/api/xianyu/seller/account/sync-enabled', method: 'post' })
}

/** 立即同步指定账号 */
export function syncSellerAccount(id) {
  return request({ url: `/api/xianyu/seller/account/${id}/sync`, method: 'post' })
}

/** 立即检测 Cookie：仅读取当前登录店铺名和头像，不同步订单。 */
export function checkSellerAccountSession(id) {
  return request({ url: `/api/xianyu/seller/account/${id}/check-session`, method: 'post' })
}

/** 查询卖家账号可绑定的运营商户（按运营平台分组）。 */
export function listSellerMerchantOptions(accountId) {
  return request({ url: '/api/xianyu/seller/account/merchant-options', method: 'get', params: accountId ? { accountId } : {} })
}

/** 查询当前有权限范围内已过期卖家 Cookie 账号数量。 */
export function getSellerAccountAlerts() {
  // 侧栏红点是后台刷新，页面初始化时不应因为该附属请求弹出错误。
  return request({ url: '/api/xianyu/seller/account/alerts', method: 'get', skipErrorToast: true })
}
