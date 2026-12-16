<template>
  <PageFrame class="niuniu-dashboard">
    <PageHeader title="牛牛免押管理" :description="`最近同步：${status.lastSyncTime || '尚未同步'}`" mobile-compact>
      <template #actions>
        <ActionGroup>
        <el-tag :type="status.configured ? 'success' : 'danger'" effect="plain">
          {{ status.configured ? '已配置' : '未配置' }}
        </el-tag>
        <el-button type="primary" :icon="Refresh" :loading="syncing" :disabled="!status.configured" v-permission="'niuniu:sync'" @click="handleSync">同步订单</el-button>
        </ActionGroup>
      </template>
    </PageHeader>

    <el-tabs v-model="selectedAccountId" class="account-tabs" @tab-change="handleAccountTabChange">
      <el-tab-pane label="全部账号" name="all" />
      <el-tab-pane v-for="account in accounts" :key="String(account.id)" :label="account.depositPlatformMerchantName || account.username" :name="String(account.id)" />
    </el-tabs>


    <Transition name="dashboard-update-feedback">
      <div
        v-if="dashboardUpdating"
        class="dashboard-update-feedback"
        role="status"
        aria-live="polite"
        data-niuniu-update-feedback
      >
        <el-icon class="dashboard-update-feedback__spinner"><Loading /></el-icon>
        <span>
          <strong>{{ dashboardUpdateTitle }}</strong>
          <small>{{ dashboardUpdateDetail }}</small>
        </span>
      </div>
    </Transition>

    <div class="module-grid">
      <button v-if="canGenerateQrCode" type="button" class="module-entry primary-entry" @click="router.push('/niuniu/qrcode')">
        <el-icon><Grid /></el-icon>
        <span><strong>生成免押码</strong><small>创建普通码或防检测码</small></span>
        <el-icon><ArrowRight /></el-icon>
      </button>
      <button type="button" class="module-entry" @click="router.push('/niuniu/orders')">
        <el-icon><Tickets /></el-icon>
        <span><strong>订单列表</strong><small>查看和关联牛牛免押订单</small></span>
        <el-icon><ArrowRight /></el-icon>
      </button>
      <button type="button" class="module-entry" @click="router.push('/niuniu/orders?linked=false')">
        <el-icon><Link /></el-icon>
        <span><strong>待关联订单</strong><small>处理尚未匹配的租赁订单</small></span>
        <el-icon><ArrowRight /></el-icon>
      </button>
    </div>

    <div v-if="selectedAccountId === 'all'" v-loading="loading" class="account-balance-grid" aria-label="各牛牛账号余额">
      <section v-for="account in accountBalances" :key="String(account.id)" class="account-balance-card">
        <header class="account-balance-heading">
          <div><strong>{{ account.name }}</strong><span>牛牛免押账户</span></div>
          <el-icon><Wallet /></el-icon>
        </header>
        <dl class="account-balance-metrics">
          <div><dt>账户余额</dt><dd>{{ displayBalance(account.balanceScore) }}</dd></div>
          <div><dt>免押余额</dt><dd>{{ displayBalance(account.score) }}</dd></div>
          <div><dt>人脸余额</dt><dd>{{ displayBalance(account.faceScore) }}</dd></div>
          <div><dt>合同余额</dt><dd>{{ displayBalance(account.contractScore) }}</dd></div>
        </dl>
        <small v-if="account.lastError" class="account-balance-error">{{ account.lastError }}；上次成功读取：{{ account.lastSuccessTime || '尚未读取' }}</small>
        <small v-else-if="account.stale" class="account-balance-error account-balance-warning">数据较旧；上次成功读取：{{ account.lastSuccessTime || '尚未读取' }}</small>
      </section>
    </div>
    <div v-else v-loading="loading" class="balance-grid" aria-label="牛牛账户余额">
      <div class="balance-item">
        <span><small>账户余额</small><strong>{{ displayBalance(balances.balanceScore) }}</strong></span>
        <el-icon><Wallet /></el-icon>
      </div>
      <div class="balance-item">
        <span><small>免押余额</small><strong>{{ displayBalance(balances.score) }}</strong></span>
        <el-icon><PieChart /></el-icon>
      </div>
      <div class="balance-item">
        <span><small>人脸余额</small><strong>{{ displayBalance(balances.faceScore) }}</strong></span>
        <el-icon><UserFilled /></el-icon>
      </div>
      <div class="balance-item">
        <span><small>合同余额</small><strong>{{ displayBalance(balances.contractScore) }}</strong></span>
        <el-icon><DocumentChecked /></el-icon>
      </div>
    </div>
    <p v-if="selectedAccountId !== 'all' && balanceMeta.lastError" class="dashboard-balance-meta">{{ balanceMeta.lastError }}；上次成功读取：{{ balanceMeta.lastSuccessTime || '尚未读取' }}</p>
    <p v-else-if="selectedAccountId !== 'all' && balanceMeta.stale" class="dashboard-balance-meta">数据较旧；上次成功读取：{{ balanceMeta.lastSuccessTime || '尚未读取' }}</p>
    <p v-else-if="selectedAccountId !== 'all' && balanceMeta.lastSuccessTime" class="dashboard-balance-meta">余额快照：{{ balanceMeta.lastSuccessTime }}{{ balanceRefreshing ? '，正在刷新' : '' }}</p>

    <div v-loading="loading" class="metric-strip">
      <div><span>同步订单</span><strong>{{ metricTotal }}</strong></div>
      <div><span>进行中</span><strong>{{ runningTotal }}</strong></div>
      <div><span>已关联</span><strong>{{ linkedTotal }}</strong></div>
      <div class="attention"><span>待关联</span><strong>{{ metricUnlinked }}</strong></div>
    </div>

    <section v-loading="loading" class="recent-section" aria-label="最近牛牛订单">
      <div class="section-heading">
        <div class="section-heading-copy">
          <span class="section-kicker">最近同步</span>
          <div class="section-title-row"><h4>最近牛牛订单</h4><span class="recent-order-count">{{ recentOrders.length }} 笔</span></div>
          <p>最新同步的免押订单</p>
        </div>
        <el-button class="view-all-button" type="primary" @click="router.push('/niuniu/orders')">查看全部</el-button>
      </div>
      <div class="recent-table-shell">
        <el-table :data="recentOrders" v-loading="loading" class="niuniu-recent-table" stripe>
          <el-table-column prop="externalOrderNo" label="牛牛免押号" width="210" />
          <el-table-column prop="orderTitle" label="订单标题" min-width="220" show-overflow-tooltip />
          <el-table-column prop="customerName" label="客户" width="110" />
          <el-table-column label="免押金额" width="120" align="right">
            <template #default="{ row }"><span class="amount">{{ money(row.depositAmount) }}</span></template>
          </el-table-column>
          <el-table-column label="关联状态" width="110" align="center">
            <template #default="{ row }"><el-tag :type="row.rentalOrderId ? 'success' : 'warning'" size="small" effect="plain">{{ row.rentalOrderId ? '已关联' : '待关联' }}</el-tag></template>
          </el-table-column>
        </el-table>
      </div>
    </section>

  </PageFrame>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { ArrowRight, DocumentChecked, Grid, Link, Loading, PieChart, Refresh, Tickets, UserFilled, Wallet } from '@element-plus/icons-vue'
