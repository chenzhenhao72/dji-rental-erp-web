<template>
  <div
    class="workbench-record-list"
    :class="[`workbench-record-list--${layout}`, `workbench-record-list--${material}`]"
    :data-record-layout="layout"
    :aria-label="label || undefined"
  >
    <slot v-if="!records.length" name="empty">
      <div class="workbench-record-list__empty">暂无数据</div>
    </slot>
    <article
      v-for="row in records"
      :key="rowKeyValue(row)"
      class="workbench-record workbench-liquid-card"
      :class="`workbench-record--${material}`"
      :data-contract-record="rowKeyValue(row)"
      data-mobile-record-card
    >
      <header v-if="$slots.header" class="workbench-record__header">
        <slot name="header" :row="row" />
      </header>

      <span v-if="isSyncReadOnly(row)" class="workbench-status-badge">新站同步（只读）</span>
      <dl class="workbench-record__facts" data-mobile-card-facts>
        <div
          v-for="descriptor in fields"
          :key="descriptor.id"
          class="workbench-record__fact"
          :class="{ 'workbench-record__fact--primary': descriptor.primary }"
          :data-contract-field="descriptor.id"
          data-mobile-card-field
          :data-mobile-span="mobileFieldSpans[descriptor.id]"
        >
          <dt>{{ descriptor.label }}</dt>
          <dd>
            <slot :name="`field-${descriptor.id}`" :row="row" :descriptor="descriptor">
              {{ descriptor.value(row, context) }}
            </slot>
          </dd>
        </div>
      </dl>

      <ActionGroup v-if="actionsFor(row).length" class="workbench-record__actions" scope="record" align="start" data-mobile-record-actions>
        <button
          v-for="descriptor in actionsFor(row)"
          :key="descriptor.id"
          type="button"
          class="workbench-record__action"
          :class="`workbench-record__action--${actionTone(descriptor, row)}`"
          :data-contract-action="descriptor.id"
          :data-mobile-action-tone="actionTone(descriptor, row)"
          @click="emit('action', descriptor, row)"
        >
          {{ actionLabel(descriptor, row) }}
        </button>
      </ActionGroup>
      <slot name="after" :row="row" />
    </article>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { filterSyncActions, isSyncReadOnly } from '@/utils/crossSiteSync'
import ActionGroup from './ActionGroup.vue'
import { resolveMobileFieldSpans } from '@/utils/mobileCardLayout'

const props = defineProps({
  records: { type: Array, default: () => [] },
  fields: { type: Array, default: () => [] },
  actions: { type: Array, default: () => [] },
  actionResolver: { type: Function, default: null },
  actionLabelResolver: { type: Function, default: null },
  context: { type: Object, default: () => ({}) },
  rowKey: { type: [String, Function], default: 'id' },
  label: { type: String, default: '' },
  layout: { type: String, default: 'mobile-card', validator: value => ['mobile-card', 'desktop-flat'].includes(value) },
  material: { type: String, default: 'solid', validator: value => ['liquid', 'solid'].includes(value) },
  actionToneResolver: { type: Function, default: null }
})

const emit = defineEmits(['action'])
const rowKeyValue = row => typeof props.rowKey === 'function' ? props.rowKey(row) : row?.[props.rowKey]
const actionsFor = row => filterSyncActions(row, props.actionResolver ? props.actionResolver(row) : props.actions)
const actionLabel = (descriptor, row) => props.actionLabelResolver?.(descriptor, row) || descriptor.label
const actionTone = (descriptor, row) => props.actionToneResolver?.(descriptor, row)
  || (typeof descriptor.tone === 'function' ? descriptor.tone(row) : descriptor.tone)
  || 'primary'
const mobileFieldSpans = computed(() => resolveMobileFieldSpans(props.fields, props.records, props.context))
</script>

