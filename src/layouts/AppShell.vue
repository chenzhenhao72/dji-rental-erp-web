<template>
  <div class="workbench-shell" :class="{ 'workbench-shell--collapsed': sidebarCollapsed }">
    <a class="workbench-skip-link" href="#main-content">跳到主要内容</a>

    <DesktopSidebar
      :navigation="navigation"
      :active-path="activePath"
      :collapsed="sidebarCollapsed"
      :ops-today-count="opsTodayCount"
      :seller-expired-count="sellerExpiredCount"
      :schedule-optimization-count="scheduleOptimizationCount"
      :opened-groups="openedGroups"
      @navigate="navigate"
    />

    <div class="workbench-stage">
      <header class="workbench-header workbench-glass" role="banner">
        <div class="workbench-header__leading">
          <button
            type="button"
            class="workbench-icon-button workbench-sidebar-toggle"
            :aria-label="sidebarCollapsed ? '展开侧边栏' : '收起侧边栏'"
            :aria-expanded="!sidebarCollapsed"
            @click="sidebarCollapsed = !sidebarCollapsed"
          >
            <SidebarSimple v-if="sidebarCollapsed" aria-hidden="true" />
            <Sidebar v-else aria-hidden="true" />
          </button>
          <div class="workbench-header__title">
            <span>DJI 租赁运营</span>
            <h1>{{ pageTitle }}</h1>
          </div>
        </div>

        <div class="workbench-header__actions">
          <button v-if="canScan" type="button" class="workbench-header__scan" aria-label="扫一扫设备二维码" @click="$emit('open-scan')">
            <Scan aria-hidden="true" />
            <span>扫一扫</span>
          </button>
          <ThemeControl :is-dark="isDark" @toggle="$emit('toggle-theme')" />
          <div ref="profileMenuRef" class="workbench-profile">
            <button
              ref="profileMenuTriggerRef"
              type="button"
              class="workbench-profile__trigger"
              aria-label="打开用户菜单"
              aria-controls="workbench-profile-menu"
              :aria-expanded="String(profileMenuOpen)"
              @click.stop="toggleProfileMenu"
            >
              <span class="workbench-profile__avatar">
                <img
                  v-if="userAvatar"
                  :src="userAvatar"
                  alt=""
                  @error="handleAvatarError"
                >
                <span v-else>{{ userInitial }}</span>
              </span>
              <span class="workbench-profile__copy"><strong>{{ userInfo.name || '用户' }}</strong><small>{{ userRole }}</small></span>
              <CaretDown aria-hidden="true" />
            </button>
            <div v-if="profileMenuOpen" id="workbench-profile-menu" class="workbench-profile__menu" role="menu" @click.stop>
              <button type="button" role="menuitem" @click="openProfile"><UserCircle aria-hidden="true" />个人中心</button>
              <button type="button" role="menuitem" class="is-danger" @click="logout"><SignOut aria-hidden="true" />退出登录</button>
            </div>
          </div>
        </div>
      </header>

      <main id="main-content" class="workbench-main" tabindex="-1">
        <div class="workbench-main-inner"><slot /></div>
        <footer class="workbench-footer">
          <span>Rental ERP</span>
          <span>DJI ERP 系统 ©2026</span>
        </footer>
      </main>
    </div>

    <MobileBottomNav
      ref="mobileNav"
      :destinations="mobileDestinations"
      :active-path="activePath"
      :ops-today-count="opsTodayCount"
      :schedule-optimization-count="scheduleOptimizationCount"
      :drawer-open="drawerOpen"
      @navigate="navigate"
      @open-all="drawerOpen = true"
    />
    <AllFeaturesDrawer
      v-model="drawerOpen"
      :groups="navigation"
      :active-path="activePath"
      :seller-expired-count="sellerExpiredCount"
      :schedule-optimization-count="scheduleOptimizationCount"
      :memory-key="drawerMemoryKey"
      :return-focus-to="restoreDrawerTriggerFocus"
      @navigate="navigate"
    />
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { PhCaretDown as CaretDown, PhScan as Scan, PhSidebar as Sidebar, PhSidebarSimple as SidebarSimple, PhSignOut as SignOut, PhUserCircle as UserCircle } from '@phosphor-icons/vue'
import ThemeControl from '@/components/ui/ThemeControl.vue'
import AllFeaturesDrawer from './AllFeaturesDrawer.vue'
import DesktopSidebar from './DesktopSidebar.vue'
import MobileBottomNav from './MobileBottomNav.vue'
import { getMobileDrawerMemoryKey } from '@/utils/mobileDrawerMemory'

