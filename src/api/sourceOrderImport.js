import request from '@/utils/request'

/** 预览卖家订单/闲管家来源快照的字段差异；不创建租赁订单。 */
export function previewSourceOrderImport(data) {
  return request({ url: '/api/source-order/import/preview', method: 'post', data })
}

/** 确认预览中的字段选择，创建或关联一张租赁订单。 */
export function confirmSourceOrderImport(data) {
  return request({ url: '/api/source-order/import/confirm', method: 'post', data })
}

/** 查询当前免押商户下可关联的牛牛订单；只返回未占用的本地快照。 */
export function getSourceOrderImportNiuniuOptions(params) {
  return request.get('/api/source-order/import/niuniu-options', { params })
}
