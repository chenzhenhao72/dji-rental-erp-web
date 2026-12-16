<template>
  <section
    class="workbench-filter-bar"
    :class="[
      { 'workbench-filter-bar--mobile-compact': mobileDensity === 'compact' },
      `workbench-filter-bar--mobile-${effectiveMobileMode}`,
      {
        'has-advanced-filters': hasAdvanced,
        'has-filter-apply': showApply,
        'has-filter-reset': showReset,
        'is-mobile-expanded': mobileExpanded
      }
    ]"
    :data-mobile-filter-mode="effectiveMobileMode"
    :data-mobile-filter-count="activeFilterCount"
    :aria-label="ariaLabel"
  >
    <div class="workbench-filter-bar__primary" data-mobile-filter-primary>
      <slot name="primary"><slot /></slot>
    </div>

    <el-button
      v-if="hasAdvanced"
      class="workbench-filter-bar__trigger"
      data-mobile-filter-trigger
      :aria-controls="advancedId"
      :aria-expanded="String(mobileExpanded)"
      @click="toggleAdvanced"
    >
      <span>筛选</span>
      <span v-if="activeFilterCount > 0" class="workbench-filter-bar__count" data-mobile-filter-count>
        {{ activeFilterCount }}
      </span>
      <span class="workbench-filter-bar__caret" aria-hidden="true" />
    </el-button>

    <div
      v-if="hasAdvanced"
      :id="advancedId"
      class="workbench-filter-bar__advanced"
      data-mobile-filter-secondary
    >
      <slot name="advanced" />
    </div>

    <div v-if="$slots.actions" class="workbench-filter-bar__legacy-actions">
      <slot name="actions" />
    </div>
    <div v-else class="workbench-filter-bar__actions">
      <el-button
        v-if="showApply"
        type="primary"
        class="workbench-filter-bar__apply"
        data-mobile-filter-apply
        :loading="loading"
        :disabled="applyDisabled"
        @click="$emit('apply')"
      >
        {{ applyLabel }}
      </el-button>
      <el-button
        v-if="showReset"
        class="workbench-filter-bar__reset"
        data-filter-reset
        data-mobile-filter-reset
        :aria-label="resetAccessibleLabel"
        :title="resetAccessibleLabel"
        @click="$emit('reset')"
      >
        <el-icon class="workbench-filter-bar__reset-icon" data-filter-reset-icon aria-hidden="true">
          <RefreshLeft />
        </el-icon>
        <span class="workbench-filter-bar__reset-label" data-filter-reset-label>{{ resetLabel }}</span>
      </el-button>
    </div>
  </section>
</template>

<script setup>
import { RefreshLeft } from '@element-plus/icons-vue'
import { computed, getCurrentInstance, useSlots } from 'vue'

const props = defineProps({
  mobileDensity: { type: String, default: 'default', validator: value => ['default', 'compact'].includes(value) },
  mobileMode: { type: String, default: 'simple', validator: value => ['simple', 'collapsed'].includes(value) },
  mobileExpanded: { type: Boolean, default: false },
  activeFilterCount: { type: Number, default: 0 },
  applyLabel: { type: String, default: '搜索' },
  resetLabel: { type: String, default: '重置' },
  loading: { type: Boolean, default: false },
  applyDisabled: { type: Boolean, default: false },
  showApply: { type: Boolean, default: true },
  showReset: { type: Boolean, default: true },
  ariaLabel: { type: String, default: '筛选条件' }
})

const emit = defineEmits(['update:mobileExpanded', 'apply', 'reset'])
const slots = useSlots()
const hasAdvanced = computed(() => Boolean(slots.advanced))
const effectiveMobileMode = computed(() => hasAdvanced.value ? 'collapsed' : props.mobileMode)
const resetAccessibleLabel = computed(() => props.resetLabel === '重置' ? '重置筛选' : props.resetLabel)
const advancedId = `workbench-filter-advanced-${getCurrentInstance()?.uid ?? 'standalone'}`

const toggleAdvanced = () => emit('update:mobileExpanded', !props.mobileExpanded)
</script>

