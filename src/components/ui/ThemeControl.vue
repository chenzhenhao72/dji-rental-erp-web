<template>
  <button type="button" class="workbench-icon-button workbench-theme-control" data-theme-control :aria-label="isDark ? '切换亮色模式' : '切换暗色模式'" :title="isDark ? '切换亮色模式' : '切换暗色模式'" @click="$emit('toggle')">
    <Sun v-if="isDark" aria-hidden="true" />
    <Moon v-else aria-hidden="true" />
  </button>
</template>
<script setup>
import { PhMoon as Moon, PhSun as Sun } from '@phosphor-icons/vue'
defineProps({ isDark: { type: Boolean, required: true } })
defineEmits(['toggle'])
</script>
<style scoped>
.workbench-theme-control :deep(svg) { width: 19px; height: 19px; }
</style>
