<template>
  <img v-if="current" :src="current" alt="订单设备图片" class="order-cover-image" @error="onError" />
  <span v-else class="order-cover-placeholder" data-order-image-placeholder>暂无图片</span>
</template>
<script setup>
import { computed, ref, watch } from 'vue'
const props = defineProps({ src: { type: String, default: '' }, fallback: { type: String, default: '' } })
const failed = ref([])
watch(() => [props.src, props.fallback], () => { failed.value = [] })
const current = computed(() => [props.src, props.fallback].find(url => url && !failed.value.includes(url)) || '')
const onError = () => { if (current.value) failed.value = [...failed.value, current.value] }
</script>
<style scoped>
.order-cover-image { width: 100%; height: 100%; object-fit: contain; }
.order-cover-placeholder { font-size: 11px; text-align: center; color: var(--workbench-text-muted); }
</style>
