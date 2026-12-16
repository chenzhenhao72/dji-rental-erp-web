import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

const root = new URL('../', import.meta.url)

test('video compression is delegated to a module worker', async () => {
  const source = await readFile(new URL('src/utils/mediaCompress.js', root), 'utf8')
  assert.match(source, /new Worker\(/)
  assert.match(source, /videoCompress\.worker\.js/)
  assert.doesNotMatch(source, /new MediaRecorder\(/)
})

test('worker uses WebCodecs through Mediabunny and forces a bounded transcode', async () => {
  const source = await readFile(new URL('src/workers/videoCompress.worker.js', root), 'utf8')
  assert.match(source, /from 'mediabunny'/)
  assert.match(source, /forceTranscode:\s*true/)
  assert.match(source, /hardwareAcceleration:\s*'no-preference'/)
  assert.match(source, /codec:\s*'avc'/)
})

test('OSS upload has a server relay fallback for browser network/CORS failures', async () => {
  const source = await readFile(new URL('src/api/oss.js', root), 'utf8')
  assert.match(source, /uploadViaServer/)
  assert.match(source, /ERR_NETWORK/)
  assert.match(source, /\/api\/oss\/upload/)
  assert.match(source, /SERVER_FALLBACK_MAX_SIZE/)
  assert.match(source, /server-relay-start/)
  assert.match(source, /server-relay-complete/)
})

test('order form labels the synchronous server relay and final order save stages', async () => {
  const source = await readFile(new URL('src/views/home/order/OrderFormDialog.vue', root), 'utf8')
  assert.match(source, /server-relay/)
  assert.match(source, /relayCount/)
  assert.match(source, /uploadIndeterminate/)
  assert.match(source, /indeterminate/)
  assert.match(source, /if \(relayActive\) return/)
  assert.match(source, /服务端正在写入 OSS/)
  assert.match(source, /正在保存订单资料/)
})
