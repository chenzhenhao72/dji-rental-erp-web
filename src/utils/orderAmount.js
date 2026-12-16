/**
 * 订单实收 = 租金 + 随机配件费。
 *
 * <p>必须和后端 {@code com.dji.common.OrderAmounts.revenue} 保持同一口径：
 * 利润、平台费、免押费、推广佣金，以及发给牛牛的总租金，用的都是这个数。
 * 任何一处只取租金，都会让页面上的金额和牛牛那边、和利润明细对不上。</p>
 */
export function orderRevenue(order) {
  const rent = Number(order?.totalRentalFee)
  const accessory = Number(order?.accessoryFee) || 0
  if (!Number.isFinite(rent) && !accessory) return null
  const total = (Number.isFinite(rent) ? rent : 0) + accessory
  // 去掉浮点尾巴：0.1 + 0.2 会算出 0.30000000000000004
  return Number(total.toFixed(2))
}
