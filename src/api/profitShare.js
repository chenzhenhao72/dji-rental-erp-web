import request from '@/utils/request'

// 分账组
export function getProfitShareGroupList(params) {
  return request.get('/api/profit-share/group/list', { params })
}

export function addProfitShareGroup(data) {
  return request.post('/api/profit-share/group', data)
}

export function updateProfitShareGroup(data) {
  return request.put('/api/profit-share/group', data)
}

export function deleteProfitShareGroup(id) {
  return request.delete(`/api/profit-share/group/${id}`)
}

// 分账成员
export function getProfitShareMemberList(groupId) {
  return request.get(`/api/profit-share/member/list/${groupId}`)
}

export function saveProfitShareMembers(groupId, members) {
  return request.post(`/api/profit-share/member/save/${groupId}`, members)
}

// 分账计算（按月份自动统计）
export function calculateProfitShare(groupId, month) {
  return request.get('/api/profit-share/calculate', { params: { groupId, month } })
}

// 分账结算状态
export function getSettlementStatus(groupId, month) {
  return request.get('/api/profit-share/settlement', { params: { groupId, month } })
}

export function updateSettlementStatus(data) {
  return request.post('/api/profit-share/settlement', data)
}

// 查询有数据的月份列表（带状态）
export function getAvailableMonths(groupId) {
  return request.get('/api/profit-share/available-months', { params: { groupId } })
}
