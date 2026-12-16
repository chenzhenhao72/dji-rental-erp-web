<template>
  <el-dialog :model-value="modelValue" title="确认转入租赁订单" width="960px" class="workbench-sheet workbench-sheet--wide source-order-import-dialog" :close-on-click-modal="false" @close="$emit('update:modelValue', false)">
    <p class="dialog-tip">每张卡片独立保存选择。归属店铺、租期和设备为必填项；只有点“确认转入”才会创建待确认订单。</p>
    <div v-if="groups.length > 1" class="bulk-bar">
      <el-select v-model="bulk.platformMerchantId" clearable placeholder="批量套用归属店铺"><el-option v-for="m in platformOptions" :key="m.id" :label="m.label" :value="m.id" /></el-select>
      <el-button :disabled="!bulk.platformMerchantId" @click="applyBulk('platformMerchantId')">套用归属店铺</el-button>
      <el-select v-model="bulk.depositPlatformMerchantId" clearable placeholder="批量套用免押商户"><el-option v-for="m in depositOptions" :key="m.id" :label="m.label" :value="m.id" /></el-select>
      <el-button :disabled="!bulk.depositPlatformMerchantId" @click="applyBulk('depositPlatformMerchantId')">套用免押商户</el-button>
    </div>
    <el-collapse v-model="opened" class="source-groups">
      <el-collapse-item v-for="group in groups" :key="group.orderNo" :name="group.orderNo" :disabled="!group.importable">
        <template #title><strong>{{ group.orderNo }}</strong><el-tag v-if="group.existingRentalOrderId" type="info">关联已有订单</el-tag><el-tag v-else-if="group.importable" type="success">待转入</el-tag><el-tag v-else type="danger">需处理</el-tag></template>
        <el-alert v-if="!group.importable" :title="group.blockedReason" type="error" :closable="false" show-icon />
        <template v-else>
          <el-checkbox v-if="group.xianguanjiaSnapshot" v-model="formFor(group).linkXianguanjia" :disabled="primarySourceType === 'XIANGUANJIA'" class="xgj-link-check">同时关联闲管家来源并启用同步发货</el-checkbox>
          <div class="source-field-list"><div v-for="(field,key) in group.fields" :key="key" class="source-field" :class="{ conflict: field.conflict }"><span class="source-field-label">{{ field.label }}</span><el-radio-group v-if="field.conflict" v-model="formFor(group).fieldSelections[key]" class="source-choice"><el-radio-button value="SELLER">卖家：{{ formatValue(field.seller) }}</el-radio-button><el-radio-button value="XIANGUANJIA">闲管家：{{ formatValue(field.xianguanjia) }}</el-radio-button></el-radio-group><span v-else>{{ formatValue(selectedValue(field, formFor(group).fieldSelections[key])) }}</span></div></div>
          <div v-if="group.sellerAmount" class="seller-amount-breakdown">
            <span>实付：{{ money(group.sellerAmount.paidAmount) }}</span><span>租金：{{ money(group.sellerAmount.rentalAmount) }}</span><span>运费：{{ money(group.sellerAmount.shippingFee) }}</span>
            <small v-if="group.sellerAmount.status === 'UNRESOLVED'">金额待核对：{{ group.sellerAmount.message || '闲鱼未返回可验证运费' }}</small>
          </div>
          <el-alert v-if="group.sellerAmountRequiresManual" class="amount-review-alert" type="warning" :closable="false" show-icon title="闲鱼未返回可验证运费；若使用卖家金额，请确认租金。实付总额不会自动写入租金。" />
          <div class="import-grid">
            <el-form-item label="归属店铺" required><el-select v-model="formFor(group).platformMerchantId" filterable placeholder="请选择归属店铺"><el-option v-for="m in platformOptions" :key="m.id" :label="m.label" :value="m.id" /></el-select></el-form-item>
            <el-form-item label="免押商户" required><el-select v-model="formFor(group).depositPlatformMerchantId" filterable placeholder="请选择免押商户" @change="onDepositChange(group)"><el-option v-for="m in depositOptions" :key="m.id" :label="m.label" :value="m.id" /></el-select></el-form-item>
            <el-form-item label="租期" class="span-2" required><el-date-picker v-model="formFor(group).period" type="daterange" value-format="YYYY-MM-DD" range-separator="至" start-placeholder="开始日" end-placeholder="结束日" @change="onPeriodChange(group)" /></el-form-item>
            <el-form-item label="履约方式" class="span-2 pickup-method-field"><el-radio-group v-model="formFor(group).pickupMethod" @change="onPickupMethodChange(group)"><el-radio value="EXPRESS">邮寄</el-radio><el-radio value="SELF">自提</el-radio></el-radio-group></el-form-item>
            <el-form-item label="寄件/归还预留"><el-input-number v-model="formFor(group).sendEstimateDays" :min="0" :max="30" @change="onTimingChange(group)" /><span class="slash">/</span><el-input-number v-model="formFor(group).returnEstimateDays" :min="0" :max="30" @change="onTimingChange(group)" /></el-form-item>
            <el-form-item label="设备" required><EquipmentCategoryPicker :model-value="formFor(group).equipmentId" :category-id="formFor(group).equipmentCategoryId" :equipment="availableEquipment(group)" :availability-checked="true" :loading="formFor(group).equipmentLoading || formFor(group).recommendationLoading" :disabled="!formFor(group).period?.[0]" :string-value="false" :recommendation-candidates="formFor(group).recommendationData.candidates" :recommendation-unavailable="formFor(group).recommendationData.unavailable" :recommendation-loading="formFor(group).recommendationLoading" :recommendation-message="formFor(group).recommendationData.message" :start-date="formFor(group).period?.[0]" :end-date="formFor(group).period?.[1]" @update:category-id="value => onEquipmentCategoryChange(group, value)" @update:model-value="value => onEquipmentChange(group, value)" @adopt-recommendation="value => adoptEquipmentRecommendation(group, value)" /></el-form-item>
            <el-form-item v-if="group.sellerAmountRequiresManual" label="确认卖家租金" :required="manualRentRequired(group)" class="manual-rental-field"><el-input-number v-model="formFor(group).manualRentalFee" :min="0" :precision="2" :step="1" controls-position="right" placeholder="仅在选择卖家金额时必填，不含客户运费" /></el-form-item>
            <el-form-item v-if="isNiuniuMerchant(formFor(group).depositPlatformMerchantId)" label="牛牛订单（可选）" class="niuniu-order-field"><el-select v-model="formFor(group).niuniuSnapshotId" clearable filterable remote reserve-keyword :remote-method="query => searchNiuniuOptions(group, query)" :loading="formFor(group).niuniuLoading" placeholder="输入免押号 / 姓名 / 手机号 / 备注" popper-class="niuniu-source-order-picker" @change="onNiuniuSelected(group)"><el-option v-for="n in formFor(group).niuniuOptions" :key="n.id" :value="n.id" :label="niuniuOptionLabel(n)"><div class="niuniu-source-option"><div class="niuniu-source-option-head"><strong>{{ n.externalOrderNo || '-' }}</strong><span>{{ n.customerName || n.receiverName || '未实名' }} · {{ n.customerMobileMasked || '-' }}</span></div><div class="niuniu-source-option-rent">免押开始：{{ niuniuDate(n.guaranteeStartTime) }} · 租期：{{ niuniuRentPeriod(n) }}</div><div class="niuniu-source-option-meta"><span>金额：{{ niuniuRentMoney(n.totalRentPrice) }}</span><span>设备：{{ niuniuDeviceRemark(n) }}</span></div></div></el-option></el-select><small>{{ formFor(group).niuniuHint }}</small></el-form-item>
            <el-form-item label="客户姓名" class="customer-name-field"><el-input v-model="formFor(group).customerName" @blur="onDepositChange(group)" /></el-form-item>
            <el-form-item label="手机号" class="customer-mobile-field"><el-input v-model="formFor(group).customerMobile" @blur="onDepositChange(group)" /></el-form-item>
            <el-form-item label="身份证" class="customer-id-card-field" :class="{ 'span-2': !isNiuniuMerchant(formFor(group).depositPlatformMerchantId) }"><el-input v-model="formFor(group).customerIdCard" /></el-form-item>
            <el-form-item label="收货地址" class="span-2 customer-address-field"><el-input v-model="formFor(group).customerAddress" type="textarea" :rows="2" /></el-form-item>
          </div>
        </template>
      </el-collapse-item>
    </el-collapse>
    <template #footer><el-button @click="$emit('update:modelValue', false)">取消</el-button><el-button type="primary" :loading="loading" :disabled="!canConfirm" @click="emitConfirm">确认转入</el-button></template>
  </el-dialog>