import { getNiuniuAccounts, getNiuniuDashboardOverview, getNiuniuDashboardSnapshots, refreshNiuniuDashboardSnapshot, syncNiuniuAccount, syncNiuniuOrders } from '@/api/niuniu'
import { useUserStore } from '@/store/user'
import PageFrame from '@/components/ui/PageFrame.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import ActionGroup from '@/components/ui/ActionGroup.vue'

const router = useRouter()
const userStore = useUserStore()
const canGenerateQrCode = computed(() => userStore.hasPermission('niuniu:update'))
const loading = ref(true)
const syncing = ref(false)
const balanceRefreshing = ref(false)
const dashboardUpdating = computed(() => syncing.value || loading.value || balanceRefreshing.value)
const dashboardUpdateTitle = computed(() => {
  if (syncing.value) return selectedAccountId.value === 'all' ? '正在同步全部牛牛订单' : '正在同步当前账号订单'
  if (loading.value) return '正在更新控制台数据'
  return selectedAccountId.value === 'all' ? '正在刷新各账号余额' : '正在刷新当前账号余额'
})
const dashboardUpdateDetail = computed(() => syncing.value ? '同步完成后将自动刷新统计与最近订单' : '已显示的数据会在更新完成后自动替换')
const runningTotal = ref(0)
const linkedTotal = ref(0)
const metricTotal = ref(0)
const metricUnlinked = ref(0)
const recentOrders = ref([])
const accounts = ref([])
const selectedAccountId = ref('all')
const accountBalances = ref([])
const emptyStatus = () => ({ configured: false, lastSyncTime: null })
const status = reactive(emptyStatus())
const balances = reactive({ score: null, balanceScore: null, faceScore: null, contractScore: null })
const balanceMeta = reactive({ lastSuccessTime: null, lastError: '', stale: false })
let dashboardRequestSeq = 0
// 牛牛账号是雪花 ID，超过 Number.MAX_SAFE_INTEGER 时转成 Number 会把末尾数字改掉，
// 随后的余额刷新会携带一个数据库不存在的账号 ID。所有请求参数保持字符串，交给后端 Long 解析。
const normalizeAccountId = value => value === 'all' || value == null ? null : String(value)

