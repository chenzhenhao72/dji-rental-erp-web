import request from '@/utils/request'

/** 分页查询本地已同步闲管家订单 */
export function listXianguanjiaOrders(params) {
  return request({ url: '/api/xianguanjia/order', method: 'get', params })
}

/** 把闲管家订单快照手动转为租赁订单 */
export function convertXianguanjiaOrder(id) {
  return request({ url: `/api/xianguanjia/order/${id}/convert`, method: 'post' })
}

/** 把闲管家订单快照批量同步为租赁订单（勾选同步 / 全部同步，跟卖家订单模块同一套交互） */
export function syncXianguanjiaOrdersToRental(data) {
  return request({ url: '/api/xianguanjia/order/sync-to-rental', method: 'post', data })
}

/** 去程发货（仓库→买家） */
export function shipXianguanjiaOrder(orderNo, data) {
  return request({ url: `/api/xianguanjia/order/${orderNo}/ship`, method: 'post', data })
}

/** 提醒买家归还（暂不支持，后端会显式返回 UNSUPPORTED） */
export function remindReturnXianguanjiaOrder(orderNo) {
  return request({ url: `/api/xianguanjia/order/${orderNo}/remind-return`, method: 'post' })
}
