import { ref, computed, watch, unref } from 'vue'

export const DEFAULT_WECHAT_MARKUP = 0.5

function toMoney(n) {
  return +Number(n || 0).toFixed(2)
}

/** Normalize calc-price API response; Wechat applies markup in one place. */
export function normalizeRentalPrice(data, options = {}) {
  const { wechat = false, promoterCode = '', defaultMarkup = DEFAULT_WECHAT_MARKUP } = options
  const empty = { total: 0, daily: 0, baseTotal: 0, baseDaily: 0, markupRate: 0 }
  if (!data) return empty

  const baseTotal = toMoney(data.baseTotal ?? data.total)
  const baseDaily = toMoney(data.baseDaily ?? data.daily)

  if (!wechat) {
    return {
      total: toMoney(data.total),
      daily: toMoney(data.daily),
      baseTotal,
      baseDaily,
      markupRate: 0
    }
  }

  const serverMarkup = Number(data.markupRate) || 0
  if (promoterCode && serverMarkup > 0) {
    return {
      total: toMoney(data.total),
      daily: toMoney(data.daily),
      baseTotal,
      baseDaily,
      markupRate: serverMarkup
    }
  }

  const factor = 1 + defaultMarkup
  return {
    total: toMoney(baseTotal * factor),
    daily: toMoney(baseDaily * factor),
    baseTotal,
    baseDaily,
    markupRate: defaultMarkup
  }
}

export function resolveWechatMarkupRate(data, promoterCode, defaultMarkup = DEFAULT_WECHAT_MARKUP) {
  const serverMarkup = Number(data?.markupRate) || 0
  if (promoterCode && serverMarkup > 0) return serverMarkup
  return defaultMarkup
}

export function useRentalPrice({
  calcPrice,
  rentalDays,
  equipment,
  categoryMap,
  selectedEquipment,
  wechat = false,
  promoterCode = ref('')
}) {
  const rentalFee = ref({ total: 0, daily: 0 })
  const rentalFeeLoading = ref(false)
  const equipmentPricesLoading = ref(false)
  const markupRate = ref(wechat ? DEFAULT_WECHAT_MARKUP : 0)
  let rentalFeeRequestSeq = 0
  let equipmentPricesRequestSeq = 0

  async function fetchPrice(categoryId, days, promoterCodeSnapshot) {
    const code = wechat
      ? (promoterCodeSnapshot === undefined ? unref(promoterCode) : promoterCodeSnapshot)
      : undefined
    const res = wechat
      ? await calcPrice(categoryId, days, code)
      : await calcPrice(categoryId, days)
    return normalizeRentalPrice(res.data, {
      wechat,
      promoterCode: code || '',
      defaultMarkup: DEFAULT_WECHAT_MARKUP
    })
  }

  function resetMarkupRate(code = unref(promoterCode)) {
    if (!wechat) return
    markupRate.value = code ? 0 : DEFAULT_WECHAT_MARKUP
  }

  async function fetchRentalFee() {
    const requestSeq = ++rentalFeeRequestSeq
    const days = rentalDays.value
    const equip = selectedEquipment.value
    const code = wechat ? unref(promoterCode) : undefined
    if (!days || !equip?.name) {
      rentalFee.value = { total: 0, daily: 0 }
      resetMarkupRate(code)
      rentalFeeLoading.value = false
      return
    }
    const cat = categoryMap.value[equip.name]
    if (!cat?.id) {
      rentalFee.value = { total: 0, daily: 0 }
      resetMarkupRate(code)
      rentalFeeLoading.value = false
      return
    }
    rentalFeeLoading.value = true
    try {
      const price = await fetchPrice(cat.id, days, code)
      if (requestSeq !== rentalFeeRequestSeq) return
      rentalFee.value = price
      if (wechat) markupRate.value = price.markupRate ?? DEFAULT_WECHAT_MARKUP
    } catch {
      if (requestSeq !== rentalFeeRequestSeq) return
      rentalFee.value = { total: 0, daily: 0 }
      resetMarkupRate(code)
    } finally {
      if (requestSeq === rentalFeeRequestSeq) rentalFeeLoading.value = false
    }
  }

  async function calcEquipmentPrices() {
    const requestSeq = ++equipmentPricesRequestSeq
    const days = rentalDays.value
    const code = wechat ? unref(promoterCode) : undefined
    const items = equipment.value.slice()
    if (!days || !items.length) {
      equipmentPricesLoading.value = false
      return
    }
    equipmentPricesLoading.value = true
    try {
      const prices = await Promise.all(items.map(async (item) => {
        const cat = categoryMap.value[item.name]
        if (!cat?.id) return { item, daily: 0 }
        try {
          const price = await fetchPrice(cat.id, days, code)
          return { item, daily: price.daily }
        } catch {
          return { item, daily: 0 }
        }
      }))
      if (requestSeq !== equipmentPricesRequestSeq) return
      prices.forEach(({ item, daily }) => { item.dailyPrice = daily })
    } finally {
      if (requestSeq === equipmentPricesRequestSeq) equipmentPricesLoading.value = false
    }
  }

  async function refreshRentalPrices() {
    await Promise.all([fetchRentalFee(), calcEquipmentPrices()])
  }

  const rentalFeeText = computed(() => {
    const days = rentalDays.value
    if (!days || !selectedEquipment.value?.name) return ''
    const fee = rentalFee.value
    if (!fee.total) return rentalFeeLoading.value ? '计算中...' : ''
    return `日租 ¥${fee.daily} × ${days}天 = ¥${fee.total}`
  })

  watch([rentalDays, selectedEquipment], fetchRentalFee)

  watch([rentalDays, equipment, categoryMap], () => {
    if (equipment.value.length && Object.keys(categoryMap.value).length && rentalDays.value) {
      calcEquipmentPrices()
    }
  })

  if (wechat) {
    watch(promoterCode, () => refreshRentalPrices())
  }

  return {
    rentalFee,
    rentalFeeLoading,
    equipmentPricesLoading,
    markupRate,
    fetchRentalFee,
    calcEquipmentPrices,
    refreshRentalPrices,
    rentalFeeText,
    fetchPrice,
    DEFAULT_WECHAT_MARKUP
  }
}
