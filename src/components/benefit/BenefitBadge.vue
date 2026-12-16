<template>
  <span v-if="row?.benefitOrderNo || row?.benefitRecordId" class="benefit-badge" data-benefit-summary>
    <button type="button" @click.stop="open = true">随心换 ¥{{ Number(row.benefitIncome ?? 30).toFixed(2) }} · {{ row.benefitOrderNo || row.orderId }} <span :class="{ pending: row.benefitReviewStatus === 'PENDING' }">{{ row.benefitReviewStatus === 'PENDING' ? '待核验' : row.benefitReviewStatus === 'CONFIRMED' ? '已核验' : '已关联' }}</span></button>
    <BenefitDetail v-if="open" v-model="open" :id="row.benefitRecordId" @changed="emit('changed')" />
  </span>
</template>
<script setup>
import { ref, defineAsyncComponent } from 'vue'
const BenefitDetail=defineAsyncComponent(()=>import('./BenefitDetail.vue'))
defineProps({row:Object});const emit=defineEmits(['changed']);const open=ref(false)
</script>
<style scoped>.benefit-badge{display:inline-flex;max-width:100%}.benefit-badge button{border:1px solid var(--workbench-border,#dce3ed);border-radius:8px;padding:5px 9px;background:var(--workbench-surface-soft,#f5f7fb);color:var(--workbench-text,#334155);font:inherit;font-size:12px;text-align:left;overflow-wrap:anywhere;cursor:pointer}.pending{color:var(--el-color-warning)}@media(max-width:767px){.benefit-badge button{min-height:44px}}</style>
