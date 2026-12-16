<template>
  <section class="settled-share-records" aria-labelledby="settled-records-title">
    <h2 id="settled-records-title">{{ month }} 已结算记录</h2>
    <p>按结算当时保存的快照展示，不按当前分账组的成员或比例重算。</p>
    <article v-for="(record, index) in records" :key="record.id">
      <header>
        <div><small>记录 {{ index + 1 }} / {{ records.length }} · 原分账组</small><h3>{{ record.groupName || '原分账组未记录' }}</h3>
          <small v-if="!record.groupName && record.groupId">原组编号：{{ record.groupId }}</small></div>
        <span class="frozen-badge">已结算 · 只读</span>
      </header>
      <p>结算时间：{{ record.settledAt || '未记录' }}</p>
      <p v-if="!record.resultData" class="missing">
        {{ record.detailState === 'INVALID' ? '原结算明细格式异常，仅保留结算记录。' : '原结算明细缺失，仅保留结算记录。' }}
        <span v-if="record.missingReason">{{ record.missingReason }}</span>
      </p>
      <template v-else>
        <p v-if="record.missingDetail" class="missing">原结算记录不完整，仅展示已保存的信息。{{ record.missingReason }}</p>
        <dl>
          <div v-for="[key, label] in totals" :key="key"><dt>{{ label }}</dt><dd>{{ money(record.resultData[key]) }}</dd></div>
        </dl>
        <div v-if="record.resultData.members?.length" class="member-table">
          <table>
            <caption>成员分账明细</caption>
            <thead><tr><th scope="col">成员</th><th v-for="[key, label] in memberFields" :key="key" scope="col">{{ label }}</th></tr></thead>
            <tbody>
              <tr v-for="(member, i) in record.resultData.members" :key="i">
                <th scope="row">{{ member.userName || '未记录' }}</th>
                <td v-for="[key] in memberFields" :key="key">{{ key.endsWith('Ratio') ? ratio(member[key]) : money(member[key]) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p v-else>原快照未记录成员分账明细。</p>
        <details @toggle="toggleOriginal(record.id, $event)">
          <summary>查看原始快照</summary>
          <pre v-if="expanded.has(record.id)">{{ JSON.stringify(record.resultData, null, 2) }}</pre>
        </details>
      </template>
    </article>
  </section>
</template>

<script setup>
import { reactive } from 'vue'

defineProps({ records: { type: Array, required: true }, month: { type: String, required: true } })

const expanded = reactive(new Set())
function toggleOriginal(id, event) {
  if (event.target.open) expanded.add(id)
  else expanded.delete(id)
}

const totals = [['grandTotalIncome', '总收入'], ['totalCost', '总成本'], ['pureProfit', '纯利润']]
const memberFields = [
  ['costRatio', '成本比例'], ['profitRatio', '利润比例'], ['myOrderIncome', '订单收入'],
  ['myFlowIncome', '资金入账'], ['myActualCost', '实际成本'], ['mySalaryPaid', '本人支付工资'],
  ['myProfitShare', '利润分成'], ['flowSettlement', '本人到账金额'], ['finalAmount', '需分出金额']
]
const numeric = v => (typeof v === 'number' || typeof v === 'string') && String(v).trim() !== '' && Number.isFinite(Number(v))
const money = v => numeric(v) ? '¥' + Number(v).toLocaleString('zh-CN', { useGrouping: false, minimumFractionDigits: 3, maximumFractionDigits: 20 }) : '未记录'
const ratio = v => numeric(v) ? Number(v).toLocaleString('zh-CN', { style: 'percent', maximumFractionDigits: 10 }) : '未记录'
</script>

<style scoped>
.settled-share-records { min-width: 0; color: var(--el-text-color-primary); }
h2, h3, p, dl, dd { margin: 0; }
h2 { font-size: 18px; }
h3 { font-size: 16px; margin-top: 4px; }
p, small, dt { font-size: 13px; color: var(--el-text-color-secondary); }
p { margin-top: 8px; }
article { margin-top: 14px; padding: 16px; min-width: 0; background: var(--el-bg-color); border: 1px solid var(--el-border-color-light); border-radius: 10px; }
header { display: flex; justify-content: space-between; align-items: start; gap: 12px; }
.frozen-badge { flex-shrink: 0; padding: 3px 8px; border-radius: 4px; font-size: 12px; color: var(--el-color-success-dark-2); background: var(--el-color-success-light-9); }
.missing { padding: 10px; background: var(--el-fill-color-light); color: var(--el-text-color-regular); }
dl { display: flex; flex-wrap: wrap; gap: 12px 32px; margin: 16px 0; }
dd { margin-top: 4px; font-weight: 600; font-variant-numeric: tabular-nums; }
.member-table { overflow-x: auto; }
table { width: 100%; border-collapse: collapse; font-size: 13px; text-align: start; white-space: nowrap; }
caption { text-align: start; font-weight: 600; padding-block: 8px; }
th, td { padding: 8px; text-align: start; border-bottom: 1px solid var(--el-border-color-lighter); }
details { margin-top: 14px; font-size: 13px; }
summary { cursor: pointer; color: var(--el-color-primary); }
pre { max-height: 18rem; overflow: auto; white-space: pre-wrap; overflow-wrap: anywhere; padding: 10px; background: var(--el-fill-color-light); }
thead { background: var(--el-fill-color-light); }
</style>
