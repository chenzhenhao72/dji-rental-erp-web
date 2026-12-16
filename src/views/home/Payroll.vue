<template>
 <PageFrame class="core-operation-page payroll-page">
  <PageHeader title="工资管理" description="固定工资与按单提成统一核算，确认后冻结月度结算依据。" mobile-compact />
  <FilterBar class="payroll-toolbar" aria-label="工资月份与状态" :show-apply="false" :show-reset="false">
   <template #primary>
    <div class="payroll-month-field"><label for="payroll-month">工资月份</label><el-date-picker id="payroll-month" :model-value="month" aria-label="工资月份" type="month" format="YYYY年MM月" value-format="YYYY-MM" :clearable="false" :editable="false" :disabled="busy" :disabled-date="disabledMonth" @update:model-value="changeMonth" /></div>
    <StatusBadge :label="statusLabel" :tone="detail.status==='CONFIRMED'?'success':'neutral'" />
    <span class="payroll-policy">工资及提成从 2026 年 10 月开始，9 月不补做</span>
   </template>
   <template #actions><el-button @click="load" :loading="busy"><el-icon><Refresh /></el-icon>刷新</el-button></template>
  </FilterBar>
  <el-alert v-if="error" :title="error" type="error" :closable="false" show-icon />
  <div v-for="(message,key) in loadFailures" :key="key" class="payroll-load-error" role="alert">
   <span>{{ key==='month' ? failedMonth+' ' : '' }}{{ resourceLabels[key] }}加载失败：<span>{{ message }}</span></span>
   <el-button :disabled="busy" @click="retryResource(key)">重试{{ resourceLabels[key] }}</el-button>
  </div>
  <el-alert v-if="detail.readonly" title="同步工资只读" description="保留来源员工、分摊和实际付款凭证；本地不能编辑。" :closable="false" show-icon />
  <div class="payroll-totals" aria-label="工资汇总" aria-live="polite">
   <div><span>{{ payrollTotalLabel(detail.status) }}</span><strong data-payroll-total>{{ noBook ? '未建账' : summaryAmount == null ? '待计算' : money(summaryAmount) }}</strong><small>{{ editable ? '按下方员工的服务端计算结果汇总' : '确认金额以冻结快照为准' }}</small></div>
   <div><span>已支付</span><strong>{{ noBook ? '—' : dataReady ? money(detail.paidAmount ?? '0') : '待读取' }}</strong><small>支付登记不代表银行转账</small></div>
   <div><span>未支付</span><strong>{{ noBook ? '—' : summaryUnpaid == null ? '待计算' : money(summaryUnpaid) }}</strong><small>{{ detail.status==='CONFIRMED'?'支持分次登记支付':'确认工资后可登记支付' }}</small></div>
  </div>
  <DataSurface class="payroll-section payroll-employees" title="员工工资" label="员工工资" body-mode="inset" mobile-inset>
   <template #header><ActionGroup><el-button v-if="dataReady && !detail.readonly" @click="openHistory">历史订单核对<span v-if="manualHistoryCount">（待核对 {{ manualHistoryCount }}）</span></el-button><el-button v-if="editable" :loading="busy" @click="recoverLogs">自动核定日志</el-button></ActionGroup></template>
   <p class="payroll-formula">应发工资＝固定工资＋首次确认当月有效订单数 × 每单提成。取消、删除订单在工资确认前剔除；确认后保留明细快照。</p>
   <el-alert v-if="recoveryMessage" :title="recoveryMessage" type="info" :closable="false" show-icon />
   <el-skeleton v-if="busy && !detail.id && !rows.length" :rows="3" animated />
   <p v-else-if="!dataReady || (loadFailures.users && !rows.length)" class="payroll-action-reason">员工工资资料尚未完整加载。</p>
   <el-empty v-else-if="!rows.length" description="暂无员工工资；可添加员工创建月度草稿。零工资仍需明确确认。" :image-size="56" />
   <div v-if="dataReady && rows.length" class="payroll-ledger">
    <div class="payroll-column-head" aria-hidden="true"><span>员工</span><span>固定工资</span><span>每单提成</span><span>有效订单</span><span>提成金额</span><span>应发合计</span><span>备注</span><span>操作</span></div>
    <article v-for="row in rows" :key="row._key" class="payroll-row" :data-employee-row-key="row._key">
     <label class="payroll-employee-field"><span>员工</span><el-select v-if="editable" v-model="row.userId" aria-label="员工" filterable placeholder="选择员工" :disabled="busy || !!loadFailures.users" @change="changeEmployee(row)"><el-option v-for="u in users" :key="u.id" :label="u.name || u.userName || u.username" :value="String(u.id)" :disabled="rows.some(other=>other._key!==row._key && String(other.userId)===String(u.id))" /></el-select><strong v-else>{{ row.userName || row.username || row.userId }}</strong></label>
     <label class="payroll-money-field"><span>固定工资</span><el-input v-if="editable" v-model="row.baseAmount" aria-label="固定工资" inputmode="decimal" :disabled="busy" @input="invalidateCalculation(row)" @change="recalculate(row)" /><strong v-else>{{ money(row.baseAmount ?? row.amount) }}</strong></label>
     <label class="payroll-money-field"><span>每单提成</span><el-input v-if="editable" v-model="row.perOrderAmount" aria-label="每单提成" inputmode="decimal" :disabled="busy" @input="invalidateCalculation(row)" @change="recalculate(row)" /><strong v-else>{{ money(row.perOrderAmount ?? '0') }}</strong></label>
     <div class="payroll-computed">
      <div><span>本员工当月有效订单</span><button class="payroll-count" @click="openCommission(row)" :disabled="!row.userId || row.calculating || row.calculationPending || !!row.calcError">{{ row.calculating || row.calculationPending || row.calcError ? '待计算' : row.orderCount ?? '待返回' }}<template v-if="!row.calculating && !row.calculationPending && !row.calcError"> 单</template></button></div>
      <div><span>提成金额</span><strong>{{ row.calculating || row.calculationPending || row.calcError ? '待计算' : money(row.commissionAmount ?? '0') }}</strong></div>
      <div class="payroll-row-total"><span>应发合计</span><strong>{{ row.calculating || row.calculationPending || row.calcError ? '待计算' : money(row.amount) }}</strong></div>
     </div>
     <label class="payroll-remark-field"><span>备注</span><el-input v-if="editable" v-model="row.remark" aria-label="工资备注" :disabled="busy" @input="previewData=null" /><span v-else class="payroll-readonly-remark">{{ row.remark || '-' }}</span></label>
     <el-button v-if="editable" class="payroll-row-remove" text :disabled="busy" @click="removeEmployee(row)">移除</el-button><span v-else class="payroll-readonly-action">-</span>
     <div class="payroll-row-messages" aria-live="polite"><span v-if="row.unresolvedCount" class="payroll-error">有 {{ row.unresolvedCount }} 单待核对，处理后再确认工资</span><span v-if="row.calculating">服务端计算中…</span><span v-else-if="row.calculationPending">金额已修改，等待服务端计算</span><span v-if="row.calcError" class="payroll-error">{{ row.calcError }}</span><template v-if="!editable"><span>已付 {{ money(row.paidAmount ?? '0') }} / 未付 {{ money(row.unpaidAmount ?? '0') }}</span><el-button v-if="canPay && Number(row.unpaidAmount)>0" @click="openPayment(row)">登记支付</el-button></template></div>
    </article>
   </div>
   <div v-if="userEdited || basisChanged" class="payroll-edit-status" role="status"><span v-if="userEdited">有未保存修改</span><span v-if="basisChanged">计提依据已变化，请保存草稿后重新预览</span></div>
   <p v-if="actionReason" class="payroll-action-reason" role="status">{{ actionReason }}</p>
   <template #footer><ActionGroup class="payroll-actions"><el-button v-if="editable" @click="addEmployee" :disabled="busy || !!loadFailures.users"><el-icon><Plus /></el-icon>添加员工</el-button><el-button v-if="editable" type="primary" :loading="busy" :disabled="calculationBlocked || !rows.length" @click="save">保存草稿</el-button><el-button v-if="detail.id && !detail.readonly" :loading="busy" :disabled="!dataReady || hasUnsaved || calculationBlocked" @click="preview">预览分摊</el-button><el-button v-if="detail.status==='DRAFT' && has('payroll:confirm') && !detail.readonly" :type="confirmReason ? 'default' : 'primary'" :disabled="!!confirmReason" @click="confirm">确认工资</el-button><el-button v-if="withdrawAllowed" @click="withdraw">撤回确认</el-button></ActionGroup></template>
  </DataSurface>
  <DataSurface v-if="previewData || detail.allocations?.length" class="payroll-section" title="设备分摊依据" body-mode="inset" mobile-inset>
   <p class="payroll-section-description">仅服务端计算，确认后保存快照；购价 × 当月持有天数分配至厘。</p><el-alert v-for="(reason,i) in previewData?.blockingReasons || []" :key="i" :title="String(reason)" type="error" :closable="false" show-icon />
   <div class="payroll-scroll payroll-allocation-desktop"><el-table data-mobile-card-opt-out :data="previewData?.allocations || detail.allocations || []"><el-table-column prop="equipmentSn" label="设备SN" min-width="160"/><el-table-column prop="equipmentName" label="设备" min-width="140"/><el-table-column prop="purchasePrice" label="购价"/><el-table-column prop="heldFrom" label="持有起日" width="120"/><el-table-column prop="heldTo" label="持有止日" width="120"/><el-table-column prop="heldDays" label="天数"/><el-table-column prop="weight" label="权重"/><el-table-column label="分摊工资"><template #default="{row}">{{ money(row.amount) }}</template></el-table-column></el-table></div>
   <div class="payroll-allocation-mobile"><dl v-for="a in previewData?.allocations || detail.allocations || []" :key="a.equipmentId"><dt>设备SN</dt><dd>{{ a.equipmentSn }}</dd><dt>设备</dt><dd>{{ a.equipmentName }}</dd><dt>购价</dt><dd>{{ money(a.purchasePrice) }}</dd><dt>持有日期</dt><dd>{{ a.heldFrom }} ~ {{ a.heldTo }}</dd><dt>天数／权重</dt><dd>{{ a.heldDays }} / {{ a.weight }}</dd><dt>分摊工资</dt><dd>{{ money(a.amount) }}</dd></dl></div>
  </DataSurface>
  <DataSurface class="payroll-section" title="结算快照" label="结算快照" body-mode="inset" mobile-inset><p class="payroll-section-description">确认时冻结工资标准、订单依据及设备分摊，支付进度另行展示。</p><el-alert v-if="loadFailures.snapshots || !dataReady" :title="loadFailures.snapshots ? '快照列表加载失败' : '等待工资月份数据'" type="info" :closable="false" show-icon/><div v-else-if="!snapshotVersions.length" class="payroll-empty"><el-icon><DocumentChecked /></el-icon><div><strong>尚未确认月工资，暂无结算快照。</strong><p>月份结束后，确认工资时自动生成；不要求先付清工资。</p></div></div><article v-for="version in snapshotVersions" :key="version.snapshotId" class="payroll-snapshot-row"><div><strong>{{ version.month || month }} · 版本 {{ version.revision || '未记录' }}</strong><p>{{ version.confirmedAt || version.recordedAt || '未记录' }} · {{ version.confirmedByName || '未记录' }}</p></div><el-tag :type="version.revoked ? 'info' : version.active ? 'success' : 'warning'">{{ version.revoked ? '已撤回' : version.active ? '生效中' : '历史版本' }}</el-tag><strong>{{ money(version.totalAmount) }}</strong><el-button @click="openSnapshot(version)" :disabled="version.available === false">查看结算快照</el-button></article></DataSurface>
  <DataSurface class="payroll-section" title="支付记录" body-mode="inset" mobile-inset><div v-if="!detail.payments?.length" class="payroll-empty"><el-icon><Wallet /></el-icon><div><strong>暂无支付记录</strong><p>工资确认后可按员工分次登记，支付不重复计入成本。</p></div></div><article v-for="p in detail.payments || []" :key="p.id" class="payroll-payment-row"><strong>{{ money(p.amount) }}</strong><span>{{ p.paymentDate }}</span><span>付款人 {{ p.payerName || p.payerUserId }}</span><span>{{ p.proofNote }}</span><span v-if="p.cashFlowId">关联流水 {{ p.cashFlowId }}（不重复计成本）</span></article></DataSurface>
  <DataSurface v-if="detail.audits?.length" class="payroll-section" title="操作记录" body-mode="inset" mobile-inset><ol class="payroll-audits"><li v-for="a in detail.audits" :key="a.id"><span>{{ a.occurredAt }}</span><strong>{{ payrollActionName(a.action) }}</strong></li></ol></DataSurface>
  <el-dialog class="workbench-sheet workbench-sheet--compact" v-model="paymentVisible" title="登记工资支付" width="min(560px, 94vw)" :close-on-click-modal="false"><el-alert v-if="error" :title="error" type="error" :closable="false" /><el-form label-position="top"><el-form-item label="员工"><span>{{ paymentEmployee?.userName || paymentEmployee?.username }}</span></el-form-item><el-form-item label="实际付款人"><el-select v-model="payment.payerUserId"><el-option v-for="u in users" :key="u.id" :label="u.name || u.userName || u.username" :value="String(u.id)"/></el-select></el-form-item><el-form-item label="支付金额（可分次，最多三位小数）"><el-input v-model="payment.amount"/></el-form-item><el-form-item label="实际支付日期（不晚于今天）"><el-input v-model="payment.paymentDate" type="date"/></el-form-item><el-form-item label="支付凭证说明（必填）"><el-input v-model="payment.proofNote" type="textarea"/></el-form-item><el-form-item label="已有支出流水ID（可选，不自动创建流水）"><el-input v-model="payment.cashFlowId"/></el-form-item></el-form><template #footer><el-button @click="paymentVisible=false">取消</el-button><el-button type="primary" :loading="busy" @click="submitPayment">保存支付记录</el-button></template></el-dialog>
 <el-drawer class="payroll-detail-sheet" v-model="commissionVisible" @close="commissionRequestVersion++" title="计提订单明细" size="min(1100px, 100vw)"><el-alert v-if="commissionError" :title="commissionError" type="error" :closable="false"/><p v-if="commissionData.frozen">工资已确认，以下为确认时快照，不随后续订单变化。</p><section class="payroll-commission-summary" aria-label="当前计提范围"><div><span>所选员工</span><strong>{{ commissionEmployee.name }}</strong></div><div><span>首次确认月份</span><strong>{{ commissionMonth }}</strong></div><p>以下单数仅属于本员工，不代表全公司订单数。只按确认后的创建人计提，不按租期或导入日期。</p></section><el-tabs v-model="commissionTab"><el-tab-pane :label="`已计提（${includedOrders.length}）`" name="included"><PayrollCommissionRows :items="includedOrders" :users="users" :frozen="commissionData.frozen" @evidence="openEvidence" @order="item=>openOrder(item,!!commissionData.frozen)"/></el-tab-pane><el-tab-pane :label="`已排除（${excludedOrders.length}）`" name="excluded"><PayrollCommissionRows :items="excludedOrders" :users="users" :frozen="commissionData.frozen" @evidence="openEvidence" @order="item=>openOrder(item,!!commissionData.frozen)"/></el-tab-pane><el-tab-pane :label="`待核对（${commissionData.unresolved?.length || 0}）`" name="unresolved"><p class="payroll-review-hint">待核查订单尚未计入本月。请查阅凭据后选择“核查通过”或“不计提”；通过时须填写真实首次确认时间。</p><PayrollCommissionRows :items="commissionData.unresolved || []" :users="users" :can-review="editable" @review="startReview" @evidence="openEvidence" @order="openOrder"/></el-tab-pane></el-tabs><details v-if="commissionData.outsidePeriod?.length"><summary>起算前／其他月份归档（{{ commissionData.outsidePeriod.length }}）</summary><PayrollCommissionRows :items="commissionData.outsidePeriod" :users="users" @evidence="openEvidence" @order="openOrder"/></details></el-drawer>
  <el-drawer class="payroll-detail-sheet" v-model="historyVisible" @close="historyRequestVersion++" title="历史订单首次确认依据核对" size="min(1100px, 100vw)"><el-alert title="仅核定工资计提依据，原订单租期、金额和业务归属保持不变。明确日志自动核定，缺失或冲突项由人工处理。" type="info" :closable="false"/><el-alert v-if="historyError" :title="historyError" type="error" :closable="false"/><p v-if="!historyError && !loadFailures.history && !historyRows.length">暂无待核对订单。</p><el-select v-model="historyFilter" aria-label="依据分类"><el-option label="需人工核对" value="manual"/><el-option label="待系统核定" value="ready"/><el-option label="已核定本月" value="recorded"/><el-option label="起算前／其他月份归档" value="outside"/></el-select><PayrollCommissionRows :items="filteredHistory" :users="users" :can-review="editable" @review="startReview" @evidence="openEvidence" @order="openOrder"/></el-drawer>
  <el-drawer class="payroll-detail-sheet" v-model="evidenceVisible" @close="evidenceVersion++" title="确认日志依据" size="min(760px, 100vw)"><el-alert v-if="evidenceError" :title="evidenceError" type="error" :closable="false"/><p>{{ evidenceOrder?.orderNo }}</p><p>{{ evidenceData.reason }}</p><p v-if="evidenceData.recordedBasis">已记录确认时间：{{ evidenceData.recordedBasis.confirmedAt || '未记录' }} · {{ evidenceData.recordedBasis.evidenceRef || '未记录' }}</p><p v-if="!evidenceData.evidence?.length">未找到明确确认日志，请核对其他业务凭据。</p><article v-for="e in evidenceData.evidence || []" :key="e.id" class="history-row"><strong>日志 {{ e.id }}</strong><p>{{ e.createTime }} · {{ e.operatorName || '未记录' }} · {{ e.action }}</p><p>{{ e.detail || e.recordedStatus || '未记录' }}</p></article><div v-if="editable && canReviewPayrollOrder(evidenceOrder)" class="payroll-evidence-decisions"><el-button type="primary" @click="startReview(evidenceOrder,'include')">核查通过</el-button><el-button @click="startReview(evidenceOrder,'exclude')">不计提</el-button></div></el-drawer>
  <el-drawer class="payroll-detail-sheet" v-model="snapshotVisible" @close="snapshotVersion++" title="月结工资快照" size="min(1100px, 100vw)"><el-alert v-if="snapshotError" :title="snapshotError" type="error" :closable="false"/><template v-if="snapshotData"><p>{{ snapshotData.month }} · 确认版本 {{ snapshotData.revision }} · {{ snapshotData.confirmedAt || '未记录' }} · {{ snapshotData.confirmedByName || '未记录' }}</p><p>应发合计 {{ money(snapshotData.totalAmount) }} · {{ snapshotData.revoked ? '已撤回，保留历史记录' : '确认时冻结' }}</p><el-alert v-if="snapshotData.missingFields?.length" :title="`历史快照部分信息未记录：${snapshotData.missingFields.join('、')}`" type="info" :closable="false"/><article v-for="emp in snapshotData.employees || []" :key="emp.userId" class="history-row"><h3>{{ emp.userName || '未记录' }}</h3><p>固定工资 {{ recordedMoney(emp.baseAmount) }} · 每单提成 {{ recordedMoney(emp.perOrderAmount) }} · 有效订单 {{ emp.orderCount ?? '未记录' }} · 提成 {{ recordedMoney(emp.commissionAmount) }} · 应发 {{ recordedMoney(emp.amount) }}</p><PayrollCommissionRows :items="snapshotData.commissionBasis?.[emp.userId]?.items || []" :users="snapshotData.employees || []" frozen @order="openFrozenOrder"/><p v-if="!snapshotData.commissionBasis?.[emp.userId]">订单级计提依据未记录</p></article><h3>确认时设备分摊</h3><div class="payroll-scroll payroll-allocation-desktop"><el-table data-mobile-card-opt-out :data="snapshotData.allocations || []"><el-table-column prop="equipmentSn" label="设备SN" min-width="150"/><el-table-column prop="equipmentName" label="设备" min-width="150"/><el-table-column label="分摊金额"><template #default="{row}">{{ money(row.amount) }}</template></el-table-column></el-table></div><div class="payroll-allocation-mobile"><p v-if="!snapshotData.allocations?.length">分摊明细未记录</p><dl v-for="(a,index) in snapshotData.allocations || []" :key="a.equipmentId || index"><dt>设备SN</dt><dd>{{ a.equipmentSn || '未记录' }}</dd><dt>设备</dt><dd>{{ a.equipmentName || '未记录' }}</dd><dt>分摊金额</dt><dd>{{ recordedMoney(a.amount) }}</dd></dl></div></template></el-drawer>
  <el-dialog class="workbench-sheet workbench-sheet--compact payroll-review-dialog" v-model="reviewVisible" :title="reviewForm.excluded ? '不计提' : '核查通过'" width="min(560px, 94vw)" :close-on-click-modal="false" :close-on-press-escape="!busy" :show-close="!busy">
   <p class="payroll-review-order">{{ reviewItem?.orderNo }}</p>
   <p class="payroll-review-description">{{ reviewForm.excluded ? '保存不计提依据，不修改原订单。已记录的依据保留用于追溯。' : '请先核实首次确认凭据。所属月份以填写的真实确认时间为准，不自动归入当前工资月。' }}</p>
   <el-alert v-if="reviewError" :title="reviewError" type="error" :closable="false"/>
   <el-form label-position="top">
    <el-form-item label="归属员工"><el-input v-if="reviewItem?.userId" aria-label="归属员工" :model-value="employeeLabel(reviewItem.userId)" disabled readonly /><el-select v-else v-model="reviewForm.userId" aria-label="归属员工" :disabled="busy"><el-option v-for="u in users" :key="u.id" :label="u.name || u.username" :value="String(u.id)"/></el-select><p v-if="reviewItem?.userId">已有创建人，保持原归属</p></el-form-item>
    <el-form-item v-if="!reviewForm.excluded" label="首次确认时间（上海时间）"><el-input v-model="reviewForm.confirmedAt" aria-label="首次确认时间（上海时间）" type="datetime-local" :disabled="busy"/></el-form-item>
    <el-form-item :label="reviewForm.excluded ? '不计提原因（必填）' : '核对证据（必填）'"><el-input v-model="reviewForm.reason" :aria-label="reviewForm.excluded ? '不计提原因（必填）' : '核对证据（必填）'" type="textarea" :rows="3" maxlength="500" show-word-limit :disabled="busy"/></el-form-item>
   </el-form>
   <template #footer><el-button :disabled="busy" @click="reviewVisible=false">取消</el-button><el-button type="primary" :loading="busy" @click="submitReview">{{ reviewForm.excluded ? '确认不计提' : '确认核查通过' }}</el-button></template>
  </el-dialog>
  <OrderDetailDrawer v-model="orderDetailVisible" :order="orderSummary" :detail="currentOrderDetail" :loading="orderDetailLoading" :error="orderDetailError" :context-label="orderDetailContext" :read-only="true" :status-text="orderStatusText" :risk="!!(currentOrderDetail?.niuniuUnprotected || currentOrderDetail?.scheduleConflict || currentOrderDetail?.niuniuSharedRisk || currentOrderDetail?.niuniuDeepRisk)" :actions="[]" />
 </PageFrame>
