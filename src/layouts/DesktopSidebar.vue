<template>
  <aside class="workbench-sidebar workbench-glass" :class="{ 'workbench-sidebar--collapsed': collapsed }" aria-label="主导航">
    <div class="workbench-brand">
      <span class="workbench-brand__mark" aria-hidden="true">D</span>
      <span class="workbench-brand__copy"><strong>DJI 租赁</strong><small>运营工作台</small></span>
    </div>
    <nav class="workbench-sidebar__nav">
      <section v-for="group in navigation" :key="group.id" class="workbench-sidebar__group">
        <template v-if="isDisclosureGroup(group)">
          <button
            type="button"
            class="workbench-sidebar__disclosure"
            :class="{ 'is-open': isGroupOpen(group.id) }"
            :data-group-disclosure="group.id"
            :aria-label="`${isGroupOpen(group.id) ? '收起' : '展开'}${group.title}`"
            :aria-expanded="String(isGroupOpen(group.id))"
            :aria-controls="`workbench-group-${group.id}`"
            :title="group.title"
            @click="toggleGroup(group.id)"
          >
            <component :is="workbenchIcon(group.icon)" class="workbench-sidebar__group-icon" :weight="group.destinations.some(item => item.path === activePath) ? 'fill' : 'regular'" data-group-icon aria-hidden="true" />
            <span class="workbench-sidebar__group-name">{{ group.title }}</span>
            <CaretDown class="workbench-sidebar__chevron" aria-hidden="true" />
          </button>
          <div v-if="isGroupOpen(group.id)" :id="`workbench-group-${group.id}`" class="workbench-sidebar__group-panel" :data-group-panel="group.id">
            <SidebarDestination v-for="item in group.destinations" :key="item.path" :item="item" :active-path="activePath" :collapsed="collapsed" :ops-today-count="opsTodayCount" :seller-expired-count="sellerExpiredCount" :schedule-optimization-count="scheduleOptimizationCount" @navigate="$emit('navigate', $event)" />
          </div>
        </template>
        <SidebarDestination v-else :item="group.destinations[0]" :active-path="activePath" :collapsed="collapsed" :ops-today-count="opsTodayCount" :seller-expired-count="sellerExpiredCount" :schedule-optimization-count="scheduleOptimizationCount" @navigate="$emit('navigate', $event)" />
      </section>
    </nav>
    <div class="workbench-sidebar__foot"><span class="workbench-sidebar__status"></span><span>服务运行正常</span></div>
  </aside>
</template>

<script setup>
import { computed, defineComponent, h, ref, watch } from 'vue'
import { PhCaretDown as CaretDown } from '@phosphor-icons/vue'
import { workbenchIcon } from './workbenchIcons'

const props = defineProps({ navigation: { type: Array, default: () => [] }, activePath: { type: String, required: true }, collapsed: { type: Boolean, default: false }, opsTodayCount: { type: Number, default: 0 }, sellerExpiredCount: { type: Number, default: 0 }, scheduleOptimizationCount: { type: Number, default: 0 }, openedGroups: { type: Array, default: () => [] } })
defineEmits(['navigate'])
const openGroupIds = ref(new Set())
const isDisclosureGroup = group => group.destinations.length > 1
const isGroupOpen = id => openGroupIds.value.has(id)
const openGroups = ids => { const next = new Set(openGroupIds.value); ids.forEach(id => next.add(id)); openGroupIds.value = next }
const toggleGroup = id => { const next = new Set(openGroupIds.value); next.has(id) ? next.delete(id) : next.add(id); openGroupIds.value = next }
watch(() => props.openedGroups, groups => openGroups(groups), { immediate: true, deep: true })
watch(() => props.activePath, path => { const activeGroup = props.navigation.find(group => group.destinations.some(item => item.path === path)); if (activeGroup && isDisclosureGroup(activeGroup)) openGroups([activeGroup.id]) }, { immediate: true })

