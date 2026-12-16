import { normalizeEstimateDays } from './estimateDays.js'

/** Canonical request includes every feasibility input, never a client-side old-order edit. */
export function buildPlacementDraft(form, categoryId, lines = []) {
  return {
    categoryId,
    startDate: form.startDate,
    endDate: form.endDate,
    pickupMethod: form.pickupMethod,
    sendEstimateDays: form.pickupMethod === 'SELF' ? 0 : normalizeEstimateDays(form.sendEstimateDays),
    returnEstimateDays: form.pickupMethod === 'SELF' ? 0 : normalizeEstimateDays(form.returnEstimateDays),
    temporaryOccupancies: [],
    accessories: lines.filter(line => line.accessoryId && Number(line.qty) > 0)
      .map(line => ({ accessoryId: String(line.accessoryId), qty: Number(line.qty) }))
      .sort((a, b) => a.accessoryId.localeCompare(b.accessoryId))
  }
}

export function stableSignature(value) {
  if (Array.isArray(value)) return `[${value.map(stableSignature).join(',')}]`
  if (value && typeof value === 'object') return `{${Object.keys(value).filter(key => value[key] !== undefined).sort().map(key => `${JSON.stringify(key)}:${stableSignature(value[key])}`).join(',')}}`
  return JSON.stringify(value)
}

export function createSubmissionIdentity(makeKey = () => globalThis.crypto?.randomUUID?.() || `placement-${Date.now()}-${Math.random().toString(36).slice(2)}`) {
  let signature = '', key = ''
  return {
    forPayload(payload) {
      const next = stableSignature(payload)
      if (signature !== next || !key) { signature = next; key = makeKey() }
      return key
    },
    reset() { signature = ''; key = '' }
  }
}

// The backend's two stale guards throw before commit (transaction rollback).
// A network failure or gateway 5xx never proves that an order was not created.
export function isDefinitivePlacementStale(status, payload) {
  return status === 200 && payload?.code === 500 && [
    '订单、设备、寄件或配件已变化，请重新预览联合腾位',
    '联合方案已变化，请重新预览'
  ].includes(payload.msg)
}