</template>
<script setup>
import {computed,onMounted,onUnmounted,ref,watch} from 'vue'
import {onBeforeRouteLeave} from 'vue-router'
import {Refresh,Plus,DocumentChecked,Wallet} from '@element-plus/icons-vue'
import FilterBar from '@/components/ui/FilterBar.vue'
import DataSurface from '@/components/ui/DataSurface.vue'
import ActionGroup from '@/components/ui/ActionGroup.vue'
import StatusBadge from '@/components/ui/StatusBadge.vue'
import {ElMessage,ElMessageBox} from 'element-plus'
import PayrollCommissionRows from '@/components/PayrollCommissionRows.vue'
import OrderDetailDrawer from '@/components/ui/OrderDetailDrawer.vue'
import {getOrder} from '@/api/order'
import PageFrame from '@/components/ui/PageFrame.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import {useUserStore} from '@/store/user'
import * as api from '@/api/payroll'
import {validSalary,payrollMoney as money,canWithdraw,draftPayload,payrollTotalLabel,canReviewPayrollOrder,payrollDraftFingerprint,payrollAggregate,payrollActionName} from '@/utils/payroll'
const store=useUserStore(),has=p=>store.hasPermission(p)
let nextRowKey=0,orderDetailVersion=0
const orderDetailVisible=ref(false),orderSummary=ref({}),currentOrderDetail=ref(null),orderDetailLoading=ref(false),orderDetailError=ref(''),orderDetailContext=ref('')
const orderStatusText=computed(()=>({PENDING:'待确认',CONFIRMED:'已确认',SHIPPED:'已发货',DELIVERED:'已送达',RETURNING:'寄回中',COMPLETED:'已完结',CANCELLED:'已取消'}[currentOrderDetail.value?.status || orderSummary.value.status] || '未记录'))
function makeEmployeeRow(row){return {...row,_savedCalculationToken:row.calculationToken,_savedCalculationInput:payrollDraftFingerprint([{...row,remark:''}]),_savedOrderCount:row.orderCount,_savedAmount:row.amount,_key:++nextRowKey,userId:String(row.userId ?? ''),amount:String(row.amount ?? '0'),baseAmount:String(row.baseAmount ?? row.amount ?? '0'),perOrderAmount:String(row.perOrderAmount ?? '0')}}
function addEmployee(){rows.value.push(makeEmployeeRow({userId:'',baseAmount:'0',perOrderAmount:'0',orderCount:0,commissionAmount:'0',amount:'0',remark:''}))}
function removeEmployee(row){requestVersions.set(row,(requestVersions.get(row)||0)+1);rows.value=rows.value.filter(item=>item._key!==row._key);previewData.value=null}
async function openOrder(item,frozen=false){
 const version=++orderDetailVersion,selectedMonth=month.value
 orderSummary.value={id:String(item.orderId ?? ''),orderNo:item.orderNo,equipmentName:item.equipmentName,status:item.status};currentOrderDetail.value=null;orderDetailError.value='';orderDetailLoading.value=false
 orderDetailContext.value=frozen?'当前订单详情，不改变结算快照中的冻结计提数据。':'订单当前信息，仅供查看，不修改订单或工资。'
 orderDetailVisible.value=true
 if(!has('rental-order:query')){orderDetailError.value='缺少订单查看权限，请联系管理员；工资查看权限不包含客户详情。';return}
 if(!item.orderId){orderDetailError.value='历史记录未保存订单 ID，暂不能关联当前订单。';return}
 orderDetailLoading.value=true
 try{const result=(await getOrder(String(item.orderId))).data;if(version!==orderDetailVersion || selectedMonth!==month.value || !orderDetailVisible.value)return;if(!result || String(result.id)!==String(item.orderId)){orderDetailError.value='订单不存在或返回的订单信息不一致，请刷新后重试';return}currentOrderDetail.value=result}
 catch(e){if(version===orderDetailVersion && orderDetailVisible.value)orderDetailError.value=e.message || '订单详情读取失败，请稍后重试'}
 finally{if(version===orderDetailVersion)orderDetailLoading.value=false}
}
const openFrozenOrder=item=>openOrder(item,true)
watch(orderDetailVisible,visible=>{if(!visible){orderDetailVersion++;currentOrderDetail.value=null;orderDetailLoading.value=false}})
onUnmounted(()=>{orderDetailVersion++})

