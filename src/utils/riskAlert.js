const ACTIONABLE_STATUSES = new Set(['PENDING', 'CONFIRMED', 'SHIPPED', 'DELIVERED', 'RETURNING'])

export const hasRiskAlert = (item) => Boolean(
  item && ACTIONABLE_STATUSES.has(item.status) && (
    item.niuniuUnprotected ||
    item.scheduleConflict ||
    item.overlapping ||
    item.niuniuSharedRisk ||
    item.niuniuDeepRisk
  )
)
