import { canEditOrder } from '../utils/orderEditPolicy.js'
const freezeDescriptors = (items) => Object.freeze(items.map(item => Object.freeze(item)))

const permissionList = (permissions) => Array.isArray(permissions) ? permissions : []

export const hasDescriptorPermission = (descriptor, permissions) => {
  const required = descriptor?.permission
  if (!required) return true
  const granted = permissionList(permissions)
  if (required.allOf) return required.allOf.every(permission => granted.includes(permission))
  return granted.includes(required)
}

const money = value => value == null || value === '' ? '-' : `¥${Number(value).toFixed(2)}`
const text = value => value == null || value === '' ? '-' : String(value)

/** 订单已冻结的平台/商户快照：商户存在时始终成对展示，避免把平台和结算商户混为一谈。 */
export const formatPlatformMerchant = (platformName, merchantName, fallback = '-') => {
  const platform = platformName == null || platformName === '' ? '' : String(platformName)
  const merchant = merchantName == null || merchantName === '' ? '' : String(merchantName)
  if (platform && merchant) return `${platform}（${merchant}）`
  return platform || merchant || fallback
}

export const isJdTrackingNumber = trackingNo => {
  const value = String(trackingNo || '').trim()
  return /^(?:JD|JDX)/i.test(value) || /^\d{12,20}$/.test(value)
}

export const isNiuniuOrder = row => {
  if (typeof row?.niuniuRequired === 'boolean') return row.niuniuRequired
  // A recognizable current platform wins over legacy type/number fields retained from an earlier selection.
  const platformName = String(row?.depositPlatformName || '').trim()
  if (platformName) return platformName.includes('牛牛')
  if (['NIUNIU', 'FREE'].includes(String(row?.depositType || '').toUpperCase())) return true
  return !!row?.niuniuDepositNo
}

const NIUNIU_DEPOSIT_STATUS_META = Object.freeze({
  PENDING: Object.freeze({ label: '待生效', tone: 'warning' }),
  PAID: Object.freeze({ label: '已生效', tone: 'success' }),
  RETURNED: Object.freeze({ label: '已退押', tone: 'primary' }),
  DEDUCTED: Object.freeze({ label: '已扣款', tone: 'danger' })
})

/**
 * 编辑订单所需的辅助资料会在编辑弹窗中一并加载；卡片、列表和详情入口必须复用这一条件，
 * 避免同一账号在不同展示模式下出现不同的编辑可见性。
 */
export const orderEditPermission = Object.freeze({
  allOf: ['rental-order:query', 'rental-order:update', 'equipment:list', 'category:list', 'logistics-company:list', 'platform:list', 'deposit-platform:list']
})

/** 卡片与列表共用的免押状态展示；英文枚举只作为接口值，不能直接出现在业务界面。 */
export const getNiuniuDepositStatusMeta = status => {
  const key = String(status || '').trim().toUpperCase()
  return NIUNIU_DEPOSIT_STATUS_META[key] || { label: '状态待确认', tone: 'neutral' }
}

export const orderFieldDescriptors = freezeDescriptors([
  { id: 'orderNo', label: '订单号', value: row => text(row.orderNo), primary: true },
  { id: 'equipmentSn', label: '设备 SN', value: row => text(row.equipmentSn) },
  { id: 'equipmentName', label: '设备名称', value: row => text(row.equipmentName) },
  { id: 'customer', label: '客户', value: row => [row.customerName, row.customerMobile].filter(Boolean).join(' / ') || '-' },
  { id: 'customerAddress', label: '收货地址', value: row => String(row.customerAddress || '').trim() || '-' },
  { id: 'rentalPeriod', label: '租期', value: row => `${text(row.startDate)} 至 ${text(row.endDate)}${row.rentalDays ? ` · ${row.rentalDays}天` : ''}` },
  { id: 'revenue', label: '实收租金', value: (row, context = {}) => money(context.orderRevenue ? context.orderRevenue(row) : row.totalRentalFee) },
  { id: 'profit', label: '利润', value: row => money(row.orderProfit) },
  { id: 'operatingPlatform', label: '运营平台', value: row => formatPlatformMerchant(row.platformName, row.platformMerchantName) },
  { id: 'deposit', label: '免押平台', value: row => formatPlatformMerchant(row.depositPlatformName, row.depositPlatformMerchantName, '现金') },
  { id: 'niuniu', label: '牛牛免押', value: row => isNiuniuOrder(row) ? (row.niuniuDepositNo || '未生成') : '不适用' },
  { id: 'sendTracking', label: '发货快递', value: row => text(row.trackingNoSend) },
  { id: 'returnTracking', label: '退货快递', value: row => text(row.trackingNoReturn) },
  { id: 'status', label: '订单状态', value: row => text(row.status) },
  { id: 'risk', label: '风险提醒', value: row => row.hasRisk || row.riskAlert ? '需关注' : '正常' }
])

