// Structured server authority only; never infer recoverability from SQL or arbitrary message text.
export const completionPendingReview = value => {
  const data = value?.details || value?.data?.data || value?.data || value
  if (data?.reasonCode !== 'ORDER_ACTION_PENDING_REVIEW') return null
  const requestId = data.blockedRequestId || data.requestId
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(requestId || '')) return null
  return {
    ...data, requestId,
    orderId: data.recoveryOrderId || data.orderId,
    action: data.recoveryAction || data.action,
    message: value?.data?.msg || data.message || '完单结果待核对，原占用仍保留'
  }
}
export const canRecoverCompletion = store => {
  const info = store?.userInfo || {}
  const admin = (info.roleNames || []).some(name => name === '管理员' || String(name).toLowerCase() === 'admin') ||
    (info.roles || []).some(role => String(role.code).toUpperCase() === 'ADMIN' || role.name === '管理员' || String(role.name).toLowerCase() === 'admin')
  return admin && ['rental-order:update', 'niuniu:detail', 'niuniu:complete'].every(p => store.hasPermission(p))
}
