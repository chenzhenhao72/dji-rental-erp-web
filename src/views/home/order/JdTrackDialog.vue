<template>
  <el-dialog
    v-model="visible"
    title="京东物流跟踪"
    width="620px"
    class="workbench-sheet jd-track-sheet jd-track-dialog workbench-sheet--standard"
    align-center
    :class="{ 'jd-track-dialog--waiting': phase === 'waiting' }"
    :modal="phase !== 'waiting'"
    :z-index="phase === 'waiting' ? 2000 : undefined"
    destroy-on-close
    @closed="handleClose"
  >
    <!-- 轨迹展示 -->
    <div v-if="phase === 'tracks'">
      <el-alert
        v-if="tracksStale"
        type="warning"
        :closable="false"
        show-icon
        style="margin-bottom: 12px;"
        title="以下为历史缓存轨迹，可能不是最新状态。点「刷新最新」重新验证查询。"
      />
      <p class="track-number"><strong>运单号：</strong>{{ data.mailNo || trackingNo }}</p>
      <el-timeline v-if="data.routes?.length">
        <el-timeline-item v-for="(route, i) in routesReversed" :key="i" :color="i === 0 ? 'var(--primary)' : ''">
          <div class="track-item">
            <div class="track-remark">{{ route.remark }}</div>
            <div class="track-time">{{ route.acceptTime }}</div>
            <div v-if="route.acceptAddress" class="track-address">{{ route.acceptAddress }}</div>
          </div>
        </el-timeline-item>
      </el-timeline>
      <p v-else class="empty-tracks">暂无轨迹</p>
      <div v-if="tracksStale" style="margin-top: 12px; text-align: center;">
        <el-button type="primary" @click="refreshLatest">刷新最新</el-button>
      </div>
    </div>

    <!-- 错误 -->
    <div v-else-if="phase === 'error'" class="track-error">
      <p>{{ errorMsg }}</p>
      <el-button type="primary" link style="margin-top: 8px;" @click="retry">重试</el-button>
    </div>

    <!-- 主流程 -->
    <div v-else>
      <p style="margin-bottom: 8px;"><strong>运单号：</strong>{{ trackingNo }}</p>

      <el-tabs v-model="activeTab">
        <el-tab-pane label="验证查询" name="verify">
          <el-alert
            type="info"
            :closable="false"
            show-icon
            style="margin-bottom: 12px;"
          >
            <template #title>助手脚本（可选，用于自动录入）</template>
            <p style="font-size: 12px; line-height: 1.6; margin: 4px 0 0;">
              不安装脚本也可在京东窗口查看官网物流，再手动粘贴 JSON 录入。<br>
              安装脚本后可自动回传轨迹：<br>
              1. 安装 <a href="https://www.tampermonkey.net/" target="_blank" rel="noopener">Tampermonkey</a><br>
              2. 新建脚本，粘贴
              <el-link type="primary" :href="scriptUrl" target="_blank" style="font-size: 12px;">jd-track-capture.user.js</el-link>
              内容并保存
            </p>
          </el-alert>

          <div class="action-block">
            <el-button type="primary" :loading="phase === 'waiting'" @click="openVerifyPopup">
              {{ phase === 'waiting' ? '等待验证中…' : '打开验证窗口' }}
            </el-button>
            <el-button v-if="phase === 'waiting'" @click="handleClosePopup">关闭小窗</el-button>
          </div>

          <div v-if="phase === 'waiting'" class="waiting-box">
            <el-icon class="is-loading" :size="20"><Loading /></el-icon>
            <span>{{ waitingHint }}</span>
          </div>
          <div v-else-if="phase === 'importing'" class="waiting-box">
            <el-icon class="is-loading" :size="20"><Loading /></el-icon>
            <span>已收到数据，正在入库…</span>
          </div>
          <p v-if="hint" class="hint-text">{{ hint }}</p>
        </el-tab-pane>

        <el-tab-pane label="已存节点" name="stored">
          <div v-loading="storedLoading" class="stored-panel">
            <p v-if="!storedLoading && !storedRoutes.length" class="empty-stored">
              暂无已存轨迹节点，验证查询或手动粘贴录入后将显示在此
            </p>
            <template v-else-if="storedRoutes.length">
              <p class="stored-summary">共 {{ storedRoutes.length }} 条已存节点（本地数据库）</p>
              <el-timeline class="stored-timeline">
                <el-timeline-item
                  v-for="(route, i) in storedRoutesReversed"
                  :key="i"
                  :color="i === 0 ? '#409eff' : ''"
                >
                  <div class="stored-item">
                    <div class="stored-remark">{{ route.remark }}</div>
                    <div class="stored-time">{{ route.acceptTime }}</div>
                    <div v-if="route.acceptAddress" class="stored-addr">{{ route.acceptAddress }}</div>
                  </div>
                </el-timeline-item>
              </el-timeline>
              <el-button type="primary" link @click="viewStoredTracks">展开查看</el-button>
            </template>
          </div>
        </el-tab-pane>

        <el-tab-pane label="手动粘贴" name="paste">
          <el-input
            v-model="jsonData"
            type="textarea"
            :rows="10"
            placeholder="请粘贴京东 trackNoPin 接口的 Response JSON"
            style="font-family: monospace; font-size: 12px;"
          />
          <p class="paste-tip">
            在京东页 F12 → Network → trackNoPin → 复制 Response 粘贴到此处
          </p>
          <el-button type="primary" :loading="phase === 'importing'" style="margin-top: 8px;" @click="submitManualPaste">
            确认录入
          </el-button>
        </el-tab-pane>
      </el-tabs>
    </div>
  </el-dialog>