export const orderActionDescriptors = freezeDescriptors([
  { id: 'profit', label: '利润明细', permission: null, handler: 'showProfitDetail', when: () => true, tone: 'primary' },
  { id: 'sendTrack', label: '物流', permission: null, handler: 'openTrack', when: row => !!row.trackingNoSend && !isJdTrackingNumber(row.trackingNoSend), tracking: 'send' },
  { id: 'sendJdView', label: '京东', permission: null, handler: 'openJdTrack', when: row => !!row.trackingNoSend && isJdTrackingNumber(row.trackingNoSend), tracking: 'send' },
  { id: 'sendJdImport', label: '录入', permission: 'rental-order:update', handler: 'openJdImport', when: row => !!row.trackingNoSend && isJdTrackingNumber(row.trackingNoSend), tracking: 'send', tone: 'warning' },
  { id: 'returnTrack', label: '物流', permission: null, handler: 'openTrack', when: row => !!row.trackingNoReturn && !isJdTrackingNumber(row.trackingNoReturn), tracking: 'return' },
  { id: 'returnJdView', label: '京东', permission: null, handler: 'openJdTrack', when: row => !!row.trackingNoReturn && isJdTrackingNumber(row.trackingNoReturn), tracking: 'return' },
  { id: 'returnJdImport', label: '录入', permission: 'rental-order:update', handler: 'openJdImport', when: row => !!row.trackingNoReturn && isJdTrackingNumber(row.trackingNoReturn), tracking: 'return', tone: 'warning' },
  { id: 'niuniuDetail', label: '查看免押详情', permission: 'niuniu:detail', handler: 'showNiuniuDetail', when: row => isNiuniuOrder(row) && !!row.niuniuDepositNo },
  { id: 'niuniuGenerate', label: '生成免押码', permission: 'niuniu:update', handler: 'openNiuniuDialog', when: row => isNiuniuOrder(row) && !row.niuniuDepositNo, tone: 'warning' },
  { id: 'idCardWaive', label: '身份证免押', permission: 'rental-order:update', handler: 'openIdCardWaive', when: row => canEditOrder(row) && isNiuniuOrder(row) && !row.niuniuDepositNo, tone: 'primary' },
  { id: 'edit', label: '编辑', permission: orderEditPermission, handler: 'handleEdit', when: canEditOrder, tone: 'primary' },
  { id: 'confirm', label: '确认', permission: 'rental-order:update', handler: 'handleUpdateStatus', when: row => row.status === 'PENDING', tone: 'success' },
  { id: 'send', label: '发货单号', permission: 'rental-order:update', handler: 'openSendDialog', when: row => row.status === 'CONFIRMED', tone: 'success', primary: true },
  { id: 'deliver', label: '送达', permission: 'rental-order:update', handler: 'handleDeliver', when: row => row.status === 'SHIPPED', tone: 'success', primary: true },
  { id: 'return', label: '退货单号', permission: 'rental-order:update', handler: 'openReturnDialog', when: row => row.status === 'DELIVERED', tone: 'warning', primary: true },
  { id: 'complete', label: '完成', permission: 'rental-order:update', handler: 'openCompleteDialog', when: row => row.status === 'RETURNING', tone: 'success', primary: true },
  { id: 'cancel', label: '取消', permission: 'rental-order:update', handler: 'handleCancel', when: row => ['PENDING', 'CONFIRMED'].includes(row.status), tone: 'danger' },
  { id: 'delete', label: '删除', permission: 'rental-order:delete', handler: 'handleDelete', when: row => ['PENDING', 'CANCELLED'].includes(row.status), tone: 'danger' }
])

