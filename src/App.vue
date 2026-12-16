<template><router-view /></template>

<script setup>
import { onMounted } from 'vue'
import { useThemeStore } from '@/store/theme'

const themeStore = useThemeStore()
onMounted(() => themeStore.init())
</script>

<style>
.page-enter-active { transition: opacity 160ms cubic-bezier(0.2, 0, 0, 1); }
.page-leave-active { transition: opacity 120ms cubic-bezier(0.4, 0, 1, 1); }
.page-enter-from, .page-leave-to { opacity: 0; }
@media (prefers-reduced-motion: reduce) {
  .page-enter-active, .page-leave-active { transition: none; }
  .page-enter-from, .page-leave-to { opacity: 1; }
}
</style>
