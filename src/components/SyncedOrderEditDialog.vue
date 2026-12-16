<template>
  <el-dialog class="workbench-sheet workbench-sheet--wide" :model-value="modelValue" title="编辑新站同步订单" width="min(900px, calc(100vw - 24px))" append-to-body destroy-on-close :close-on-click-modal="false" @update:model-value="emit('update:modelValue', $event)">
    <div v-loading="loading" class="synced-edit" data-synced-order-editor>
      <el-alert title="来源订单更新后将覆盖本地修改" type="warning" :closable="false" show-icon />
      <p class="synced-edit__note">仅更正旧站展示及算账记录；不会回传新站，不执行发货、退货、免押关联或库存操作。财务归属保持 chen。</p>
      <el-form v-if="ready" label-position="top" :disabled="saving">
        <section class="synced-edit__section"><h3>订单、设备与租期</h3><div class="synced-edit__grid">
          <el-form-item label="订单号" required><el-input v-model="form.orderNo" data-synced-field="orderNo" /></el-form-item>
          <el-form-item label="记录状态" required><el-select v-model="form.status" data-synced-field="status"><el-option v-for="s in statuses" :key="s.value" :label="s.label" :value="s.value" /></el-select></el-form-item>
          <el-form-item class="synced-edit__wide" label="关联设备档案（可清空，不检查可租库存）"><el-select v-model="form.equipmentId" clearable filterable data-synced-field="equipmentId"><el-option v-for="eq in equipment" :key="eq.id" :value="String(eq.id)" :label="`${eq.name} · ${eq.sn}`" /></el-select><span v-if="missingDevice" class="synced-edit__hint">原设备档案不可选：{{ record.equipmentName }} / {{ record.equipmentSn }}。保留原值或明确清空、更换。</span></el-form-item>
          <el-form-item label="租期开始" required><el-date-picker v-model="form.startDate" value-format="YYYY-MM-DD" data-synced-field="startDate" /></el-form-item>
          <el-form-item label="租期结束" required><el-date-picker v-model="form.endDate" value-format="YYYY-MM-DD" data-synced-field="endDate" /></el-form-item>
          <el-form-item label="记录的履约方式"><el-select v-model="form.pickupMethod" clearable><el-option label="邮寄" value="EXPRESS" /><el-option label="自提" value="SELF" /></el-select></el-form-item>
        </div></section>
        <section v-for="group in groups" :key="group.title" class="synced-edit__section"><h3>{{ group.title }}</h3><div class="synced-edit__grid">
          <el-form-item v-for="field in group.fields" :key="field.key" :label="field.label" :class="{ 'synced-edit__wide': field.wide }" :required="field.required">
            <el-date-picker v-if="field.type === 'datetime'" v-model="form[field.key]" type="datetime" value-format="YYYY-MM-DD HH:mm:ss" :data-synced-field="field.key" />
            <el-input-number v-else-if="field.type === 'days'" v-model="form[field.key]" :min="0" :max="365" :data-synced-field="field.key" />
            <el-select v-else-if="field.options" v-model="form[field.key]" clearable :data-synced-field="field.key"><el-option v-for="o in field.options" :key="o.value" :label="o.label" :value="o.value" /></el-select>
            <el-input v-else v-model="form[field.key]" :type="field.wide ? 'textarea' : 'text'" :rows="field.wide ? 2 : undefined" :inputmode="field.type === 'money' || field.type === 'rate' ? 'decimal' : 'text'" :data-synced-field="field.key" />
          </el-form-item>
        </div></section>
        <section class="synced-edit__section"><h3>平台与商户</h3><div class="synced-edit__grid">
          <el-form-item label="运营平台"><el-select v-model="form.platformId" clearable @change="form.platformMerchantId = null"><el-option v-for="p in platformList" :key="p.id" :value="String(p.id)" :label="p.name" /></el-select></el-form-item>
          <el-form-item label="运营商户"><el-select v-model="form.platformMerchantId" clearable><el-option v-for="p in platformMerchants" :key="p.id" :value="String(p.id)" :label="p.name" /></el-select></el-form-item>
          <el-form-item label="免押平台"><el-select v-model="form.depositPlatformId" clearable @change="form.depositPlatformMerchantId = null"><el-option v-for="p in depositPlatformList" :key="p.id" :value="String(p.id)" :label="p.name" /></el-select></el-form-item>
          <el-form-item label="免押商户"><el-select v-model="form.depositPlatformMerchantId" clearable><el-option v-for="p in depositMerchants" :key="p.id" :value="String(p.id)" :label="p.name" /></el-select></el-form-item>
          <el-form-item label="物流公司"><el-select v-model="form.logisticsCompanyId" clearable><el-option v-for="p in logisticsList" :key="p.id" :value="String(p.id)" :label="p.name" /></el-select></el-form-item>
        </div></section>
      </el-form>
      <el-alert v-if="error" :title="error" type="error" :closable="false" class="synced-edit__error" />
    </div>
    <template #footer><el-button :disabled="saving" @click="emit('update:modelValue', false)">取消</el-button><el-button v-if="stale" :disabled="saving" @click="load">刷新记录（放弃本次输入）</el-button><el-button type="primary" :loading="saving" :disabled="!ready || stale" data-synced-save @click="save">保存旧站记录</el-button></template>
  </el-dialog>
