<template>
  <el-dialog
    v-model="visible"
    :title="mode === 'capture' ? (captureKind === 'tracking' ? '扫描运单号' : '核验设备') : '扫一扫'"
    width="92%"
    style="max-width: 420px"
    class="workbench-sheet workbench-sheet--focused workbench-sheet--scan workbench-sheet--compact"
    destroy-on-close
    @open="onOpen"
    @closed="stopCamera"
  >
    <div class="scan-dialog">
      <!-- 摄像头取景框；浏览器不给权限或非 HTTPS 时整块隐藏，直接用下面的 SN 输入 -->
      <div v-show="cameraActive" class="cam-wrap">
        <video ref="videoRef" class="cam" muted playsinline></video>
        <div class="cam-frame" />
      </div>

      <div v-if="cameraError" class="cam-tip">
        <el-alert :title="cameraError" type="info" show-icon :closable="false" />
        <el-button v-if="canUpgradeHttps" type="primary" plain class="https-btn" @click="upgradeToHttps">
          改用 HTTPS 打开本页
        </el-button>
      </div>

      <el-button v-if="cameraError && !cameraActive && canUseCamera" @click="onOpen">重新打开摄像头</el-button>
      <div class="sn-block">
        <div class="sn-label">{{ captureKind === 'tracking' && mode === 'capture' ? '扫描或手动输入运单号' : '扫描或手动输入机身 SN' }}</div>
        <div class="sn-box">
          <el-input
            ref="snInputRef"
            v-model="sn"
            :placeholder="mode === 'capture' && captureKind === 'tracking' ? '输入或扫描运单号' : '输入或用扫码枪扫 SN'"
            clearable
            size="large"
            @keyup.enter="gotoBySn"
          />
          <el-button type="primary" size="large" :loading="resolving" @click="gotoBySn">{{ mode === 'capture' ? '确认识别' : '进入' }}</el-button>
        </div>
      </div>
    </div>
  </el-dialog>
</template>

<script setup>
import { ref, computed, nextTick, onUnmounted, watch, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { getEquipmentQrBySn } from '@/api/equipment'
import { classifyScanCode } from '@/utils/scanCodes'

const props = defineProps({
  modelValue: Boolean,
  mode: { type: String, default: 'navigate' },
  captureKind: { type: String, default: 'device' }
})
const emit = defineEmits(['update:modelValue', 'decoded'])
const visible = computed({
  get: () => props.modelValue,
  set: v => emit('update:modelValue', v)
})

const router = useRouter()
const videoRef = ref()
const snInputRef = ref()
const sn = ref('')
const resolving = ref(false)
const cameraActive = ref(false)
const cameraError = ref('')

/** 只有当前确实是 http 且不是本地调试时，才提示切到 https */
const canUpgradeHttps = computed(() =>
  window.location.protocol === 'http:' &&
  !['localhost', '127.0.0.1'].includes(window.location.hostname)
)

const upgradeToHttps = () => {
  window.location.href = `https://${window.location.host}${window.location.pathname}${window.location.search}${window.location.hash}`
}

const canUseCamera = computed(() => window.isSecureContext && !!navigator.mediaDevices?.getUserMedia)
let cameraGeneration = 0
let disposed = false
let multiFormatReader = null
let lastBarcodeAt = 0
let stream = null
let detector = null
let jsQR = null
let canvas = null
let canvasCtx = null
let rafId = null
let scanning = false
/** 原生识别连续多久没有任何结果就判定它不可用，永久切到 jsQR */
const NATIVE_GIVE_UP_MS = 2500
let nativeStartAt = 0
let cancelNativeDetection = null
/** jsQR 解码很吃 CPU，不必每帧都跑 */
const JSQR_INTERVAL_MS = 100
let lastJsqrAt = 0

/**
 * 准备 jsQR 兜底解码器（幂等）。
 * <p>不再「有原生就不加载」——原生在国内安卓上经常是个空壳，必须随时能接管。</p>
 */
const ensureJsQr = async () => {
  if (!jsQR) jsQR = (await import('jsqr')).default
  // 画布在 stopCamera 里被丢掉了，重开弹窗要重建。
  // 只判断 jsQR 的话，第二次打开就会拿着 null 的 canvasCtx 空转
  if (!canvasCtx) {
    canvas = document.createElement('canvas')
    canvasCtx = canvas.getContext('2d', { willReadFrequently: true })
  }
}

/**
 * 打开后置摄像头。
 *
 * <p>先按理想参数要：默认分辨率常常只有 640x480，标签上的小二维码解不出来；
 * 定焦则会让近距离的码一直是糊的。但这两项都可能不被支持，
 * 一旦抛 OverconstrainedError 就会把本来能用的相机整个搞挂，所以失败要降级重试。</p>
 */
const openCamera = async (generation) => {
  const preferred = {
    facingMode: { ideal: 'environment' },
    width: { ideal: 1280 },
    height: { ideal: 720 },
    advanced: [{ focusMode: 'continuous' }]
  }
  try {
    return await navigator.mediaDevices.getUserMedia({ video: preferred })
  } catch (e) {
    if (generation !== cameraGeneration || disposed || !visible.value || e?.name === 'NotAllowedError') throw e
    console.warn('[扫一扫] 高清/连续对焦不被支持，改用默认参数：', e)
    return await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' } }
    })
  }
}