<style scoped>
.workbench-filter-bar {
  display: flex;
  width: 100%;
  max-width: 100%;
  min-width: 0;
  box-sizing: border-box;
  align-items: end;
  gap: var(--table-filter-gap);
  padding: var(--table-filter-padding);
  border: 1px solid color-mix(in srgb, var(--workbench-divider) 72%, transparent);
  border-radius: var(--workbench-inner-radius);
  background: color-mix(in srgb, var(--workbench-surface) 92%, var(--workbench-canvas));
}

.workbench-filter-bar__primary,
.workbench-filter-bar__advanced {
  display: flex;
  flex-wrap: wrap;
  align-items: end;
  gap: var(--table-filter-gap);
  min-width: 0;
}

.workbench-filter-bar__primary { flex: 0 1 auto; }
.workbench-filter-bar__advanced { display: flex !important; flex: 1 1 auto; }
.workbench-filter-bar__advanced :deep([data-filter-span]) { display: flex; align-items: end; min-width: 0; }
.workbench-filter-bar__advanced :deep([data-filter-span="half"]) { flex: 0 1 160px; max-width: 100%; }
.workbench-filter-bar__advanced :deep([data-filter-span="full"]) { flex: 1 1 260px; }
.workbench-filter-bar__actions,
.workbench-filter-bar__legacy-actions { flex: none; margin-left: auto; }
.workbench-filter-bar__actions { display: flex; gap: 8px; }
.workbench-filter-bar__trigger { display: none !important; }
.workbench-filter-bar__reset {
  border: 1px solid color-mix(in srgb, var(--workbench-primary) 34%, var(--workbench-divider)) !important;
  background: color-mix(in srgb, var(--workbench-primary) 8%, var(--workbench-surface)) !important;
  color: var(--workbench-primary) !important;
  box-shadow: none !important;
}
.workbench-filter-bar__reset:hover,
.workbench-filter-bar__reset:focus-visible {
  border-color: color-mix(in srgb, var(--workbench-primary) 58%, var(--workbench-divider)) !important;
  background: color-mix(in srgb, var(--workbench-primary) 14%, var(--workbench-surface)) !important;
}
.workbench-filter-bar__reset-icon { display: none; font-size: 16px; }
.workbench-filter-bar__reset-icon + .workbench-filter-bar__reset-label { margin-left: 0 !important; }

@media (min-width: 768px) {
  .workbench-filter-bar__apply,
  .workbench-filter-bar__reset {
    min-width: 64px;
    padding-inline: 14px !important;
  }
}