<style scoped>
.workbench-record-list { min-width: 0; display: grid; gap: var(--mobile-record-gap); padding: var(--mobile-record-gap); border-radius: var(--mobile-record-radius); background: color-mix(in srgb, var(--workbench-canvas) 22%, transparent); }
.workbench-record-list__empty { padding: 42px 16px; color: var(--workbench-text-muted); text-align: center; }
.workbench-record { min-width: 0; padding: var(--mobile-record-card-padding); border: 1px solid color-mix(in srgb, var(--workbench-divider) 72%, transparent); border-radius: var(--mobile-record-radius); }
.workbench-record-list--solid { padding: 0; background: transparent; }
.workbench-record--solid {
  background-color: var(--workbench-surface);
  background-image: none;
  border-color: color-mix(in srgb, var(--workbench-divider) 92%, transparent);
  -webkit-backdrop-filter: none;
  backdrop-filter: none;
  box-shadow: 0 6px 16px color-mix(in srgb, var(--workbench-text) 5%, transparent);
}
.workbench-record--solid::after { display: none; }
.workbench-record__header { margin-bottom: 12px; }
.workbench-record__facts { display: grid; grid-template-columns: 1fr; gap: 0; margin: 0; }
.workbench-record__fact { min-width: 0; display: grid; grid-template-columns: minmax(88px, .6fr) minmax(0, 1fr); align-items: start; gap: 12px; padding: 10px 0; border-bottom: 1px solid color-mix(in srgb, var(--workbench-divider) 62%, transparent); background: transparent; }
.workbench-record__fact:last-child { border-bottom: 0; }
.workbench-record__fact dt { color: var(--workbench-text-muted); font-size: 11px; font-weight: 650; }
.workbench-record__fact dd { min-width: 0; margin: 0; color: var(--workbench-text); font-size: 13px; line-height: 1.5; overflow-wrap: anywhere; font-variant-numeric: tabular-nums; }
.workbench-record__actions { display: flex; flex-wrap: nowrap; gap: var(--mobile-record-action-gap); margin: 0 0 var(--mobile-record-gap); padding: 0; overflow-x: auto; overscroll-behavior-inline: contain; scrollbar-width: none; }
.workbench-record__actions::-webkit-scrollbar { display: none; }
.workbench-record__facts + .workbench-record__actions { margin: var(--mobile-record-gap) 0 0; }
.workbench-record__action { flex: 1 0 68px; min-width: 68px; min-height: 44px; padding: 8px 6px; border: 1px solid var(--workbench-divider); border-radius: var(--workbench-control-radius); background: var(--workbench-surface-raised); background-image: none; color: var(--workbench-text); font: inherit; font-size: 12px; font-weight: 680; white-space: nowrap; cursor: pointer; transition: background-color var(--workbench-motion-fast), border-color var(--workbench-motion-fast), color var(--workbench-motion-fast), transform var(--workbench-motion-fast); }
.workbench-record__action:hover, .workbench-record__action:focus-visible { border-color: var(--workbench-primary); background: var(--workbench-primary-soft); color: var(--workbench-primary); }
.workbench-record__action:active { transform: scale(.98); }
.workbench-record__action--primary { border-color: var(--workbench-primary-border); color: var(--workbench-primary); }
.workbench-record__action--success { border-color: color-mix(in srgb, var(--workbench-success) 38%, var(--workbench-divider)); color: var(--workbench-success); }
.workbench-record__action--warning { border-color: color-mix(in srgb, var(--workbench-warning) 38%, var(--workbench-divider)); color: var(--workbench-warning); }
.workbench-record__action--danger { border-color: color-mix(in srgb, var(--workbench-danger) 38%, var(--workbench-divider)); color: var(--workbench-danger); }
/* System semantic colours at low opacity: the original pastel action hierarchy, without gradients. */
.workbench-record--solid .workbench-record__action { background-color: var(--workbench-surface-raised); background-image: none; }
.workbench-record--solid .workbench-record__action--primary { border-color: color-mix(in srgb, var(--workbench-primary) 42%, var(--workbench-divider)); background-color: color-mix(in srgb, var(--workbench-primary) 12%, var(--workbench-surface)); color: var(--workbench-primary); }
.workbench-record--solid .workbench-record__action--success { border-color: color-mix(in srgb, var(--workbench-success) 42%, var(--workbench-divider)); background-color: color-mix(in srgb, var(--workbench-success) 12%, var(--workbench-surface)); color: var(--workbench-success); }
.workbench-record--solid .workbench-record__action--warning { border-color: color-mix(in srgb, var(--workbench-warning) 42%, var(--workbench-divider)); background-color: color-mix(in srgb, var(--workbench-warning) 12%, var(--workbench-surface)); color: var(--workbench-warning); }
.workbench-record--solid .workbench-record__action--danger { border-color: color-mix(in srgb, var(--workbench-danger) 42%, var(--workbench-divider)); background-color: color-mix(in srgb, var(--workbench-danger) 10%, var(--workbench-surface)); color: var(--workbench-danger); }
.workbench-record--solid .workbench-record__action:hover, .workbench-record--solid .workbench-record__action:focus-visible { filter: brightness(.98); transform: translateY(-1px); }