/** 放弃原生识别，改用 jsQR */
const fallbackToJsQr = async (reason) => {
  if (!detector) return
  detector = null
  await ensureJsQr()
  console.warn('[扫一扫] 原生 BarcodeDetector 不可用，已切换到 jsQR：', reason)
}

const onOpen = async () => {
  sn.value = ''
  cameraError.value = ''
  await nextTick()
  if (!disposed && visible.value) await startCamera()
  if (!cameraActive.value) snInputRef.value?.focus()
}

const startCamera = async () => {
  stopCamera()
  const generation = cameraGeneration
  // 浏览器只在 HTTPS（或 localhost）下开放摄像头
  if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
    cameraError.value = '当前是 HTTP 访问，浏览器不允许调用摄像头。请直接输入机身 SN，或改用 HTTPS 打开本系统。'
    return
  }
  try {
    // 优先用浏览器原生的 BarcodeDetector（识别快且省电），jsQR 逐帧解码兜底。
    //
    // 这里不能只判断 'BarcodeDetector' in window。安卓 Chrome 上这个接口由
    // Google Play 服务的 ML Kit 提供，条码模块是按需下载的——国内手机普遍没有
    // Play 服务，接口在、构造也成功，但 detect() 永远返回空数组或直接抛错。
    // 表现就是「相机画面正常，二维码怎么都扫不出来」。
    // 所以既要查 getSupportedFormats()，还要在运行时给它一个超时兜底。
    await ensureJsQr()
    if (generation !== cameraGeneration || disposed || !visible.value) return
    if ('BarcodeDetector' in window) {
      try {
        const formats = await window.BarcodeDetector.getSupportedFormats()
        const wanted = props.mode === 'capture' ? ['qr_code', 'code_128', 'code_39', 'ean_13', 'ean_8', 'itf', 'codabar'] : ['qr_code']
        const supported = wanted.filter(format => formats?.includes(format))
        if (supported.length) {
          detector = new window.BarcodeDetector({ formats: supported })
          nativeStartAt = 0
        }
      } catch (e) {
        // 查询能力本身就失败，说明这套实现指望不上，直接走 jsQR
        console.warn('[扫一扫] BarcodeDetector 能力查询失败，改用 jsQR：', e)
      }
    }
    if (generation !== cameraGeneration || disposed || !visible.value) return
    const opened = await openCamera(generation)
    if (generation !== cameraGeneration || disposed || !visible.value || !videoRef.value) {
      opened.getTracks().forEach(track => track.stop())
      return
    }
    stream = opened
    videoRef.value.srcObject = stream
    // 必须先让取景框可见再 play()：元素处于 display:none 时，
    // 部分移动端浏览器（尤其 iOS Safari）不会解码画面，videoWidth 会一直是 0
    cameraActive.value = true
    await nextTick()
    // iOS 还要求 playsinline + 显式 play()，否则不出画面
    if (generation !== cameraGeneration || !videoRef.value) return
    await videoRef.value.play()
    if (generation !== cameraGeneration || disposed || !visible.value) return
    scanning = true
    tick()
  } catch (e) {
    if (generation !== cameraGeneration || disposed || !visible.value) return
    cameraError.value = e?.name === 'NotAllowedError'
      ? '摄像头权限被拒绝了。请在浏览器设置里允许访问相机，或直接输入机身 SN。'
      : '打不开摄像头，请直接输入机身 SN。'
    stopCamera()
  }
}

