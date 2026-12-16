import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const read = path => fs.readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

test('schedule board exposes optimization drawer, manual rescan and semantic colors', () => {
  const board = read('src/views/home/EquipmentScheduleBoard.vue')
  assert.match(board, /ScheduleOptimizationDrawer/)
  assert.match(board, /optimizationCount/)
  assert.match(board, /optimizationType/)
  assert.match(board, /DIRECT_SHIP/)
  assert.match(board, /CONFLICT_RESOLUTION/)
})

test('application shell polls unread optimization summary and forwards the badge count', () => {
  const home = read('src/views/home/Home.vue')
  const shell = read('src/layouts/AppShell.vue')
  const sidebar = read('src/layouts/DesktopSidebar.vue')
  assert.match(home, /getScheduleOptimizationSummary/)
  assert.match(home, /scheduleOptimizationCount/)
  assert.match(shell, /scheduleOptimizationCount/)
  assert.match(sidebar, /scheduleOptimizationCount/)
  assert.match(sidebar, /data-schedule-optimization-badge/)
})

test('optimization drawer requires explicit preview before apply', () => {
  const drawer = read('src/components/ScheduleOptimizationDrawer.vue')
  assert.match(drawer, /previewScheduleOptimization/)
  assert.match(drawer, /applyScheduleOptimization/)
  assert.match(drawer, /确认调整/)
  assert.match(drawer, /最多三个备选|备选方案/)
})

test('optimization drawer treats a two-order swap as one explicit grouped action', () => {
  const drawer = read('src/components/ScheduleOptimizationDrawer.vue')
  assert.match(drawer, /TWO_ORDER_SWAP/)
  assert.match(drawer, /双单互换/)
  assert.match(drawer, /beforeMoves/)
  assert.match(drawer, /deviceTimelines/)
  assert.match(drawer, /directShipConfirmed/)
  assert.match(drawer, /确认互换并保存直发计划/)
})

test('non-empty optimization groups start expanded and remain manually collapsible', () => {
  const drawer = read('src/components/ScheduleOptimizationDrawer.vue')
  assert.match(drawer, /const collapsedGroups = ref\(\[\]\)/)
  assert.match(drawer, /const resetCollapsedGroups = \(\) => \{ collapsedGroups\.value = \[\] \}/)
  assert.match(drawer, /@click="toggleGroup\(group\.type\)"/)
  assert.match(drawer, /groups\.value\.filter\(group => group\.items\.length > 0\)/)
})
