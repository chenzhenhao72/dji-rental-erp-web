import request from '@/utils/request'

/** 卖家同步模块状态 */
export function getSellerStatus() {
  return request({ url: '/api/xianyu/seller/status', method: 'get' })
}

/** 分页查询本地已同步卖家订单 */
export function getSellerOrders(params) {
  return request({ url: '/api/xianyu/seller/orders', method: 'get', params })
}

/** 直连闲鱼卖家中心拉订单列表（只读） */
export function getSoldOrderList(params) {
  return request({ url: '/api/xianyu/seller/order/list', method: 'get', params })
}

/** 直连闲鱼卖家中心拉订单详情（只读） */
export function getSoldOrderDetail(tid, accountId) {
  return request({ url: '/api/xianyu/seller/order/detail', method: 'get', params: { tid, accountId } })
}

/** 同步指定卖家账号的一笔订单到本地快照，不创建租赁订单。 */
export function syncSoldOrder(accountId, orderId) {
  return request({ url: `/api/xianyu/seller/account/${encodeURIComponent(accountId)}/order/${encodeURIComponent(orderId)}/sync`, method: 'post' })
}

/** 把已同步的卖家订单快照批量转为租赁订单（状态=待确认）。orderIds 与 syncAll 二选一 */
export function syncSellerOrdersToRental(data) {
  return request({ url: '/api/xianyu/seller/order/sync-to-rental', method: 'post', data })
}
