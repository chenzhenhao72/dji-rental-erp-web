// Capability is computed by the API using the current authenticated roles.
// Missing/stale capabilities fail closed for completed orders; the API rechecks on write.
export const canEditOrder = row => !!row && !row.legacyHistoryReadOnly && (row.syncReadOnly !== true || row.syncEditAllowed === true) && (row.status !== 'COMPLETED' || row.completedEditAllowed === true)

const transitions = Object.freeze({
  PENDING: ['CONFIRMED', 'SHIPPED', 'CANCELLED'],
  CONFIRMED: ['SHIPPED', 'CANCELLED'],
  SHIPPED: ['DELIVERED', 'CANCELLED'],
  DELIVERED: ['RETURNING', 'CANCELLED'],
  RETURNING: ['COMPLETED', 'CANCELLED'],
  CANCELLED: []
})
export const editableOrderStatuses = row => {
  if (!row?.status) return []
  if (row.status === 'COMPLETED') return canEditOrder(row) ? ['COMPLETED', 'CANCELLED'] : ['COMPLETED']
  return [row.status, ...(transitions[row.status] || [])]
}
export const completedCancellationMessage = '确认取消这笔已完结订单？仅在本系统标记取消，不自动退款、不冲正流水，也不撤销第三方免押。历史金额和关联记录继续保留；其他未保存的编辑不提交。'