</template>

<script setup>
import { ref, computed, onBeforeUnmount, watch } from 'vue'
import { Loading } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import { importJdTrace } from '@/api/jdImport'
import { queryJdTrack } from '@/api/logistics'
import { parseJdTrackJson, toTrackDisplayData } from '@/utils/jdTrack'

const SCRIPT_ACK_KEY = 'dji_jd_track_script_ack'
const JD_SEARCH_URL = 'https://www.jdl.com/orderSearch/?waybillCodes='

const props = defineProps({
  modelValue: Boolean
})
const emit = defineEmits(['update:modelValue', 'imported'])

const visible = computed({
  get: () => props.modelValue,
  set: v => emit('update:modelValue', v)
})

const phase = ref('ready') // ready | waiting | importing | tracks | error
const activeTab = ref('verify')
const trackingNo = ref('')
const orderId = ref(null)
const data = ref({})
const errorMsg = ref('')
const hint = ref('')
const jsonData = ref('')
const tracksStale = ref(false)
const storedLoading = ref(false)
const storedRoutes = ref([])
const scriptAcknowledged = ref(localStorage.getItem(SCRIPT_ACK_KEY) === '1')

let jdPopup = null
let jdPopupIsTab = false
let popupCheckTimer = null
let popupFocusTimer = null

const scriptUrl = computed(() => {
  const base = (import.meta.env.BASE_URL || '/').replace(/\/$/, '')
  return `${window.location.origin}${base}/jd-track-capture.user.js`
})

const routesReversed = computed(() => [...(data.value.routes ?? [])].reverse())
const storedRoutesReversed = computed(() => [...storedRoutes.value].reverse())

const waitingHint = computed(() => {
  if (scriptAcknowledged.value) {
    return '请在京东页面完成验证，安装助手脚本后轨迹将自动回传…'
  }
  return '请在京东页面完成验证并查看官网物流，可复制 JSON 到「手动粘贴」录入'
})

watch(activeTab, (tab) => {
  if (tab === 'stored') loadStoredNodes()
})

function ackScript() {
  scriptAcknowledged.value = true
  localStorage.setItem(SCRIPT_ACK_KEY, '1')
}

function resetState() {
  phase.value = 'ready'
  activeTab.value = 'verify'
  data.value = {}
  errorMsg.value = ''
  hint.value = ''
  jsonData.value = ''
  tracksStale.value = false
  storedRoutes.value = []
  closePopup()
}

function closeJdPopupOnly() {
  if (popupCheckTimer) {
    clearInterval(popupCheckTimer)
    popupCheckTimer = null
  }
  if (popupFocusTimer) {
    clearInterval(popupFocusTimer)
    popupFocusTimer = null
  }
  if (jdPopup && !jdPopup.closed) {
    try { jdPopup.close() } catch (_) {}
  }
  jdPopup = null
  jdPopupIsTab = false
}

