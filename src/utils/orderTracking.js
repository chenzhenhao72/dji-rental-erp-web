// Keep the operations page and its neighbor cards on the same carrier rules.
export const normalizeTrackingNo = value => String(value ?? '').trim()

export function isJdTracking(value) {
  const no = normalizeTrackingNo(value).toUpperCase()
  return no.startsWith('JD') || /^\d{12,20}$/.test(no)
}

export function getOrderTracking(order, type) {
  const value = type === 'send' ? order?.trackingNoSend : type === 'return' ? order?.trackingNoReturn : null
  return {
    trackingNo: normalizeTrackingNo(value),
    phoneLast4: String(order?.customerMobile ?? '').trim().slice(-4) || null,
    orderId: order?.id ?? null
  }
}

export function collectOpsPlanJdTrackingNos(plan) {
  const result = new Set()
  for (const key of ['toShip', 'toDeliver', 'toReturn', 'toComplete']) {
    for (const item of plan?.[key] || []) {
      for (const order of [item, item.previousRenter, item.nextRenter]) {
        for (const type of ['send', 'return']) {
          const { trackingNo } = getOrderTracking(order, type)
          if (isJdTracking(trackingNo)) result.add(trackingNo)
        }
      }
    }
  }
  return [...result]
}
