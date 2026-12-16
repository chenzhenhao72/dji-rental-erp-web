const natural = new Intl.Collator('zh-CN', { numeric: true, sensitivity: 'base' })
export const normalizeScheduleSort = value => ['rental', 'dispatch', 'equipment'].includes(value) ? value : 'rental'
export const defaultScheduleHorizon = isMobile => isMobile ? 14 : 30
export const actualRentalDays = row => Number.isFinite(Number(row.rentalDays)) && row.rentalDays != null
  ? Math.max(0, Number(row.rentalDays)) : (row.days || []).filter(day => day.state === 'RENT').length
export const isWindowIdle = row => Number(row.occupiedDays || 0) === 0
  && (!row.days?.length || row.days.every(day => day.state === 'VACANT'))
export function ensureIdleGroupsCollapsed(rows = [], current = {}) {
  const next = { ...current }
  for (const row of rows) {
    if (!isWindowIdle(row)) continue
    const key = String(row.categoryId ?? row.categoryName ?? 'other')
    if (!Object.prototype.hasOwnProperty.call(next, key)) next[key] = true
  }
  return next
}
const dateOrder = (a, b) => natural.compare(a || '9999-12-31', b || '9999-12-31')
const equipmentOrder = (a, b) => natural.compare(a.equipmentNo || a.name || a.sn || '', b.equipmentNo || b.name || b.sn || '')
  || natural.compare(String(a.equipmentId ?? ''), String(b.equipmentId ?? ''))
export function sortScheduleRows(rows = [], sort = 'rental') {
  const mode = normalizeScheduleSort(sort)
  return [...rows].sort((a, b) => Number(isWindowIdle(a)) - Number(isWindowIdle(b))
    || (mode === 'rental' ? actualRentalDays(b) - actualRentalDays(a) || dateOrder(a.nextRentalDate, b.nextRentalDate)
      : mode === 'dispatch' ? dateOrder(a.nextDispatchDate, b.nextDispatchDate) : 0)
    || equipmentOrder(a, b))
}
export function buildScheduleGroups(rows = [], { sort = 'rental', onlyOptimizations = false, collapsedIdle = {} } = {}) {
  const groups = new Map()
  for (const row of rows) {
    const key = String(row.categoryId ?? row.categoryName ?? 'other')
    if (!groups.has(key)) groups.set(key, { key, name: row.categoryName || '未分类', rows: [] })
    groups.get(key).rows.push(row)
  }
  return [...groups.values()].map(group => {
    const all = sortScheduleRows(group.rows, sort)
    const filtered = onlyOptimizations ? all.filter(row => row.optimizationType || Number(row.optimizationCount) > 0) : all
    return { ...group, equipmentCount: all.length, idleCount: all.filter(isWindowIdle).length,
      suggestionCount: all.reduce((sum, row) => sum + (Number(row.optimizationCount) || (row.optimizationType ? 1 : 0)), 0),
      rows: collapsedIdle[group.key] && !onlyOptimizations ? filtered.filter(row => !isWindowIdle(row)) : filtered,
      matchingCount: filtered.length }
  }).filter(group => !onlyOptimizations || group.matchingCount > 0)
}
export function optimizationOptions(item) {
  const best = item.bestPlan?.equipmentId != null ? [item.bestPlan] : []
  const seen = new Set(best.map(option => String(option.equipmentId)))
  const alternatives = []
  for (const option of Array.isArray(item.alternatives) ? item.alternatives : []) {
    if (option.equipmentId == null || seen.has(String(option.equipmentId))) continue
    seen.add(String(option.equipmentId)); alternatives.push(option)
    if (alternatives.length === 3) break
  }
  return [...best, ...alternatives]
}
