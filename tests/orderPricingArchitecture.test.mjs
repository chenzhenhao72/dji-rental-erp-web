import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const source = fs.readFileSync(path.join(here, '../src/views/home/order/OrderFormDialog.vue'), 'utf8')

// The live form names this handler onEquipmentChange. Keep the contract tied to
// its behavior instead of the retired applyEquipmentChange identifier.
const equipmentChangeBody = source.match(
  /const onEquipmentChange = \(id\) => \{([\s\S]*?)\n\}/
)?.[1] || ''

test('edit equipment changes preserve the current fee and request manual repricing', () => {
  assert.match(source, /const originalEquipmentId = ref\(/)
  assert.match(source, /const equipmentChangedNeedsReprice = ref\(/)
  assert.match(source, /const equipmentChangeNotice = ref\(/)
  assert.match(source, /设备已更换，当前沿用原价，请确认是否重新计价/)
  assert.match(equipmentChangeBody, /props\.editId\s*&&\s*formReady\.value/)
  assert.match(equipmentChangeBody, /equipmentChangedNeedsReprice\.value\s*=\s*true/)
  assert.doesNotMatch(
    equipmentChangeBody.match(/if\s*\(props\.editId[\s\S]*?\n\s*\}/)?.[0] || '',
    /recalcRentalFee\(true\)/
  )
})

test('new orders retain automatic repricing and the button has an attention state', () => {
  assert.match(equipmentChangeBody, /return recalcRentalFee\(true\)/)
  assert.match(source, /feeManuallyEdited\s*\|\|\s*equipmentChangedNeedsReprice/)
  assert.match(source, /reprice-attention/)
})

test('repricing explanation is rendered after the repricing button', () => {
  const feeHint = source.match(
    /<div v-if="priceHint" class="price-hint fee-hint">([\s\S]*?)<\/div>/
  )?.[1] || ''
  const buttonPosition = feeHint.indexOf('<el-button')
  const hintPosition = feeHint.indexOf('{{ priceHint }}')

  assert.ok(buttonPosition >= 0, 'repricing button should remain in the fee hint')
  assert.ok(hintPosition >= 0, 'repricing explanation should remain in the fee hint')
  assert.ok(buttonPosition < hintPosition, 'repricing explanation should follow the button')
})

test('manual repricing and saving clear the equipment-change notice', () => {
  assert.match(source, /equipmentChangedNeedsReprice\.value\s*=\s*false/)
  const submitBody = source.match(/const handleSubmit = async \(\) => \{([\s\S]*?)\n\}/)?.[1] || ''
  assert.match(submitBody, /equipmentChangedNeedsReprice\.value\s*=\s*false/)
})
