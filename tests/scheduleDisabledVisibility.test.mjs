import assert from 'node:assert/strict'
import test from 'node:test'
import { normalizeScheduleOverview } from '../src/utils/scheduleVisibility.js'

test('schedule overview excludes disabled rows and recomputes visible totals', () => {
  const overview = normalizeScheduleOverview({
    dates: ['2026-09-16', '2026-09-17'],
    rows: [
      { equipmentId: 1, status: 'AVAILABLE', days: [{ state: 'VACANT' }, { state: 'RENT' }] },
      { equipmentId: 2, status: 'DISABLED', days: [{ state: 'VACANT' }, { state: 'VACANT' }] },
      { equipmentId: 3, status: 'MAINTENANCE', days: [{ state: 'MAINTENANCE' }, { state: 'MAINTENANCE' }] }
    ],
    summary: { equipmentCount: 3, occupiedCells: 1, vacantCells: 3, conflictRows: 0, occupancyRate: 25 }
  })

  assert.deepEqual(overview.rows.map(row => row.equipmentId), [1, 3])
  assert.deepEqual(overview.summary, {
    equipmentCount: 2,
    occupiedCells: 1,
    vacantCells: 1,
    conflictRows: 0,
    occupancyRate: 50
  })
})
