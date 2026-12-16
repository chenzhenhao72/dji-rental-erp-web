<template>
  <el-skeleton :loading="loading" animated :count="count" :throttle="500">
    <template #template>
      <div class="card-skeleton">
        <div class="card-skeleton-left">
          <el-skeleton-item variant="circular" style="width: 44px; height: 44px;" />
          <div class="card-skeleton-text">
            <el-skeleton-item variant="text" style="width: 70%; height: 22px;" />
            <el-skeleton-item variant="text" style="width: 40%; height: 14px; margin-top: 6px;" />
          </div>
        </div>
      </div>
    </template>
    <slot />
  </el-skeleton>
</template>

<script setup>
defineProps({
  loading: { type: Boolean, default: true },
  count: { type: Number, default: 4 }
})
</script>

<style scoped>
.card-skeleton {
  display: flex;
  align-items: center;
  padding: 20px;
  border-radius: 14px;
  background: #fff;
  border: 1px solid #e2e8f0;
}
.card-skeleton-left {
  display: flex;
  align-items: center;
  gap: 14px;
  width: 100%;
}
.card-skeleton-text {
  flex: 1;
}
</style>
