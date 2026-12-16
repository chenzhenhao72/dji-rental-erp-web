<template>
  <AppShell
    :navigation="permittedNavigation"
    :mobile-destinations="mobileDestinations"
    :active-path="route.path"
    :page-title="currentPageTitle"
    :user-info="userInfo"
    :is-dark="themeStore.isDark"
    :can-scan="canScan"
    :ops-today-count="opsTodayCount"
    :seller-expired-count="sellerExpiredCount"
    :schedule-optimization-count="scheduleOptimizationCount"
    :opened-groups="openedMenus"
    @navigate="handleNavigate"
    @open-scan="scanVisible = true"
    @toggle-theme="themeStore.toggle()"
    @profile="handleCommand('info')"
    @logout="handleCommand('logout')"
  >
    <div v-if="scanWorkbenchEnabled && route.path !== '/scan-workbench'" class="home-scan-workbench-entry">
      <el-button type="primary" plain @click="router.push('/scan-workbench')">扫码收发工作台</el-button>
    </div>
    <router-view />
  </AppShell>

  <ScanQrDialog v-model="scanVisible" />
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox, ElNotification } from 'element-plus'
import AppShell from '@/layouts/AppShell.vue'
import { useScanWorkbenchCapability } from '@/composables/useScanWorkbenchCapability'
import ScanQrDialog from '@/components/ScanQrDialog.vue'
import { logout as logoutApi } from '@/api/auth'
import { getSellerAccountAlerts } from '@/api/xianyuSellerAccount'
import { getScheduleOptimizationSummary, markScheduleOptimizationsNotified } from '@/api/scheduleOptimization'
import { getRouteTitle } from '@/config/navigation'
import { getPermittedNavigation, navigationGroups } from '@/config/navigation'
import { matchRoutePerm } from '@/constants/permissions'
import { useOpsPlanStore } from '@/store/opsPlan'
import { useThemeStore } from '@/store/theme'
import { useUserStore } from '@/store/user'

const router = useRouter()
const route = useRoute()
const userStore = useUserStore()
const themeStore = useThemeStore()
const opsPlanStore = useOpsPlanStore()
const scanVisible = ref(false)
const { enabled: scanWorkbenchEnabled } = useScanWorkbenchCapability()
const opsTodayCount = computed(() => opsPlanStore.todayCount)
const sellerExpiredCount = ref(0)
const scheduleOptimizationCount = ref(0)
const userInfo = computed(() => userStore.userInfo)
const currentPageTitle = computed(() => getRouteTitle(route.path))
const canScan = computed(() => userStore.hasPermission('equipment:query'))

const hasNavigationPermission = permission => matchRoutePerm(permission, item => userStore.hasPermission(item))
const permittedNavigation = computed(() => getPermittedNavigation(item => userStore.hasPermission(item)))
const primaryOrder = ['/console', '/order/list', '/ops-plan', '/equipment/schedule']
const mobileDestinations = computed(() => {
  const primary = navigationGroups
    .flatMap(group => group.destinations)
    .filter(destination => destination.mobilePrimary)
  return primaryOrder.map(path => {
    const destination = primary.find(item => item.path === path)
    return { ...destination, enabled: hasNavigationPermission(destination.permission) }
  })
})

const openedMenus = computed(() => {
  const path = route.path
  if (path.startsWith('/user') || path.startsWith('/role') || path.startsWith('/authority') || path.startsWith('/promoter')) return ['user']
  if (path.startsWith('/equipment') || path.startsWith('/category') || path.startsWith('/category-price')) return ['equipment']
  if (path.startsWith('/profit-share')) return ['profit-share']
  if (path.startsWith('/niuniu')) return ['niuniu']
  if (path.startsWith('/platform') || path.startsWith('/deposit-platform')) return ['operation']
  return []
})

let opsCountTimer = null
const sellerAlertRefreshEvent = 'seller-account-alert-refresh'
const refreshOpsTodayCount = () => {
  if (userStore.hasPermission('ops-plan:list')) opsPlanStore.refreshTodayCount()
}
const refreshSellerExpiredCount = async () => {
  if (!userStore.hasPermission('xianyu:seller:list')) {
    sellerExpiredCount.value = 0
    return
  }
  try {
    const res = await getSellerAccountAlerts()
    sellerExpiredCount.value = Number(res?.data?.expiredCount || 0)
  } catch {
    sellerExpiredCount.value = 0
  }
}
const refreshScheduleOptimizationCount = async () => {
  if (!userStore.hasPermission('equipment:list') || !userStore.hasPermission('rental-order:list')) {
    scheduleOptimizationCount.value = 0
    return
  }
  try {
    const res = await getScheduleOptimizationSummary()
    const data = res?.data || {}
    scheduleOptimizationCount.value = Number(data.count || 0)
    const notifyItems = Array.isArray(data.notifyItems) ? data.notifyItems : []
    if (notifyItems.length) {
      const conflict = Number(data.conflictCount || 0)
      const direct = Number(data.directShipCount || 0)
      ElNotification({
        title: '发现新的排机调整建议',
        message: `冲突 ${conflict} 条，直发机会 ${direct} 条；点击排机看板查看。`,
        type: conflict > 0 ? 'warning' : 'info',
        duration: 6500,
        onClick: () => router.push('/equipment/schedule')
      })
      await markScheduleOptimizationsNotified(notifyItems.map(item => item.id))
    }
  } catch { scheduleOptimizationCount.value = 0 }
}
const refreshNavigationAlerts = () => {
  refreshOpsTodayCount()
  refreshSellerExpiredCount()
  refreshScheduleOptimizationCount()
}

onMounted(() => {
  Promise.resolve(userStore.refreshPermissions()).finally(refreshNavigationAlerts)
  window.addEventListener(sellerAlertRefreshEvent, refreshSellerExpiredCount)
  window.addEventListener('schedule-optimization-refresh', refreshScheduleOptimizationCount)
  opsCountTimer = setInterval(refreshNavigationAlerts, 60 * 1000)
})

onUnmounted(() => {
  window.removeEventListener(sellerAlertRefreshEvent, refreshSellerExpiredCount)
  window.removeEventListener('schedule-optimization-refresh', refreshScheduleOptimizationCount)
  if (opsCountTimer) clearInterval(opsCountTimer)
})

watch(() => route.path, (path, prev) => {
  if (prev === '/ops-plan' && path !== '/ops-plan') refreshOpsTodayCount()
  if (path === '/xianyu/seller/orders' || prev === '/xianyu/seller/orders') refreshSellerExpiredCount()
})

const handleNavigate = path => {
  if (path && path !== route.path) router.push(path)
}

const handleCommand = async command => {
  if (command === 'logout') {
    try {
      await ElMessageBox.confirm('确定退出登录?', '提示', { type: 'warning' })
      try { await logoutApi() } catch (_) { /* 后端登出失败仍清理本地会话 */ }
      userStore.logout()
      router.push('/login')
      ElMessage.success('已退出')
    } catch (_) { /* 用户取消 */ }
  } else if (command === 'info') {
    router.push('/profile')
  }
}
</script>

<style scoped>
.home-scan-workbench-entry { display: flex; justify-content: flex-end; margin-bottom: 12px; }
.home-scan-workbench-entry .el-button { min-height: 44px; }
</style>