/** 关小窗/标签页时一并关闭 ERP 跟踪 Dialog */
function handlePopupClosed() {
  closeJdPopupOnly()
  if (phase.value === 'importing') return
  visible.value = false
}

function handleClosePopup() {
  closeJdPopupOnly()
  visible.value = false
}

function closePopup() {
  closeJdPopupOnly()
  if (phase.value === 'waiting' && scriptAcknowledged.value) phase.value = 'ready'
}

function handleClose() {
  window.removeEventListener('message', onJdMessage)
  trackingNo.value = ''
  orderId.value = null
  resetState()
}

function showTracks(trackData, { stale = false, notify = true } = {}) {
  data.value = trackData
  tracksStale.value = stale
  phase.value = 'tracks'
  hint.value = ''
  closePopup()
  if (notify) emit('imported')
}

async function loadStoredNodes() {
  if (!trackingNo.value) return
  storedLoading.value = true
  try {
    const res = await queryJdTrack(trackingNo.value)
    storedRoutes.value = res.data?.success && res.data.routes?.length ? res.data.routes : []
  } catch {
    storedRoutes.value = []
  } finally {
    storedLoading.value = false
  }
}

function viewStoredTracks() {
  if (!storedRoutes.value.length) return
  showTracks(
    { mailNo: trackingNo.value, routes: storedRoutes.value, success: true },
    { stale: true, notify: false }
  )
}

async function tryLoadLocalFallback() {
  const res = await queryJdTrack(trackingNo.value)
  if (res.data?.success && res.data.routes?.length) {
    showTracks(res.data, { stale: true, notify: false })
    return true
  }
  return false
}

async function loadFreshTracks() {
  const res = await queryJdTrack(trackingNo.value)
  if (res.data?.success && res.data.routes?.length) {
    showTracks(res.data, { stale: false, notify: false })
    return true
  }
  return false
}

async function importAndShow(jsonStr) {
  if (!jsonStr?.trim()) return
  phase.value = 'importing'
  hint.value = ''
  closePopup()
  try {
    const res = await importJdTrace(jsonStr, orderId.value, trackingNo.value)
    if (res.data > 0) {
      const ok = await loadFreshTracks()
      if (ok) {
        ElMessage.success(`成功录入 ${res.data} 条轨迹`)
        emit('imported')
        if (activeTab.value === 'stored') loadStoredNodes()
        return
      }
      const display = toTrackDisplayData(parseJdTrackJson(jsonStr))
      if (display?.routes?.length) {
        showTracks(display, { stale: false, notify: true })
        ElMessage.success(`成功录入 ${res.data} 条轨迹`)
        return
      }
    }
    throw new Error('录入失败，请检查 JSON 格式')
  } catch (e) {
    phase.value = 'error'
    errorMsg.value = e.message || '入库失败'
    ElMessage.error(errorMsg.value)
  }
}

async function handleAutoImport(jsonStr) {
  if (!jsonStr?.trim()) return
  if (phase.value === 'importing') return
  try {
    const parsed = parseJdTrackJson(jsonStr)
    if (!parsed?.routes?.length) {
      phase.value = 'waiting'
      hint.value = '未解析到轨迹节点，请完成验证后重试'
      return
    }
  } catch (_) {
    phase.value = 'waiting'
    hint.value = '数据格式异常，请完成验证后重试'
    return
  }
  await importAndShow(jsonStr)
}

function isTrustedJdOrigin(origin) {
  try {
    const host = new URL(origin).hostname.toLowerCase()
    return host === 'jdl.com' || host === 'www.jdl.com' || host.endsWith('.jdl.com')
  } catch {
    return false
  }
}

function isFromJdPopupTree(e) {
  if (!jdPopup || jdPopup.closed) return false
  if (e.source === jdPopup) return true
  // 油猴常在 JD 弹窗内嵌 iframe 里 postMessage；同源可上溯到 opener 窗
  try {
    let w = e.source
    for (let depth = 0; depth < 10 && w; depth++) {
      if (w === jdPopup) return true
      if (w.parent === w) break
      w = w.parent
    }
    return false
  } catch {
    // 跨域无法 walk parent：交给 origin + 运单号精确匹配兜底
    return true
  }
}

