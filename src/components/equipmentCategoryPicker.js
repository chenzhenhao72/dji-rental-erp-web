export const normalizeEquipmentQuery = value => String(value ?? '').trim().toLocaleLowerCase()

export const normalizeEquipmentCategoryId = value => value == null || value === '' ? null : String(value)

export const equipmentCategoryOptions = equipment => {
  const categories = new Map()
  for (const item of Array.isArray(equipment) ? equipment : []) {
    const id = normalizeEquipmentCategoryId(item?.categoryId)
    if (!id || categories.has(id)) continue
    categories.set(id, item.categoryName || `分类 ${id}`)
  }
  return [...categories].map(([id, label]) => ({ id, label }))
}

// A missing row after a completed full snapshot is not an unchecked device.
// Source import passes its already filtered rows without a separate map.
export const isEquipmentInAvailabilitySnapshot = (item, availabilityMap, availabilityChecked = false) =>
  !availabilityChecked || availabilityMap == null || Object.prototype.hasOwnProperty.call(availabilityMap, item?.id)

export const filterEquipmentCandidates = (equipment, categoryId, query = '', { availabilityMap = null, availabilityChecked = false } = {}) => {
  const selectedCategoryId = normalizeEquipmentCategoryId(categoryId)
  const keyword = normalizeEquipmentQuery(query)
  return (Array.isArray(equipment) ? equipment : []).filter(item => {
    if (!isEquipmentInAvailabilitySnapshot(item, availabilityMap, availabilityChecked)) return false
    if (['MAINTENANCE', 'BROKEN', 'DISABLED', 'SOLD'].includes(String(item?.status || '').toUpperCase())) return false
    if (selectedCategoryId && normalizeEquipmentCategoryId(item?.categoryId) !== selectedCategoryId) return false
    if (!keyword) return true
    return [item?.sn, item?.name]
      .some(value => normalizeEquipmentQuery(value).includes(keyword))
  })
}
