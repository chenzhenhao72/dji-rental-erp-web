<template>
  <footer
    ref="paginationRoot"
    class="workbench-pagination-bar"
    data-workbench-pagination
    :data-pagination-density="paginationDensity"
    :data-pagination-contained="isConstrainedDesktop ? 'true' : 'false'"
  >
    <el-pagination
      :current-page="currentPage"
      :page-size="pageSize"
      :page-sizes="pageSizes"
      :total="total"
      :layout="resolvedLayout"
      :background="background"
      :small="small"
      :pager-count="resolvedPagerCount"
      :hide-on-single-page="hideOnSinglePage"
      @update:current-page="emit('update:currentPage', $event)"
      @update:page-size="emit('update:pageSize', $event)"
      @current-change="emit('current-change', $event)"
      @size-change="emit('size-change', $event)"
    >
      <span
        v-if="showPageSummary"
        data-mobile-page-summary
        role="status"
        aria-live="polite"
        aria-atomic="true"
      >
        第 {{ displayedCurrentPage }} / {{ pageCount }} 页
      </span>
    </el-pagination>
  </footer>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useBreakpoint } from '@/composables/useBreakpoint'

const props = defineProps({
  currentPage: { type: Number, default: 1 },
  pageSize: { type: Number, default: 10 },
  pageSizes: { type: Array, default: () => [10, 20, 30, 40, 50, 100] },
  total: { type: Number, default: 0 },
  layout: { type: String, default: '' },
  desktopLayout: { type: String, default: 'total, sizes, prev, pager, next, jumper' },
  mobileLayout: { type: String, default: 'total, sizes, prev, pager, next' },
  background: { type: Boolean, default: false },
  small: { type: Boolean, default: false },
  pagerCount: { type: Number, default: 7 },
  hideOnSinglePage: { type: Boolean, default: false }
})

const emit = defineEmits(['update:currentPage', 'update:pageSize', 'current-change', 'size-change'])
const { isMobile } = useBreakpoint()
const paginationRoot = ref(null)
const containerWidth = ref(Number.POSITIVE_INFINITY)
let resizeObserver = null
let usesWindowResizeFallback = false

const baseLayout = computed(() => props.layout || (isMobile.value ? props.mobileLayout : props.desktopLayout))
const layoutTokens = computed(() => baseLayout.value.split(',').map(token => token.trim()).filter(Boolean))
const hasPager = computed(() => layoutTokens.value.includes('pager'))
const paginationDensity = computed(() => {
  if (!isMobile.value) return 'regular'
  if (containerWidth.value < 300) return 'narrow'
  if (containerWidth.value < 520) return 'compact'
  return 'regular'
})
const isConstrainedDesktop = computed(() => !isMobile.value && containerWidth.value < 760)
const showPageSummary = computed(() => paginationDensity.value === 'narrow' && hasPager.value)
const resolvedLayout = computed(() => {
  if (!showPageSummary.value) return baseLayout.value
  return layoutTokens.value.map(token => token === 'pager' ? 'slot' : token).join(', ')
})
const resolvedPagerCount = computed(() => {
  return isMobile.value && containerWidth.value < 520 ? 5 : props.pagerCount
})
const pageCount = computed(() => {
  const size = Math.max(1, Number(props.pageSize) || 1)
  return Math.max(1, Math.ceil(Math.max(0, Number(props.total) || 0) / size))
})
const displayedCurrentPage = computed(() => {
  const current = Math.max(1, Number(props.currentPage) || 1)
  return Math.min(current, pageCount.value)
})

function measureContainer() {
  const measuredWidth = paginationRoot.value?.getBoundingClientRect().width || 0
  if (measuredWidth > 0) {
    containerWidth.value = measuredWidth
  } else if (typeof window !== 'undefined' && window.innerWidth > 0) {
    containerWidth.value = window.innerWidth
  }
}

onMounted(() => {
  measureContainer()
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(entries => {
      const width = entries[0]?.contentRect?.width || 0
      if (width > 0) containerWidth.value = width
    })
    resizeObserver.observe(paginationRoot.value)
  } else {
    usesWindowResizeFallback = true
    window.addEventListener('resize', measureContainer, { passive: true })
  }
})

onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  if (usesWindowResizeFallback) window.removeEventListener('resize', measureContainer)
})
</script>

<style scoped>
.workbench-pagination-bar {
  display: flex;
  justify-content: flex-end;
  width: 100%;
  min-width: 0;
  box-sizing: border-box;
  padding: var(--table-pagination-padding);
  border: 1px solid color-mix(in srgb, var(--workbench-divider) 72%, transparent);
  border-radius: var(--workbench-inner-radius);
  background: var(--workbench-canvas);
}

