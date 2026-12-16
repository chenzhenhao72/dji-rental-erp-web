<template>
  <PageFrame class="core-operation-page audit-log-workbench">
    <PageHeader title="操作日志" description="检索后台操作记录，按业务字段查看操作详情。" mobile-compact>
      <template #actions><ActionGroup><el-button type="primary" @click="userDialogVisible = true">用户列表</el-button></ActionGroup></template>
    </PageHeader>

    <FilterBar v-model:mobile-expanded="filtersExpanded" mobile-density="compact" :active-filter-count="auditActiveFilterCount" :loading="loading" apply-label="查询" @apply="onFilterChange" @reset="handleReset">
      <template #primary>
        <el-input v-model="filterKeyword" placeholder="订单号 / 设备SN / 操作对象 / 详情" clearable class="audit-keyword-input" @keyup.enter="onFilterChange" />
      </template>
      <template #advanced>
        <div data-filter-span="half">
          <el-select v-model="filterOperator" placeholder="操作人" filterable allow-create default-first-option clearable>
            <el-option v-for="name in filterOperators" :key="name" :label="name" :value="name" />
          </el-select>
        </div>
        <div data-filter-span="half">
          <el-select v-model="filterModule" placeholder="模块" filterable clearable>
            <el-option v-for="m in filterModules" :key="m" :label="m" :value="m" />
          </el-select>
        </div>
        <div data-filter-span="half">
          <el-select v-model="filterAction" placeholder="操作" filterable clearable>
            <el-option v-for="a in filterActions" :key="a" :label="a" :value="a" />
          </el-select>
        </div>
        <div data-filter-span="full">
          <el-date-picker v-model="filterDates" type="daterange" value-format="YYYY-MM-DD" range-separator="至" start-placeholder="开始日期" end-placeholder="结束日期" unlink-panels clearable />
        </div>
      </template>
    </FilterBar>

    <DataSurface body-mode="inset" title="日志台账" label="操作日志台账">
      <TableSkeleton :loading="initialLoading" :rows="8">
        <div v-loading="refreshing" class="audit-log-results">
          <div v-if="isMobile" class="audit-log-mobile-list">
            <article v-for="row in tableData" :key="row.id" class="audit-log-mobile-card" @click="openDetail(row)">
              <div class="audit-log-mobile-card__head">
                <div class="audit-log-mobile-card__tags"><el-tag :type="actionTag(row.action)" size="small">{{ row.action || '未知操作' }}</el-tag><span>{{ row.module || '-' }}</span></div>
                <time>{{ row.createTime || '-' }}</time>
              </div>
              <strong class="audit-log-mobile-card__target">{{ row.target || '未记录操作对象' }}</strong>
              <div class="audit-log-mobile-card__summary">
                <el-tag :type="detailSummaryType(row.detail)" effect="plain" size="small">{{ getAuditDetailSummary(row.detail).label }}</el-tag>
                <span>{{ getAuditDetailSummary(row.detail).preview }}</span>
              </div>
              <div class="audit-log-mobile-card__foot"><span>操作人：{{ row.operatorName || '-' }}</span><el-button type="primary" link @click.stop="openDetail(row)">查看详情</el-button></div>
            </article>
            <el-empty v-if="!loading && tableData.length === 0" description="暂无符合条件的操作日志" />
          </div>

          <el-table v-else :data="tableData" border stripe class="audit-log-table">
            <el-table-column prop="module" label="模块" width="146" align="center" show-overflow-tooltip />
            <el-table-column label="操作" width="168" align="center" class-name="audit-log-action-cell">
              <template #default="{ row }"><el-tag class="audit-log-action-tag" :type="actionTag(row.action)" size="small">{{ row.action }}</el-tag></template>
            </el-table-column>
            <el-table-column prop="target" label="操作对象" min-width="190" show-overflow-tooltip><template #default="{ row }">{{ row.target || '-' }}</template></el-table-column>
            <el-table-column label="详情摘要" min-width="300">
              <template #default="{ row }">
                <button type="button" class="audit-detail-summary" @click="openDetail(row)">
                  <el-tag :type="detailSummaryType(row.detail)" effect="plain" size="small">{{ getAuditDetailSummary(row.detail).label }}</el-tag>
                  <span class="audit-detail-summary__preview">{{ getAuditDetailSummary(row.detail).preview }}</span>
                  <span v-if="getAuditDetailSummary(row.detail).fieldCount > 1" class="audit-detail-summary__count">{{ getAuditDetailSummary(row.detail).fieldCount }} 项</span>
                </button>
              </template>
            </el-table-column>
            <el-table-column prop="operatorName" label="操作人" width="104" align="center"><template #default="{ row }">{{ row.operatorName || '-' }}</template></el-table-column>
            <el-table-column prop="createTime" label="操作时间" width="172" align="center" />
            <el-table-column label="查看" width="76" fixed="right" align="center"><template #default="{ row }"><el-button type="primary" link @click="openDetail(row)">详情</el-button></template></el-table-column>
          </el-table>
        </div>
      </TableSkeleton>
    </DataSurface>

    <PaginationBar v-model:current-page="pagination.current" v-model:page-size="pagination.size" :total="pagination.total" :page-sizes="[10, 20, 50]" desktop-layout="total, sizes, prev, pager, next" @size-change="loadData" @current-change="loadData" />

    <el-drawer v-model="detailDrawerVisible" class="audit-detail-drawer" :size="isMobile ? '100%' : 'min(760px, 94vw)'" destroy-on-close>
      <template #header>
        <div class="audit-detail-drawer__header">
          <div><p>操作日志详情</p><span>{{ selectedLog?.target || '未记录操作对象' }}</span></div>
          <el-button v-if="selectedLog?.detail" :icon="DocumentCopy" @click="copyDetail">复制原文</el-button>
        </div>
      </template>

      <div v-if="selectedLog" class="audit-detail-content">
        <dl class="audit-detail-meta">
          <div><dt>模块</dt><dd>{{ selectedLog.module || '-' }}</dd></div>
          <div><dt>操作</dt><dd><el-tag :type="actionTag(selectedLog.action)" size="small">{{ selectedLog.action || '-' }}</el-tag></dd></div>
          <div><dt>操作人</dt><dd>{{ selectedLog.operatorName || '-' }}</dd></div>
          <div><dt>操作时间</dt><dd>{{ selectedLog.createTime || '-' }}</dd></div>
        </dl>

        <el-tabs v-model="detailTab" class="audit-detail-tabs">
          <el-tab-pane label="解析数据" name="parsed">
            <template v-if="parsedDetail.kind === 'json'">
              <section v-if="detailDiffRows.length" class="audit-detail-diff">
                <div class="audit-detail-section-title"><div><strong>变更差异</strong><span>仅显示发生变化的字段</span></div><el-tag type="warning" effect="plain">{{ detailDiffRows.length }} 项</el-tag></div>
                <div class="audit-diff-table" role="table" aria-label="字段变更差异">
                  <div class="audit-diff-table__head" role="row"><span>字段</span><span>修改前</span><span>修改后</span></div>
                  <div v-for="row in detailDiffRows" :key="row.path" class="audit-diff-table__row" role="row">
                    <span><strong>{{ row.label }}</strong><small>{{ row.path }}</small></span><span>{{ formatAuditValue(row.before) }}</span><span>{{ formatAuditValue(row.after) }}</span>
                  </div>
                </div>
              </section>

              <div class="audit-detail-section-title audit-detail-section-title--fields"><div><strong>业务字段</strong><span>JSON 字段已转换为可读信息</span></div><el-switch v-model="showEmptyFields" active-text="显示空字段" /></div>
              <el-collapse v-if="detailSections.length" v-model="openedSections" class="audit-detail-collapse">
                <el-collapse-item v-for="section in detailSections" :key="section.key" :name="section.key">
                  <template #title><span class="audit-detail-collapse__title">{{ section.label }} <small>{{ section.rows.length }} 项</small></span></template>
                  <dl class="audit-detail-fields">
                    <div v-for="row in section.rows" :key="row.path" class="audit-detail-field">
                      <dt><span>{{ row.label }}</span><small>{{ row.path }}</small></dt>
                      <dd><el-tag v-if="row.redacted" type="warning" effect="plain" size="small">已脱敏</el-tag><span v-else>{{ formatAuditValue(row.value) }}</span></dd>
                    </div>
                  </dl>
                </el-collapse-item>
              </el-collapse>
              <el-empty v-else description="该 JSON 没有可展示的字段" />
            </template>
            <div v-else-if="parsedDetail.kind === 'text'" class="audit-text-detail">
              <div class="audit-detail-section-title"><div><strong>文本详情</strong><span>该日志不是 JSON，已按原文展示</span></div></div>
              <pre>{{ parsedDetail.value }}</pre>
            </div>
            <el-empty v-else description="该操作没有记录详情" />
          </el-tab-pane>

          <el-tab-pane label="原始 JSON" name="raw">
            <div class="audit-raw-detail">
              <div class="audit-raw-detail__toolbar"><span>{{ parsedDetail.kind === 'json' ? '已格式化原始 JSON' : '原始详情' }}</span><el-button v-if="selectedLog.detail" type="primary" link :icon="DocumentCopy" @click="copyDetail">复制</el-button></div>
              <pre>{{ rawDetailText || '-' }}</pre>
            </div>
          </el-tab-pane>
        </el-tabs>
      </div>
    </el-drawer>

    <el-dialog class="workbench-sheet workbench-sheet--wide" v-model="userDialogVisible" title="用户列表" width="650px" @open="loadUsers">
      <el-tabs v-model="userTab" @tab-change="onUserTabChange"><el-tab-pane v-for="t in userTabs" :key="t.value" :label="t.label" :name="t.value" /></el-tabs>
      <div style="width:100%;overflow-x:auto;" v-loading="userLoading">
        <table class="audit-user-table">
          <thead><tr><th style="width:50px;">#</th><th style="width:120px;">姓名</th><th style="width:120px;">用户名</th><th style="width:70px;">状态</th><th style="width:190px;">创建时间</th></tr></thead>
          <tbody>
            <tr v-for="(row, i) in userList" :key="row.id || i">
              <td style="text-align:center;">{{ i + 1 }}</td>
              <td><span style="display:flex;align-items:center;gap:6px">{{ row.name }}<el-icon style="cursor:pointer;color:#2563eb;font-size:14px" @click="copyToClipboard(row.name)"><DocumentCopy /></el-icon></span></td>
              <td style="text-align:center;">{{ row.username }}</td><td style="text-align:center;"><el-tag :type="row.status ? 'success' : 'danger'" size="small">{{ row.status ? '启用' : '禁用' }}</el-tag></td><td style="text-align:center;">{{ row.createTime }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </el-dialog>
  </PageFrame>
</template>

<script setup>
import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue'
import { DocumentCopy } from '@element-plus/icons-vue'
import { getAuditLogFilterOptions, getAuditLogOperators, getAuditLogPage } from '@/api/auditLog'
import { getUserSimpleList } from '@/api/user'
import { buildAuditDiff, buildAuditRows, formatAuditValue, getAuditDetailSummary, getAuditFieldLabel, parseAuditDetail } from '@/utils/auditLogDetail'
import { copyToClipboard } from '@/utils/clipboard'
import { useBreakpoint } from '@/composables/useBreakpoint'
import TableSkeleton from '@/components/TableSkeleton.vue'
import PageFrame from '@/components/ui/PageFrame.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import FilterBar from '@/components/ui/FilterBar.vue'
import DataSurface from '@/components/ui/DataSurface.vue'
import ActionGroup from '@/components/ui/ActionGroup.vue'
import PaginationBar from '@/components/ui/PaginationBar.vue'

const { isMobile } = useBreakpoint()
const loading = ref(true)
const hasLoaded = ref(false)
const initialLoading = computed(() => loading.value && !hasLoaded.value)
const refreshing = computed(() => loading.value && hasLoaded.value)
const tableData = ref([])
const filterKeyword = ref('')
const filterModule = ref('')
const filterAction = ref('')
const filterOperator = ref('')
const filterDates = ref([])
const filtersExpanded = ref(false)
const pagination = reactive({ current: 1, size: 20, total: 0 })
const filterModules = ref([])
const filterActions = ref([])
const filterOperators = ref([])
let filterOptionsRequestSeq = 0
let logRequestSeq = 0
let usersRequestSeq = 0

const auditActiveFilterCount = computed(() => [filterModule.value, filterAction.value, filterOperator.value, filterDates.value?.length === 2 ? filterDates.value.join('|') : ''].filter(Boolean).length)

const detailDrawerVisible = ref(false)
const selectedLog = ref(null)
const detailTab = ref('parsed')
const showEmptyFields = ref(false)
const openedSections = ref([])
const parsedDetail = computed(() => parseAuditDetail(selectedLog.value?.detail))
const detailRows = computed(() => parsedDetail.value.kind === 'json' ? buildAuditRows(parsedDetail.value.value, { showEmpty: showEmptyFields.value }) : [])
const detailDiffRows = computed(() => parsedDetail.value.kind === 'json' ? buildAuditDiff(parsedDetail.value.value) : [])
const rawDetailText = computed(() => parsedDetail.value.kind === 'json' ? parsedDetail.value.formatted : parsedDetail.value.raw)
const detailSections = computed(() => {
  const sections = new Map()
  detailRows.value.forEach(row => {
    const topKey = String(row.path || '').match(/^([^.[]+)/)?.[1] || 'basic'
    const nested = String(row.path || '').includes('.') || String(row.path || '').includes('[')
    const key = nested ? topKey : 'basic'
    if (!sections.has(key)) sections.set(key, { key, label: key === 'basic' ? '基础信息' : getAuditFieldLabel(key), rows: [] })
    sections.get(key).rows.push(row)
  })
  return Array.from(sections.values())
})

watch(detailSections, sections => {
  const available = sections.map(section => section.key)
  openedSections.value = Array.from(new Set([...openedSections.value.filter(key => available.includes(key)), ...available]))
})

const userDialogVisible = ref(false)
const userTab = ref('active')
const userList = ref([])
const userLoading = ref(false)
const userTabs = [{ label: '真实用户', value: 'active' }, { label: '已删除的真实用户', value: 'deleted' }]

const loadFilterOptions = async () => {
  const requestSeq = ++filterOptionsRequestSeq
  const [filtersResult, operatorsResult] = await Promise.allSettled([getAuditLogFilterOptions(), getAuditLogOperators()])
  if (requestSeq !== filterOptionsRequestSeq) return
  if (filtersResult.status === 'fulfilled') {
    const data = filtersResult.value.data || {}
    filterModules.value = Array.isArray(data.modules) ? data.modules : []
    filterActions.value = Array.isArray(data.actions) ? data.actions : []
  } else {
    filterModules.value = []
    filterActions.value = []
  }
  if (operatorsResult.status === 'fulfilled') {
    const data = operatorsResult.value.data || {}
    const names = Array.isArray(data.all) ? data.all : [...(data.active || []), ...(data.deleted || [])]
    filterOperators.value = Array.from(new Set(names.filter(Boolean)))
  } else {
    filterOperators.value = []
  }
}

const actionTag = action => {
  if (action?.includes('新增')) return 'success'
  if (action?.includes('修改')) return 'warning'
  if (action?.includes('删除') || action?.includes('取消')) return 'danger'
  if (action?.includes('发货')) return 'primary'
  if (action?.includes('计算')) return ''
  return 'info'
}
const detailSummaryType = detail => ({ json: 'primary', text: 'info' }[getAuditDetailSummary(detail).kind] || '')

const onFilterChange = () => { pagination.current = 1; loadData() }
const handleReset = () => {
  filterKeyword.value = ''
  filterOperator.value = ''
  filterModule.value = ''
  filterAction.value = ''
  filterDates.value = []
  onFilterChange()
}

const loadData = async () => {
  const requestSeq = ++logRequestSeq
  const wasLoaded = hasLoaded.value
  const params = {
    current: pagination.current,
    size: pagination.size,
    keyword: filterKeyword.value || undefined,
    module: filterModule.value || undefined,
    action: filterAction.value || undefined,
    operatorName: filterOperator.value || undefined,
    startDate: filterDates.value?.[0] || undefined,
    endDate: filterDates.value?.[1] || undefined
  }
  loading.value = true
  try {
    const res = await getAuditLogPage(params)
    if (requestSeq !== logRequestSeq) return
    const data = res.data || {}
    tableData.value = Array.isArray(data.records) ? data.records : []
    pagination.total = Number(data.total) || 0
  } catch {
    if (requestSeq !== logRequestSeq) return
    if (!wasLoaded) { tableData.value = []; pagination.total = 0 }
  } finally {
    if (requestSeq === logRequestSeq) { hasLoaded.value = true; loading.value = false }
  }
}

const openDetail = row => {
  selectedLog.value = row
  detailTab.value = 'parsed'
  showEmptyFields.value = false
  openedSections.value = []
  detailDrawerVisible.value = true
  nextTick(() => { openedSections.value = detailSections.value.map(section => section.key) })
}
const copyDetail = () => copyToClipboard(selectedLog.value?.detail)

const loadUsers = async () => {
  const requestSeq = ++usersRequestSeq
  const requestedTab = userTab.value
  userLoading.value = true
  try {
    const res = await getUserSimpleList(requestedTab)
    if (requestSeq !== usersRequestSeq || requestedTab !== userTab.value) return
    userList.value = Array.isArray(res.data) ? res.data : []
  } catch {
    if (requestSeq !== usersRequestSeq || requestedTab !== userTab.value) return
    userList.value = []
  } finally {
    if (requestSeq === usersRequestSeq) userLoading.value = false
  }
}
const onUserTabChange = () => loadUsers()

onMounted(() => { loadFilterOptions(); loadData() })
</script>

<style>
.audit-log-workbench .audit-keyword-input{width:min(360px,34vw)}.audit-log-results{min-height:180px}.audit-log-table{margin-top:12px}
.audit-log-workbench :deep(.audit-log-action-cell .cell){display:flex;min-width:0;align-items:center;justify-content:center;overflow:visible;text-overflow: clip;white-space:normal}.audit-log-workbench :deep(.audit-log-action-tag){display:inline-flex;max-width:100%;min-width:0}.audit-log-workbench :deep(.audit-log-action-tag .el-tag__content){min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.audit-detail-summary{display:grid;width:100%;min-width:0;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:8px;padding:3px 0;border:0;color:inherit;background:transparent;text-align:left;cursor:pointer}.audit-detail-summary:hover .audit-detail-summary__preview{color:var(--workbench-primary)}.audit-detail-summary__preview{min-width:0;overflow:hidden;color:var(--text-2);font-size:12px;text-overflow:ellipsis;white-space:nowrap}.audit-detail-summary__count{color:var(--text-3);font-size:11px;white-space:nowrap}
.audit-log-mobile-list{display:grid;gap:10px;padding-top:8px}.audit-log-mobile-card{display:grid;gap:10px;padding:14px;border:1px solid var(--workbench-divider);border-radius:12px;background:var(--workbench-surface);box-shadow:0 5px 16px rgba(15,23,42,.04)}.audit-log-mobile-card__head,.audit-log-mobile-card__foot{display:flex;min-width:0;align-items:center;justify-content:space-between;gap:10px}.audit-log-mobile-card__head time,.audit-log-mobile-card__foot{color:var(--text-3);font-size:12px}.audit-log-mobile-card__tags{display:flex;min-width:0;align-items:center;gap:7px;color:var(--text-2);font-size:12px}.audit-log-mobile-card__target{overflow-wrap:anywhere;color:var(--text-1);font-size:14px}.audit-log-mobile-card__summary{display:flex;min-width:0;align-items:flex-start;gap:8px;color:var(--text-2);font-size:13px;line-height:1.55}.audit-log-mobile-card__summary>span:last-child{min-width:0;overflow-wrap:anywhere}
.audit-detail-drawer .el-drawer__header{margin:0;padding:18px 22px;border-bottom:1px solid var(--workbench-divider)}.audit-detail-drawer .el-drawer__body{padding:0;background:var(--workbench-canvas)}.audit-detail-drawer__header{display:flex;width:100%;min-width:0;align-items:center;justify-content:space-between;gap:16px}.audit-detail-drawer__header p{margin:0 0 4px;color:var(--text-1);font-size:18px;font-weight:700}.audit-detail-drawer__header span{display:block;max-width:520px;overflow:hidden;color:var(--text-3);font-size:12px;text-overflow:ellipsis;white-space:nowrap}.audit-detail-content{padding:20px 22px 32px}
.audit-detail-meta{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1px;margin:0 0 18px;overflow:hidden;border:1px solid var(--workbench-divider);border-radius:12px;background:var(--workbench-divider)}.audit-detail-meta>div{min-width:0;padding:12px 14px;background:var(--workbench-surface)}.audit-detail-meta dt{margin-bottom:5px;color:var(--text-3);font-size:11px}.audit-detail-meta dd{margin:0;overflow-wrap:anywhere;color:var(--text-1);font-size:13px}.audit-detail-tabs .el-tabs__content{overflow:visible}.audit-detail-section-title{display:flex;align-items:center;justify-content:space-between;gap:14px;margin:16px 0 10px}.audit-detail-section-title--fields{margin-top:20px}.audit-detail-section-title strong{display:block;color:var(--text-1);font-size:14px}.audit-detail-section-title span{color:var(--text-3);font-size:11px}
.audit-diff-table{overflow:hidden;border:1px solid var(--workbench-divider);border-radius:12px}.audit-diff-table__head,.audit-diff-table__row{display:grid;grid-template-columns:minmax(140px,.8fr) minmax(0,1fr) minmax(0,1fr)}.audit-diff-table__head{background:color-mix(in srgb,var(--workbench-primary) 7%,var(--workbench-surface));color:var(--text-3);font-size:11px;font-weight:600}.audit-diff-table__head span,.audit-diff-table__row>span{min-width:0;padding:10px 12px;border-right:1px solid var(--workbench-divider);overflow-wrap:anywhere}.audit-diff-table__head span:last-child,.audit-diff-table__row>span:last-child{border-right:0}.audit-diff-table__row{border-top:1px solid var(--workbench-divider);background:var(--workbench-surface);color:var(--text-2);font-size:12px}.audit-diff-table__row strong,.audit-diff-table__row small{display:block}.audit-diff-table__row small{margin-top:3px;color:var(--text-3);font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:10px}
.audit-detail-collapse{border-top:0}.audit-detail-collapse .el-collapse-item{margin-bottom:10px;overflow:hidden;border:1px solid var(--workbench-divider);border-radius:12px;background:var(--workbench-surface)}.audit-detail-collapse .el-collapse-item__header{min-height:44px;padding:0 14px;border:0;background:var(--workbench-surface)}.audit-detail-collapse .el-collapse-item__wrap{border:0}.audit-detail-collapse .el-collapse-item__content{padding:0}.audit-detail-collapse__title{color:var(--text-1);font-size:13px;font-weight:650}.audit-detail-collapse__title small{margin-left:6px;color:var(--text-3);font-size:11px;font-weight:400}.audit-detail-fields{margin:0;border-top:1px solid var(--workbench-divider)}.audit-detail-field{display:grid;grid-template-columns:minmax(128px,.7fr) minmax(0,1.3fr);border-bottom:1px solid var(--workbench-divider)}.audit-detail-field:last-child{border-bottom:0}.audit-detail-field dt,.audit-detail-field dd{min-width:0;margin:0;padding:10px 13px}.audit-detail-field dt{background:color-mix(in srgb,var(--workbench-canvas) 72%,var(--workbench-surface))}.audit-detail-field dt span,.audit-detail-field dt small{display:block}.audit-detail-field dt span{color:var(--text-2);font-size:12px;font-weight:600}.audit-detail-field dt small{margin-top:3px;color:var(--text-3);font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:10px;overflow-wrap:anywhere}.audit-detail-field dd{border-left:1px solid var(--workbench-divider);color:var(--text-1);font-size:13px;line-height:1.55;overflow-wrap:anywhere;white-space:pre-wrap}
.audit-text-detail pre,.audit-raw-detail pre{max-width:100%;margin:0;padding:15px;overflow-x:auto;border:1px solid var(--workbench-divider);border-radius:12px;background:#111827;color:#dbeafe;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:12px;line-height:1.65;overflow-wrap:anywhere;white-space:pre-wrap;word-break:break-word}.audit-raw-detail__toolbar{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:8px 0 10px;color:var(--text-3);font-size:12px}
.audit-user-table{width:100%;table-layout:fixed;border-collapse:separate;border-spacing:0;overflow:hidden;border-radius:var(--radius-md);background:var(--bg-card);font-size:14px}.audit-user-table thead th{padding:10px 12px;border-right:1px solid rgba(0,0,0,.06);border-bottom:1px solid rgba(0,0,0,.06);background:var(--bg-page);color:var(--text-3);font-size:12px;font-weight:600;text-align:center;white-space:nowrap}.audit-user-table tbody td{padding:10px 12px;overflow:hidden;border-right:1px solid rgba(0,0,0,.06);border-bottom:1px solid rgba(0,0,0,.06);font-size:14px;text-overflow:ellipsis;white-space:nowrap}.audit-user-table thead th:last-child,.audit-user-table tbody td:last-child{border-right:0}.audit-user-table tbody tr:hover td{background:var(--primary-light)}
@media(max-width:767px){.audit-log-workbench .audit-keyword-input{width:100%}.audit-detail-drawer .el-drawer__header{padding:14px 16px}.audit-detail-drawer__header{align-items:flex-start}.audit-detail-drawer__header span{max-width:58vw}.audit-detail-content{padding:14px 14px 28px}.audit-detail-meta{grid-template-columns:minmax(0,1fr)}.audit-detail-meta>div{padding:10px 12px}.audit-detail-field{grid-template-columns:minmax(104px,.72fr) minmax(0,1.28fr)}.audit-diff-table{overflow-x:auto}.audit-diff-table__head,.audit-diff-table__row{min-width:560px}.audit-detail-section-title{align-items:flex-start}.audit-detail-section-title .el-switch{flex:none}}
</style>
