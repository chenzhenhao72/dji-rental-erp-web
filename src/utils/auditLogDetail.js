const FIELD_LABELS = Object.freeze({
  id: '记录ID',
  orderId: '订单ID',
  orderNo: '订单号',
  externalOrderNo: '外部订单号',
  rentalOrderId: '租赁订单ID',
  equipmentId: '设备ID',
  equipmentSn: '设备SN',
  equipmentName: '设备名称',
  categoryId: '设备分类ID',
  categoryName: '设备分类',
  goodsType: '商品类型',
  goodsTitle: '商品标题',
  sourceType: '来源类型',
  sourceShopName: '来源店铺',
  xianyuBuyerNick: '闲鱼买家',
  userNickname: '用户昵称',
  customerName: '客户姓名',
  customerMobile: '客户手机号',
  customerPhone: '客户电话',
  customerIdCard: '客户身份证',
  customerAddress: '收货地址',
  receiverName: '收件人',
  receiverMobile: '收件手机号',
  receiverAddress: '收货地址',
  startDate: '开始日期',
  endDate: '结束日期',
  rentalDays: '租赁天数',
  rentDays: '租赁天数',
  status: '订单状态',
  orderStatus: '订单状态',
  previousStatus: '原状态',
  newStatus: '新状态',
  pickupMethod: '取件方式',
  sendTime: '发货时间',
  deliveryTime: '送达时间',
  returnTime: '归还时间',
  completeTime: '完成时间',
  completedTime: '完成时间',
  cancelTime: '取消时间',
  trackingNo: '物流单号',
  trackingNoSend: '发货单号',
  trackingNoReturn: '退货单号',
  logisticsCompany: '物流公司',
  logisticsCompanyName: '物流公司',
  rentalPrice: '租金',
  rentalAmount: '租金',
  totalAmount: '总金额',
  amount: '金额',
  depositAmount: '押金金额',
  platformFeeRate: '平台费率',
  platformMerchantId: '运营商户ID',
  platformMerchantName: '运营商户',
  ownerUserId: '归属用户ID',
  ownerUserName: '归属用户',
  niuniuAccountId: '牛牛账号ID',
  niuniuDepositNo: '牛牛免押号',
  agentId: 'Agent 标识',
  remoteAddr: '来源地址',
  endpoint: '接口',
  username: '用户名',
  name: '名称',
  enabled: '启用状态',
  remark: '备注',
  description: '说明',
  credential: '凭据类型',
  redacted: '脱敏状态',
  before: '修改前',
  after: '修改后',
  old: '修改前',
  new: '修改后',
  oldValue: '修改前',
  newValue: '修改后'
})

const hasOwn = (value, key) => Object.prototype.hasOwnProperty.call(value, key)
const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value)

export const isAuditEmptyValue = value => {
  if (value === null || value === undefined) return true
  if (typeof value === 'string') return value.trim() === ''
  if (Array.isArray(value)) return value.length === 0
  if (isObject(value)) return Object.keys(value).length === 0
  return false
}

export const getAuditFieldLabel = key => {
  const normalized = String(key ?? '')
  return FIELD_LABELS[normalized] || normalized || '字段'
}

const looksLikeJsonContainer = value => {
  const normalized = String(value ?? '').trim()
  return (normalized.startsWith('{') && normalized.endsWith('}'))
    || (normalized.startsWith('[') && normalized.endsWith(']'))
}

export const parseAuditDetail = raw => {
  if (raw === null || raw === undefined || String(raw).trim() === '') {
    return { kind: 'empty', value: null, raw: '', formatted: '' }
  }

  const rawText = typeof raw === 'string' ? raw : JSON.stringify(raw)
  let value = raw
  if (typeof raw === 'string') {
    try {
      value = JSON.parse(raw.trim())
      if (typeof value === 'string' && looksLikeJsonContainer(value)) {
        value = JSON.parse(value)
      }
    } catch {
      return { kind: 'text', value: rawText, raw: rawText, formatted: rawText }
    }
  }

  if (!isObject(value) && !Array.isArray(value)) {
    const text = value === null || value === undefined ? '' : String(value)
    return text ? { kind: 'text', value: text, raw: rawText, formatted: text }
      : { kind: 'empty', value: null, raw: rawText, formatted: '' }
  }

  return {
    kind: 'json',
    value,
    raw: rawText,
    formatted: JSON.stringify(value, null, 2)
  }
}

