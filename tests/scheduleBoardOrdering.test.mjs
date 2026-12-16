import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import * as board from '../src/utils/scheduleBoardOrdering.js'

const row = (equipmentId, rentalDays, occupiedDays, extra = {}) => ({ equipmentId, name: `设备 #${equipmentId}`, categoryId: 1, categoryName: '相机', rentalDays, occupiedDays, ...extra })
test('default sorting uses actual rental days, nearest rental, natural equipment number, then id', () => {
  const rows = [row(10, 4, 12), row(2, 4, 5), row(3, 2, 14), row(4, 4, 6, { nextRentalDate: '2026-09-17' })]
  assert.deepEqual(board.sortScheduleRows?.(rows).map(r => r.equipmentId), [4, 2, 10, 3])
  assert.deepEqual(rows.map(r => r.equipmentId), [10, 2, 3, 4], 'input remains unchanged')
})
test('idle rows always sort last, and no-rental transit is not idle', () => {
  assert.deepEqual(board.sortScheduleRows?.([row(1, 0, 0), row(2, 0, 2)], 'equipment').map(r => r.equipmentId), [2, 1])
  assert.equal(board.isWindowIdle?.(row(3, 0, 0, { allFutureIdle: false })), true)
  assert.equal(board.isWindowIdle?.(row(4, 0, 0, { days: [{ state: 'MAINTENANCE' }] })), false)
  assert.equal(board.isWindowIdle?.(row(5, 0, 0, { days: [{ state: 'UNKNOWN' }] })), false)
})
test('desktop defaults to 30 days while mobile stays at 14 days', () => {
  assert.equal(board.defaultScheduleHorizon?.(false), 30)
  assert.equal(board.defaultScheduleHorizon?.(true), 14)
})
test('new idle category groups default collapsed while explicit expansion is preserved', () => {
  const rows = [
    row(1, 0, 0, { days: [{ state: 'VACANT' }] }),
    row(2, 3, 3, { days: [{ state: 'RENT' }] }),
    row(3, 0, 0, { categoryId: 2, days: [{ state: 'VACANT' }] }),
    row(4, 0, 0, { categoryId: 3, days: [{ state: 'MAINTENANCE' }] })
  ]
  assert.deepEqual(board.ensureIdleGroupsCollapsed?.(rows, { '1': false }), { '1': false, '2': true })
  assert.deepEqual(board.ensureIdleGroupsCollapsed?.(rows), { '1': true, '2': true })
})
test('dispatch and natural device ordering remain deterministic with missing dates', () => {
  const rows = [row(10, 8, 8), row(2, 2, 3, { nextDispatchDate: '2026-09-18' }), row(3, 4, 4, { nextDispatchDate: '2026-09-17' })]
  assert.deepEqual(board.sortScheduleRows?.(rows, 'dispatch').map(r => r.equipmentId), [3, 2, 10])
  assert.deepEqual(board.sortScheduleRows?.(rows, 'equipment').map(r => r.equipmentId), [2, 3, 10])
  assert.equal(board.normalizeScheduleSort?.('garbage'), 'rental')
})
test('category groups retain full counts when idle rows collapse or suggestions filter', () => {
  const rows = [row(1, 0, 0), row(2, 5, 8, { optimizationType: 'CONSOLIDATION', optimizationCount: 2 }), row(3, 3, 7), row(4, 0, 0, { categoryId: 2 }), row(5, 0, 0, { categoryId: 3, optimizationType: 'DIRECT_SHIP', optimizationCount: 1 })]
  const groups = board.buildScheduleGroups?.(rows, { collapsedIdle: { '1': true } })
  assert.equal(groups?.[0].equipmentCount, 3)
  assert.equal(groups?.[0].idleCount, 1)
  assert.equal(groups?.[0].suggestionCount, 2)
  assert.deepEqual(groups?.[0].rows.map(r => r.equipmentId), [2, 3])
  assert.deepEqual(board.buildScheduleGroups?.(rows, { onlyOptimizations: true, collapsedIdle: { '3': true } }).flatMap(g => g.rows.map(r => r.equipmentId)), [2, 5])
})
test('best plan stays selectable plus no more than three unique alternatives', () => {
  const item = { bestPlan: { equipmentId: 1 }, alternatives: [1,2,3,4,5].map(equipmentId => ({ equipmentId })) }
  assert.deepEqual(board.optimizationOptions?.(item).map(o => o.equipmentId), [1,2,3,4])
  assert.deepEqual(board.optimizationOptions?.({ alternatives: [{ equipmentId: 2 }] }).map(o => o.equipmentId), [2])
})
test('rental days fallback counts RENT only, never logistics occupation', () => {
  assert.equal(board.actualRentalDays?.({ days: [{ state: 'RENT' }, { state: 'SEND' }, { state: 'RETURN' }] }), 1)
})
test('UI connects shared ordering, consolidation, explicit review and teleported tokens', () => {
  const component = fs.readFileSync(new URL('../src/views/home/EquipmentScheduleBoard.vue', import.meta.url), 'utf8')
  const drawer = fs.readFileSync(new URL('../src/components/ScheduleOptimizationDrawer.vue', import.meta.url), 'utf8')
  assert.match(component, /buildScheduleGroups/)
  assert.match(component, /本期空闲/)
  assert.match(component, /onlyOptimizations/)
  assert.match(component, /schedule-board-sort/)
  assert.match(drawer, /CONSOLIDATION/)
  assert.match(drawer, /workbench-theme/)
  assert.match(drawer, /sourceSchedule/)
  assert.match(drawer, /if \(!allowApply.value/)
})