const props = defineProps({
  navigation: { type: Array, default: () => [] },
  mobileDestinations: { type: Array, default: () => [] },
  activePath: { type: String, required: true },
  pageTitle: { type: String, required: true },
  userInfo: { type: Object, default: () => ({}) },
  isDark: { type: Boolean, required: true },
  canScan: { type: Boolean, default: false },
  opsTodayCount: { type: Number, default: 0 },
  sellerExpiredCount: { type: Number, default: 0 },
  scheduleOptimizationCount: { type: Number, default: 0 },
  openedGroups: { type: Array, default: () => [] }
})
const emit = defineEmits(['navigate', 'open-scan', 'toggle-theme', 'profile', 'logout'])
const sidebarCollapsed = ref(false)
const drawerOpen = ref(false)
const mobileNav = ref(null)
const profileMenuRef = ref(null)
const profileMenuTriggerRef = ref(null)
const profileMenuOpen = ref(false)
const avatarLoadFailed = ref(false)
const userInitial = computed(() => props.userInfo.name?.charAt(0) || 'U')
const userAvatar = computed(() => avatarLoadFailed.value ? '' : props.userInfo.avatar || '')
const userRole = computed(() => props.userInfo.roleNames?.join(' / ') || '管理员')
const drawerMemoryKey = computed(() => getMobileDrawerMemoryKey(props.userInfo.id))

const restoreDrawerTriggerFocus = () => mobileNav.value?.focusAllFeaturesTrigger()
const navigate = path => emit('navigate', path)
const closeProfileMenu = ({ restoreFocus = false } = {}) => {
  if (!profileMenuOpen.value) return
  profileMenuOpen.value = false
  if (restoreFocus) profileMenuTriggerRef.value?.focus()
}
const toggleProfileMenu = () => {
  profileMenuOpen.value = !profileMenuOpen.value
}
const handleAvatarError = () => {
  avatarLoadFailed.value = true
}
const openProfile = () => {
  closeProfileMenu()
  emit('profile')
}
const logout = () => {
  closeProfileMenu()
  emit('logout')
}
const handleDocumentPointerDown = event => {
  if (profileMenuOpen.value && profileMenuRef.value && !profileMenuRef.value.contains(event.target)) {
    closeProfileMenu()
  }
}
const handleDocumentKeydown = event => {
  if (event.key === 'Escape') closeProfileMenu({ restoreFocus: true })
}

onMounted(() => {
  document.addEventListener('pointerdown', handleDocumentPointerDown)
  document.addEventListener('keydown', handleDocumentKeydown)
})
onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', handleDocumentPointerDown)
  document.removeEventListener('keydown', handleDocumentKeydown)
})

watch(() => props.userInfo.avatar, () => {
  avatarLoadFailed.value = false
})

watch(() => props.activePath, () => {
  closeProfileMenu()
  if (drawerOpen.value) {
    drawerOpen.value = false
    restoreDrawerTriggerFocus()
  }
})
</script>