const leafKeyFromPath = path => {
  const normalized = String(path || '').replace(/\[\d+\]$/, '')
  const parts = normalized.split('.')
  return parts[parts.length - 1] || path
}

const flattenRows = (value, rows, path, options) => {
  if (Array.isArray(value)) {
    if (value.length === 0) {
      if (options.showEmpty) rows.push({ path, key: leafKeyFromPath(path), label: getAuditFieldLabel(leafKeyFromPath(path)), value, empty: true })
      return
    }
    value.forEach((item, index) => flattenRows(item, rows, `${path}[${index}]`, options))
    return
  }

  if (isObject(value)) {
    const entries = Object.entries(value)
    if (entries.length === 0) {
      if (options.showEmpty) rows.push({ path, key: leafKeyFromPath(path), label: getAuditFieldLabel(leafKeyFromPath(path)), value, empty: true })
      return
    }
    entries.forEach(([key, item]) => flattenRows(item, rows, path ? `${path}.${key}` : key, options))
    return
  }

  const empty = isAuditEmptyValue(value)
  if (empty && !options.showEmpty) return
  const key = leafKeyFromPath(path)
  rows.push({
    path,
    key,
    label: getAuditFieldLabel(key),
    value,
    empty,
    redacted: value === '***'
  })
}

export const buildAuditRows = (value, { showEmpty = false } = {}) => {
  const rows = []
  flattenRows(value, rows, '', { showEmpty })
  return rows
}

const normalizeForComparison = value => JSON.stringify(value)

export const buildAuditDiff = value => {
  if (!isObject(value)) return []
  const pairs = [
    ['before', 'after'],
    ['old', 'new'],
    ['oldValue', 'newValue']
  ]
  const pair = pairs.find(([beforeKey, afterKey]) => hasOwn(value, beforeKey) && hasOwn(value, afterKey))
  if (!pair) return []

  const [beforeKey, afterKey] = pair
  const before = isObject(value[beforeKey]) ? value[beforeKey] : { value: value[beforeKey] }
  const after = isObject(value[afterKey]) ? value[afterKey] : { value: value[afterKey] }
  const beforeRows = new Map(buildAuditRows(before, { showEmpty: true }).map(row => [row.path, row]))
  const afterRows = new Map(buildAuditRows(after, { showEmpty: true }).map(row => [row.path, row]))
  const paths = Array.from(new Set([...beforeRows.keys(), ...afterRows.keys()])).sort()

  return paths
    .filter(path => normalizeForComparison(beforeRows.get(path)?.value) !== normalizeForComparison(afterRows.get(path)?.value))
    .map(path => {
      const beforeRow = beforeRows.get(path)
      const afterRow = afterRows.get(path)
      const key = afterRow?.key || beforeRow?.key || leafKeyFromPath(path)
      return {
        path,
        key,
        label: getAuditFieldLabel(key),
        before: beforeRow?.value,
        after: afterRow?.value
      }
    })
}

export const formatAuditValue = value => {
  if (isAuditEmptyValue(value)) return '-'
  if (typeof value === 'boolean') return value ? '是' : '否'
  if (typeof value === 'object') return JSON.stringify(value)
  return String(value)
}

const truncate = (value, limit = 88) => {
  const normalized = String(value ?? '').replace(/\s+/g, ' ').trim()
  return normalized.length > limit ? `${normalized.slice(0, limit)}…` : normalized
}

export const getAuditDetailSummary = raw => {
  const parsed = parseAuditDetail(raw)
  if (parsed.kind === 'empty') return { kind: 'empty', label: '无详情', fieldCount: 0, preview: '-' }
  if (parsed.kind === 'text') return { kind: 'text', label: '文本', fieldCount: 1, preview: truncate(parsed.value) }

  const rows = buildAuditRows(parsed.value)
  const preview = rows.slice(0, 2)
    .map(row => `${row.label}：${truncate(formatAuditValue(row.value), 32)}`)
    .join(' · ')
  return {
    kind: 'json',
    label: 'JSON',
    fieldCount: rows.length,
    preview: preview || '空 JSON'
  }
}