const SidebarDestination = defineComponent({
  name: 'SidebarDestination',
  props: { item: { type: Object, required: true }, activePath: { type: String, required: true }, collapsed: { type: Boolean, default: false }, opsTodayCount: { type: Number, default: 0 }, sellerExpiredCount: { type: Number, default: 0 }, scheduleOptimizationCount: { type: Number, default: 0 } },
  emits: ['navigate'],
  setup(destinationProps, { emit }) {
    const displayOpsCount = computed(() => destinationProps.opsTodayCount > 99 ? '99+' : String(destinationProps.opsTodayCount))
    const displaySellerCount = computed(() => destinationProps.sellerExpiredCount > 99 ? '99+' : String(destinationProps.sellerExpiredCount))
    const displayScheduleCount = computed(() => destinationProps.scheduleOptimizationCount > 99 ? '99+' : String(destinationProps.scheduleOptimizationCount))
    return () => h('a', {
      href: destinationProps.item.path,
      class: ['workbench-sidebar__link', { 'is-active': destinationProps.activePath === destinationProps.item.path }],
      'aria-current': destinationProps.activePath === destinationProps.item.path ? 'page' : undefined,
      'aria-label': destinationProps.item.title,
      title: destinationProps.item.title,
      'data-nav-destination': '',
      onClick: event => { event.preventDefault(); emit('navigate', destinationProps.item.path) }
    }, [
      h(workbenchIcon(destinationProps.item.icon), {
        class: 'workbench-sidebar__icon',
        weight: destinationProps.activePath === destinationProps.item.path ? 'fill' : 'regular',
        'aria-hidden': 'true'
      }),
      h('span', { class: 'workbench-sidebar__text' }, destinationProps.item.title),
      destinationProps.item.path === '/ops-plan' && destinationProps.opsTodayCount > 0 ? h('span', { class: 'workbench-nav-badge', 'data-ops-badge': '' }, displayOpsCount.value) : null,
      destinationProps.item.path === '/xianyu/seller/orders' && destinationProps.sellerExpiredCount > 0 ? h('span', { class: 'workbench-nav-badge', 'data-seller-expired-badge': '' }, displaySellerCount.value) : null,
      destinationProps.item.path === '/equipment/schedule' && destinationProps.scheduleOptimizationCount > 0 ? h('span', { class: 'workbench-nav-badge', 'data-schedule-optimization-badge': '' }, displayScheduleCount.value) : null
    ])
  }
})
</script>

