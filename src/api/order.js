import request from '@/utils/request'

/**
 * 订单管理 API
 */
export function getOrderPage(params) {
  return request.get('/api/order/page', { params })
}

export function getOrderList() {
  return request.get('/api/order/list')
}

export function getOrderCleanupHistoryPage(params) {
  return request.get('/api/order/cleanup-history/page', { params })
}

export function getNiuniuOrderOptions(params) {
  return request.get('/api/order/niuniu-options', { params })
}

export function getOrder(id) {
  return request.get(`/api/order/${id}`)
}

export function addOrder(data) {
  return request.post('/api/order', data)
}

export function updateSyncedOrder(id, data) {
  return request.put(`/api/order/${id}/synced-edit`, data)
}

export function updateOrder(data) {
  return request.put('/api/order', data)
}

export function updateOrderCostBinding(id, data) {
  return request.put(`/api/order/${id}/cost-bindings`, data)
}

export function deleteOrder(id) {
  return request.delete(`/api/order/${id}`)
}

export function updateOrderStatus(id, status, equipmentRecommendation = null) {
  if (equipmentRecommendation == null) {
    return request.put(`/api/order/status/${id}`, null, { params: { status } })
  }
  return request.put(`/api/order/status/${id}`, equipmentRecommendation, { params: { status } })
}

export function sendOrder(id, data) {
  return request.put(`/api/order/send/${id}`, data)
}

/** 查询该订单可选的闲管家快递公司/发货地址（linked=false 表示这单不是闲管家来源，不用管） */
export function getXianguanjiaShipOptions(id) {
  return request.get(`/api/order/${id}/xianguanjia-ship-options`)
}

export function getSfShipmentOptions(id) {
  return request.get(`/api/order/${id}/sf-shipment-options`)
}

export function getSfShipments(id) {
  return request.get(`/api/order/${id}/sf-shipments`)
}

export function getSfWaybillFeeQueries(id) {
  return request.get(`/api/order/${id}/sf-fee-queries`)
}

export function getOrderLogisticsBillItems(id) {
  return request.get(`/api/order/${id}/logistics-bill-items`)
}

export function retrySfWaybillFeeQuery(id) {
  return request.post(`/api/order/${id}/sf-fee-queries/retry`)
}

export function createSfShipment(id, data) {
  return request.post(`/api/order/${id}/sf-shipments`, data)
}

export function cancelSfShipment(id, shipmentId) {
  return request.post(`/api/order/${id}/sf-shipments/${shipmentId}/cancel`)
}

export function saveSfSenderDefault(id, data) {
  return request.put(`/api/order/${id}/sf-sender-default`, data)
}

export function deliverOrder(id) {
  return request.put(`/api/order/deliver/${id}`)
}

/** 自提订单确认客户已领取：服务端同步推进为已送达。 */
export function confirmSelfPickup(id) {
  return request.put(`/api/order/self-pickup/${id}`)
}

export function returnOrder(id, data) {
  return request.put(`/api/order/return/${id}`, data)
}

export function getOrderProfitDetail(id) {
  return request.get(`/api/order/profit-detail/${id}`)
}

export function updateOrderTracking(id, data) {
  return request.put(`/api/order/update-tracking/${id}`, data)
}

export function completeOrder(id, data = {}) {
  return request.put(`/api/order/complete/${id}`, data, {
    skipErrorToast: true,
    params: data?.holderUserId ? { holderUserId: data.holderUserId } : undefined
  })
}

/** 这台设备上本单之后的下一单（直发时展示下一位租客） */
export function getNextRenter(id) {
  return request.get(`/api/order/${id}/next-renter`)
}

/** 直发前读取同一条后端绿色交接排期。 */
export function getOrderDirectShipContext(id, params = {}) {
  return request.get(`/api/order/${id}/direct-ship-context`, { params })
}

/** 租客直发下一单：机器不回仓库，本单不完结、继续等验机 */
export function directShipToNext(id, data) {
  return request.post(`/api/order/${id}/direct-ship`, data)
}

/** 身份证核验免押：牛牛免押走不通时的替代方案，把免押方式切到身份证并直接标记已免押 */
export function waiveDepositByIdCard(id, idCardNo) {
  return request.put(`/api/order/${id}/deposit/id-card`, { idCardNo })
}