const tick = async () => {
  if (!scanning || !videoRef.value) return
  const generation = cameraGeneration
  try {
    let hit = detector ? await detectNative() : detectByJsQr()
    // Native engines may support QR but no 1D formats, or silently yield no hits.
    if (!hit && props.mode === 'capture') hit = await detectBarcodeFallback()
    if (generation !== cameraGeneration || !scanning || !visible.value) return
    if (hit && acceptCode(hit, 'camera')) return
  } catch (e) {
    if (generation !== cameraGeneration || !scanning) return
    if (detector) await fallbackToJsQr(e)
  }
  if (generation === cameraGeneration && scanning) rafId = requestAnimationFrame(tick)
}

const detectBarcodeFallback = async () => {
  const video = videoRef.value
  if (!video?.videoWidth || !canvasCtx || Date.now() - lastBarcodeAt < 300) return null
  lastBarcodeAt = Date.now()
  const generation = cameraGeneration
  if (!multiFormatReader) {
    const { BrowserMultiFormatReader } = await import('@zxing/browser')
    if (generation !== cameraGeneration || !scanning) return null
    multiFormatReader = new BrowserMultiFormatReader()
  }
  if (generation !== cameraGeneration || !scanning || !canvasCtx) return null
  const scale = Math.min(1, 1280 / video.videoWidth)
  canvas.width = Math.round(video.videoWidth * scale)
  canvas.height = Math.round(video.videoHeight * scale)
  canvasCtx.drawImage(video, 0, 0, canvas.width, canvas.height)
  try { return multiFormatReader.decodeFromCanvas(canvas).getText() } catch { return null }
}

const acceptCode = (raw, source) => {
  if (props.mode === 'capture') {
    const decoded = classifyScanCode(raw, props.captureKind)
    if (!decoded) {
      if (source === 'manual') ElMessage.warning('请核对识别码，外部链接不作为设备或运单号使用')
      return false
    }
    stopCamera()
    emit('decoded', { ...decoded, source })
    visible.value = false
    return true
  }
  const token = extractToken(raw)
  if (!token) return false
  stopCamera()
  goto(token)
  return true
}

/**
 * 原生识别。
 * <p>带一个超时兜底：不抛错但一直返回空数组，是缺少 Play 服务条码模块时的典型表现，
 * 光靠 catch 抓不到。持续这么久还没出过任何结果就认定它不可用。</p>
 */
const detectNative = async () => {
  const engine = detector
  const codes = await new Promise((resolve, reject) => {
    const cleanup = () => {
      clearTimeout(timer)
      if (cancelNativeDetection === cancel) cancelNativeDetection = null
    }
    const cancel = () => { cleanup(); reject(new Error('识别已停止')) }
    const timer = setTimeout(() => { cleanup(); reject(new Error('原生条码识别超时')) }, 800)
    cancelNativeDetection = cancel
    // Catch a late native resolution/rejection too; neither can reopen a stopped session.
    Promise.resolve().then(() => engine.detect(videoRef.value)).then(
      value => { cleanup(); resolve(value) },
      error => { cleanup(); reject(error) }
    )
  })
  if (codes?.length) {
    nativeStartAt = 0
    return codes[0]?.rawValue || null
  }
  // 从第一帧真正解出画面时开始计时，不然会把相机启动的时间也算进去
  if (!nativeStartAt) {
    if (videoRef.value?.videoWidth) nativeStartAt = Date.now()
  } else if (Date.now() - nativeStartAt > NATIVE_GIVE_UP_MS) {
    await fallbackToJsQr(`${NATIVE_GIVE_UP_MS}ms 内没有任何识别结果`)
  }
  return null
}