@media (max-width: 767px) {
  .workbench-filter-bar {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    align-items: stretch;
    gap: 8px;
    padding: 10px 12px;
    border-radius: 10px;
  }

  .workbench-filter-bar.has-advanced-filters,
  .workbench-filter-bar.has-filter-apply,
  .workbench-filter-bar.has-filter-reset {
    grid-template-columns: minmax(0, 1fr) auto;
  }

  .workbench-filter-bar.has-advanced-filters.has-filter-apply,
  .workbench-filter-bar.has-advanced-filters.has-filter-reset,
  .workbench-filter-bar.has-filter-apply.has-filter-reset {
    grid-template-columns: minmax(0, 1fr) auto auto;
  }

  .workbench-filter-bar.has-advanced-filters.has-filter-apply.has-filter-reset {
    grid-template-columns: minmax(0, 1fr) auto auto auto;
  }

  .workbench-filter-bar__primary {
    grid-column: 1;
    grid-row: 1;
    display: block;
    min-width: 0;
  }

  .workbench-filter-bar__primary :deep(.el-input),
  .workbench-filter-bar__primary :deep(.el-select),
  .workbench-filter-bar__primary :deep(.el-date-editor),
  .workbench-filter-bar__primary :deep(.el-form-item),
  .workbench-filter-bar__primary :deep(.el-form-item__content) {
    width: 100% !important;
    max-width: none !important;
    min-width: 0;
    margin: 0;
  }

  .workbench-filter-bar__trigger {
    grid-column: 2;
    grid-row: 1;
    display: inline-flex !important;
    min-width: 60px;
    min-height: 44px;
    margin: 0 !important;
    padding: 0 10px !important;
    border: 1px solid color-mix(in srgb, var(--workbench-divider) 88%, transparent) !important;
    border-radius: 10px !important;
    background: color-mix(in srgb, var(--workbench-surface) 94%, var(--workbench-canvas)) !important;
  }

  .workbench-filter-bar__count {
    display: inline-grid;
    min-width: 18px;
    height: 18px;
    margin-left: 3px;
    padding: 0 5px;
    place-items: center;
    border-radius: 999px;
    color: var(--workbench-primary);
    background: color-mix(in srgb, var(--workbench-primary) 12%, transparent);
    font-size: 11px;
    font-variant-numeric: tabular-nums;
    line-height: 1;
  }

  .workbench-filter-bar__caret {
    width: 6px;
    height: 6px;
    margin: -3px 0 0 6px;
    border-right: 1.5px solid currentColor;
    border-bottom: 1.5px solid currentColor;
    transform: rotate(45deg);
    transition: transform 160ms ease, margin 160ms ease;
  }

  .is-mobile-expanded .workbench-filter-bar__caret {
    margin-top: 3px;
    transform: rotate(225deg);
  }

  .workbench-filter-bar__advanced {
    grid-column: 1 / -1;
    grid-row: 2;
    display: grid !important;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
    min-width: 0;
    padding-top: 2px;
  }

  .workbench-filter-bar:not(.is-mobile-expanded) .workbench-filter-bar__advanced { display: none !important; }
  .workbench-filter-bar__advanced :deep(> *) { min-width: 0; }
  .workbench-filter-bar__advanced :deep([data-filter-span]) { display: block; }
  .workbench-filter-bar__advanced :deep([data-filter-span="full"]),
  .workbench-filter-bar__advanced :deep(.el-date-editor) { grid-column: 1 / -1; }
  .workbench-filter-bar__advanced :deep(.el-input),
  .workbench-filter-bar__advanced :deep(.el-select),
  .workbench-filter-bar__advanced :deep(.el-date-editor),
  .workbench-filter-bar__advanced :deep(.el-form-item),
  .workbench-filter-bar__advanced :deep(.el-form-item__content) {
    width: 100% !important;
    max-width: none !important;
    min-width: 0;
    margin: 0;
  }

  .workbench-filter-bar :deep(.el-input__wrapper),
  .workbench-filter-bar :deep(.el-select__wrapper),
  .workbench-filter-bar :deep(.el-date-editor.el-input__wrapper),
  .workbench-filter-bar :deep(.el-button) {
    min-height: 44px !important;
    height: 44px !important;
    border-radius: 10px !important;
  }

  .workbench-filter-bar__actions { display: contents; }
  .workbench-filter-bar__legacy-actions { grid-column: 1 / -1; width: 100%; margin: 0; }
  .workbench-filter-bar__legacy-actions :deep(.workbench-action-group) { width: 100%; }
  .workbench-filter-bar__legacy-actions :deep(.el-button) { flex: 1 1 0; min-width: 0; margin-left: 0 !important; }

  .workbench-filter-bar__apply {
    grid-column: 2;
    grid-row: 1;
    min-width: 60px;
    margin: 0 !important;
    padding-inline: 14px !important;
  }

  .has-advanced-filters .workbench-filter-bar__apply { grid-column: 3; }

  .workbench-filter-bar__reset {
    grid-column: 2;
    grid-row: 1;
    min-width: 60px;
    margin: 0 !important;
    padding-inline: 12px !important;
    border-color: color-mix(in srgb, var(--workbench-primary) 34%, var(--workbench-divider)) !important;
    background: color-mix(in srgb, var(--workbench-primary) 8%, var(--workbench-surface)) !important;
    color: var(--workbench-primary) !important;
  }
  .has-filter-apply .workbench-filter-bar__reset,
  .has-advanced-filters .workbench-filter-bar__reset { grid-column: 3; }
  .has-advanced-filters.has-filter-apply .workbench-filter-bar__reset { grid-column: 4; }
}

@media (max-width: 339px) {
  .workbench-filter-bar__advanced { grid-template-columns: minmax(0, 1fr); }
  .workbench-filter-bar__advanced :deep([data-filter-span]) { grid-column: 1; }
  .workbench-filter-bar__reset { width: 44px; min-width: 44px; padding-inline: 0 !important; }
  .workbench-filter-bar__reset-icon { display: inline-flex; margin: 0; }
  .workbench-filter-bar__reset-label { display: none; }
}
</style>