const clearDashboardData = () => {
  status.lastSyncTime = null
  recentOrders.value = []
  runningTotal.value = 0
  linkedTotal.value = 0
  metricTotal.value = 0
  metricUnlinked.value = 0
  accountBalances.value = []
  balances.score = null
  balances.balanceScore = null
  balances.faceScore = null
  balances.contractScore = null
  balanceMeta.lastSuccessTime = null
  balanceMeta.lastError = ''
  balanceMeta.stale = false
}

const applyOverview = (overview) => {
  recentOrders.value = Array.isArray(overview?.recentOrders) ? overview.recentOrders : []
  metricTotal.value = Number(overview?.totalOrders) || 0
  runningTotal.value = Number(overview?.runningOrders) || 0
  linkedTotal.value = Number(overview?.linkedOrders) || 0
  metricUnlinked.value = Number(overview?.unlinkedOrders) || 0
  status.lastSyncTime = overview?.lastSyncTime || null
}

const applySnapshot = (snapshot) => {
  balances.score = snapshot?.score ?? null
  balances.balanceScore = snapshot?.balanceScore ?? null
  balances.faceScore = snapshot?.faceScore ?? null
  balances.contractScore = snapshot?.contractScore ?? null
  balanceMeta.lastSuccessTime = snapshot?.lastSuccessTime || null
  balanceMeta.lastError = snapshot?.lastError || ''
  balanceMeta.stale = Boolean(snapshot?.stale)
}

const applyAccountSnapshots = (snapshotList) => {
  const byAccountId = new Map((snapshotList || []).map(snapshot => [String(snapshot.niuniuAccountId), snapshot]))
  accountBalances.value = accounts.value.filter(account => account.enabled).map(account => {
    const snapshot = byAccountId.get(String(account.id))
    return {
      id: account.id,
      name: account.depositPlatformMerchantName || account.username,
      score: snapshot?.score ?? null,
      balanceScore: snapshot?.balanceScore ?? null,
      faceScore: snapshot?.faceScore ?? null,
      contractScore: snapshot?.contractScore ?? null,
      lastSuccessTime: snapshot?.lastSuccessTime || null,
      lastError: snapshot?.lastError || '',
      stale: Boolean(snapshot?.stale)
    }
  })
}

const refreshBalancesInBackground = async (targetAccountId, requestSeq) => {
  const targets = targetAccountId === 'all'
    ? accounts.value.filter(account => account.enabled).map(account => String(account.id))
    : [normalizeAccountId(targetAccountId)].filter(Boolean)
  if (targets.length === 0) return
  balanceRefreshing.value = true
  try {
    const refreshed = []
    for (let index = 0; index < targets.length; index += 2) {
      const chunk = targets.slice(index, index + 2)
      const chunkResult = await Promise.all(chunk.map(accountId => refreshNiuniuDashboardSnapshot(accountId).then(res => res.data)))
      refreshed.push(...chunkResult)
    }
    if (requestSeq !== dashboardRequestSeq) return
    if (targetAccountId === 'all') applyAccountSnapshots(refreshed)
    else applySnapshot(refreshed[0])
  } catch {
    // The API returns the preserved local snapshot for provider errors. This is only a transport fallback.
  } finally {
    if (requestSeq === dashboardRequestSeq) balanceRefreshing.value = false
  }
}

