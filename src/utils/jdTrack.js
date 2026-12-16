/** 与后端 JdLogisticsService.mapJdCategory 保持一致 */
export function mapJdCategory(category, categoryName = '') {
  const cat = String(category ?? '')
  switch (cat) {
    case '2000':
    case '2010':
      return 'COLLECTED'
    case '3000':
      return 'IN_TRANSIT'
    case '3030':
    case '3040':
      return 'DELIVERING'
    case '4000':
    case '4001':
    case '4010':
    case '5000':
      return 'SIGNED'
    default:
      if (/签收|送达|妥投|完成/.test(categoryName)) return 'SIGNED'
      if (categoryName.includes('派送')) return 'DELIVERING'
      if (categoryName.includes('揽件') || categoryName.includes('收件')) return 'COLLECTED'
      return 'IN_TRANSIT'
  }
}

function fmtTime(ms) {
  if (!ms) return ''
  const d = new Date(ms)
  const pad = n => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

/** 解析 trackNoPin JSON 为展示/校验结构 */
export function parseJdTrackJson(jsonStr) {
  const root = typeof jsonStr === 'string' ? JSON.parse(jsonStr) : jsonStr
  const objList = root?.obj
  if (!Array.isArray(objList) || !objList.length) return null

  let trackingNo = null
  const traces = []

  for (const waybillNode of objList) {
    trackingNo = waybillNode.rawWaybillCode || trackingNo
    const categoryList = waybillNode.traceAllVoList
    if (!Array.isArray(categoryList)) continue

    for (const categoryNode of categoryList) {
      const categoryName = categoryNode.categoryName || ''
      const traceList = categoryNode.traceVoList
      if (!Array.isArray(traceList)) continue

      for (const trace of traceList) {
        const operateMessage = trace.operateMessage || ''
        const category = trace.category ?? 0
        const operateSite = trace.extension?.operateSite || ''
        const status = mapJdCategory(category, categoryName)
        traces.push({
          remark: operateMessage,
          acceptTime: fmtTime(trace.operateTime),
          acceptAddress: operateSite,
          status
        })
      }
    }
  }

  if (!traces.length) return null
  return {
    mailNo: trackingNo,
    trackingNo,
    routes: traces,
    traces
  }
}

const DELIVERED_RE = /签收|送达|妥投|已领取|代收|配送完成|已投递|投柜|完成配送|已妥投|已放置|暂存.*取|快件已/

function isTraceDelivered(trace) {
  if (trace?.status === 'SIGNED') return true
  return DELIVERED_RE.test(trace?.remark || '')
}

function isWaybillNodeDelivered(node) {
  if (!node || typeof node !== 'object') return false
  const textFields = [
    'waybillStateName', 'stateName', 'statusName', 'waybillStatusName',
    'orderStatusName', 'waybillStateDesc', 'statusDesc'
  ]
  for (const key of textFields) {
    if (DELIVERED_RE.test(String(node[key] ?? ''))) return true
  }
  const flagFields = ['finishFlag', 'waybillFinishFlag', 'signedFlag', 'isSign', 'signFlag']
  for (const key of flagFields) {
    const v = node[key]
    if (v === 1 || v === true || v === '1' || v === 'Y') return true
  }
  const categoryList = node.traceAllVoList
  if (Array.isArray(categoryList)) {
    for (const cat of categoryList) {
      const name = cat?.categoryName || ''
      if (/签收|送达|妥投|完成/.test(name)) return true
    }
  }
  return false
}

/** 是否已送达（签收） */
export function isJdTrackDelivered(jsonStr) {
  try {
    const root = typeof jsonStr === 'string' ? JSON.parse(jsonStr) : jsonStr
    const objList = root?.obj
    if (Array.isArray(objList)) {
      for (const node of objList) {
        if (isWaybillNodeDelivered(node)) return true
      }
    }
    const parsed = parseJdTrackJson(root)
    if (!parsed?.traces?.length) return false
    return parsed.traces.some(isTraceDelivered)
  } catch {
    return false
  }
}

export function toTrackDisplayData(parsed) {
  if (!parsed) return null
  return {
    mailNo: parsed.mailNo || parsed.trackingNo,
    success: true,
    routes: parsed.routes || parsed.traces || []
  }
}
