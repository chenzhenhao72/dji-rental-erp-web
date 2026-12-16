<template>
  <PageFrame class="core-operation-page category-price-workbench">
    <PageHeader title="设备定价" description="维护各机型租期锚点价格并预览逐日租金。" mobile-compact />

    <DataSurface body-mode="inset" title="定价台账" label="设备定价台账">
      <TableSkeleton :loading="loading" :rows="8">
      <div v-if="isMobile" class="price-mobile-list" aria-label="设备定价卡片">
        <article v-for="row in tableData" :key="row.id" class="price-mobile-card" data-price-mobile-card data-mobile-record-card>
          <header class="price-mobile-card__header">
            <strong>{{ row.name }}</strong>
            <span>{{ row.code || '-' }}</span>
          </header>
          <dl class="price-mobile-card__prices" data-mobile-card-facts>
            <div data-mobile-card-field><dt>1天价</dt><dd>¥{{ row.price1d ?? '-' }}</dd></div>
            <div data-mobile-card-field><dt>3天价</dt><dd>¥{{ row.price3d ?? '-' }}</dd></div>
            <div data-mobile-card-field><dt>7天价</dt><dd>¥{{ row.price7d ?? '-' }}</dd></div>
            <div data-mobile-card-field><dt>14天套餐</dt><dd>¥{{ row.price14d ?? '-' }}</dd></div>
            <div data-mobile-card-field><dt>30天套餐</dt><dd>¥{{ row.price30d ?? '-' }}</dd></div>
          </dl>
          <div class="price-mobile-card__actions" data-mobile-record-actions>
            <el-button type="warning" @click="handlePreview(row)">预览</el-button>
            <el-button type="primary" @click="handleEdit(row)" v-permission="'category:update'">编辑</el-button>
          </div>
        </article>
      </div>
      <el-table v-else :data="tableData" border stripe>
      <el-table-column type="index" label="#" width="60" />
      <el-table-column prop="name" label="分类名称" min-width="140" />
      <el-table-column prop="code" label="编码" width="160" />
      <el-table-column label="1天价" width="130" align="center">
        <template #default="{ row }">
          <div class="price-cell">
            <span class="price-total">¥{{ row.price1d ?? '-' }}</span>
            <span v-if="row.price1d" class="price-daily">¥{{ dailyRate(row.price1d, 1) }}/天</span>
          </div>
        </template>
      </el-table-column>
      <el-table-column label="3天价" width="130" align="center">
        <template #default="{ row }">
          <div class="price-cell">
            <span class="price-total">¥{{ row.price3d ?? '-' }}</span>
            <span v-if="row.price3d" class="price-daily">¥{{ dailyRate(row.price3d, 3) }}/天</span>
          </div>
        </template>
      </el-table-column>
      <el-table-column label="7天价" width="130" align="center">
        <template #default="{ row }">
          <div class="price-cell">
            <span class="price-total">¥{{ row.price7d ?? '-' }}</span>
            <span v-if="row.price7d" class="price-daily">¥{{ dailyRate(row.price7d, 7) }}/天</span>
          </div>
        </template>
      </el-table-column>
      <el-table-column label="14天套餐" width="140" align="center">
        <template #default="{ row }">
          <div class="price-cell">
            <span class="price-total">¥{{ row.price14d ?? '-' }}</span>
            <span v-if="row.price14d" class="price-daily">¥{{ dailyRate(row.price14d, 14) }}/天</span>
          </div>
        </template>
      </el-table-column>
      <el-table-column label="30天套餐" width="140" align="center">
        <template #default="{ row }">
          <div class="price-cell">
            <span class="price-total">¥{{ row.price30d ?? '-' }}</span>
            <span v-if="row.price30d" class="price-daily">¥{{ dailyRate(row.price30d, 30) }}/天</span>
          </div>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="230" align="center">
        <template #default="{ row }">
          <div class="action-inline">
            <el-button type="warning" link size="small" @click="handlePreview(row)">预览</el-button>
            <el-button type="primary" link size="small" @click="handleEdit(row)" v-permission="'category:update'">编辑</el-button>
          </div>
        </template>
      </el-table-column>
    </el-table>
      </TableSkeleton>
    </DataSurface>

    <el-dialog class="workbench-sheet workbench-sheet--standard" v-model="previewVisible" title="租金预览" width="482px" destroy-on-close>
      <div class="preview-header" v-if="previewCategory">
        <strong>{{ previewCategory.name }}</strong>
        <span class="preview-subtitle">1-30天租金明细</span>
      </div>
      <el-table :data="previewDays" border stripe size="small" max-height="480" style="width:100%">
        <el-table-column label="天数" width="85" align="center">
          <template #default="{ row }">租{{ row.day }}天</template>
        </el-table-column>
        <el-table-column label="总价" width="135" align="center">
          <template #default="{ row }">
            <span class="preview-total">¥{{ row.total }}</span>
          </template>
        </el-table-column>
        <el-table-column label="日均" width="115" align="center">
          <template #default="{ row }">
            <span class="price-daily">¥{{ row.daily }}/天</span>
          </template>
        </el-table-column>
        <el-table-column label="" width="65" align="center">
          <template #default="{ row }">
            <el-tag v-if="row.isAnchor" size="small" type="warning">锚</el-tag>
          </template>
        </el-table-column>
      </el-table>
      <template #footer>
        <el-button @click="previewVisible = false">关闭</el-button>
      </template>
    </el-dialog>

    <el-dialog class="workbench-sheet workbench-sheet--standard" v-model="dialogVisible" title="设置租赁价格" width="500px" destroy-on-close>
      <el-form ref="formRef" :model="form" label-width="120px">
        <el-form-item label="分类">
          <el-input :model-value="form.name" disabled />
        </el-form-item>
        <el-form-item label="1天价（元）">
          <el-input-number v-model="form.price1d" :min="0" :precision="2" style="width:200px" placeholder="1天租赁价格" />
        </el-form-item>
        <el-form-item label="3天价（元）">
          <el-input-number v-model="form.price3d" :min="0" :precision="2" style="width:200px" placeholder="3天租赁价格" />
        </el-form-item>
        <el-form-item label="7天价（元）">
          <el-input-number v-model="form.price7d" :min="0" :precision="2" style="width:200px" placeholder="7天租赁价格" />
        </el-form-item>
        <el-form-item label="14天套餐（元）">
          <el-input-number v-model="form.price14d" :min="0" :precision="2" style="width:200px" placeholder="14天套餐价格" />
        </el-form-item>
        <el-form-item label="30天套餐（元）">
          <el-input-number v-model="form.price30d" :min="0" :precision="2" style="width:200px" placeholder="30天套餐价格" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitLoading" @click="handleSubmit">保存</el-button>
      </template>
    </el-dialog>
  </PageFrame>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { getCategoryList, updateCategory } from '@/api/category'
