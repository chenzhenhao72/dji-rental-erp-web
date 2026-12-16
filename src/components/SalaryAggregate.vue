<template><section class="salary-aggregate" data-salary-aggregate aria-label="工资成本汇总"><div><span>{{ period ? '区间工资成本' : '确认工资成本' }}</span><strong>{{ money(period ? data.periodSalaryCost : data.totalSalaryCost) }}</strong></div><template v-if="!period"><div><span>工资已支付</span><strong>{{ money(data.salaryPaidAmount) }}</strong></div><div><span>工资未支付</span><strong>{{ money(data.salaryUnpaidAmount) }}</strong></div><small>最近工资月 {{ data.lastSalaryMonth || '暂无确认月份' }}</small></template><small>服务端口径，工资成本仅扣减一次；不改变原租赁利润。</small></section></template>
<script setup>
import {payrollMoney as money} from '@/utils/payroll'
defineProps({data:{type:Object,default:()=>({})},period:Boolean})
</script>
<style scoped>.salary-aggregate{display:flex;gap:18px;flex-wrap:wrap;padding:16px;border:1px solid var(--el-border-color-light);border-radius:12px;margin:16px 0;background:var(--el-bg-color)}.salary-aggregate div{display:grid;gap:6px}.salary-aggregate strong{font-size:18px}.salary-aggregate small{flex-basis:100%;color:var(--el-text-color-secondary)}</style>