export const getOrderActionDescriptors = (row, permissions) => orderActionDescriptors
  .filter(action => action.when(row))
  .filter(action => hasDescriptorPermission(action, permissions))

export const equipmentFieldDescriptors = freezeDescriptors([
  { id: 'sn', label: '序列号', value: row => text(row.sn), primary: true, mobileSpan: 'full' },
  { id: 'name', label: '设备名称', value: row => text(row.name) },
  { id: 'categoryName', label: '分类', value: row => text(row.categoryName) },
  { id: 'currentHolderName', label: '当前持有人', value: row => text(row.currentHolderName) },
  { id: 'status', label: '状态', value: row => text(row.status) },
  { id: 'activateDate', label: '激活日期', value: row => text(row.activateDate) },
  { id: 'warrantyEnd', label: '保修到期', value: row => text(row.warrantyEnd) },
  { id: 'purchaseDate', label: '购买日期', value: row => text(row.purchaseDate) },
  { id: 'purchaser', label: '购买方', value: row => text(row.purchaser) },
  { id: 'price', label: '购买价格', value: row => money(row.price) }
])

export const equipmentActionDescriptors = freezeDescriptors([
  { id: 'edit', label: '编辑', permission: { allOf: ['equipment:query', 'equipment:update'] }, handler: 'handleEdit', tone: 'primary' },
  { id: 'schedule', label: '租赁日程', permission: null, handler: 'handleSchedule', tone: 'success' },
  { id: 'label', label: '设备标签', permission: 'equipment:query', handler: 'openLabel', tone: 'warning' },
  { id: 'sell', label: '卖出', permission: 'equipment:sell', handler: 'openSell', tone: 'danger' },
  { id: 'delete', label: '删除', permission: 'equipment:delete', handler: 'handleDelete', tone: 'danger' }
])

export const accessoryFieldDescriptors = freezeDescriptors([
  { id: 'name', label: '配件名称', value: row => text(row.name), primary: true },
  { id: 'sku', label: '编号', value: row => text(row.sku) },
  { id: 'unitPrice', label: '单件租金', value: row => money(row.unitPrice) },
  { id: 'totalQty', label: '总数', value: row => text(row.totalQty) },
  { id: 'occupiedQty', label: '占用', value: row => text(row.occupiedQty) },
  { id: 'availableQty', label: '可用', value: row => text(row.availableQty) },
  { id: 'fit', label: '适配机型', value: (row, context = {}) => context.fitText ? context.fitText(row) : text(row.categoryNames?.join('、')) },
  { id: 'status', label: '状态', value: row => row.status ? '启用' : '停用' },
  { id: 'remark', label: '备注', value: row => text(row.remark) }
])

export const accessoryActionDescriptors = freezeDescriptors([
  { id: 'edit', label: '编辑', permission: 'accessory:update', handler: 'handleEdit', tone: 'primary' },
  { id: 'delete', label: '删除', permission: 'accessory:delete', handler: 'handleDelete', tone: 'danger' }
])

export const logisticsFieldDescriptors = freezeDescriptors([
  { id: 'name', label: '公司名称', value: row => text(row.name), primary: true },
  { id: 'code', label: '编码', value: row => text(row.code) },
  { id: 'contact', label: '联系人', value: row => text(row.contact) },
  { id: 'mobile', label: '联系电话', value: row => text(row.mobile) },
  { id: 'address', label: '地址', value: row => text(row.address) },
  { id: 'description', label: '备注', value: row => text(row.description) },
  { id: 'sort', label: '排序', value: row => text(row.sort) },
  { id: 'status', label: '状态', value: row => row.status ? '启用' : '禁用' }
])