import TableSkeleton from '@/components/TableSkeleton.vue'
import PageFrame from '@/components/ui/PageFrame.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import DataSurface from '@/components/ui/DataSurface.vue'
import { useBreakpoint } from '@/composables/useBreakpoint'

const tableData = ref([])
const loading = ref(true)
const submitLoading = ref(false)

const dialogVisible = ref(false)
const formRef = ref()

const previewVisible = ref(false)
const previewCategory = ref(null)
const previewDays = ref([])
const { isMobile } = useBreakpoint()

function calcDayPrice(p, day) {
  const anchors = []
  if (p.price1d) anchors.push({ day: 1, price: Number(p.price1d) })
  if (p.price3d) anchors.push({ day: 3, price: Number(p.price3d) })
  if (p.price7d) anchors.push({ day: 7, price: Number(p.price7d) })
  if (p.price14d) anchors.push({ day: 14, price: Number(p.price14d) })
  if (p.price30d) anchors.push({ day: 30, price: Number(p.price30d) })
  if (!anchors.length) return { total: 0, daily: 0, isAnchor: false }

  const exact = anchors.find(a => a.day === day)
  if (exact) return { total: exact.price, daily: Math.round(exact.price / day * 100) / 100, isAnchor: true }

  let total
  let prev = anchors[0]
  for (let i = 1; i < anchors.length; i++) {
    const next = anchors[i]
    if (day < next.day) {
      total = prev.price + (next.price - prev.price) * (day - prev.day) / (next.day - prev.day)
      break
    }
    prev = next
  }
  if (total === undefined) {
    const last = anchors[anchors.length - 1]
    total = (last.price / last.day) * day
  }
  total = Math.round(total * 100) / 100
  return { total, daily: Math.round(total / day * 100) / 100, isAnchor: false }
}