</template>
<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { getPlatformTree } from '@/api/platform'
import { getDepositPlatformTree } from '@/api/depositPlatform'
import { getEquipmentAvailability, getEquipmentRecommendation } from '@/api/equipment'
import { buildEquipmentRecommendationSelection, buildTemporaryOccupancies, recommendationConfirmationText, recommendationNeedsDirectShip, retainCurrentRecommendationSelection } from '@/utils/equipmentRecommendation'
import EquipmentCategoryPicker from '@/components/EquipmentCategoryPicker.vue'
import { getSourceOrderImportNiuniuOptions } from '@/api/sourceOrderImport'
const props = defineProps({ modelValue:Boolean, preview:{type:Object,default:()=>({})}, primarySourceType:{type:String,default:'SELLER'}, loading:Boolean })
const emit = defineEmits(['update:modelValue','confirm'])
const forms=reactive({}); const opened=ref([]); const platformOptions=ref([]); const depositOptions=ref([]); const bulk=reactive({platformMerchantId:null,depositPlatformMerchantId:null}); const groups=computed(()=>Array.isArray(props.preview?.groups)?props.preview.groups:[])
const unwrap=(r)=>r?.data ?? r; const flatten=(rows)=> (rows||[]).flatMap(platform => (platform.merchants || []).map(merchant => ({ id: merchant.id, label: `${platform.name || ''} / ${merchant.name || ''}`, platformCode: platform.code || '' })))
const loadChoices=async()=>{ try { const [p,d]=await Promise.all([getPlatformTree(),getDepositPlatformTree()]); platformOptions.value=flatten(unwrap(p)); depositOptions.value=flatten(unwrap(d)); } catch(e) { ElMessage.error(e?.message||'加载商户选项失败') } }
const key=g=>String(g.orderNo); const formFor=g=>forms[key(g)]
const sourceDraft=g=>g.customerDraft||{}
const makeForm=g=>({orderNo:g.orderNo,sellerSnapshotId:g.sellerSnapshot?.id,xianguanjiaSnapshotId:g.xianguanjiaSnapshot?.id,previewVersion:g.previewVersion,primarySourceType:props.primarySourceType,linkXianguanjia:true,manualRentalFee:null,fieldSelections:Object.fromEntries(Object.entries(g.fields||{}).filter(([,v])=>v.recommendedSource).map(([k,v])=>[k,v.recommendedSource])),platformMerchantId:g.defaultPlatformMerchantId||null,depositPlatformMerchantId:g.defaultDepositPlatformMerchantId||null,niuniuSnapshotId:null,equipmentCategoryId:null,equipmentId:null,equipmentRecommendation:null,recommendationData:{candidates:[],unavailable:[],bestEquipmentId:null,message:''},recommendationLoading:false,recommendationRequestVersion:0,period:[g.defaultStartDate||'',g.defaultEndDate||''],pickupMethod:'EXPRESS',sendEstimateDays:2,returnEstimateDays:2,customerName:sourceDraft(g).name||'',customerMobile:sourceDraft(g).mobile||'',customerIdCard:sourceDraft(g).idCard||'',customerAddress:sourceDraft(g).address||'',niuniuOptions:[],niuniuHint:g.depositDefaultHint||'',niuniuLoading:false,niuniuRequestVersion:0,niuniuSearchTimer:null,equipmentLoading:false,equipment:[],requestVersion:0})
watch(groups, async items=>{ Object.keys(forms).forEach(k=>delete forms[k]); items.forEach(g=>forms[key(g)]=makeForm(g)); opened.value=items.map(g=>g.orderNo); if(items.length) await loadChoices(); for(const g of items) if(forms[key(g)].depositPlatformMerchantId) onDepositChange(g) ; for(const g of items) if(forms[key(g)].period?.[0]) onPeriodChange(g) },{immediate:true})
const formatValue=v=>v==null||v===''?'未提供':String(v); const money=v=>v==null||v===''?'待核对':`¥${Number(v).toFixed(2)}`; const selectedValue=(f,s)=>s==='XIANGUANJIA'?f.xianguanjia:f.seller
const applyBulk=field=>groups.value.forEach(g=>{ if(g.importable){ forms[key(g)][field]=bulk[field]; if(field==='depositPlatformMerchantId') onDepositChange(g) } })
const recommendationCards=()=>groups.value.map(g=>({key:key(g),...formFor(g)}))
const emptyRecommendation=()=>({candidates:[],unavailable:[],bestEquipmentId:null,message:''})
const clearEquipmentRecommendation=(f,clearSelection=true)=>{f.recommendationRequestVersion++;f.recommendationLoading=false;if(clearSelection)f.equipmentRecommendation=null;f.recommendationData=emptyRecommendation()}
const loadEquipmentRecommendation=async g=>{const f=formFor(g);const retained=f.equipmentRecommendation;const seq=++f.recommendationRequestVersion;const [startDate,endDate]=f.period||[];if(!f.equipmentCategoryId||!startDate||!endDate){f.equipmentRecommendation=null;f.recommendationData=emptyRecommendation();f.recommendationLoading=false;return}f.recommendationLoading=true;try{const res=await getEquipmentRecommendation({categoryId:f.equipmentCategoryId,startDate,endDate,sendEstimateDays:Number(f.sendEstimateDays??1),returnEstimateDays:Number(f.returnEstimateDays??1),temporaryOccupancies:buildTemporaryOccupancies(recommendationCards(),key(g))});if(seq!==f.recommendationRequestVersion)return;const data=unwrap(res)||emptyRecommendation();f.recommendationData=data;f.equipmentRecommendation=retainCurrentRecommendationSelection(retained,data.candidates)}catch(e){if(seq===f.recommendationRequestVersion){f.equipmentRecommendation=null;f.recommendationData={...emptyRecommendation(),message:e?.message||'设备推荐计算失败'}}}finally{if(seq===f.recommendationRequestVersion)f.recommendationLoading=false}}
const refreshOtherRecommendations=current=>groups.value.forEach(g=>{if(key(g)!==key(current)&&formFor(g)?.equipmentCategoryId)loadEquipmentRecommendation(g)})
const onPeriodChange=async g=>{ const f=formFor(g); const seq=++f.requestVersion; const [start,end]=f.period||[]; clearEquipmentRecommendation(f); if(!start||!end){f.equipment=[];f.equipmentId=null;return} f.equipmentLoading=true; try{const res=await getEquipmentAvailability({startDate:start,endDate:end}); if(seq!==f.requestVersion)return; f.equipment=unwrap(res)||[]; if(f.equipmentId&&!f.equipment.find(e=>String(e.id)===String(f.equipmentId)&&e.available)){f.equipmentId=null;ElMessage.warning('原选设备在新租期不可用，请重新选择')} await loadEquipmentRecommendation(g) }finally{if(seq===f.requestVersion)f.equipmentLoading=false} refreshOtherRecommendations(g); onDepositChange(g) }
const availableEquipment=g=>formFor(g)?.equipment||[]
const onEquipmentCategoryChange=(g,value)=>{const f=formFor(g);f.equipmentCategoryId=value;clearEquipmentRecommendation(f);loadEquipmentRecommendation(g)}
const chooseEquipmentRecommendation=async(g,candidate)=>{if(!candidate)return;if(recommendationNeedsDirectShip(candidate)){try{await ElMessageBox.confirm(recommendationConfirmationText(candidate),'确认直发交接计划',{type:'warning',confirmButtonText:'确认采用并保存计划',cancelButtonText:'取消'})}catch{return}}const f=formFor(g);f.equipmentId=candidate.equipmentId;f.equipmentRecommendation=buildEquipmentRecommendationSelection(candidate);refreshOtherRecommendations(g)}
const onEquipmentChange=async(g,value)=>{const f=formFor(g);const candidate=(f.recommendationData.candidates||[]).find(item=>String(item.equipmentId)===String(value));if(candidate)return chooseEquipmentRecommendation(g,candidate);f.equipmentId=value;f.equipmentRecommendation=null;refreshOtherRecommendations(g)}
const adoptEquipmentRecommendation=(g,candidate)=>chooseEquipmentRecommendation(g,candidate)
const onTimingChange=g=>{const f=formFor(g);clearEquipmentRecommendation(f);loadEquipmentRecommendation(g);refreshOtherRecommendations(g)}
const onPickupMethodChange=g=>{const f=formFor(g);const days=f.pickupMethod==='SELF'?1:2;f.sendEstimateDays=days;f.returnEstimateDays=days;onTimingChange(g)}
const isNiuniuMerchant=id=>depositOptions.value.some(m=>String(m.id)===String(id)&&m.platformCode==='NIUNIU')
const niuniuDate=value=>value?String(value).slice(0,10):'-'
const niuniuRentPeriod=n=>`${niuniuDate(n?.rentStartTime)}～${niuniuDate(n?.rentEndTime)}`
const niuniuRentMoney=value=>{const amount=Number(value);return value==null||value===''||!Number.isFinite(amount)?'-':`¥${amount.toFixed(2)}`}
const niuniuDeviceRemark=n=>n?.deviceRemark||n?.orderTitle||'-'
const niuniuOptionLabel=n=>`${n.externalOrderNo||'-'} ｜ ${n.customerName||n.receiverName||'未实名'} ｜ ${n.customerMobileMasked||'-'} ｜ 租期：${niuniuRentPeriod(n)} ｜ 备注：${niuniuDeviceRemark(n)}`
const loadNiuniuOptions=async(g,keyword='',autoSelect=true,requestVersion)=>{const f=formFor(g);const seq=requestVersion??++f.niuniuRequestVersion;if(!f.depositPlatformMerchantId)return;if(!isNiuniuMerchant(f.depositPlatformMerchantId)){if(seq===f.niuniuRequestVersion)f.niuniuHint='所选免押商户不使用牛牛订单，可直接确认转入';return}f.niuniuLoading=true;try{const [startDate,endDate]=f.period||[];const res=await getSourceOrderImportNiuniuOptions({depositPlatformMerchantId:f.depositPlatformMerchantId,customerName:f.customerName,customerMobile:f.customerMobile,startDate,endDate,keyword:keyword||undefined});if(seq!==f.niuniuRequestVersion)return;const data=unwrap(res)||{};const selected=f.niuniuOptions.find(n=>n.id===f.niuniuSnapshotId);const candidates=data.candidates||[];f.niuniuOptions=selected&&!candidates.some(n=>n.id===selected.id)?[selected,...candidates]:candidates;f.niuniuHint=autoSelect?(data.matchHint||''):(f.niuniuOptions.length?`找到 ${f.niuniuOptions.length} 条可选牛牛订单`:'未找到可关联的牛牛订单');if(autoSelect){f.niuniuSnapshotId=data.autoSelectedId||null;if(f.niuniuSnapshotId)onNiuniuSelected(g)}}catch(e){if(seq===f.niuniuRequestVersion)f.niuniuHint=e?.message||'牛牛候选加载失败'}finally{if(seq===f.niuniuRequestVersion)f.niuniuLoading=false}}
const searchNiuniuOptions=(g,query='')=>{const f=formFor(g);if(f.niuniuSearchTimer)clearTimeout(f.niuniuSearchTimer);const seq=++f.niuniuRequestVersion;const keyword=String(query||'').trim();f.niuniuLoading=true;f.niuniuSearchTimer=setTimeout(()=>{f.niuniuSearchTimer=null;loadNiuniuOptions(g,keyword,false,seq)},300)}
const onDepositChange=async g=>{const f=formFor(g);if(f.niuniuSearchTimer)clearTimeout(f.niuniuSearchTimer);f.niuniuSearchTimer=null;f.niuniuSnapshotId=null;f.niuniuOptions=[];const seq=++f.niuniuRequestVersion;if(!f.depositPlatformMerchantId)return;if(!isNiuniuMerchant(f.depositPlatformMerchantId)){f.niuniuHint='所选免押商户不使用牛牛订单，可直接确认转入';return}return loadNiuniuOptions(g,'',true,seq)}
const blank = value => {
  const normalized = String(value ?? '').trim()
  return !normalized || /\*|^0{6,}|闲鱼买家/.test(normalized)
}
const onNiuniuSelected = g => {
  const f = formFor(g)
  const n = f.niuniuOptions.find(x => x.id === f.niuniuSnapshotId)
  if (!n) return
  if (blank(f.customerName)) f.customerName = n.receiverName || n.customerName || ''
  if (blank(f.customerMobile)) f.customerMobile = n.receiverMobile || n.customerMobile || ''
  if (blank(f.customerIdCard)) f.customerIdCard = n.customerIdCard || ''
  if (blank(f.customerAddress)) f.customerAddress = n.receiverAddress || ''
}
const manualRentRequired=g=>!!g.sellerAmountRequiresManual && (formFor(g)?.fieldSelections?.amount || g.fields?.amount?.recommendedSource || 'SELLER') === 'SELLER'
const canConfirm=computed(()=>groups.value.length>0&&groups.value.every(g=>{if(!g.importable)return false;if(g.existingRentalOrderId)return true;const f=formFor(g);const rentReady=!manualRentRequired(g) || (f?.manualRentalFee != null && Number(f.manualRentalFee) >= 0);return f?.platformMerchantId&&f?.equipmentId&&f?.period?.[0]&&f?.period?.[1]&&rentReady}))
const emitConfirm=()=>emit('confirm',groups.value.map(g=>{
  const f=formFor(g)
  const { equipmentCategoryId, ...payload } = f
  ;['recommendationData','recommendationLoading','recommendationRequestVersion','niuniuOptions','niuniuHint',
    'niuniuLoading','niuniuRequestVersion','niuniuSearchTimer','equipmentLoading','equipment','requestVersion']
    .forEach(field => delete payload[field])
  return {...payload,fieldSelections:{...f.fieldSelections},manualStartDate:f.period?.[0],manualEndDate:f.period?.[1]}
}))
</script>
<style scoped>
.dialog-tip{margin:0 0 12px;color:var(--el-text-color-secondary)}.bulk-bar{display:flex;gap:8px;flex-wrap:wrap;padding:10px;background:var(--el-fill-color-light);border-radius:10px;margin-bottom:12px}.bulk-bar .el-select{width:210px}.source-groups :deep(.el-collapse-item__header){gap:8px}.source-groups strong{margin-right:8px}.source-field-list{display:grid;gap:7px;margin-bottom:12px}.seller-amount-breakdown{display:flex;gap:14px;flex-wrap:wrap;padding:8px 10px;margin:-4px 0 10px;background:var(--el-fill-color-light);border-radius:8px;font-size:13px}.seller-amount-breakdown small{flex-basis:100%;color:var(--el-color-warning)}.amount-review-alert{margin:-2px 0 12px}.source-field{display:grid;grid-template-columns:82px minmax(0,1fr);gap:8px;align-items:center}.source-field-label{color:var(--el-text-color-secondary);font-size:13px}.source-field.conflict{padding:8px;border-radius:8px;background:var(--el-color-warning-light-9)}.import-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 16px}.import-grid .el-form-item{margin-bottom:12px}.import-grid .customer-name-field{align-self:start}.span-2{grid-column:span 2}.span-2 :deep(.el-select),.span-2 :deep(.el-date-editor){width:100%}.slash{margin:0 6px;color:var(--el-text-color-secondary)}.niuniu-option{display:grid;gap:2px;padding:4px 0}.niuniu-option span,.niuniu-option small{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}small{display:block;color:var(--el-text-color-secondary);line-height:1.4;margin-top:3px}.xgj-link-check{margin-bottom:12px}@media(max-width:640px){.source-order-import-dialog :deep(.el-dialog){width:calc(100vw - 20px)!important;margin-top:3vh}.bulk-bar{display:grid}.bulk-bar .el-select{width:100%}.import-grid{grid-template-columns:1fr}.span-2{grid-column:span 1}.source-field{grid-template-columns:1fr}.source-choice{display:flex;flex-wrap:wrap}.source-choice :deep(.el-radio-button__inner){white-space:normal;line-height:1.3}.source-groups{max-height:68vh;overflow:auto}}
</style>