<style scoped>
.workbench-shell { width: 100%; min-width: 320px; min-height: 100dvh; overflow-x: clip; background: var(--workbench-canvas); color: var(--workbench-text); }
.workbench-stage { width: calc(100vw - var(--workbench-sidebar-expanded)); min-height: 100dvh; margin-left: var(--workbench-sidebar-expanded); background: var(--workbench-canvas); transition: width var(--workbench-motion-sheet), margin-left var(--workbench-motion-sheet); }
.workbench-shell--collapsed .workbench-stage { width: calc(100vw - var(--workbench-sidebar-collapsed)); margin-left: var(--workbench-sidebar-collapsed); }
.workbench-header { position: sticky; top: 0; z-index: 35; height: var(--workbench-header-height); display: flex; align-items: center; justify-content: space-between; gap: 18px; padding: 0 24px; border: 0; border-bottom: 1px solid color-mix(in srgb, var(--workbench-divider) 72%, transparent); box-shadow: inset 0 1px 0 var(--workbench-glass-border); }
.workbench-header::after { content: ''; position: absolute; inset: auto 0 -14px; height: 14px; pointer-events: none; background: linear-gradient(to bottom, color-mix(in srgb, var(--workbench-canvas) 72%, transparent), transparent); opacity: .38; }
.workbench-header__leading, .workbench-header__actions { display: flex; align-items: center; gap: 12px; min-width: 0; }
.workbench-sidebar-toggle svg { width: 19px; height: 19px; }
.workbench-header__title { min-width: 0; }
.workbench-header__title > span { display: block; color: var(--workbench-text-muted); font-size: 10px; font-weight: 650; letter-spacing: .03em; }
.workbench-header__title h1 { margin: 2px 0 0; overflow: hidden; color: var(--workbench-text); font-size: 18px; line-height: 1.25; letter-spacing: -.025em; text-overflow: ellipsis; white-space: nowrap; }
.workbench-header__scan { min-height: 40px; display: inline-flex; align-items: center; gap: 8px; padding: 0 14px; border: 1px solid color-mix(in srgb, var(--workbench-divider) 78%, transparent); border-radius: var(--workbench-control-radius); background: color-mix(in srgb, var(--workbench-surface-raised) 88%, transparent); color: var(--workbench-text-muted); box-shadow: inset 0 1px 0 color-mix(in srgb, #fff 74%, transparent); cursor: pointer; font-weight: 650; transition: background-color var(--workbench-motion-fast), border-color var(--workbench-motion-fast), color var(--workbench-motion-fast), transform var(--workbench-motion-fast); }
.workbench-header__scan:hover { color: var(--workbench-primary); border-color: var(--workbench-primary-border); background: var(--workbench-primary-soft); }
.workbench-header__scan:active { transform: scale(.98); }
.workbench-header__scan svg { width: 18px; height: 18px; }
.workbench-profile { position: relative; }
.workbench-profile__trigger { min-height: 44px; display: flex; align-items: center; gap: 10px; padding: 4px 9px 4px 5px; border: 0; border-radius: 14px; background: transparent; color: inherit; cursor: pointer; transition: background-color var(--workbench-motion-fast), transform var(--workbench-motion-fast); }
.workbench-profile__trigger:hover, .workbench-profile__trigger[aria-expanded="true"] { background: var(--workbench-primary-soft); }
.workbench-profile__trigger:active { transform: scale(.98); }
.workbench-profile__trigger:focus-visible { outline: 2px solid var(--workbench-primary); outline-offset: 2px; }
.workbench-profile__trigger > svg { width: 14px; color: var(--workbench-text-muted); }
.workbench-profile__avatar { width: 36px; height: 36px; display: grid; place-items: center; flex: none; border: 1px solid color-mix(in srgb, var(--workbench-primary) 22%, var(--workbench-divider)); border-radius: 12px; background: var(--workbench-primary-soft); color: var(--workbench-primary); font-weight: 800; box-shadow: inset 0 1px 0 color-mix(in srgb, #fff 70%, transparent); }
.workbench-profile__avatar img { width: 100%; height: 100%; display: block; border-radius: inherit; object-fit: cover; }
.workbench-profile__copy { display: grid; gap: 1px; min-width: 88px; }
.workbench-profile__copy strong, .workbench-profile__copy small { overflow: hidden; max-width: 130px; text-overflow: ellipsis; white-space: nowrap; }
.workbench-profile__copy strong { font-size: 12px; }
.workbench-profile__copy small { color: var(--workbench-text-muted); font-size: 10px; }
.workbench-profile__menu { position: absolute; top: calc(100% + 10px); right: 0; z-index: 80; width: 168px; display: grid; padding: 7px; border: 1px solid var(--workbench-divider); border-radius: var(--workbench-inner-radius); background: var(--workbench-surface-raised); box-shadow: var(--workbench-shadow-floating); transform-origin: top right; }
.workbench-profile__menu button { min-height: 42px; display: flex; align-items: center; gap: 10px; padding: 0 11px; border: 0; border-radius: 10px; background: transparent; color: var(--workbench-text); cursor: pointer; text-align: left; transition: background-color var(--workbench-motion-fast), color var(--workbench-motion-fast), transform var(--workbench-motion-fast); }
.workbench-profile__menu button:hover { background: var(--workbench-primary-soft); color: var(--workbench-primary); }
.workbench-profile__menu button:active { transform: scale(.98); }
.workbench-profile__menu button.is-danger { color: var(--workbench-danger); }
.workbench-profile__menu svg { width: 17px; height: 17px; }
.workbench-main { min-height: calc(100dvh - var(--workbench-header-height)); overflow-x: clip; padding: 28px; }
.workbench-main-inner { width: min(100%, var(--workbench-content-max)); min-width: 0; margin: 0 auto; }
.workbench-footer { width: min(100%, var(--workbench-content-max)); display: flex; justify-content: center; gap: 8px; margin: 30px auto 0; padding: 16px 0 4px; color: var(--workbench-text-muted); font-size: 10px; }
.workbench-footer a { color: inherit; text-decoration: none; }
@media (min-width: 768px) and (max-width: 1023px) { .workbench-stage, .workbench-shell--collapsed .workbench-stage { width: calc(100vw - var(--workbench-sidebar-collapsed)); margin-left: var(--workbench-sidebar-collapsed); } .workbench-sidebar-toggle { display: none; } .workbench-main { padding: 20px; } }
@media (max-width: 767px) {
  .workbench-stage, .workbench-shell--collapsed .workbench-stage { width: 100vw; margin-left: 0; }
  .workbench-header { height: 62px; padding: 0 12px 0 16px; }
  .workbench-sidebar-toggle, .workbench-profile__copy, .workbench-profile__trigger > svg { display: none; }
  .workbench-header__title > span { display: none; }
  .workbench-header__title h1 { font-size: 18px; }
  .workbench-header__actions { gap: 4px; }
  .workbench-header__scan { width: 44px; min-width: 44px; height: 44px; justify-content: center; padding: 0; border-color: transparent; background: transparent; box-shadow: none; }
  .workbench-header__scan span { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0, 0, 0, 0); }
  .workbench-profile__trigger { min-width: 44px; min-height: 44px; justify-content: center; padding: 4px; }
  .workbench-profile__avatar { width: 36px; height: 36px; border-radius: 50%; }
  .workbench-main { min-height: calc(100dvh - 62px); padding: 18px 12px calc(var(--workbench-mobile-nav-height) + var(--workbench-safe-area-bottom) + 22px); }
  .workbench-footer { flex-direction: column; align-items: center; }
}
</style>