function onJdMessage(e) {
  if (!isFromJdPopupTree(e)) return
  if (!isTrustedJdOrigin(e.origin)) return
  if (e.data?.type === 'JD_TRACK_CAPTURE_READY') {
    ackScript()
    hint.value = '助手脚本已就绪，请完成验证'
    return
  }
  if (e.data?.type !== 'JD_TRACK_JSON') return
  const json = e.data.json
  if (!json) return
  const receivedTrackingNo = String(e.data.trackingNo || '').trim()
  const expectedTrackingNo = String(trackingNo.value || '').trim()
  if (!receivedTrackingNo || !expectedTrackingNo || receivedTrackingNo !== expectedTrackingNo) {
    hint.value = receivedTrackingNo
      ? `收到运单 ${receivedTrackingNo}，与当前 ${expectedTrackingNo || '空'} 不一致，已拒绝录入`
      : '回传数据缺少运单号，已拒绝录入'
    ElMessage.warning('回传运单号缺失或与当前订单不一致，未录入')
    return
  }
  handleAutoImport(json)
}

function isPageFullscreen() {
  return !!(document.fullscreenElement || document.webkitFullscreenElement)
}

function isBrowserMaximizedOrFullscreen() {
  const sw = window.screen?.availWidth || window.innerWidth
  const sh = window.screen?.availHeight || window.innerHeight
  return window.outerWidth >= sw - 24 && window.outerHeight >= sh - 24
}

function shouldUseNewTab() {
  return isPageFullscreen() || isBrowserMaximizedOrFullscreen()
}

function getPopupRect() {
  const margin = 16
  const availW = window.screen.availWidth || window.innerWidth
  const availH = window.screen.availHeight || window.innerHeight
  const availLeft = window.screen.availLeft ?? 0
  const availTop = window.screen.availTop ?? 0

  const winLeft = window.screenLeft ?? window.screenX ?? 0
  const winTop = window.screenTop ?? window.screenY ?? 0
  const winW = window.outerWidth || window.innerWidth
  const winH = window.outerHeight || window.innerHeight



  const POPUP_W = 620
  const POPUP_H = 750
  const width = Math.min(POPUP_W, Math.round(winW * 0.94), availW - margin * 2)
  const height = Math.min(POPUP_H, Math.round(winH * 0.88), availH - margin * 2)

  let left = Math.round(winLeft + (winW - width) / 2)
  let top = Math.round(winTop + Math.max(margin, (winH - height) * 0.28))

  left = Math.max(availLeft + margin, Math.min(left, availLeft + availW - width - margin))
  top = Math.max(availTop + margin, Math.min(top, availTop + availH - height - margin))

  return { width, height, left, top }
}

function getPopupFeatures(rect) {
  const { width, height, left, top } = rect
  return `popup=yes,width=${width},height=${height},left=${left},top=${top},scrollbars=yes,resizable=yes`
}

function applyPopupLayout({ resize = false } = {}) {
  if (!jdPopup || jdPopup.closed || jdPopupIsTab) return
  try {
    const rect = getPopupRect()
    if (resize) jdPopup.resizeTo(rect.width, rect.height)
    jdPopup.moveTo(rect.left, rect.top)
    jdPopup.focus()
  } catch (_) {}
}

function startPopupWatchers() {
  if (popupCheckTimer) clearInterval(popupCheckTimer)
  popupCheckTimer = setInterval(() => {
    if (jdPopup && jdPopup.closed) handlePopupClosed()
  }, 800)
}

function openVerifyPopup() {
  if (!trackingNo.value) return
  closeJdPopupOnly()

  const url = JD_SEARCH_URL + encodeURIComponent(trackingNo.value)
  phase.value = 'waiting'

  if (shouldUseNewTab()) {
    jdPopup = window.open(url, '_blank')
    jdPopupIsTab = true
    if (!jdPopup) {
      ElMessage.warning('新标签被浏览器拦截，请允许弹出窗口后重试')
      phase.value = 'ready'
      return
    }
    hint.value = scriptAcknowledged.value
      ? '全屏/最大化下已在新标签打开京东页，完成验证后脚本仍会自动录入'
      : '全屏/最大化下已在新标签打开京东页，请查看物流；可复制 JSON 到「手动粘贴」'
    ElMessage.info('已在新标签打开京东验证页')
    startPopupWatchers()
    return
  }

  const rect = getPopupRect()
  const winName = `jd_track_${trackingNo.value}_${Date.now()}`
  jdPopup = window.open(url, winName, getPopupFeatures(rect))
  jdPopupIsTab = false

  if (!jdPopup) {
    ElMessage.warning('弹窗被浏览器拦截，请允许本站弹出窗口后重试')
    phase.value = 'ready'
    return
  }

  applyPopupLayout({ resize: true })
  requestAnimationFrame(() => applyPopupLayout({ resize: true }))
  if (popupFocusTimer) clearInterval(popupFocusTimer)
  popupFocusTimer = setInterval(() => applyPopupLayout(), 4000)

  hint.value = scriptAcknowledged.value
    ? '京东小窗已打开，完成验证后轨迹将自动回传'
    : '京东小窗已打开，请查看物流；可复制 JSON 到「手动粘贴」'
  startPopupWatchers()
}

