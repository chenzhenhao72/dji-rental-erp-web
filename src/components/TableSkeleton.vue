<template>
  <el-skeleton :loading="loading" animated :count="rows" :throttle="500">
    <template #template>
      <div class="table-skeleton-row">
        <el-skeleton-item variant="text" style="width: 5%; height: 20px;" />
        <el-skeleton-item variant="text" style="width: 12%; height: 20px;" />
        <el-skeleton-item variant="text" style="width: 10%; height: 20px;" />
        <el-skeleton-item variant="text" style="width: 8%; height: 20px;" />
        <el-skeleton-item variant="text" style="width: 14%; height: 20px;" />
        <el-skeleton-item variant="text" style="width: 14%; height: 20px;" />
        <el-skeleton-item variant="text" style="width: 8%; height: 20px;" />
        <el-skeleton-item variant="text" style="width: 8%; height: 20px;" />
        <el-skeleton-item variant="text" style="width: 6%; height: 20px;" />
        <el-skeleton-item variant="text" style="width: 8%; height: 20px;" />
      </div>
    </template>
    <slot />
  </el-skeleton>
</template>

<script setup>
defineProps({
  loading: { type: Boolean, default: true },
  rows: { type: Number, default: 8 }
})
</script>

<style scoped>
.table-skeleton-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 16px;
  border-bottom: 1px solid #f1f5f9;
}
.table-skeleton-row:first-child {
  padding-top: 16px;
  border-bottom: 2px solid #e2e8f0;
}
.table-skeleton-row:first-child .el-skeleton-item {
  height: 18px !important;
}
</style>