const loadDashboard = async (targetAccountId = selectedAccountId.value) => {
  const requestSeq = ++dashboardRequestSeq
  const normalizedTarget = String(targetAccountId || 'all')
  selectedAccountId.value = normalizedTarget
  clearDashboardData()
  loading.value = true
  try {
    const accountsRes = await getNiuniuAccounts()
    if (requestSeq !== dashboardRequestSeq) return
    accounts.value = accountsRes.data || []
    // 控制台只按账号台账判断是否可用，不再混用旧单账号 /status 配置状态。
    Object.assign(status, emptyStatus(), { configured: accounts.value.some(account => account.enabled) })
    const accountId = normalizeAccountId(normalizedTarget)
    const [overviewRes, snapshotsRes] = await Promise.all([
      getNiuniuDashboardOverview({ accountId }),
      getNiuniuDashboardSnapshots({ accountId })
    ])
    if (requestSeq !== dashboardRequestSeq) return
    applyOverview(overviewRes.data)
    const snapshots = snapshotsRes.data || []
    if (normalizedTarget === 'all') applyAccountSnapshots(snapshots)
    else applySnapshot(snapshots[0])
    void refreshBalancesInBackground(normalizedTarget, requestSeq)
  } catch {
    if (requestSeq !== dashboardRequestSeq) return
    Object.assign(status, emptyStatus())
    clearDashboardData()
  } finally {
    if (requestSeq === dashboardRequestSeq) loading.value = false
  }
}

const handleAccountTabChange = (targetAccountId) => loadDashboard(targetAccountId)

const handleSync = async () => {
  syncing.value = true
  const targetAccountId = selectedAccountId.value
  try {
    if (targetAccountId === 'all') await syncNiuniuOrders()
    else await syncNiuniuAccount(normalizeAccountId(targetAccountId))
    ElMessage.success(targetAccountId === 'all' ? '牛牛订单同步完成' : '当前牛牛账号订单同步完成')
    await loadDashboard(targetAccountId)
  } finally {
    syncing.value = false
  }
}

const money = (value) => value == null ? '-' : `¥${Number(value).toFixed(2)}`
const displayBalance = (value) => value == null ? '--' : value
onMounted(loadDashboard)
</script>