/** jsQR 只吃 ImageData，所以要先把当前帧画到离屏 canvas 上 */
const detectByJsQr = () => {
  const video = videoRef.value
  if (!video?.videoWidth || !canvasCtx) return null
  // 解码很吃 CPU，按固定间隔跑就够了，没必要每帧都来一次
  const now = Date.now()
  if (now - lastJsqrAt < JSQR_INTERVAL_MS) return null
  lastJsqrAt = now

  // 缩到 640 以内再解码：全分辨率在手机上太卡，但太小又会让标签上的码丢失细节
  const scale = Math.min(1, 640 / video.videoWidth)
  canvas.width = Math.round(video.videoWidth * scale)
  canvas.height = Math.round(video.videoHeight * scale)
  canvasCtx.drawImage(video, 0, 0, canvas.width, canvas.height)
  const image = canvasCtx.getImageData(0, 0, canvas.width, canvas.height)
  // attemptBoth 会额外试一次反色，屏幕上显示的码、深色背景的标签都能扫到，
  // 代价是慢一倍——已经按间隔限流了，这点开销可以接受
  const result = jsQR(image.data, image.width, image.height, { inversionAttempts: 'attemptBoth' })
  return result?.data || null
}

/** 二维码内容是 https://域名/eq/<token>，也兼容直接扫到裸 token 的情况 */
const extractToken = (raw) => {
  const text = String(raw || '').trim()
  const decoded = classifyScanCode(text, 'device')
  if (decoded?.codeType === 'TOKEN') return decoded.code
  return /^[A-Za-z0-9_-]{16,64}$/.test(text) ? text : null
}

const goto = (token) => {
  visible.value = false
  const target = `/eq/${token}`
  // 扫到的就是当前这台时，router.push 是一次重复导航，什么都不会发生。
  // 不提示的话用户只会看到弹窗关了、页面没动，以为是扫码失败
  if (router.currentRoute.value.path === target) {
    ElMessage.info('已经是当前这台设备了')
    return
  }
  router.push(target)
}

const gotoBySn = async () => {
  const value = sn.value.trim()
  if (props.mode === 'capture') { acceptCode(value, 'manual'); return }
  if (!value) {
    ElMessage.warning('请输入机身 SN')
    return
  }
  stopCamera()
  const generation = cameraGeneration
  resolving.value = true
  try {
    const res = await getEquipmentQrBySn(value)
    if (generation === cameraGeneration && !disposed && visible.value && res.data?.token) goto(res.data.token)
  } catch (e) {
    if (e?.isAuthError) ElMessage.error(e.message || '没有查看设备的权限')
  } finally {
    resolving.value = false
  }
}

const stopCamera = () => {
  cameraGeneration += 1
  cancelNativeDetection?.()
  scanning = false
  cameraActive.value = false
  if (rafId) cancelAnimationFrame(rafId)
  rafId = null
  if (stream) {
    // 必须逐条 stop，否则手机上摄像头指示灯会一直亮着
    stream.getTracks().forEach(t => t.stop())
    stream = null
  }
  if (videoRef.value) videoRef.value.srcObject = null
  detector = null
  nativeStartAt = 0
  lastJsqrAt = 0
  lastBarcodeAt = 0
  // jsQR 模块本身留着复用，只丢掉画布，省得每次开弹窗都重新 import
  canvas = null
  canvasCtx = null
}

const onVisibilityChange = () => {
  if (document.hidden) {
    stopCamera()
    if (visible.value) cameraError.value = '页面已切到后台，请重新打开摄像头或手动输入'
  }
}
watch(() => props.modelValue, value => { if (!value) stopCamera() })
watch(() => [props.mode, props.captureKind], () => { stopCamera(); sn.value = ''; if (visible.value) onOpen() })
onMounted(() => document.addEventListener('visibilitychange', onVisibilityChange))
onUnmounted(() => { disposed = true; stopCamera(); document.removeEventListener('visibilitychange', onVisibilityChange) })
</script>

<style scoped>
.cam-wrap {
  position: relative;
  width: 100%;
  aspect-ratio: 1 / 1;
  border-radius: 10px;
  overflow: hidden;
  background: #000;
}
.cam {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.cam-frame {
  position: absolute;
  inset: 18%;
  border: 2px solid rgba(255, 255, 255, 0.85);
  border-radius: 8px;
  pointer-events: none;
}
.cam-tip {
  margin-bottom: 4px;
}
.https-btn {
  width: 100%;
  margin-top: 10px;
}
.sn-block {
  margin-top: 14px;
}
.sn-label {
  font-size: 13px;
  color: var(--text-3);
  margin-bottom: 8px;
}
.sn-box {
  display: flex;
  gap: 8px;
}
.sn-box :deep(.el-input) {
  flex: 1;
}
</style>
