export const orderRecommendationCandidates = (equipment, candidates) => {
  const rows = Array.isArray(equipment) ? equipment : []
  const ranked = [...(Array.isArray(candidates) ? candidates : [])]
    .sort((a, b) => Number(a.rank || 999) - Number(b.rank || 999))
  const byId = new Map(rows.map(item => [String(item.id), item]))
  const ordered = []
  const used = new Set()
  for (const candidate of ranked) {
    const id = String(candidate.equipmentId)
    const item = byId.get(id)
    if (!item || used.has(id)) continue
    ordered.push(item)
    used.add(id)
  }
  for (const item of rows) {
    const id = String(item.id)
    if (!used.has(id)) ordered.push(item)
  }
  return ordered
}

export const buildEquipmentRecommendationSelection = candidate => candidate ? ({
    equipmentId: candidate.equipmentId,
    previousOrderId: candidate.previous?.orderId ?? null,
    nextOrderId: candidate.next?.orderId ?? null,
    previousTemporaryKey: candidate.previousTemporaryKey ?? null,
    nextTemporaryKey: candidate.nextTemporaryKey ?? null,
  previousDirectShip: Boolean(candidate.previousDirectShipRequired),
  nextDirectShip: Boolean(candidate.nextDirectShipRequired),
  previousTransportDays: Number(candidate.previousTransportDays || 0),
  nextTransportDays: Number(candidate.nextTransportDays || 0)
}) : null

const SCHEDULE_OCCUPYING_STATUSES = new Set(['CONFIRMED', 'SHIPPED', 'DELIVERED', 'RETURNING', 'SENT'])

export const buildTemporaryOccupancies = (cards, currentKey) => (Array.isArray(cards) ? cards : [])
  .filter(card => SCHEDULE_OCCUPYING_STATUSES.has(String(card?.status || '').toUpperCase())
    && String(card?.key) !== String(currentKey)
    && card?.equipmentId != null && card?.period?.[0] && card?.period?.[1])
  .map(card => ({
    key: String(card.key),
    status: String(card.status).toUpperCase(),
    equipmentId: card.equipmentId,
    startDate: card.period[0],
    endDate: card.period[1],
    sendEstimateDays: Number(card.sendEstimateDays ?? 1),
    returnEstimateDays: Number(card.returnEstimateDays ?? 1)
  }))


const normalizedTransportDays = value => Number(value ?? 0)

/**
 * 只保留仍与服务端新结果完全一致的人工采用；类别、租期、相邻订单、直发方向或
 * 运输预留任一变化都必须重新确认，避免慢响应把旧交接计划覆盖回来。
 */
export const recommendationSelectionMatchesCandidate = (selection, candidate) => {
  if (!selection || !candidate || String(selection.equipmentId) !== String(candidate.equipmentId)) return false
  return (selection.previousOrderId ?? null) === (candidate.previous?.orderId ?? null)
    && (selection.nextOrderId ?? null) === (candidate.next?.orderId ?? null)
    && (selection.previousTemporaryKey ?? null) === (candidate.previousTemporaryKey ?? null)
    && (selection.nextTemporaryKey ?? null) === (candidate.nextTemporaryKey ?? null)
    && Boolean(selection.previousDirectShip) === Boolean(candidate.previousDirectShipRequired)
    && Boolean(selection.nextDirectShip) === Boolean(candidate.nextDirectShipRequired)
    && normalizedTransportDays(selection.previousTransportDays) === normalizedTransportDays(candidate.previousTransportDays)
    && normalizedTransportDays(selection.nextTransportDays) === normalizedTransportDays(candidate.nextTransportDays)
}

export const retainCurrentRecommendationSelection = (selection, candidates) =>
  (Array.isArray(candidates) ? candidates : []).some(candidate =>
    recommendationSelectionMatchesCandidate(selection, candidate)) ? selection : null

export const recommendationNeedsDirectShip = candidate => Boolean(
  candidate?.previousDirectShipRequired || candidate?.nextDirectShipRequired)

export const shouldRefreshEquipmentRecommendationAfterSaveError = error => {
  const message = String(error?.data?.msg || error?.message || '')
  return /推荐|档期|直发计划/.test(message)
}

export const recommendationConfirmationText = candidate => {
  const parts = []
  if (candidate?.previousDirectShipRequired) {
    parts.push(`上一单 ${candidate.previous?.orderNo || candidate.previousTemporaryKey || '受限订单'} → 本单，预留 ${candidate.previousTransportDays} 个完整运输日`)
  }
  if (candidate?.nextDirectShipRequired) {
    parts.push(`本单 → 下一单 ${candidate.next?.orderNo || candidate.nextTemporaryKey || '受限订单'}，预留 ${candidate.nextTransportDays} 个完整运输日`)
  }
  return `${parts.join('；')}。这里只保存交接计划，实际发货仍由运营人工操作。`
}
