<template>
  <div class="payroll-order-list" role="list" aria-label="计提订单列表">
    <p v-if="!items.length" class="payroll-order-empty" role="status">{{ emptyText }}</p>
    <article v-for="row in items" :key="row.orderId || row.orderNo" class="payroll-order-card" role="listitem" :data-order-id="row.orderId">
      <header class="payroll-order-heading">
        <div class="payroll-order-identity">
          <div class="payroll-order-number">
            <button v-if="hasOrderId(row)" type="button" class="payroll-order-link" :title="frozen ? '查看当前订单详情（不改变冻结计提数据）' : '查看订单详情'" @click="$emit('order', row)">{{ row.orderNo || '未记录订单号' }}</button>
            <strong v-else>{{ row.orderNo || '未记录订单号' }}</strong>
            <span class="payroll-order-state">{{ statusNames[row.status] || row.status || '状态未记录' }}</span>
          </div>
          <span class="payroll-order-device">{{ row.equipmentName || '设备未记录' }}</span>
          <div class="payroll-order-provenance">
            <span class="payroll-order-shop"><span>归属店铺：</span>{{ displayLabel(row.sourceShopName, '店铺未记录') }}</span>
            <span class="payroll-order-platform">运营平台：{{ displayLabel(row.platformName, '平台未记录') }}</span>
          </div>
        </div>
        <div class="payroll-order-result">
          <span class="payroll-order-classification" :class="classificationTone(row)">{{ classificationLabel(row) }}</span>
          <div class="payroll-order-price"><span>单笔提成</span><strong class="payroll-order-amount">{{ row.amount == null ? '未记录' : money(row.amount) }}</strong></div>
          <span v-if="frozen" class="payroll-order-frozen">冻结计提数据</span>
        </div>
      </header>
      <dl class="payroll-order-fields">
        <div><dt>归属员工</dt><dd>{{ employeeLabel(row.userId) }}</dd></div>
        <div><dt>首次确认时间</dt><dd>{{ confirmationLabel(row) }}</dd></div>
        <div><dt>依据来源</dt><dd>{{ row.evidenceLabel || sources[row.evidenceSource || row.evidenceKind] || '未记录' }}</dd></div>
        <div v-if="row.evidenceObservedAt" class="payroll-order-observed"><dt>依据记录时间</dt><dd>{{ row.evidenceObservedAt }}<span>（非首次确认时刻）</span></dd></div>
      </dl>
      <footer v-if="row.exclusionReason || row.reason || !frozen" class="payroll-order-footer">
        <p v-if="row.exclusionReason || row.reason" class="payroll-order-reason">{{ row.exclusionReason || row.reason }}</p>
        <div v-if="!frozen" class="row-actions">
          <button type="button" class="payroll-evidence-action" @click="$emit('evidence', row)">查看确认日志</button>
          <template v-if="canReview && canReviewPayrollOrder(row)">
            <button type="button" class="payroll-review-action" @click="$emit('review', row, 'include')">核查通过</button>
            <button type="button" class="payroll-review-action payroll-review-action--exclude" @click="$emit('review', row, 'exclude')">不计提</button>
          </template>
        </div>
      </footer>
    </article>
  </div>