<style scoped>
.workbench-sidebar { position: fixed; inset: 0 auto 0 0; z-index: 40; width: var(--workbench-sidebar-expanded); display: flex; flex-direction: column; overflow: hidden; border: 0; border-right: 1px solid var(--workbench-glass-border); border-radius: 0 26px 26px 0; color: var(--workbench-nav-text); box-shadow: 12px 0 44px rgba(18, 32, 61, .075), inset -1px 0 0 color-mix(in srgb, #fff 52%, transparent); transition: width var(--workbench-motion-sheet), border-radius var(--workbench-motion-sheet); }
.workbench-sidebar--collapsed { width: var(--workbench-sidebar-collapsed); }
.workbench-brand { height: calc(var(--workbench-header-height) - 2px); display: flex; align-items: center; gap: 11px; flex: none; padding: 0 17px; }
.workbench-brand__mark { width: 38px; height: 38px; display: grid; place-items: center; flex: none; border-radius: 13px; background: var(--workbench-primary); color: #fff; font-size: 17px; font-weight: 850; box-shadow: 0 8px 20px color-mix(in srgb, var(--workbench-primary) 28%, transparent), inset 0 1px 0 rgba(255,255,255,.34); }
.workbench-brand__copy { display: grid; gap: 2px; white-space: nowrap; }
.workbench-brand__copy strong { color: var(--workbench-text); font-size: 16px; letter-spacing: -.02em; }
.workbench-brand__copy small { color: var(--workbench-text-muted); font-size: 10px; font-weight: 600; }
.workbench-sidebar__nav { flex: 1; min-height: 0; overflow-y: auto; padding: 8px 10px 18px; scrollbar-width: thin; scrollbar-color: color-mix(in srgb, var(--workbench-text-muted) 28%, transparent) transparent; }
.workbench-sidebar__group + .workbench-sidebar__group { margin-top: 3px; }
.workbench-sidebar__disclosure { width: 100%; min-height: 44px; display: flex; align-items: center; gap: 11px; padding: 8px 11px; border: 0; border-radius: 12px; background: transparent; color: var(--workbench-text-muted); cursor: pointer; font-size: 12px; font-weight: 650; text-align: left; transition: background-color var(--workbench-motion-fast), color var(--workbench-motion-fast), transform var(--workbench-motion-fast); }
.workbench-sidebar__disclosure:hover, .workbench-sidebar__disclosure.is-open { background: color-mix(in srgb, var(--workbench-primary) 7%, transparent); color: var(--workbench-text); }
.workbench-sidebar__disclosure:active { transform: scale(.98); }
.workbench-sidebar__group-icon { width: 20px; height: 20px; flex: none; }
.workbench-sidebar__chevron { width: 13px; flex: none; margin-left: auto; transition: transform var(--workbench-motion-sheet); }
.workbench-sidebar__disclosure.is-open .workbench-sidebar__chevron { transform: rotate(180deg); }
.workbench-sidebar__group-panel { position: relative; padding: 2px 0 3px 8px; }
.workbench-sidebar__group-panel::before { content: ''; position: absolute; inset: 6px auto 7px 3px; width: 2px; border-radius: 999px; background: linear-gradient(to bottom, transparent, color-mix(in srgb, var(--workbench-primary) 35%, transparent) 18%, color-mix(in srgb, var(--workbench-primary) 35%, transparent) 82%, transparent); }
:deep(.workbench-sidebar__link) { position: relative; min-height: 44px; display: flex; align-items: center; gap: 11px; margin: 2px 0; padding: 7px 11px; border-radius: 12px; color: var(--workbench-text-muted); text-decoration: none; transition: background-color var(--workbench-motion-fast), color var(--workbench-motion-fast), transform var(--workbench-motion-fast), box-shadow var(--workbench-motion-fast); }
:deep(.workbench-sidebar__link:hover) { background: color-mix(in srgb, var(--workbench-primary) 7%, transparent); color: var(--workbench-text); }
:deep(.workbench-sidebar__link:active) { transform: scale(.98); }
:deep(.workbench-sidebar__link.is-active) { background: var(--workbench-primary-soft); color: var(--workbench-primary); font-weight: 750; box-shadow: inset 0 1px 0 color-mix(in srgb, #fff 70%, transparent); }
:deep(.workbench-sidebar__link.is-active::after) { content: ''; position: absolute; inset: 10px 6px 10px auto; width: 3px; border-radius: 999px; background: var(--workbench-primary); }
:deep(.workbench-sidebar__icon) { width: 20px; height: 20px; flex: none; }
:deep(.workbench-sidebar__text) { min-width: 0; overflow: hidden; font-size: 13px; text-overflow: ellipsis; white-space: nowrap; }
:deep(.workbench-nav-badge) { min-width: 20px; height: 20px; display: grid; place-items: center; margin-left: auto; padding: 0 5px; border-radius: 999px; background: var(--workbench-danger); color: #fff; font-size: 10px; font-weight: 750; box-shadow: 0 4px 10px color-mix(in srgb, var(--workbench-danger) 24%, transparent); }
.workbench-sidebar--collapsed .workbench-brand__copy, .workbench-sidebar--collapsed .workbench-sidebar__group-name, .workbench-sidebar--collapsed .workbench-sidebar__foot span:last-child, .workbench-sidebar--collapsed :deep(.workbench-sidebar__text) { display: none; }
.workbench-sidebar--collapsed .workbench-brand { justify-content: center; padding-inline: 0; }
.workbench-sidebar--collapsed .workbench-sidebar__disclosure, .workbench-sidebar--collapsed :deep(.workbench-sidebar__link) { justify-content: center; padding-inline: 0; }
.workbench-sidebar--collapsed .workbench-sidebar__chevron { display: none; }
.workbench-sidebar--collapsed .workbench-sidebar__group-panel { padding-left: 0; }
.workbench-sidebar--collapsed .workbench-sidebar__group-panel::before { display: none; }
.workbench-sidebar--collapsed :deep(.workbench-nav-badge) { position: absolute; right: 2px; top: 1px; min-width: 16px; height: 16px; padding: 0 3px; }
.workbench-sidebar__foot { min-height: 50px; display: flex; align-items: center; gap: 9px; padding: 0 20px; color: var(--workbench-text-muted); font-size: 11px; }
.workbench-sidebar__status { width: 7px; height: 7px; flex: none; border-radius: 50%; background: var(--workbench-success); box-shadow: 0 0 0 4px color-mix(in srgb, var(--workbench-success) 12%, transparent); }
@media (max-width: 767px) { .workbench-sidebar { display: none; } }
@media (min-width: 768px) and (max-width: 1023px) {
  .workbench-sidebar { width: var(--workbench-sidebar-collapsed); }
  .workbench-brand { justify-content: center; padding-inline: 0; }
  .workbench-brand__copy, .workbench-sidebar__group-name, .workbench-sidebar__foot span:last-child, :deep(.workbench-sidebar__text) { display: none; }
  .workbench-sidebar__disclosure, :deep(.workbench-sidebar__link) { justify-content: center; padding-inline: 0; }
  .workbench-sidebar__chevron, .workbench-sidebar__group-panel::before { display: none; }
  .workbench-sidebar__group-panel { padding-left: 0; }
  :deep(.workbench-nav-badge) { position: absolute; right: 2px; top: 1px; min-width: 16px; height: 16px; padding: 0 3px; }
}
</style>
