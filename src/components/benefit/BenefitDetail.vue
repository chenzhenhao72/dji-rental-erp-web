<template>
  <el-drawer v-model="visible" title="随心换权益 · 关联与核验" size="min(560px, 100vw)" append-to-body destroy-on-close :close-on-click-modal="!saving" :before-close="beforeClose">
    <el-skeleton v-if="loading" :rows="6" animated />
    <el-alert v-else-if="error" :title="error" type="error" :closable="false" />
    <template v-else-if="record">
      <el-descriptions :column="1" border>
        <el-descriptions-item label="权益订单号">{{ record.sourceOrderNo }}</el-descriptions-item>
        <el-descriptions-item label="原权益金额">¥{{ money(record.amount) }}</el-descriptions-item>
        <el-descriptions-item label="原平台手续费">{{ record.platformFee == null ? '未确认，请补齐来源店铺费率' : `¥${money(record.platformFee)}` }}</el-descriptions-item>
        <el-descriptions-item label="累计已核验退款">¥{{ money(record.refundAmount) }}</el-descriptions-item>
        <el-descriptions-item label="累计手续费退回">¥{{ money(record.feeRefundAmount) }}</el-descriptions-item>
        <el-descriptions-item label="核验状态">{{ reviewLabel(record.reviewStatus) }}</el-descriptions-item>
        <el-descriptions-item label="核验原因">{{ record.reviewReason || '—' }}</el-descriptions-item>
        <el-descriptions-item label="关联租赁订单">{{ record.rentalOrderId ? rentalOrderNo || '已关联' : '未关联（保留历史）' }}</el-descriptions-item>
        <el-descriptions-item label="上次核验依据">{{ record.reconciliationNote || '—' }}</el-descriptions-item>
        <el-descriptions-item label="上次核验时间">{{ record.reviewedAt || '—' }}</el-descriptions-item>
      </el-descriptions>
      <el-alert class="benefit-detail-note" title="退款或关闭仅提示核验，不自动扣收入。以下填写累计已核实金额，不是本次增量；不会触发平台退款。" type="info" :closable="false" />
      <el-form v-if="canReconcile" label-position="top" :disabled="saving" @submit.prevent>
        <el-form-item label="累计退款金额（元）"><el-input-number v-model="form.refundAmount" :min="0" :max="Number(record.amount)" :precision="3" /></el-form-item>
        <el-form-item label="累计手续费退回（元）"><el-input-number v-model="form.feeRefundAmount" :min="0" :max="Number(record.platformFee || 0)" :precision="3" /></el-form-item>
        <el-form-item label="核验依据（必填）"><el-input v-model="form.note" type="textarea" :rows="3" maxlength="500" placeholder="例如退款凭据与实际退款金额；无需填写客户电话或地址" /></el-form-item>
        <el-button type="primary" :loading="saving" @click="save">确认核验并重算收益</el-button>
      </el-form>
    </template>
  </el-drawer>
</template>
<script setup>
import { ref, reactive, computed, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { benefitDetail, reconcileBenefit } from '@/api/benefit'
const props = defineProps({ modelValue:Boolean, id:[String,Number] })
const emit = defineEmits(['update:modelValue','changed'])
const visible=computed({ get:()=>props.modelValue, set:v=>{if(!saving.value)emit('update:modelValue',v)} })
const record=ref(null), loading=ref(false), saving=ref(false), error=ref(''), canReconcile=ref(false), rentalOrderNo=ref('')
const form=reactive({ refundAmount:0,feeRefundAmount:0,note:'' })
let version=0
const money=n=>Number(n||0).toFixed(3)
const reviewLabel=s=>({CLEAR:'已关联／正常',PENDING:'待人工核验',CONFIRMED:'已人工核验'}[s]||s||'待关联')
const load=async()=>{const seq=++version;loading.value=true;error.value='';try{const res=await benefitDetail(props.id);if(seq!==version)return;record.value=res.data.record;canReconcile.value=res.data.canReconcile;rentalOrderNo.value=res.data.rentalOrderNo;Object.assign(form,{refundAmount:Number(record.value.refundAmount||0),feeRefundAmount:Number(record.value.feeRefundAmount||0),note:''})}catch(e){if(seq===version)error.value=e?.message||'权益记录加载失败'}finally{if(seq===version)loading.value=false}}
watch(()=>[props.modelValue,props.id],([open,id])=>{if(open&&id)load();else ++version},{immediate:true})
const beforeClose=done=>{if(!saving.value)done()}
const save=async()=>{
 if(saving.value)return
 if(!form.note.trim()){ElMessage.warning('请填写核验依据');return}
 try{await ElMessageBox.confirm('按填写的累计金额更新权益收益并记录审计，确认凭据已核实？','确认退款核验',{type:'warning'})}catch{return}
 saving.value=true
 try{await reconcileBenefit(props.id,{...form,expectedVersion:record.value.version});ElMessage.success('核验已保存');emit('changed');window.dispatchEvent(new Event('rental-benefit-changed'));await load()}catch{await load()}finally{saving.value=false}
}
</script>
<style scoped>.benefit-detail-note{margin:16px 0}.el-descriptions{overflow-wrap:anywhere}.el-input-number{width:100%;max-width:260px}.el-button{min-height:44px}</style>