<style>
.niuniu-source-order-picker { min-width: min(680px, calc(100vw - 28px)) !important; max-width: calc(100vw - 28px); }
.niuniu-source-order-picker .el-select-dropdown__item { height: auto; min-height: 76px; padding: 8px 12px; line-height: 1.35; white-space: normal; }
.niuniu-source-order-picker .niuniu-source-option { display: grid; gap: 4px; min-width: 0; color: var(--el-text-color-primary); }
.niuniu-source-order-picker .niuniu-source-option-head { display: flex; gap: 12px; align-items: baseline; min-width: 0; }
.niuniu-source-order-picker .niuniu-source-option-head strong { flex: 0 0 auto; font-size: 13px; }
.niuniu-source-order-picker .niuniu-source-option-head span, .niuniu-source-order-picker .niuniu-source-option-rent, .niuniu-source-order-picker .niuniu-source-option-meta span:last-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.niuniu-source-order-picker .niuniu-source-option-head span { min-width: 0; font-size: 13px; font-weight: 600; }
.niuniu-source-order-picker .niuniu-source-option-rent, .niuniu-source-order-picker .niuniu-source-option-meta { color: var(--el-text-color-regular); font-size: 12px; }
.niuniu-source-order-picker .niuniu-source-option-meta { display: flex; gap: 16px; min-width: 0; }
.niuniu-source-order-picker .niuniu-source-option-meta span:last-child { min-width: 0; }
@media (max-width: 640px) { .niuniu-source-order-picker { min-width: calc(100vw - 28px) !important; } .niuniu-source-order-picker .el-select-dropdown__item { min-height: 88px; } .niuniu-source-order-picker .niuniu-source-option-head { gap: 8px; } .niuniu-source-order-picker .niuniu-source-option-meta { gap: 8px; } }
</style>
