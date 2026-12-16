import request from '@/utils/request'

// 录入京东物流轨迹（粘贴JSON或 postMessage 回传）
export function importJdTrace(json, orderId, trackingNo) {
  const body = { json, orderId }
  if (trackingNo) body.trackingNo = trackingNo
  return request.post('/api/logistics/jd/import', body)
}