const month=ref(new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit'}).format(new Date()).slice(0,7)),detail=ref({status:'NONE'}),rows=ref([]),users=ref([]),dataReady=ref(false),busy=ref(false),error=ref(''),previewData=ref(null)
const savedRows=ref('[]')
const userEdited=computed(()=>has('payroll:update') && !detail.value.readonly && ['NONE','DRAFT'].includes(detail.value.status) && payrollDraftFingerprint(rows.value)!==savedRows.value)
const basisChanged=computed(()=>editable.value && rows.value.some(r=>r.requiresSave))
const hasUnsaved=computed(()=>userEdited.value || basisChanged.value)
const calculationBlocked=computed(()=>rows.value.some(r=>!r.userId || r.calculating || r.calculationPending || r.calcError))
const summaryAmount=computed(()=>!dataReady.value ? null : editable.value ? payrollAggregate(rows.value) : detail.value.totalAmount ?? '0')
const summaryUnpaid=computed(()=>!dataReady.value ? null : editable.value ? summaryAmount.value : detail.value.unpaidAmount ?? '0')
const currentShanghaiMonth=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit'}).format(new Date()).slice(0,7)
const disabledMonth=date=>date.getFullYear()<2026 || date.getFullYear()===2026 && date.getMonth()<9
const confirmReason=computed(()=>{
 if(!dataReady.value)return '工资数据尚未读取成功，请刷新重试'
 if(busy.value)return '正在读取或保存工资，请稍候'
 if(detail.value.readonly)return '同步工资只读'
 if(!has('payroll:confirm'))return '缺少工资确认权限'
 if(month.value>=currentShanghaiMonth())return '只能确认已结束月份；本月可编辑并保存草稿'
 if(calculationBlocked.value)return '请处理员工选择、计算或金额校验问题'
 if(hasUnsaved.value)return basisChanged.value?'计提依据已变化，请保存草稿并重新预览':'请先保存草稿再预览确认'
 if(rows.value.some(r=>r.unresolvedCount))return '相关订单仍待核对，处理后再确认工资'
 if(!previewData.value)return '请先预览分摊，核对后再确认工资'
 if(!previewData.value.canConfirm)return previewData.value.blockingReasons?.join('；') || '本次预览尚不满足确认条件'
 return ''
})
const actionReason=computed(()=>!dataReady.value?'工资数据尚未读取成功，请刷新重试':detail.value.readonly?'同步工资仅供查看':!has('payroll:update') && detail.value.status!=='CONFIRMED'?'缺少工资编辑权限，当前仅供查看':detail.value.status==='DRAFT'?confirmReason.value:'')
let discardPromptOpen=false
async function mayDiscard(){
 if(!userEdited.value)return true
 if(discardPromptOpen)return false
 discardPromptOpen=true
 try{await ElMessageBox.confirm('尚有未保存的工资修改。放弃后将重新读取已保存的数据。','保留工资草稿',{confirmButtonText:'放弃修改',cancelButtonText:'继续编辑',type:'warning',closeOnClickModal:false});return true}catch{return false}finally{discardPromptOpen=false}
}
async function changeMonth(value){
 if(busy.value || !value || value===month.value || !/^\d{4}-(0[1-9]|1[0-2])$/.test(value) || value<'2026-10')return
 if(!await mayDiscard())return
 await selectMonth(value,true)
}
async function selectMonth(value,allowReconcile){
 const previous={month:month.value,detail:detail.value,rows:rows.value,saved:savedRows.value,ready:dataReady.value}
 await action(async()=>{month.value=value;try{await fetchMonth(allowReconcile)}catch(e){month.value=previous.month;detail.value=previous.detail;rows.value=previous.rows;savedRows.value=previous.saved;dataReady.value=previous.ready;previewData.value=null;throw e}})
}
const protectUnload=event=>{if(userEdited.value){event.preventDefault();event.returnValue=''}}
onBeforeRouteLeave(()=>mayDiscard())
onMounted(()=>window.addEventListener('beforeunload',protectUnload))
onUnmounted(()=>window.removeEventListener('beforeunload',protectUnload))
function invalidateCalculation(row){requestVersions.set(row,(requestVersions.get(row)||0)+1);row.calculating=false;row.calculationPending=true;row.calcError='';previewData.value=null}

const editable=computed(()=>dataReady.value && has('payroll:update') && !detail.value.readonly && ['NONE','DRAFT'].includes(detail.value.status))
const canPay=computed(()=>dataReady.value && has('payroll:pay') && !detail.value.readonly && detail.value.status==='CONFIRMED')
const withdrawAllowed=computed(()=>dataReady.value && has('payroll:confirm') && canWithdraw(detail.value))
const noBook=computed(()=>dataReady.value && detail.value.status==='NONE' && !rows.value.length)
const statusLabel=computed(()=>!dataReady.value ? (loadFailures.value.month ? '读取失败' : '读取中') : ({NONE:'未建账',DRAFT:'草稿',CONFIRMED:'已确认'}[detail.value.status] || detail.value.status))
let commissionRequestVersion=0,historyRequestVersion=0
const rowActive=(row,selectedMonth,userId)=>selectedMonth===month.value && String(row.userId)===userId && rows.value.some(item=>item._key===row._key)
const commissionEmployee=ref({userId:'',name:''}),reviewMonth=ref('')
const commissionMonth=ref(''),commissionVisible=ref(false),commissionData=ref({}),commissionError=ref(''),historyVisible=ref(false),historyRows=ref([]),historyError=ref(''),reviewVisible=ref(false),reviewItem=ref(null),reviewForm=ref({}),reviewError=ref('')
const commissionTab=ref('included'),historyFilter=ref('manual'),recoveryMessage=ref(''),snapshotVersions=ref([]),snapshotVisible=ref(false),snapshotData=ref(null),snapshotError=ref(''),evidenceVisible=ref(false),evidenceOrder=ref(null),evidenceData=ref({}),evidenceError=ref('')
let snapshotVersion=0,evidenceVersion=0
const includedOrders=computed(()=>(commissionData.value.items || []).filter(i=>i.included===true || i.included===1))
const excludedOrders=computed(()=>(commissionData.value.items || []).filter(i=>i.included===false || i.included===0))
const manualHistoryCount=computed(()=>historyRows.value.filter(i=>i.classification==='UNRESOLVED').length)
const filteredHistory=computed(()=>historyRows.value.filter(i=>historyFilter.value==='manual'?i.classification==='UNRESOLVED':historyFilter.value==='ready'?i.canReconcile:historyFilter.value==='recorded'?i.classification==='RECORDED':['BEFORE_POLICY','OTHER_MONTH'].includes(i.classification)))
const recordedMoney=value=>value==null?'未记录':money(value)
const paymentVisible=ref(false),paymentEmployee=ref(null),payment=ref({})
async function action(fn){if(busy.value)return;busy.value=true;error.value='';try{await fn()}catch(e){error.value=e.payrollMonthRead?'':e.message || '操作失败，请刷新后重试'}finally{busy.value=false}}
async function autoReconcile(selectedMonth){
 const report=(await api.reconcilePayrollHistory({month:selectedMonth,dryRun:true})).data || {}
 if(report.ready>0){const result=(await api.reconcilePayrollHistory({month:selectedMonth,dryRun:false,previewToken:report.previewToken})).data || {};recoveryMessage.value=`已自动核定 ${result.updated || 0} 单日志依据；起算前归档 ${result.beforePolicy || 0} 单，需人工核对 ${result.manualRequired || 0} 单。`;return true}
 recoveryMessage.value=report.manualRequired?`明确日志已核定；还有 ${report.manualRequired} 单依据不完整、冲突或归属待核对。`:'';return false
}
const resourceLabels={month:'工资月份',users:'员工名单',history:'计提依据',snapshots:'结算快照'}
const loadFailures=ref({}),failedMonth=ref('')
let deferredReviewDraft=null
function clearFailure(key){delete loadFailures.value[key]}
async function readAux(key,selectedMonth){
 const version=key==='history'?++historyRequestVersion:null
 try{
  if(key==='users'){users.value=(await api.getPayrollUsers()).data || []}
  else if(key==='history'){
   const data=(await api.getPayrollHistory(selectedMonth)).data || []
   if(version!==historyRequestVersion || selectedMonth!==month.value)return
   historyRows.value=data;historyError.value=''
  }else{
   const data=(await api.getPayrollSettlementSnapshots(detail.value.id)).data || []
   if(selectedMonth!==month.value)return
   snapshotVersions.value=data
  }
  clearFailure(key)
 }catch(e){
  if(key!=='users' && (selectedMonth!==month.value || (key==='history' && version!==historyRequestVersion)))return
  loadFailures.value[key]=e.message || '请稍后重试'
  if(key==='history')historyError.value=loadFailures.value[key]
 }
}
async function retryResource(key){
 if(busy.value)return
 if(key==='month'){
  if(deferredReviewDraft?.month!==month.value && !await mayDiscard())return
  if(failedMonth.value!==month.value){await selectMonth(failedMonth.value,false);return}
  await action(()=>fetchMonth(false));return
 }
 await action(()=>readAux(key,month.value))
}
async function fetchMonth(allowReconcile=true){
 dataReady.value=false
 orderDetailVersion++;orderDetailVisible.value=false;commissionRequestVersion++;historyRequestVersion++;snapshotVersion++;evidenceVersion++;commissionVisible.value=false;evidenceVisible.value=false;snapshotVisible.value=false;const selectedMonth=month.value
 async function readMonth(){
  try{
   const res=await api.getPayrollMonth(selectedMonth)
   if(!res?.data?.status || (res.data.month && res.data.month!==selectedMonth))throw new Error('工资月份响应不完整，请重试')
   clearFailure('month');failedMonth.value='';return res
  }catch(e){failedMonth.value=selectedMonth;loadFailures.value.month=e.message || '请稍后重试';e.payrollMonthRead=true;throw e}
 }
 let res=await readMonth();if(selectedMonth!==month.value)return;detail.value=res.data
 if(allowReconcile && has('payroll:update') && !detail.value.readonly && ['NONE','DRAFT'].includes(detail.value.status)){
  let changed=false;try{changed=await autoReconcile(selectedMonth)}catch(e){recoveryMessage.value=e.message || '日志自动核定失败，请重新预检'}
  if(changed)res=await readMonth()
 }
 if(selectedMonth!==month.value)return;detail.value=res.data || {status:'NONE'};rows.value=(detail.value.employees || []).map(makeEmployeeRow);previewData.value=null;savedRows.value=payrollDraftFingerprint(rows.value);dataReady.value=true
 historyRows.value=[];historyError.value='';clearFailure('history')
 if(!detail.value.readonly)await readAux('history',selectedMonth)
 snapshotError.value='';snapshotVersions.value=[];clearFailure('snapshots')
 if(detail.value.id)await readAux('snapshots',selectedMonth)
 if(deferredReviewDraft){
  const draft=deferredReviewDraft
  deferredReviewDraft=null
  if(draft.month===selectedMonth && editable.value){
   rows.value=draft.rows
   for(const row of rows.value.filter(r=>r.userId))await recalculate(row)
  }
 }
}
async function recoverLogs(){if(!busy.value && await mayDiscard())await action(fetchMonth)}
async function load(){
 if(busy.value)return
 const failures=Object.keys(loadFailures.value)
 if(failures.length){if(failures.includes('month'))await retryResource('month');else for(const key of failures)await retryResource(key);return}
 if(await mayDiscard())await action(fetchMonth)
}
async function save(){if(!rows.value.length || rows.value.some(e=>!e.userId || (!validSalary(e.baseAmount) || !validSalary(e.perOrderAmount))) || new Set(rows.value.map(e=>e.userId)).size!==rows.value.length){error.value='请选择不重复的员工，并填写非负、最多三位小数的固定工资及每单提成';return}await action(async()=>{await api.savePayrollMonth(draftPayload(month.value,detail.value.revision ?? 0,rows.value));await fetchMonth();ElMessage.success('草稿已保存')})}
async function preview(){if(!dataReady.value || hasUnsaved.value || calculationBlocked.value)return;await action(async()=>{previewData.value=(await api.previewPayroll(detail.value.id)).data})}
async function confirm(){if(confirmReason.value)return;try{await ElMessageBox.confirm('确认此工资月份？只可确认已结束月份，分摊依据将保存快照。零工资也将明确确认。','确认工资')}catch{return}await action(async()=>{await api.confirmPayroll(detail.value.id,{revision:detail.value.revision,calculationToken:previewData.value.calculationToken});await fetchMonth()})}
async function withdraw(){let reason;try{reason=(await ElMessageBox.prompt('仅完全未支付、未结算工资可撤回；请填写原因','撤回确认',{inputValidator:v=>!!v?.trim() || '请填写原因'})).value}catch{return}await action(async()=>{await api.withdrawPayroll(detail.value.id,{revision:detail.value.revision,reason});await fetchMonth()})}
const todayShanghai=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())
function openPayment(row){paymentEmployee.value=row;payment.value={employeeId:String(row.id),payerUserId:'',amount:'',paymentDate:todayShanghai(),proofNote:'',cashFlowId:'',requestId:crypto.randomUUID()};paymentVisible.value=true}
async function submitPayment(){const p=payment.value;if(!canPay.value || !p.payerUserId || !validSalary(p.amount) || Number(p.amount)<=0 || Number(p.amount)>Number(paymentEmployee.value.unpaidAmount) || !/^\d{4}-\d{2}-\d{2}$/.test(p.paymentDate) || p.paymentDate>todayShanghai() || !p.proofNote.trim()){error.value='请核对付款人、剩余应付金额、日期和凭证说明';return}await action(async()=>{const payload={...p,revision:detail.value.revision};if(!payload.cashFlowId)delete payload.cashFlowId;await api.payPayroll(detail.value.id,payload);paymentVisible.value=false;await fetchMonth()})}

