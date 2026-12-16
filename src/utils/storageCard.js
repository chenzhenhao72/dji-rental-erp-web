const adminRole = roles => (Array.isArray(roles) ? roles : []).some(role => {
  const value = String(role || '').trim()
  return value === '管理员' || value.toLowerCase() === 'admin'
})

/** Match the server boundary: a role and the explicit finance permission are both required. */
export function isStorageCardAdmin(userInfo, permissions) {
  return hasStorageCardAdminPermission(userInfo, permissions, 'storage-card:finance')
}

export function hasStorageCardAdminPermission(userInfo, permissions, permission) {
  return adminRole(userInfo?.roleNames) && (Array.isArray(permissions) ? permissions : []).includes(permission)
}

/** Stale profit is retained by the server for audit, but must not be displayed as current. */
export function currentStorageCardProfit(finance) {
  if (!finance || finance.accountingStatus !== 'CONFIRMED') return null
  if (String(finance.financialBasisVersion ?? '') !== String(finance.confirmedBasisVersion ?? '')) return null
  return finance.profitAmount == null ? null : String(finance.profitAmount)
}

export function formatStorageCardAmount(value) {
  if (value === null || value === undefined || value === '') return '—'
  const number = Number(value)
  return Number.isFinite(number) ? number.toFixed(3) : '—'
}

export function createStorageCardRequestKey() {
  return globalThis.crypto?.randomUUID?.() || `sc-${Date.now()}-${Math.random().toString(16).slice(2)}`
}
