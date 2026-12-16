const tableSelector = '.el-table:not([data-mobile-card-opt-out])'
const indexLabels = new Set(['#', '序号'])
import { resolveMobileFieldSpan } from './mobileCardLayout'

const textOf = element => element?.textContent?.replace(/\s+/g, ' ').trim() || ''
const rowCells = row => [...row.children].filter(cell => cell.matches?.('td.el-table__cell'))
const cellValue = cell => textOf(cell?.querySelector('.cell'))
const hasActionControl = cell => Boolean(cell?.querySelector('.action-cell, .el-button, button'))

// Element Plus link buttons retain their semantic class in mobile card mode.
// Put the semantic on the concrete control as well, so every transformed
// table consumes the same record-action palette as EquipmentList.
const actionToneOf = control => {
  if (control?.matches?.('.el-button--success')) return 'success'
  if (control?.matches?.('.el-button--warning')) return 'warning'
  if (control?.matches?.('.el-button--danger')) return 'danger'
  return 'primary'
}

const tablesWithin = root => {
  const tables = []
  if (root?.matches?.(tableSelector)) tables.push(root)
  if (root?.querySelectorAll) tables.push(...root.querySelectorAll(tableSelector))
  return [...new Set(tables)]
}

export function applyMobileTableCardLabels(root = document) {
  for (const table of tablesWithin(root)) {
    const headerRows = [...table.querySelectorAll('.el-table__header-wrapper thead tr')]
    const headerCells = [...(headerRows.at(-1)?.children || [])]
      .filter(cell => cell.matches?.('th.el-table__cell') && getComputedStyle(cell).display !== 'none')
    const labels = headerCells.map(cell => textOf(cell.querySelector('.cell')) || '信息')
    const rows = [...table.querySelectorAll('.el-table__body-wrapper tr.el-table__row')]
    const cellsByRow = rows.map(rowCells)
    const roles = labels.map(label => indexLabels.has(label) ? 'index' : 'field')
    const spans = labels.map((label, index) => {
      if (roles[index] === 'index') return 'index'
      const cells = cellsByRow.map(cells => cells[index]).filter(Boolean)
      return resolveMobileFieldSpan({
        label,
        values: cells.map(cellValue),
        hasAction: cells.some(hasActionControl)
      })
    })

    table.setAttribute('data-mobile-card-table', '')
    rows.forEach((row, rowIndex) => {
      row.setAttribute('data-mobile-business-card', '')
      row.removeAttribute('data-mobile-has-index')
      const cells = cellsByRow[rowIndex]
      cells.forEach((cell, index) => {
        cell.dataset.mobileLabel = labels[index] || `信息 ${index + 1}`
        cell.dataset.mobileRole = roles[index] || 'field'
        cell.dataset.mobileSpan = spans[index] || 'half'
        if (cellValue(cell)) cell.removeAttribute('data-mobile-empty')
        else cell.setAttribute('data-mobile-empty', '')
        if (hasActionControl(cell)) {
          const actionContainer = cell.querySelector('.action-cell') || cell.querySelector('.cell')
          actionContainer?.setAttribute('data-mobile-record-actions', '')
          actionContainer?.querySelectorAll('.el-button, button').forEach(control => {
            control.dataset.mobileActionTone = actionToneOf(control)
          })
        }
      })
    })
  }
}

export function installMobileTableCards(root = document) {
  let queued = false
  const refresh = () => {
    if (queued) return
    queued = true
    queueMicrotask(() => {
      queued = false
      applyMobileTableCardLabels(root)
    })
  }

  refresh()
  const target = root.body || root.documentElement || root
  const observer = new MutationObserver(refresh)
  observer.observe(target, { childList: true, subtree: true })
  return () => observer.disconnect()
}