<style scoped>
.niuniu-dashboard { min-width: 0; }
.account-tabs { margin: 0 0 14px; }
.dashboard-update-feedback { display:flex; align-items:center; gap:10px; min-height:44px; margin:-2px 0 14px; padding:9px 12px; border:1px solid color-mix(in srgb, var(--workbench-primary) 24%, var(--workbench-divider)); border-radius:12px; background:color-mix(in srgb, var(--workbench-primary) 7%, var(--workbench-surface)); color:var(--workbench-primary); box-shadow:0 6px 16px color-mix(in srgb, var(--workbench-primary) 8%, transparent); }
.dashboard-update-feedback__spinner { flex:0 0 22px; width:22px; height:22px; font-size:18px; animation:dashboard-update-spin .8s linear infinite; }
.dashboard-update-feedback > span { display:flex; min-width:0; flex-direction:column; gap:2px; }
.dashboard-update-feedback strong { color:var(--workbench-text); font-size:13px; line-height:18px; }
.dashboard-update-feedback small { color:var(--text-2); font-size:11px; line-height:16px; }
.dashboard-update-feedback-enter-active,.dashboard-update-feedback-leave-active { transition-property:opacity,transform; transition-duration:150ms; transition-timing-function:cubic-bezier(.2,0,0,1); }
.dashboard-update-feedback-enter-from,.dashboard-update-feedback-leave-to { opacity:0; transform:translateY(-4px); }
@keyframes dashboard-update-spin { to { transform:rotate(360deg); } }
@media (prefers-reduced-motion: reduce) { .dashboard-update-feedback__spinner { animation:none; } .dashboard-update-feedback-enter-active,.dashboard-update-feedback-leave-active { transition:none; } }
.account-balance-grid { display:grid; grid-template-columns:minmax(0,1fr); gap:14px; margin-bottom:18px; }
.account-balance-card { min-width:0; overflow:hidden; border:1px solid color-mix(in srgb, var(--workbench-divider) 82%, transparent); border-radius:14px; background:var(--workbench-surface); box-shadow:0 8px 20px color-mix(in srgb, var(--workbench-text) 4%, transparent); }
.account-balance-heading { position:relative; display:flex; align-items:center; justify-content:center; gap:12px; margin:0; padding:14px 56px; border-bottom:1px solid color-mix(in srgb, var(--workbench-divider) 78%, transparent); background:color-mix(in srgb, var(--workbench-primary) 5%, var(--workbench-surface)); }
.account-balance-heading > div { min-width:0; display:flex; align-items:center; flex-direction:column; gap:4px; text-align:center; }
.account-balance-heading strong { overflow:hidden; color:var(--workbench-text); font-size:14px; font-weight:700; text-overflow:ellipsis; white-space:nowrap; }
.account-balance-heading span { color:var(--text-3); font-size:12px; }
.account-balance-heading > .el-icon { position:absolute; right:20px; width:32px; height:32px; border-radius:10px; background:color-mix(in srgb, var(--workbench-primary) 10%, transparent); color:var(--workbench-primary); font-size:16px; }
.account-balance-metrics { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); margin:0; }
.account-balance-metrics > div { display:flex; min-width:0; flex-direction:column; justify-content:center; padding:18px 20px; border-left:1px solid color-mix(in srgb, var(--workbench-divider) 78%, transparent); }
.account-balance-metrics > div:first-child { border-left:0; }
.account-balance-metrics dt { overflow:hidden; color:var(--text-3); font-size:11px; line-height:16px; text-overflow:ellipsis; white-space:nowrap; }
.account-balance-metrics dd { margin:3px 0 0; color:var(--workbench-text); font-size:17px; font-weight:700; font-variant-numeric:tabular-nums; line-height:21px; }
.account-balance-error { grid-column:1/-1; padding:9px 20px; border-top:1px solid color-mix(in srgb, var(--workbench-divider) 78%, transparent); background:color-mix(in srgb, var(--el-color-danger) 5%, var(--workbench-surface)); color:var(--el-color-danger); font-size:12px; line-height:18px; }
.module-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; margin-bottom: 18px; }
.module-entry { min-height: 108px; display: grid; grid-template-columns: 42px minmax(0, 1fr) 20px; align-items: center; gap: 14px; padding: 18px; border: 1px solid var(--border); border-radius: 8px; background: var(--bg-card); color: var(--text-1); text-align: left; cursor: pointer; }
.module-entry:hover { border-color: var(--primary); background: var(--bg-hover); }
.module-entry > .el-icon:first-child { width: 42px; height: 42px; border-radius: 8px; background: var(--primary-light); color: var(--primary); font-size: 22px; }
.module-entry span { display: flex; flex-direction: column; gap: 5px; }
.module-entry strong { font-size: 16px; }
.module-entry small { color: var(--text-3); }
.primary-entry { background: var(--primary); color: #fff; border-color: var(--primary); }
.primary-entry:hover { background: var(--primary-dark); }
.primary-entry > .el-icon:first-child { background: rgba(255,255,255,.18); color: #fff; }
.primary-entry small { color: rgba(255,255,255,.78); }
.balance-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16px; margin-bottom: 18px; }
.balance-item { min-height: 112px; display: flex; align-items: center; justify-content: space-between; gap: 18px; padding: 20px; border: 1px solid var(--border); border-radius: 8px; background: var(--bg-card); }
.balance-item span { display: flex; flex-direction: column; gap: 8px; }
.balance-item small { color: var(--text-2); font-size: 13px; }
.balance-item strong { color: var(--text-1); font-size: 22px; font-variant-numeric: tabular-nums; }
.balance-item > .el-icon { width: 42px; height: 42px; flex: 0 0 42px; border-radius: 8px; background: var(--primary-light); color: var(--primary); font-size: 20px; }
.metric-strip { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:12px; margin-bottom:18px; }
.metric-strip > div { display:flex; min-height:82px; flex-direction:column; justify-content:center; gap:7px; padding:14px 18px; border:1px solid color-mix(in srgb, var(--workbench-divider) 80%, transparent); border-radius:12px; background:var(--workbench-surface); box-shadow:0 6px 16px color-mix(in srgb, var(--workbench-text) 3%, transparent); }
.metric-strip span { color:var(--text-3); font-size:12px; font-weight:600; }
.metric-strip strong { color:var(--workbench-text); font-size:24px; font-variant-numeric:tabular-nums; line-height:1; }
.metric-strip .attention { border-color:color-mix(in srgb, var(--warning) 32%, var(--workbench-divider)); background:color-mix(in srgb, var(--warning) 5%, var(--workbench-surface)); }
.metric-strip .attention strong { color:var(--warning); }
.recent-section { padding:16px; border:1px solid var(--workbench-divider); border-radius:16px; background:var(--workbench-surface); box-shadow:0 10px 24px color-mix(in srgb, var(--workbench-text) 5%, transparent), inset 0 1px 0 color-mix(in srgb, #fff 60%, transparent); }
.section-heading { display: flex; align-items: center; justify-content: space-between; gap:16px; margin:0 0 14px; }
.section-heading-copy { min-width:0; }
.section-kicker { display:inline-flex; height:20px; align-items:center; margin-bottom:5px; padding:0 7px; border-radius:6px; background:color-mix(in srgb, var(--workbench-primary) 9%, transparent); color:var(--workbench-primary); font-size:11px; font-weight:700; letter-spacing:.02em; }
.section-title-row { display:flex; align-items:baseline; gap:8px; }
.section-heading h4 { margin:0; color:var(--workbench-text); font-size:16px; letter-spacing:-.01em; }
.recent-order-count { color:var(--text-3); font-size:12px; font-variant-numeric:tabular-nums; }
.section-heading p { margin:4px 0 0; color:var(--text-3); font-size:12px; }
.recent-table-shell { overflow:hidden; border:1px solid color-mix(in srgb, var(--workbench-divider) 82%, transparent); border-radius:12px; background:var(--workbench-surface); }
:deep(.niuniu-recent-table) { --el-table-border-color:color-mix(in srgb, var(--workbench-divider) 82%, transparent); --el-table-header-bg-color:color-mix(in srgb, var(--workbench-surface-soft) 86%, var(--workbench-surface)); --el-table-row-hover-bg-color:color-mix(in srgb, var(--workbench-primary) 5%, var(--workbench-surface)); }
:deep(.niuniu-recent-table::before), :deep(.niuniu-recent-table .el-table__inner-wrapper::before) { height:0; }
:deep(.niuniu-recent-table th.el-table__cell) { height:40px; color:var(--text-3); font-size:12px; font-weight:650; }
:deep(.niuniu-recent-table td.el-table__cell) { height:42px; color:var(--workbench-text); }
:deep(.niuniu-recent-table .cell) { line-height:1.35; }
.view-all-button,
.view-all-button:hover,
.view-all-button:focus { min-height:36px; padding-inline:15px; border-radius:9px; color:#fff !important; box-shadow:0 6px 14px color-mix(in srgb, var(--workbench-primary) 24%, transparent); }
.amount { color: var(--success); font-weight: 700; }
.config-form { margin-top: 20px; }
.config-meta { color: var(--text-3); font-size: 13px; }
.dashboard-balance-meta, .dashboard-empty { margin:-10px 0 14px; color:var(--text-3); font-size:12px; line-height:18px; }
.account-balance-warning { color:var(--warning); background:color-mix(in srgb, var(--warning) 5%, var(--workbench-surface)); }
@media (max-width: 1100px) { .balance-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 900px) { .account-balance-heading { padding:14px 52px; } .account-balance-heading > .el-icon { right:16px; } .account-balance-metrics { grid-template-columns:repeat(2,minmax(0,1fr)); } .account-balance-metrics > div { padding:12px 16px; border-top:1px solid color-mix(in srgb, var(--workbench-divider) 78%, transparent); } .account-balance-metrics > div:nth-child(odd) { border-left:0; } .account-balance-metrics > div:nth-child(-n+2) { border-top:0; } .account-balance-error { display:block; margin:0; padding:9px 16px; border:0; border-top:1px solid color-mix(in srgb, var(--workbench-divider) 78%, transparent); background:color-mix(in srgb, var(--el-color-danger) 5%, var(--workbench-surface)); }
.module-grid { grid-template-columns: 1fr; } .metric-strip { grid-template-columns: repeat(2, 1fr); } .metric-strip > div:nth-child(2) { border-right: 0; } }
@media (max-width: 560px) { .account-balance-grid, .balance-grid, .metric-strip { grid-template-columns: 1fr; } .metric-strip > div { border-right: 0; border-bottom: 1px solid var(--border); } }
</style>