function handlePreview(row) {
  previewCategory.value = row
  const days = []
  for (let i = 1; i <= 30; i++) {
    days.push({ day: i, ...calcDayPrice(row, i) })
  }
  previewDays.value = days
  previewVisible.value = true
}
const form = ref({
  id: null,
  name: '',
  price1d: null,
  price3d: null,
  price7d: null,
  price14d: null,
  price30d: null
})

function dailyRate(total, days) {
  if (!total || !days) return '-'
  return (total / days).toFixed(1)
}

const loadData = async () => {
  loading.value = true
  try {
    const res = await getCategoryList()
    tableData.value = res.data || []
  } catch (e) {
    ElMessage.error(e?.data?.msg || e?.message || '加载分类失败')
  } finally {
    loading.value = false
  }
}

const handleEdit = (row) => {
  form.value = {
    id: row.id,
    name: row.name,
    price1d: row.price1d ?? null,
    price3d: row.price3d ?? null,
    price7d: row.price7d ?? null,
    price14d: row.price14d ?? null,
    price30d: row.price30d ?? null
  }
  dialogVisible.value = true
}

const handleSubmit = async () => {
  submitLoading.value = true
  try {
    await updateCategory({
      id: form.value.id,
      price1d: form.value.price1d,
      price3d: form.value.price3d,
      price7d: form.value.price7d,
      price14d: form.value.price14d,
      price30d: form.value.price30d
    })
    ElMessage.success('保存成功')
    dialogVisible.value = false
    loadData()
  } catch (e) {
    ElMessage.error(e?.data?.msg || e?.message || '保存失败')
  } finally {
    submitLoading.value = false
  }
}

onMounted(loadData)
</script>

<style scoped>
.price-cell {
  display: flex;
  flex-direction: column;
  align-items: center;
  line-height: 1.6;
}
.price-total {
  font-weight: 600;
  color: #303133;
}
.price-daily {
  font-size: 11px;
  color: #909399;
}
.preview-cell {
  display: flex;
  flex-direction: column;
  align-items: center;
  line-height: 1.6;
}
.preview-value {
  font-size: 18px;
  font-weight: 700;
  color: #e6a23c;
}
.preview-header {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 16px;
  font-size: 15px;
}
.preview-subtitle {
  font-size: 12px;
  color: #909399;
}
.preview-total {
  font-weight: 600;
  color: #e6a23c;
}
.action-inline {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 2px;
  white-space: nowrap;
}
.price-mobile-list { display: grid; gap: var(--mobile-record-gap); }
.price-mobile-card {
  min-width: 0;
  padding: var(--mobile-record-card-padding);
  border: 1px solid var(--workbench-divider);
  border-radius: var(--mobile-record-radius);
  background-color: var(--workbench-surface);
  background-image: none;
  box-shadow: 0 6px 16px color-mix(in srgb, var(--workbench-text) 5%, transparent);
}
.price-mobile-card__header { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; padding-bottom: 10px; }
.price-mobile-card__header strong { color: var(--workbench-text); font-size: 14px; }
.price-mobile-card__header span { color: var(--workbench-text-muted); font-size: 11px; overflow-wrap: anywhere; }
.price-mobile-card__prices { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); margin: 0; border-top: 1px solid var(--workbench-divider); }
.price-mobile-card__prices > div { min-width: 0; padding: 10px 4px; border-bottom: 1px solid color-mix(in srgb, var(--workbench-divider) 62%, transparent); }
.price-mobile-card__prices dt { color: var(--workbench-text-muted); font-size: 10px; }
.price-mobile-card__prices dd { margin: 3px 0 0; color: var(--workbench-text); font-size: 13px; font-weight: 700; font-variant-numeric: tabular-nums; }
.price-mobile-card__actions { margin-top: 12px; }
@media (max-width: 767px) { .price-mobile-card__prices > div:last-child { grid-column: 1 / -1; } }
</style>
