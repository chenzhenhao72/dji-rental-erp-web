<template><section class="workbench-page" :class="{ 'workbench-page--flush': flush }"><slot /></section></template>
<script setup>defineProps({ flush: { type: Boolean, default: false } })</script>
<style scoped>
.workbench-page { display: grid; grid-template-columns: minmax(0, 1fr); width: 100%; max-width: 100%; min-width: 0; gap: 24px; }
.workbench-page--flush { gap: 0; }
@media (max-width: 767px) { .workbench-page { gap: 16px; } }
</style>