</template>
<script setup>
import {payrollMoney as money,canReviewPayrollOrder} from '@/utils/payroll'
const props = defineProps({items:{type:Array,default:()=>[]},users:{type:Array,default:()=>[]},canReview:Boolean,frozen:Boolean,emptyText:{type:String,default:'暂无订单'}})
defineEmits(['review','evidence','order'])
const displayLabel = (value, missing) => typeof value === 'string' && value.trim() ? value : missing
const hasOrderId = row => row.orderId != null && String(row.orderId).trim() !== ''
const beforePolicy = row => row.classification === 'BEFORE_POLICY' || row.evidenceSource === 'PRE_POLICY' || row.evidenceKind === 'PRE_POLICY'
const confirmationLabel = row => row.confirmedAt || (beforePolicy(row) ? '未记录（起算前已确认或履约）' : (row.included === false || row.excluded) ? '未记录（已排除）' : '月份待核对')
const classificationLabel = row => beforePolicy(row) ? '起算前归档' : row.classification === 'OTHER_MONTH' ? '其他月份归档' : row.included === true || row.included === 1 ? '已计提' : row.included === false || row.included === 0 || row.excluded ? '不计提' : row.classification === 'UNRESOLVED' ? '待核查' : row.recorded ? '已核定' : '待系统核定'
const classificationTone = row => row.classification === 'UNRESOLVED' ? 'is-pending' : row.included === true || row.included === 1 ? 'is-included' : ''
const sources = {LIVE:'实时确认',AUDIT:'确认日志',MANUAL:'人工核对',PRE_POLICY:'起算前状态／履约依据'}
const statusNames = {PENDING:'待确认',CONFIRMED:'已确认',SHIPPED:'已发货',DELIVERED:'已送达',RETURNING:'寄回中',COMPLETED:'已完结',CANCELLED:'已取消'}
const employeeLabel = id => {
  const user = props.users.find(u=>String(u.userId ?? u.id) === String(id))
  return user?.name || user?.userName || user?.username || String(id ?? '归属待核对')
}
</script>
<style scoped>
.payroll-order-list{display:grid;gap:12px;min-width:0;max-width:100%;color:var(--el-text-color-primary)}
.payroll-order-empty{margin:24px 0;text-align:center;color:var(--el-text-color-regular)}
.payroll-order-card{padding:18px 20px 0;border:1px solid var(--el-border-color);border-radius:12px;background:var(--el-bg-color);min-width:0;overflow:hidden}
.payroll-order-heading{display:flex;justify-content:space-between;align-items:flex-start;gap:20px}
.payroll-order-identity{display:grid;gap:8px;min-width:0}
.payroll-order-number{display:flex;flex-wrap:wrap;align-items:center;gap:8px 10px;min-width:0}
.payroll-order-device{font-size:14px;line-height:1.5;color:var(--el-text-color-primary);overflow-wrap:anywhere}
.payroll-order-provenance{display:flex;flex-wrap:wrap;gap:4px 16px;min-width:0;font-size:13px;line-height:1.6}
.payroll-order-shop{color:var(--el-text-color-primary);min-width:0;overflow-wrap:anywhere;white-space:normal}
.payroll-order-shop>span,.payroll-order-platform{color:var(--el-text-color-regular)}
.payroll-order-platform{min-width:0;overflow-wrap:anywhere;white-space:normal}
.payroll-order-link{border:0;padding:0;background:transparent;color:var(--el-text-color-primary);font:inherit;font-weight:650;text-align:left;cursor:pointer;text-decoration:underline;text-decoration-style:dashed;text-decoration-color:var(--el-border-color);text-underline-offset:5px;overflow-wrap:anywhere;font-variant-numeric:tabular-nums}
.payroll-order-link:hover{color:var(--el-color-primary);text-decoration-color:currentColor}
.payroll-order-link:focus-visible,.row-actions button:focus-visible{outline:2px solid var(--el-color-primary);outline-offset:3px;border-radius:4px}
.payroll-order-state,.payroll-order-classification,.payroll-order-frozen{font-size:12px;line-height:1.5;padding:2px 7px;border-radius:4px;white-space:normal;overflow-wrap:anywhere}
.payroll-order-state{background:var(--el-fill-color-light);color:var(--el-text-color-regular)}
.payroll-order-result{display:flex;flex-wrap:wrap;align-items:center;justify-content:flex-end;gap:8px 12px;max-width:45%;min-width:0}
.payroll-order-classification{background:var(--el-fill-color-light);color:var(--el-text-color-regular)}
.payroll-order-classification.is-pending{background:var(--el-color-warning-light-9);color:var(--el-color-warning-dark-2)}
.payroll-order-classification.is-included{background:var(--el-color-success-light-9);color:var(--el-color-success-dark-2)}
.payroll-order-price{display:grid;gap:2px;text-align:right;min-width:0;overflow-wrap:anywhere}
.payroll-order-price>span{font-size:12px;color:var(--el-text-color-regular)}
.payroll-order-amount{font-size:18px;line-height:1.4;font-variant-numeric:tabular-nums;font-weight:650}
.payroll-order-frozen{color:var(--el-color-primary);background:var(--el-color-primary-light-9)}
.payroll-order-fields{display:grid;grid-template-columns:minmax(100px,.7fr) minmax(160px,1fr) minmax(160px,1fr);gap:12px 24px;margin:16px 0}
.payroll-order-fields>div{display:grid;gap:4px;min-width:0;align-content:start}
.payroll-order-fields dt{font-size:12px;line-height:1.5;color:var(--el-text-color-regular)}
.payroll-order-fields dd{font-size:14px;line-height:1.5;margin:0;min-width:0;overflow-wrap:anywhere;white-space:normal}
.payroll-order-fields .payroll-order-observed{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:4px 12px;align-items:baseline}
.payroll-order-observed dd,.payroll-order-observed dd>span{font-size:12px;color:var(--el-text-color-regular)}
.payroll-order-footer{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px 16px;margin:0 -20px;padding:10px 20px;border-top:1px solid var(--el-border-color-light);background:var(--el-fill-color-lighter)}
.payroll-order-reason{flex:1 1 240px;margin:0;min-width:0;font-size:13px;overflow-wrap:anywhere;line-height:1.6;color:var(--el-text-color-regular)}
.row-actions{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-left:auto;min-width:0}
.row-actions button{font:inherit;font-size:13px;cursor:pointer;border-radius:6px;min-height:32px;line-height:1.4;padding:5px 10px;margin:0}
.payroll-evidence-action{border:1px solid transparent;background:transparent;color:var(--el-color-primary)}
.payroll-evidence-action:hover{background:var(--el-color-primary-light-9)}
.payroll-review-action{border:1px solid var(--el-color-primary);background:var(--el-color-primary);color:var(--el-color-white)}
.payroll-review-action:hover{background:var(--el-color-primary-dark-2)}
.payroll-review-action--exclude{border-color:var(--el-border-color);background:var(--el-bg-color);color:var(--el-text-color-primary)}
.payroll-review-action--exclude:hover{border-color:var(--el-color-primary);background:var(--el-color-primary-light-9);color:var(--el-color-primary)}
@media(max-width:600px){
 .payroll-order-provenance{flex-direction:column;gap:4px;font-size:14px}
 .payroll-order-card{padding:14px 14px 0}.payroll-order-heading{gap:12px;flex-direction:column}
 .payroll-order-number{gap:6px 8px}.payroll-order-link{min-height:44px;font-size:14px}
 .payroll-order-result{max-width:100%;width:100%;justify-content:space-between}.payroll-order-price{display:flex;align-items:baseline;gap:8px}
 .payroll-order-fields{grid-template-columns:minmax(0,1fr);gap:12px;margin:14px 0}
 .payroll-order-fields>div{grid-template-columns:100px minmax(0,1fr);gap:8px;align-items:baseline}
 .payroll-order-fields dt,.payroll-order-fields dd,.payroll-order-observed dd,.payroll-order-observed dd>span{font-size:14px}
 .payroll-order-fields .payroll-order-observed{display:grid;gap:8px}
 .payroll-order-footer{margin:0 -14px;padding:10px 14px;gap:8px}.payroll-order-reason{font-size:14px;flex-basis:100%}
 .row-actions{margin-left:0;width:100%;justify-content:flex-end;gap:8px}.row-actions button{min-height:44px;font-size:14px}
}
</style>
