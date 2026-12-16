<template>
  <nav class="workbench-mobile-nav workbench-glass" aria-label="移动端主导航">
    <template v-for="item in destinations" :key="item.path">
      <a v-if="item.enabled !== false" :href="item.path" class="workbench-mobile-nav__item" :class="{ 'is-active': activePath === item.path }" :aria-current="activePath === item.path ? 'page' : undefined" :data-path="item.path" data-mobile-destination @click.prevent="$emit('navigate', item.path)">
        <span class="workbench-mobile-nav__icon-wrap">
          <component :is="workbenchIcon(item.icon)" class="workbench-mobile-nav__icon" :weight="activePath === item.path ? 'fill' : 'regular'" aria-hidden="true" />
          <span v-if="item.path === '/ops-plan' && opsTodayCount > 0" class="workbench-mobile-nav__badge" data-ops-badge>{{ displayOpsCount }}</span>
          <span v-if="item.path === '/equipment/schedule' && scheduleOptimizationCount > 0" class="workbench-mobile-nav__badge" data-schedule-optimization-badge>{{ displayScheduleCount }}</span>
        </span>
        <span>{{ mobileLabel(item) }}</span>
      </a>
      <button v-else type="button" class="workbench-mobile-nav__item is-disabled" :data-path="item.path" data-mobile-destination aria-disabled="true" disabled>
        <component :is="workbenchIcon(item.icon)" class="workbench-mobile-nav__icon" aria-hidden="true" />
        <span>{{ mobileLabel(item) }}</span>
      </button>
    </template>
    <button ref="allFeaturesTrigger" type="button" class="workbench-mobile-nav__item" data-all-features-trigger aria-haspopup="dialog" :aria-expanded="drawerOpen" aria-controls="all-features-drawer" @click="$emit('open-all')">
      <DotsThreeOutline class="workbench-mobile-nav__icon" aria-hidden="true" />
      <span>全部</span>
    </button>
  </nav>
</template>

<script setup>
import { computed, ref } from 'vue'
import { PhDotsThreeOutline as DotsThreeOutline } from '@phosphor-icons/vue'
import { workbenchIcon } from './workbenchIcons'
const props = defineProps({ destinations: { type: Array, default: () => [] }, activePath: { type: String, required: true }, opsTodayCount: { type: Number, default: 0 }, scheduleOptimizationCount: { type: Number, default: 0 }, drawerOpen: { type: Boolean, default: false } })
defineEmits(['navigate', 'open-all'])
const allFeaturesTrigger = ref(null)
const displayOpsCount = computed(() => props.opsTodayCount > 99 ? '99+' : String(props.opsTodayCount))
const displayScheduleCount = computed(() => props.scheduleOptimizationCount > 99 ? '99+' : String(props.scheduleOptimizationCount))
const mobileNames = { '/console': '工作台', '/equipment/schedule': '排机', '/order/list': '订单', '/ops-plan': '运营' }
const mobileLabel = item => mobileNames[item.path] || item.title
const focusAllFeaturesTrigger = () => allFeaturesTrigger.value?.focus()
defineExpose({ focusAllFeaturesTrigger })
</script>

<style scoped>
.workbench-mobile-nav { display: none; }
@media (max-width: 767px) {
  .workbench-mobile-nav { position: fixed; inset: auto 10px 0; z-index: 70; min-height: var(--workbench-mobile-nav-height); display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); padding: 5px 5px var(--workbench-safe-area-bottom); border: 1px solid var(--workbench-glass-border); border-bottom: 0; border-radius: 22px 22px 0 0; box-shadow: var(--workbench-shadow-floating); }
  .workbench-mobile-nav__item { position: relative; min-width: 0; min-height: 60px; display: flex; align-items: center; justify-content: center; flex-direction: column; gap: 4px; padding: 6px 2px 5px; border: 0; border-radius: 16px; background: transparent; color: var(--workbench-text-muted); font-size: 10px; font-weight: 650; text-decoration: none; transition: background-color var(--workbench-motion-fast), color var(--workbench-motion-fast), transform var(--workbench-motion-fast); }
  .workbench-mobile-nav__item.is-active { color: var(--workbench-primary); background: var(--workbench-primary-soft); }
  .workbench-mobile-nav__item:active { transform: scale(.96); }
  .workbench-mobile-nav__item.is-disabled { color: color-mix(in srgb, var(--workbench-text-muted) 42%, transparent); cursor: not-allowed; }
  .workbench-mobile-nav__icon-wrap { position: relative; display: grid; place-items: center; }
  .workbench-mobile-nav__icon { width: 20px; height: 20px; }
  .workbench-mobile-nav__badge { position: absolute; left: 13px; top: -8px; min-width: 17px; height: 17px; display: grid; place-items: center; padding: 0 3px; border: 2px solid var(--workbench-surface); border-radius: 999px; background: var(--workbench-danger); color: #fff; font-size: 9px; line-height: 1; }
}
@media (max-width: 370px) { .workbench-mobile-nav { inset-inline: 6px; } .workbench-mobile-nav__item { font-size: 9px; } }
</style>
