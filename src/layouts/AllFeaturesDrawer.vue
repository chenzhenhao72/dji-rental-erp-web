<template>
  <div v-if="modelValue" class="workbench-drawer-layer" @keydown="handleKeydown">
    <button class="workbench-drawer-backdrop" type="button" tabindex="-1" aria-label="关闭全部功能" @click="close"></button>
    <section id="all-features-drawer" ref="drawer" class="workbench-drawer workbench-glass" role="dialog" aria-modal="true" aria-labelledby="all-features-title">
      <header class="workbench-drawer__header">
        <div><p>所有业务模块</p><h2 id="all-features-title">全部功能</h2></div>
        <button ref="closeButton" type="button" class="workbench-icon-button" aria-label="关闭全部功能" @click="close"><X aria-hidden="true" /></button>
      </header>
      <div ref="scrollBody" class="workbench-drawer__body" data-drawer-scroll-container @scroll.passive="rememberScroll">
        <section v-for="group in groups" :key="group.id" class="workbench-drawer__group">
          <h3>{{ group.title }}</h3>
          <div class="workbench-drawer__links">
            <a v-for="item in group.destinations" :key="item.path" :href="item.path" data-feature-destination class="workbench-drawer__link" :class="{ 'is-active': activePath === item.path }" :aria-current="activePath === item.path ? 'page' : undefined" @click.prevent="navigate(item.path)">
              <component :is="workbenchIcon(item.icon)" class="workbench-drawer__feature-icon" :weight="activePath === item.path ? 'fill' : 'regular'" aria-hidden="true" />
              <span>{{ item.title }}</span>
              <span v-if="item.path === '/xianyu/seller/orders' && sellerExpiredCount > 0" class="workbench-drawer__badge" data-seller-expired-badge>{{ displaySellerExpiredCount }}</span>
              <span v-if="item.path === '/equipment/schedule' && scheduleOptimizationCount > 0" class="workbench-drawer__badge" data-schedule-optimization-badge>{{ displayScheduleOptimizationCount }}</span>
            </a>
          </div>
        </section>
      </div>
    </section>
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { PhX as X } from '@phosphor-icons/vue'
import { workbenchIcon } from './workbenchIcons'
import { readMobileDrawerMemory, writeMobileDrawerMemory } from '@/utils/mobileDrawerMemory'
const props = defineProps({ modelValue: { type: Boolean, default: false }, groups: { type: Array, default: () => [] }, activePath: { type: String, required: true }, sellerExpiredCount: { type: Number, default: 0 }, scheduleOptimizationCount: { type: Number, default: 0 }, memoryKey: { type: String, default: '' }, returnFocusTo: { type: Function, default: null } })
const displaySellerExpiredCount = computed(() => props.sellerExpiredCount > 99 ? '99+' : String(props.sellerExpiredCount))
const displayScheduleOptimizationCount = computed(() => props.scheduleOptimizationCount > 99 ? '99+' : String(props.scheduleOptimizationCount))
const emit = defineEmits(['update:modelValue', 'navigate'])
const drawer = ref(null)
const closeButton = ref(null)
const scrollBody = ref(null)
let scrollFrame = 0

const clampScrollTop = (element, value) => Math.min(
  Math.max(0, Number(value) || 0),
  Math.max(0, element.scrollHeight - element.clientHeight)
)

const persistScroll = () => {
  const element = scrollBody.value
  if (!element || !props.memoryKey) return
  writeMobileDrawerMemory(props.memoryKey, {
    activePath: props.activePath,
    scrollTop: clampScrollTop(element, element.scrollTop)
  })
}

const rememberScroll = () => {
  if (scrollFrame) return
  const schedule = typeof requestAnimationFrame === 'function'
    ? requestAnimationFrame
    : callback => setTimeout(callback, 0)
  scrollFrame = schedule(() => {
    scrollFrame = 0
    persistScroll()
  })
}

const activeLinkIsVisible = (body, link) => {
  const bodyRect = body.getBoundingClientRect()
  const linkRect = link.getBoundingClientRect()
  const inset = 8
  return linkRect.top >= bodyRect.top + inset && linkRect.bottom <= bodyRect.bottom - inset
}

const centerActiveLink = (body, link) => {
  const bodyRect = body.getBoundingClientRect()
  const linkRect = link.getBoundingClientRect()
  const target = body.scrollTop + linkRect.top - bodyRect.top - (bodyRect.height - linkRect.height) / 2
  body.scrollTop = clampScrollTop(body, target)
}

