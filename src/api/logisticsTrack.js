import request from '@/utils/request'

// 查询物流轨迹（本地记录）
export function getLocalLogisticsTrack(trackingNo) {
  return request.get(`/api/logistics-track/query/${trackingNo}`)
}

// 分页查询物流轨迹
export function listLocalLogisticsTrack(current, size, trackingNo) {
  return request.get('/api/logistics-track/list', { params: { current, size, trackingNo } })
}

// 新增物流轨迹记录
export function addLogisticsTrack(data) {
  return request.post('/api/logistics-track/add', data)
}

// 删除物流轨迹记录
export function deleteLogisticsTrack(id) {
  return request.delete(`/api/logistics-track/delete/${id}`)
}

// 批量检查哪些快递单号已录入过轨迹
export function checkImported(trackingNos) {
  return request.post('/api/logistics-track/check-imported', trackingNos)
}