@media (min-width: 768px) {
  .workbench-pagination-bar[data-pagination-contained="true"] {
    justify-content: center;
  }

  .workbench-pagination-bar[data-pagination-contained="true"] :deep(.el-pagination) {
    display: grid !important;
    grid-template-columns: auto minmax(0, max-content) auto;
    grid-template-rows: minmax(36px, auto);
    grid-auto-rows: minmax(32px, auto);
    align-items: center;
    justify-content: center !important;
    width: 100%;
    min-width: 0;
    max-width: 100%;
    column-gap: 8px;
    row-gap: 6px;
  }

  .workbench-pagination-bar[data-pagination-contained="true"] :deep(.btn-prev) {
    grid-column: 1;
    grid-row: 1;
    justify-self: end;
  }

  .workbench-pagination-bar[data-pagination-contained="true"] :deep(.el-pager) {
    grid-column: 2;
    grid-row: 1;
    display: flex !important;
    flex-wrap: nowrap !important;
  }

  .workbench-pagination-bar[data-pagination-contained="true"] :deep(.btn-next) {
    grid-column: 3;
    grid-row: 1;
    justify-self: start;
  }

  .workbench-pagination-bar[data-pagination-contained="true"] :deep(.el-pagination__total) {
    grid-column: 1;
    grid-row: 2;
    justify-self: end;
    margin: 0 !important;
  }

  .workbench-pagination-bar[data-pagination-contained="true"] :deep(.el-pagination__sizes) {
    grid-column: 2;
    grid-row: 2;
    justify-self: center;
    margin: 0 !important;
  }

  .workbench-pagination-bar[data-pagination-contained="true"] :deep(.el-pagination__jump) {
    grid-column: 3;
    grid-row: 2;
    justify-self: start;
    margin: 0 !important;
  }
}

@media (max-width: 767px) {
  .workbench-pagination-bar {
    display: block;
    padding: 10px 8px;
    overflow: hidden;
  }

  .workbench-pagination-bar :deep(.el-pagination) {
    width: 100%;
    min-width: 0;
    max-width: 100%;
    margin: 0;
    padding: 0 !important;
    flex-wrap: nowrap !important;
    justify-content: center !important;
    gap: 4px !important;
  }

  .workbench-pagination-bar :deep(.el-pagination__total),
  .workbench-pagination-bar :deep(.el-pagination__jump) {
    display: none !important;
  }

  .workbench-pagination-bar[data-pagination-density="regular"] :deep(.el-pagination__sizes) {
    order: 0 !important;
    margin: 0 4px 0 0 !important;
  }

  .workbench-pagination-bar[data-pagination-density="regular"] :deep(.el-pagination__sizes .el-select) {
    width: 90px !important;
  }

  .workbench-pagination-bar[data-pagination-density="regular"] :deep(.el-pager) {
    display: flex !important;
    flex-wrap: nowrap !important;
    gap: 2px !important;
    margin: 0 !important;
    padding: 0 !important;
  }

  .workbench-pagination-bar[data-pagination-density="regular"] :deep(.el-pager li),
  .workbench-pagination-bar[data-pagination-density="regular"] :deep(.btn-prev),
  .workbench-pagination-bar[data-pagination-density="regular"] :deep(.btn-next) {
    width: 32px !important;
    min-width: 32px !important;
    height: 32px !important;
    margin: 0 !important;
    line-height: 32px !important;
  }

  .workbench-pagination-bar[data-pagination-density="compact"] :deep(.el-pagination),
  .workbench-pagination-bar[data-pagination-density="narrow"] :deep(.el-pagination) {
    display: grid !important;
    grid-template-columns: 30px minmax(0, max-content) 30px;
    grid-auto-rows: minmax(32px, auto);
    align-items: center;
    justify-content: center !important;
    column-gap: 6px !important;
    row-gap: 6px !important;
  }

  .workbench-pagination-bar[data-pagination-density="compact"] :deep(.btn-prev),
  .workbench-pagination-bar[data-pagination-density="narrow"] :deep(.btn-prev) {
    grid-column: 1;
    grid-row: 1;
  }

  .workbench-pagination-bar[data-pagination-density="compact"] :deep(.el-pager),
  .workbench-pagination-bar[data-pagination-density="narrow"] :deep([data-mobile-page-summary]) {
    grid-column: 2;
    grid-row: 1;
  }

  .workbench-pagination-bar[data-pagination-density="compact"] :deep(.btn-next),
  .workbench-pagination-bar[data-pagination-density="narrow"] :deep(.btn-next) {
    grid-column: 3;
    grid-row: 1;
  }

  .workbench-pagination-bar[data-pagination-density="compact"] :deep(.el-pagination__sizes),
  .workbench-pagination-bar[data-pagination-density="narrow"] :deep(.el-pagination__sizes) {
    grid-column: 1 / -1;
    grid-row: 2;
    justify-self: center;
    order: 0 !important;
    margin: 0 !important;
  }

  .workbench-pagination-bar[data-pagination-density="compact"] :deep(.el-pagination__sizes .el-select),
  .workbench-pagination-bar[data-pagination-density="narrow"] :deep(.el-pagination__sizes .el-select) {
    width: 96px !important;
  }

  .workbench-pagination-bar[data-pagination-density="compact"] :deep(.el-pager) {
    display: flex !important;
    flex-wrap: nowrap !important;
    gap: 2px !important;
    margin: 0 !important;
    padding: 0 !important;
  }

  .workbench-pagination-bar[data-pagination-density="compact"] :deep(.el-pager li),
  .workbench-pagination-bar[data-pagination-density="compact"] :deep(.btn-prev),
  .workbench-pagination-bar[data-pagination-density="compact"] :deep(.btn-next),
  .workbench-pagination-bar[data-pagination-density="narrow"] :deep(.btn-prev),
  .workbench-pagination-bar[data-pagination-density="narrow"] :deep(.btn-next) {
    width: 30px !important;
    min-width: 30px !important;
    height: 32px !important;
    margin: 0 !important;
    border-radius: 9px !important;
    line-height: 32px !important;
    font-size: 12px !important;
  }

  .workbench-pagination-bar :deep([data-mobile-page-summary]) {
    min-width: 112px;
    color: var(--workbench-text-muted);
    font-size: 12px;
    font-variant-numeric: tabular-nums;
    line-height: 32px;
    text-align: center;
    white-space: nowrap;
  }
}
</style>