const restoreScroll = async () => {
  await nextTick()
  const body = scrollBody.value
  if (!body) return
  const saved = readMobileDrawerMemory(props.memoryKey)
  body.scrollTop = clampScrollTop(body, saved?.scrollTop ?? 0)
  const activeLink = body.querySelector('[data-feature-destination][aria-current="page"]')
  if (activeLink && (saved?.activePath !== props.activePath || !activeLinkIsVisible(body, activeLink))) {
    centerActiveLink(body, activeLink)
  }
  persistScroll()
  closeButton.value?.focus({ preventScroll: true })
}

watch(() => props.modelValue, open => {
  if (open) restoreScroll()
  else persistScroll()
}, { immediate: true })

const close = () => { persistScroll(); emit('update:modelValue', false); props.returnFocusTo?.() }
const navigate = path => { emit('navigate', path); close() }
const handleKeydown = event => {
  if (event.key === 'Escape') { event.preventDefault(); close(); return }
  if (event.key !== 'Tab' || !drawer.value) return
  const focusable = [...drawer.value.querySelectorAll('a[href], button:not([disabled])')]
  if (!focusable.length) return
  const first = focusable[0]
  const last = focusable.at(-1)
  if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus() }
  else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
}

onBeforeUnmount(() => persistScroll())
</script>

<style scoped>
.workbench-drawer-layer { position: fixed; inset: 0; z-index: 100; display: grid; align-items: end; }
.workbench-drawer-backdrop { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; background: rgba(11, 17, 28, .4); -webkit-backdrop-filter: blur(3px); backdrop-filter: blur(3px); }
.workbench-drawer { position: relative; width: min(calc(100% - 20px), 720px); max-height: min(82dvh, 760px); display: flex; flex-direction: column; justify-self: center; overflow: hidden; border: 1px solid var(--workbench-glass-border); border-radius: var(--workbench-panel-radius) var(--workbench-panel-radius) 0 0; box-shadow: var(--workbench-shadow-floating); transform-origin: bottom center; }
.workbench-drawer__header { min-height: 76px; display: flex; align-items: center; justify-content: space-between; gap: 14px; padding: 14px 20px; border-bottom: 1px solid color-mix(in srgb, var(--workbench-divider) 75%, transparent); }
.workbench-drawer__header p { margin: 0 0 3px; color: var(--workbench-text-muted); font-size: 11px; font-weight: 650; }
.workbench-drawer__header h2 { margin: 0; font-size: 22px; letter-spacing: -.025em; }
.workbench-drawer__header svg { width: 18px; }
.workbench-drawer__body { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 20px; overflow-y: auto; padding: 20px 20px calc(20px + var(--workbench-safe-area-bottom)); }
.workbench-drawer__group h3 { margin: 0 0 8px; color: var(--workbench-text-muted); font-size: 11px; font-weight: 650; }
.workbench-drawer__links { display: grid; gap: 5px; }
.workbench-drawer__link { min-height: 46px; display: grid; grid-template-columns: 20px minmax(0, 1fr); align-items: center; gap: 11px; padding: 8px 11px; border: 1px solid transparent; border-radius: var(--workbench-control-radius); color: var(--workbench-text); text-decoration: none; transition: background-color var(--workbench-motion-fast), border-color var(--workbench-motion-fast), color var(--workbench-motion-fast), transform var(--workbench-motion-fast); }
.workbench-drawer__link:hover { border-color: var(--workbench-divider); background: color-mix(in srgb, var(--workbench-surface-raised) 82%, transparent); }
.workbench-drawer__link:active { transform: scale(.98); }
.workbench-drawer__link.is-active { border-color: var(--workbench-primary-border); background: var(--workbench-primary-soft); color: var(--workbench-primary); font-weight: 750; }
.workbench-drawer__feature-icon { width: 20px; height: 20px; }
.workbench-drawer__badge { min-width: 20px; height: 20px; display: grid; place-items: center; margin-left: auto; padding: 0 5px; border-radius: 999px; background: var(--workbench-danger); color: #fff; font-size: 10px; font-weight: 750; }
@media (max-width: 520px) { .workbench-drawer__body { grid-template-columns: 1fr; gap: 16px; } }
@media (min-width: 768px) { .workbench-drawer-layer { align-items: stretch; justify-items: end; padding: 10px; } .workbench-drawer { width: min(440px, 92vw); max-height: calc(100dvh - 20px); border-radius: var(--workbench-panel-radius); } .workbench-drawer__body { grid-template-columns: 1fr; } }
@media (prefers-reduced-transparency: reduce) { .workbench-drawer-backdrop { -webkit-backdrop-filter: none; backdrop-filter: none; } }
</style>
