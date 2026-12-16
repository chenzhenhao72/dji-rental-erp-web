const visibleRows = rows => (Array.isArray(rows) ? rows : [])
  .filter(row => String(row?.status || '').trim().toUpperCase() !== 'DISABLED')

const normalizeRate = (occupied, vacant) => {
  const rentable = occupied + vacant
  return rentable ? Math.round((occupied * 1000) / rentable) / 10 : 0
}

/**
 * Last-line UI guard: a malformed or stale response must never render DISABLED
 * equipment or inflate the schedule-board summary.
 */
export function normalizeScheduleOverview(data = {}) {
  const rows = visibleRows(data.rows)
  let occupiedCells = 0
  let vacantCells = 0
  let conflictRows = 0

  for (const row of rows) {
    let hasConflict = Boolean(row?.hasConflict)
    for (const cell of Array.isArray(row?.days) ? row.days : []) {
      if (cell?.state === 'VACANT') vacantCells += 1
      else if (cell?.state !== 'MAINTENANCE' && cell?.state !== 'BROKEN') occupiedCells += 1
      if (cell?.conflict) hasConflict = true
    }
    if (hasConflict) conflictRows += 1
  }

  return {
    ...data,
    dates: Array.isArray(data.dates) ? data.dates : [],
    rows,
    summary: data.summary == null ? null : {
      ...data.summary,
      equipmentCount: rows.length,
      occupiedCells,
      vacantCells,
      conflictRows,
      occupancyRate: normalizeRate(occupiedCells, vacantCells)
    },
    orderDetails: data.orderDetails && typeof data.orderDetails === 'object' ? data.orderDetails : {}
  }
}