.workbench-record-list--desktop-flat { gap: 12px; padding: 16px 20px; }
.workbench-record-list--desktop-flat .workbench-record { display: grid; grid-template-columns: minmax(0, 1fr) minmax(210px, 260px); column-gap: 20px; padding: 18px 20px; }
.workbench-record-list--desktop-flat .workbench-record__header { grid-column: 1 / -1; margin-bottom: 4px; }
.workbench-record-list--desktop-flat .workbench-record__facts { grid-column: 1; grid-row: 2; grid-template-columns: repeat(4, minmax(0, 1fr)); }
.workbench-record-list--desktop-flat .workbench-record__fact { display: block; padding: 10px 12px; border-bottom: 0; border-inline-start: 1px solid color-mix(in srgb, var(--workbench-divider) 62%, transparent); }
.workbench-record-list--desktop-flat .workbench-record__fact:nth-child(4n + 1) { border-inline-start: 0; padding-inline-start: 0; }
.workbench-record-list--desktop-flat .workbench-record__fact dt { margin-bottom: 4px; }
.workbench-record-list--desktop-flat .workbench-record__actions { grid-column: 2; grid-row: 2; align-content: start; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; margin: 8px 0 0; padding-inline-start: 20px; border-inline-start: 1px solid color-mix(in srgb, var(--workbench-divider) 68%, transparent); }
.workbench-record-list--desktop-flat .workbench-record__action { min-height: 32px; padding: 5px 8px; font-size: 12px; }
.workbench-record-list--desktop-flat .workbench-record__facts + .workbench-record__actions { margin-top: 8px; }

@media (min-width: 768px) and (max-width: 1100px) {
  .workbench-record-list--desktop-flat .workbench-record { grid-template-columns: 1fr; }
  .workbench-record-list--desktop-flat .workbench-record__facts { grid-column: 1; grid-row: auto; }
  .workbench-record-list--desktop-flat .workbench-record__actions { grid-column: 1; grid-row: auto; grid-template-columns: repeat(4, minmax(0, 1fr)); padding: 12px 0 0; border-inline-start: 0; border-top: 1px solid color-mix(in srgb, var(--workbench-divider) 68%, transparent); }
}

@media (max-width: 767px) {
  /* Up to four record actions share one row; larger sets scroll inside the strip. */
  .workbench-record-list--solid .workbench-record__actions { display: flex; flex-wrap: nowrap; gap: var(--mobile-record-action-gap); overflow-x: auto; }
  .workbench-record-list--solid .workbench-record__action {
    min-height: 44px;
    padding-inline: 6px;
    font-size: 12px;
  }
}
</style>