const requestVersions=new WeakMap()
function employeeLabel(id){const u=users.value.find(u=>String(u.id)===String(id));return u?.name || u?.username || String(id ?? '未认领')}
async function changeEmployee(row){
 const version=(requestVersions.get(row)||0)+1,selectedMonth=month.value,userId=String(row.userId);requestVersions.set(row,version);row.calculating=true;row.calcError='';row.calculationPending=true;row.baseAmount='0';row.perOrderAmount='0';row.amount='0';row.orderCount=0;row.commissionAmount='0';
 if(!row.userId){row.calculating=false;row.calculationPending=true;return}
 try{const result=(await api.getPayrollDefaults(selectedMonth,userId)).data || {};if(requestVersions.get(row)!==version || !rowActive(row,selectedMonth,userId))return;row.baseAmount=String(result.baseAmount ?? '0');row.perOrderAmount=String(result.perOrderAmount ?? '0');await recalculate(row)}catch(e){if(requestVersions.get(row)===version && rowActive(row,selectedMonth,userId)){row.calcError=e.message || '工资标准读取失败';row.calculating=false}}
}
async function recalculate(row){
 const version=(requestVersions.get(row)||0)+1,selectedMonth=month.value,userId=String(row.userId);requestVersions.set(row,version);row.calcError='';
 if(!row.userId || !validSalary(row.baseAmount) || !validSalary(row.perOrderAmount)){row.calculating=false;row.calcError='请选择员工并填写有效金额';return}
 row.calculating=true;previewData.value=null;
 try{const data=(await api.getPayrollCommission({month:selectedMonth,userId,baseAmount:row.baseAmount,perOrderAmount:row.perOrderAmount})).data || {};if(requestVersions.get(row)!==version || !rowActive(row,selectedMonth,userId))return;const sameInputs=payrollDraftFingerprint([{...row,remark:''}])===row._savedCalculationInput
 if(data.requiresSave || sameInputs && ((row._savedCalculationToken!=null && data.calculationToken!=null && row._savedCalculationToken!==data.calculationToken) || Number(row._savedOrderCount)!==Number(data.orderCount) || money(row._savedAmount)!==money(data.amount)))row.requiresSave=true
 for(const key of ['orderCount','commissionAmount','amount'])row[key]=data[key];row.unresolvedCount=data.unresolved?.length || 0;row.calculationPending=false;}catch(e){if(requestVersions.get(row)===version && rowActive(row,selectedMonth,userId))row.calcError=e.message || '计提计算失败'}finally{if(requestVersions.get(row)===version && rowActive(row,selectedMonth,userId))row.calculating=false}
}
async function openCommission(row){
 const version=++commissionRequestVersion,selectedMonth=month.value,userId=String(row.userId);commissionMonth.value=selectedMonth;commissionEmployee.value={userId,name:editable.value ? employeeLabel(userId) : row.userName || row.username || employeeLabel(userId)};commissionTab.value='included';commissionVisible.value=true;commissionError.value='';commissionData.value={};
 try{const data=(await api.getPayrollCommission({month:selectedMonth,userId,baseAmount:row.baseAmount ?? row.amount,perOrderAmount:row.perOrderAmount ?? '0'})).data || {};if(version!==commissionRequestVersion || selectedMonth!==month.value)return;commissionData.value=data;if(!includedOrders.value.length&&data.unresolved?.length)commissionTab.value='unresolved'}catch(e){if(version===commissionRequestVersion)commissionError.value=e.message || '计提明细读取失败'}
}
async function openHistory(){
 historyVisible.value=true;historyError.value=''
 await readAux('history',month.value)
}
function startReview(item,intent='include'){
 if(busy.value || !editable.value || !canReviewPayrollOrder(item))return
 reviewItem.value=item;reviewMonth.value=month.value;reviewForm.value={userId:item.userId?String(item.userId):'',confirmedAt:'',excluded:intent==='exclude',reason:''};reviewError.value='';reviewVisible.value=true
}
async function submitReview(){
 if(busy.value)return
 const f=reviewForm.value,selectedMonth=reviewMonth.value
 if(!editable.value || selectedMonth!==month.value || !canReviewPayrollOrder(reviewItem.value)){reviewError.value='核查范围或权限已变化，请关闭后刷新重试';return}
 if(!f.reason.trim() || (!f.excluded && (!f.userId || !f.confirmedAt))){reviewError.value=f.excluded?'请填写不计提原因':'请填写归属员工、真实首次确认时间和核对证据';return}
 const payload={month:selectedMonth,userId:f.userId || null,confirmedAt:f.excluded?null:f.confirmedAt,excluded:f.excluded,reason:f.reason.trim()}
 const selectedEmployeeId=commissionEmployee.value.userId,selectedTab=commissionTab.value,reopen=commissionVisible.value,preserveDraft=userEdited.value,draftRows=rows.value
 await action(async()=>{
  try{await api.reviewPayrollHistory(reviewItem.value.orderId,payload)}catch(e){reviewError.value=e.message || '核查保存失败，请稍后重试';return}
  reviewVisible.value=false;previewData.value=null;ElMessage.success(payload.excluded?'已保存不计提依据':'已保存核查通过依据')
  if(preserveDraft)deferredReviewDraft={month:selectedMonth,rows:draftRows}
  await fetchMonth()
  if(selectedMonth!==month.value)return
  if(reopen){const fresh=rows.value.find(r=>String(r.userId)===String(selectedEmployeeId));if(fresh){await openCommission(fresh);commissionTab.value=selectedTab}}
 })
}