export const logisticsActionDescriptors = freezeDescriptors([
  { id: 'edit', label: '编辑', permission: { allOf: ['logistics-company:query', 'logistics-company:update'] }, handler: 'handleEdit', tone: 'primary' },
  { id: 'toggle', label: '启用或禁用', permission: 'logistics-company:update', handler: 'handleToggleStatus', tone: row => row.status ? 'warning' : 'success' },
  { id: 'delete', label: '删除', permission: 'logistics-company:delete', handler: 'handleDelete', tone: 'danger' }
])

export const localTrackFieldDescriptors = freezeDescriptors([
  { id: 'trackingNo', label: '快递单号', value: row => text(row.trackingNo), primary: true },
  { id: 'companyName', label: '快递公司', value: row => text(row.companyName) },
  { id: 'scanTime', label: '扫描时间', value: row => text(row.scanTime) },
  { id: 'status', label: '状态', value: row => text(row.statusText || row.statusCode) },
  { id: 'location', label: '位置', value: row => text(row.location) },
  { id: 'description', label: '描述', value: row => text(row.description) },
  { id: 'source', label: '来源', value: row => row.localRecord === false ? '官方轨迹' : '本地记录' }
])

export const localTrackActionDescriptors = freezeDescriptors([
  { id: 'delete', label: '删除', permission: 'logistics-track:delete', handler: 'handleDelete', tone: 'danger' }
])

export const opsActionDescriptors = freezeDescriptors([
  { id: 'label', label: '设备标签', permission: 'equipment:query', handler: 'openLabel' },
  { id: 'voucher', label: '上传凭证', permission: 'rental-order:update', handler: 'openVoucherDialog' },
  { id: 'track', label: '物流', permission: null, handler: 'openTrack' },
  { id: 'jdView', label: '京东', permission: null, handler: 'openJdTrack' },
  { id: 'jdImport', label: '录入', permission: 'rental-order:update', handler: 'openJdImport' },
  { id: 'ship', label: '确认发货', permission: 'rental-order:update', handler: 'confirmSend' },
  { id: 'deliver', label: '确认送达', permission: 'rental-order:update', handler: 'handleDeliver' },
  { id: 'return', label: '确认寄回', permission: 'rental-order:update', handler: 'confirmReturn' },
  { id: 'complete', label: '完成订单', permission: 'rental-order:update', handler: 'confirmComplete' },
  { id: 'niuniuComplete', label: '完结免押', permission: 'niuniu:complete', handler: 'openNiuniuComplete' }
])

export const scheduleStateDescriptors = Object.freeze([
  { id: 'VACANT', label: '空闲', className: 'vacant', shape: 'plain', clickable: false },
  { id: 'RENT', label: '租期', className: 'rent', shape: 'solid', clickable: true },
  { id: 'SEND', label: '发货准备', className: 'send', shape: 'stripe', clickable: true },
  { id: 'RETURN', label: '退货在途', className: 'return', shape: 'dot', clickable: true },
  { id: 'DIRECT_SHIP_PLANNED', label: '已安排直发', className: 'direct-ship-planned', shape: 'direct-link', clickable: true },
  { id: 'MAINTENANCE', label: '维修', className: 'maintenance', shape: 'crosshatch', clickable: false },
  { id: 'BROKEN', label: '故障', className: 'broken', shape: 'slash', clickable: false },
  { id: 'OVERLAP', label: '冲突', className: 'overlap', shape: 'warning-stripe', clickable: true }
])

export const coreOperationContracts = Object.freeze({
  order: Object.freeze({ fields: orderFieldDescriptors, actions: orderActionDescriptors }),
  ops: Object.freeze({ dateScopes: Object.freeze(['today', 'tomorrow', 'dayafter', '3days', '7days']), workflows: Object.freeze(['ship', 'deliver', 'return', 'complete']), actions: opsActionDescriptors }),
  equipment: Object.freeze({ fields: equipmentFieldDescriptors, actions: equipmentActionDescriptors }),
  accessory: Object.freeze({ fields: accessoryFieldDescriptors, actions: accessoryActionDescriptors }),
  logistics: Object.freeze({ fields: logisticsFieldDescriptors, actions: logisticsActionDescriptors }),
  localTrack: Object.freeze({ fields: localTrackFieldDescriptors, actions: localTrackActionDescriptors })
})