</template>
<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { getOrder, updateSyncedOrder } from '@/api/order'
import { getEquipmentPage } from '@/api/equipment'
import { canEditOrder } from '@/utils/orderEditPolicy'
const props = defineProps({ modelValue: Boolean, editId: [String, Number], platformList: { type: Array, default: () => [] }, depositPlatformList: { type: Array, default: () => [] }, logisticsList: { type: Array, default: () => [] } })
const emit = defineEmits(['update:modelValue', 'saved'])
const loading = ref(false), saving = ref(false), ready = ref(false), stale = ref(false), error = ref(''), record = ref({}), equipment = ref([])
const form = reactive({})
const statuses = [{value:'PENDING',label:'待确认'},{value:'CONFIRMED',label:'已确认'},{value:'SHIPPED',label:'已发货'},{value:'DELIVERED',label:'已送达'},{value:'RETURNING',label:'退货中'},{value:'SENT',label:'已发货（历史）'},{value:'COMPLETED',label:'已完成'},{value:'CANCELLED',label:'已取消'}]
const groups = [
  {title:'客户信息',fields:[{key:'customerName',label:'客户姓名'},{key:'customerMobile',label:'客户电话'},{key:'customerIdCard',label:'身份证号'},{key:'userNickname',label:'用户昵称'},{key:'customerAddress',label:'收货地址',wide:true}]},
  {title:'金额与费率（费率使用小数，例如 0.016）',fields:[{key:'totalRentalFee',label:'租赁金额',type:'money',required:true},{key:'accessoryFee',label:'配件费',type:'money'},{key:'sendCost',label:'寄件成本',type:'money'},{key:'depositAmount',label:'押金金额',type:'money'},{key:'platformFeeRate',label:'平台费率',type:'rate'},{key:'depositFeeRate',label:'免押费率',type:'rate'},{key:'promoterName',label:'推广员名称（记录）'},{key:'promoterMarkupRate',label:'推广加价率',type:'rate'},{key:'promoterCommissionRate',label:'推广佣金率',type:'rate'}]},
  {title:'物流与免押记录（不执行第三方操作）',fields:[{key:'trackingNoSend',label:'发货运单号'},{key:'trackingNoReturn',label:'退货运单号'},{key:'sendTime',label:'发货时间',type:'datetime'},{key:'returnTime',label:'退货时间',type:'datetime'},{key:'sendEstimateDays',label:'发货时效（天）',type:'days'},{key:'returnEstimateDays',label:'退货时效（天）',type:'days'},{key:'depositType',label:'免押类型',options:[{value:'CASH',label:'现金'},{value:'NIUNIU',label:'免押'},{value:'FREE',label:'免费免押'},{value:'ID_CARD',label:'身份证免押'}]},{key:'depositStatus',label:'押金状态',options:[{value:'PENDING',label:'待生效'},{value:'PAID',label:'已生效'},{value:'RETURNED',label:'已退押'},{value:'DEDUCTED',label:'已扣款'}]},{key:'niuniuDepositNo',label:'免押号（记录，不关联）'}]},
  {title:'来源展示与凭证',fields:[{key:'sourceShopName',label:'来源店铺'},{key:'xianyuBuyerNick',label:'闲鱼昵称'},{key:'coverImageUrl',label:'订单封面 URL',wide:true},{key:'sendVoucher',label:'发货凭证（URL JSON 数组）',wide:true},{key:'receiveVoucher',label:'收货凭证（URL JSON 数组）',wide:true},{key:'extraFiles',label:'额外文件（URL JSON 数组）',wide:true},{key:'remark',label:'备注',wide:true}]}
]
const keys = ['orderNo','status','equipmentId','startDate','endDate','pickupMethod','platformId','platformMerchantId','depositPlatformId','depositPlatformMerchantId','logisticsCompanyId',...groups.flatMap(g=>g.fields.map(f=>f.key))]
const idKeys = keys.filter(k=>k.endsWith('Id'))
const platformMerchants = computed(()=>props.platformList.find(p=>String(p.id)===String(form.platformId))?.merchants || [])
const depositMerchants = computed(()=>props.depositPlatformList.find(p=>String(p.id)===String(form.depositPlatformId))?.merchants || [])
const missingDevice = computed(()=>form.equipmentId && !equipment.value.some(e=>String(e.id)===String(form.equipmentId)))
let epoch = 0
async function load() {
  const version = ++epoch; loading.value = true; ready.value = false; stale.value = false; error.value = ''
  try {
    const res = await getOrder(props.editId)
    if (version !== epoch || !props.modelValue) return
    if (res.data?.syncReadOnly !== true || !canEditOrder(res.data) || !res.data.recordVersion) throw new Error('当前记录未开放本地编辑，请刷新订单列表')
    record.value = res.data
    const archives = []; let page = 1, total = Infinity
    while (archives.length < total) {
      const r = await getEquipmentPage({current:page,size:200})
      if (version !== epoch || !props.modelValue) return
      const rows = r.data?.records || []; archives.push(...rows); total = Number(r.data?.total || 0)
      if (!rows.length) break; page++
    }
    equipment.value = archives
    for (const key of keys) form[key] = record.value[key] ?? null
    for (const key of idKeys) if (form[key] != null) form[key] = String(form[key])
    ready.value = true
  } catch(e) { if (version === epoch) error.value = e.message || '记录加载失败' }
  finally { if (version === epoch) loading.value = false }
}
async function save() {
  if (!ready.value || stale.value || saving.value) return
  if (!form.orderNo?.trim() || !form.startDate || !form.endDate || form.endDate < form.startDate || form.totalRentalFee == null || form.totalRentalFee === '') { error.value = '请补齐订单号、有效租期及租赁金额'; return }
  // Diff against the fetched version; do not resend stale optional association snapshots.
  const fields = {}
  for (const key of keys) { const value = form[key] === '' ? null : form[key]; if (String(value ?? '') !== String(record.value[key] ?? '')) fields[key] = value }
  if (!Object.keys(fields).length) { emit('update:modelValue', false); return }
  saving.value = true; error.value = ''
  try { await updateSyncedOrder(props.editId,{recordVersion:record.value.recordVersion,fields}); ElMessage.success('旧站记录已保存'); emit('saved'); emit('update:modelValue',false) }
  catch(e) { error.value = e.response?.data?.msg || e.message || '保存失败'; if (e.response?.status === 409 || error.value.includes('记录已变化')) stale.value = true }
  finally { saving.value = false }
}
watch(()=>[props.modelValue,props.editId],([visible])=>{if(visible)load();else {epoch++;ready.value=false}}, {immediate:true})
</script>
<style scoped>
.synced-edit { max-height: min(65vh, 720px); overflow-y: auto; padding-right: 8px; }
.synced-edit__note,.synced-edit__hint { color: var(--workbench-text-muted); font-size: 12px; line-height: 1.6; }
.synced-edit__section { padding: 12px 0; border-bottom: 1px solid var(--workbench-divider); }
.synced-edit__section h3 { font-size: 14px; margin: 0 0 14px; }
.synced-edit__grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 18px; }
.synced-edit__wide { grid-column: 1 / -1; }
.synced-edit :deep(.el-select),.synced-edit :deep(.el-date-editor),.synced-edit :deep(.el-input-number) { width: 100%; }
.synced-edit__error { margin-top: 12px; }
@media(max-width:640px) { .synced-edit__grid { grid-template-columns: minmax(0,1fr); } .synced-edit { max-height: 62vh; padding-right: 2px; } }
</style>