function refreshLatest() {
  tracksStale.value = false
  data.value = {}
  phase.value = 'ready'
  activeTab.value = 'verify'
  openVerifyPopup()
}

async function submitManualPaste() {
  if (!jsonData.value.trim()) {
    ElMessage.warning('请粘贴京东 JSON 数据')
    return
  }
  await importAndShow(jsonData.value)
}

async function retry() {
  errorMsg.value = ''
  tracksStale.value = false
  phase.value = 'ready'
  activeTab.value = 'verify'
  openVerifyPopup()
}

const load = async (no, oid = null, options = {}) => {
  closePopup()
  window.removeEventListener('message', onJdMessage)
  resetState()
  trackingNo.value = no
  orderId.value = oid
  visible.value = true
  window.addEventListener('message', onJdMessage)

  if (options.tab === 'paste') {
    activeTab.value = 'paste'
    phase.value = 'ready'
    hint.value = ''
    return
  }

  if (options.tab === 'stored') {
    activeTab.value = 'stored'
    phase.value = 'ready'
    hint.value = ''
    loadStoredNodes()
    return
  }

  // 优先查最新：直接打开京东验证窗口，不先读本地缓存
  phase.value = 'ready'
  hint.value = '正在打开验证窗口以获取最新轨迹…'
  openVerifyPopup()
}

defineExpose({ load })

onBeforeUnmount(() => {
  window.removeEventListener('message', onJdMessage)
  closePopup()
})
</script>

<style scoped>
.action-block {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  margin-bottom: 12px;
}
.waiting-box {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 16px;
  background: var(--bg-hover);
  border-radius: 8px;
  color: var(--text-2);
  font-size: 13px;
}
.hint-text {
  color: var(--warning);
  font-size: 12px;
  margin-top: 8px;
}
.paste-tip {
  margin-top: 8px;
  color: var(--text-2);
  font-size: 12px;
}
.stored-panel {
  min-height: 120px;
}
.empty-stored {
  color: var(--text-2);
  text-align: center;
  padding: 32px 16px;
  font-size: 13px;
  line-height: 1.6;
}
.stored-summary {
  color: var(--text-2);
  font-size: 12px;
  margin: 0 0 12px;
}
.stored-timeline {
  max-height: 360px;
  overflow-y: auto;
  padding-right: 4px;
}
.stored-item {
  padding: 2px 0;
}
.stored-remark {
  font-weight: 600;
  color: var(--text-1);
  font-size: 13px;
}
.stored-time {
  color: var(--text-2);
  font-size: 12px;
  margin-top: 2px;
}
.stored-addr {
  color: var(--text-2);
  font-size: 12px;
  margin-top: 2px;
}
:deep(.el-timeline-item__node) {
  background: var(--primary) !important;
}
.track-number { margin-bottom: 12px; color: var(--text-1); }
.track-item { padding: 4px 0; }
.track-remark { font-weight: 600; color: var(--text-1); }
.track-time,
.track-address { color: var(--text-2); font-size: 12px; }
.empty-tracks { color: var(--text-2); text-align: center; padding: 24px; }
.track-error { color: var(--danger); text-align: center; padding: 32px; }
</style>

<style>
/* 等待京东小窗：ERP 弹窗居中保持可见，小窗通过 focus 叠在最上层 */
.jd-track-dialog--waiting.el-dialog {
  min-width: 0;
  max-width: calc(100vw - 24px);
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.12);
}
.jd-track-dialog--waiting .el-dialog__body {
  min-height: 200px;
}
</style>