async function openEvidence(item){const version=++evidenceVersion,selectedMonth=month.value;evidenceOrder.value=item;evidenceData.value={};evidenceError.value='';evidenceVisible.value=true;try{const data=(await api.getPayrollEvidence(item.orderId)).data || {};if(version===evidenceVersion&&selectedMonth===month.value)evidenceData.value=data}catch(e){if(version===evidenceVersion)evidenceError.value=e.message || '确认日志读取失败'}}
async function openSnapshot(version){const request=++snapshotVersion,selectedMonth=month.value,monthId=detail.value.id;snapshotVisible.value=true;snapshotData.value=null;snapshotError.value='';try{const data=(await api.getPayrollSettlementSnapshot(monthId,version.snapshotId)).data;if(request===snapshotVersion&&selectedMonth===month.value)snapshotData.value=data}catch(e){if(request===snapshotVersion)snapshotError.value=e.message || '结算快照读取失败'}}
onMounted(async()=>{await load();if(has('payroll:update') || has('payroll:pay'))await readAux('users',month.value)})
</script>
<style scoped>
.payroll-page{gap:18px}.payroll-load-error{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:12px 16px;border-radius:10px;background:var(--el-color-danger-light-9);color:var(--el-color-danger)}
.payroll-toolbar{margin:0}.payroll-month-field{display:flex;align-items:center;gap:12px;min-width:0}.payroll-month-field label{white-space:nowrap;font-size:14px;font-weight:600}.payroll-month-field :deep(.el-date-editor){width:180px}
.payroll-policy{font-size:13px;line-height:1.6;color:var(--el-text-color-regular)}
.payroll-totals{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:0;border:1px solid var(--workbench-divider);border-radius:var(--workbench-panel-radius);background:var(--workbench-surface);padding:18px 4px;min-width:0}
.payroll-totals>div{display:grid;gap:7px;padding:0 24px;min-width:0}.payroll-totals>div+div{border-inline-start:1px solid var(--workbench-divider)}
.payroll-totals span{font-size:13px;color:var(--el-text-color-regular)}.payroll-totals strong{font-size:24px;line-height:1.4;letter-spacing:-.02em;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}.payroll-totals small{font-size:12px;line-height:1.5;color:var(--el-text-color-regular)}
.payroll-section{min-width:0}.payroll-section-description,.payroll-formula{margin:14px 0;color:var(--el-text-color-regular);font-size:13px;line-height:1.7}
.payroll-employees{container-type:inline-size;--payroll-employee-columns:minmax(135px,1.15fr) minmax(100px,.9fr) minmax(100px,.8fr) minmax(85px,.65fr) minmax(100px,.85fr) minmax(115px,1fr) minmax(110px,1fr) 50px}
.payroll-column-head,.payroll-row{display:grid;grid-template-columns:var(--payroll-employee-columns);gap:10px 12px;align-items:start;min-width:0}
.payroll-column-head{margin-top:16px;padding:12px 10px;border-bottom:1px solid var(--el-border-color);background:var(--el-fill-color-light);font-size:13px;font-weight:600;color:var(--el-text-color-regular)}
.payroll-column-head>span:nth-child(n+2):nth-child(-n+6){text-align:right}
.payroll-row{padding:16px 10px;border-bottom:1px solid var(--el-border-color-light)}.payroll-row:last-child{border-bottom:0}
.payroll-row>label{min-width:0;display:grid;gap:8px;min-height:36px;align-content:start}.payroll-row>label>span:first-child{display:none}.payroll-row :deep(.el-select),.payroll-row :deep(.el-input){width:100%;min-width:0}.payroll-row :deep(.el-input__wrapper),.payroll-row :deep(.el-select__wrapper){min-height:36px;box-sizing:border-box}.payroll-money-field :deep(.el-input__inner){text-align:right;font-variant-numeric:tabular-nums}.payroll-money-field>strong{font-size:14px;line-height:36px;text-align:right;overflow-wrap:anywhere}
.payroll-computed{display:contents}.payroll-computed>div{display:grid;justify-items:end;min-width:0;align-content:start;line-height:36px;font-size:14px}.payroll-computed>div>span{display:none}.payroll-computed strong{font-weight:500;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}.payroll-computed .payroll-row-total strong{font-weight:700}
.payroll-count{font:inherit;border:0;background:transparent;color:var(--el-color-primary);padding:0 4px;min-height:36px;cursor:pointer;text-decoration:underline;text-decoration-style:dashed;text-underline-offset:4px;white-space:normal}.payroll-count:disabled{color:var(--el-text-color-regular);cursor:default;text-decoration:none}.payroll-count:focus-visible{outline:2px solid var(--el-color-primary);outline-offset:2px;border-radius:4px}
.payroll-row-remove{justify-self:end;margin:0;min-height:36px;padding-inline:6px}.payroll-readonly-action{text-align:center;line-height:36px;color:var(--el-text-color-regular)}.payroll-readonly-remark{display:block!important;line-height:36px;overflow-wrap:anywhere;white-space:normal}
.payroll-row-messages{grid-column:1/-1;display:flex;align-items:center;flex-wrap:wrap;gap:8px 16px;min-width:0;font-size:13px;color:var(--el-text-color-regular);overflow-wrap:anywhere}.payroll-row-messages:empty{display:none}.payroll-error{color:var(--el-color-danger)}
.payroll-edit-status{display:flex;flex-wrap:wrap;gap:8px 20px;margin-top:12px;padding:10px 12px;border-radius:6px;background:var(--el-color-warning-light-9);color:var(--el-text-color-primary);font-size:13px;line-height:1.6}
.payroll-action-reason{margin:12px 0 0;font-size:13px;line-height:1.7;color:var(--el-text-color-regular)}.payroll-actions{flex-wrap:wrap;gap:8px}.payroll-actions :deep(.el-button){margin:0}.payroll-actions :deep(.el-button.is-disabled){opacity:.5;box-shadow:none}
.payroll-empty{display:flex;align-items:flex-start;gap:12px;padding:16px 0 6px;color:var(--el-text-color-regular);font-size:13px;line-height:1.6}.payroll-empty>.el-icon{margin-top:1px;font-size:20px;color:var(--el-text-color-regular)}.payroll-empty strong{font-size:14px;font-weight:500;color:var(--el-text-color-primary)}.payroll-empty p{margin:4px 0 0}
.payroll-snapshot-row,.payroll-payment-row{display:flex;flex-wrap:wrap;align-items:center;gap:12px 20px;padding:14px 0;border-bottom:1px solid var(--el-border-color-light);font-size:14px}.payroll-snapshot-row:last-child,.payroll-payment-row:last-child{border-bottom:0}.payroll-snapshot-row>div{margin-right:auto;min-width:0}.payroll-snapshot-row p{margin:5px 0 0;color:var(--el-text-color-regular);font-size:13px}.payroll-payment-row>*{overflow-wrap:anywhere}
.payroll-audits{margin:0;padding:4px 0;list-style:none}.payroll-audits li{display:flex;gap:20px;padding:12px 0;border-bottom:1px solid var(--el-border-color-light);font-size:13px;line-height:1.6}.payroll-audits li:last-child{border-bottom:0}.payroll-audits span{color:var(--el-text-color-regular);font-variant-numeric:tabular-nums}.payroll-audits strong{font-weight:500}
.payroll-scroll{max-width:100%;overflow:auto}.payroll-allocation-mobile{display:none}
.payroll-commission-summary{display:flex;flex-wrap:wrap;gap:12px 32px;padding:16px;margin:0 0 18px;background:var(--el-fill-color-light);border-radius:8px}.payroll-commission-summary>div{display:grid;gap:4px;min-width:0}.payroll-commission-summary span{font-size:12px;color:var(--el-text-color-regular)}.payroll-commission-summary strong{font-size:16px;overflow-wrap:anywhere}.payroll-commission-summary p{width:100%;font-size:13px;line-height:1.6;margin:0;color:var(--el-text-color-regular)}
.payroll-review-hint,.payroll-review-description{color:var(--el-text-color-regular);line-height:1.7;margin:0 0 16px;font-size:14px}.payroll-review-order{font-weight:600;overflow-wrap:anywhere}.payroll-evidence-decisions{display:flex;flex-wrap:wrap;gap:8px}.history-row{padding:16px 0;border-bottom:1px solid var(--el-border-color-light)}.history-row p{line-height:1.7;overflow-wrap:anywhere}.history-row pre{white-space:pre-wrap;overflow-wrap:anywhere}.payroll-detail-sheet :deep(.el-drawer__header){margin-bottom:20px}.payroll-detail-sheet :deep(.el-drawer__title){font-size:17px;font-weight:650}
@container(max-width:1000px){
 .payroll-column-head{display:none}.payroll-row{grid-template-columns:repeat(3,minmax(0,1fr));padding:18px 0;gap:14px 16px}.payroll-row>label>span:first-child{display:block;font-size:13px;color:var(--el-text-color-regular)}.payroll-computed{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));grid-column:1/-1;gap:12px;order:2}.payroll-computed>div{justify-items:start;line-height:1.6;gap:5px}.payroll-computed>div>span{display:block;font-size:13px;color:var(--el-text-color-regular)}.payroll-row-total strong{font-size:16px}.payroll-money-field :deep(.el-input__inner){text-align:left}.payroll-money-field>strong{text-align:left;line-height:36px}.payroll-row>.payroll-remark-field{grid-column:1/3}.payroll-row-remove{align-self:end;justify-self:end}.payroll-row-messages{order:3}.payroll-count{padding:0;min-height:28px}.payroll-readonly-action{display:none}
}
@media(max-width:767px){
 .payroll-page{gap:14px}.payroll-toolbar :deep(.workbench-filter-bar__primary){display:flex!important;align-items:center;flex-wrap:wrap;gap:10px}.payroll-toolbar :deep(.workbench-filter-bar__legacy-actions){display:flex;justify-content:flex-end}.payroll-toolbar .payroll-month-field{min-height:44px}.payroll-toolbar .payroll-policy{flex-basis:100%;display:block}.payroll-employees :deep(.workbench-data-surface__header){flex-wrap:wrap;align-items:flex-start}.payroll-employees :deep(.workbench-data-surface__header h2){white-space:nowrap}.payroll-employees :deep(.workbench-data-surface__header .workbench-action-group){width:100%;justify-content:flex-start;gap:8px}.payroll-month-field{width:100%;justify-content:space-between}.payroll-month-field :deep(.el-date-editor){width:190px}.payroll-policy{font-size:13px}.payroll-totals{grid-template-columns:minmax(0,1fr);padding:0 16px}.payroll-totals>div{padding:14px 0;grid-template-columns:minmax(0,1fr) auto;gap:6px 12px;align-items:center}.payroll-totals>div+div{border-inline-start:0;border-top:1px solid var(--workbench-divider)}.payroll-totals strong{font-size:20px;text-align:right}.payroll-totals small{grid-column:1/-1}.payroll-row{display:grid;grid-template-columns:minmax(0,1fr);padding:16px 0;gap:14px;border-bottom:1px solid var(--el-border-color)}.payroll-row>label>span:first-child{font-size:14px}.payroll-row>.payroll-remark-field{grid-column:auto}.payroll-computed{grid-template-columns:minmax(0,1fr);gap:10px;background:var(--el-fill-color-light);padding:14px;border-radius:8px}.payroll-computed>div{display:flex;justify-content:space-between;align-items:center;gap:14px}.payroll-computed>div>span{font-size:14px;flex:1}.payroll-count{min-height:44px}.payroll-row-total{padding-top:8px;border-top:1px solid var(--el-border-color)}.payroll-row-remove{justify-self:start;min-height:44px}.payroll-row-messages{font-size:14px}.payroll-actions{width:100%;display:grid;grid-template-columns:repeat(2,minmax(0,1fr))}.payroll-actions :deep(.el-button){min-height:44px;white-space:normal}.payroll-section-description,.payroll-formula,.payroll-action-reason{font-size:14px}.payroll-allocation-desktop{display:none}.payroll-allocation-mobile{display:block}.payroll-allocation-mobile dl{display:grid;grid-template-columns:100px minmax(0,1fr);gap:10px;margin:0;padding:14px 0;border-bottom:1px solid var(--el-border-color)}.payroll-allocation-mobile dt{color:var(--el-text-color-regular)}.payroll-allocation-mobile dd{margin:0;overflow-wrap:anywhere}.payroll-snapshot-row{align-items:flex-start}.payroll-snapshot-row>div{width:100%}.payroll-audits li{flex-wrap:wrap;gap:6px 16px}.payroll-commission-summary{padding:14px;gap:12px}.payroll-commission-summary p{font-size:14px}
}
</style>
