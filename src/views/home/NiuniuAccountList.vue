<template>
  <PageFrame class="core-operation-page niuniu-account-page">
    <PageHeader title="牛牛账号管理" description="每个账号绑定一个牛牛免押商户；启用账号独立同步、登录与故障隔离。" mobile-compact>
      <template #actions><ActionGroup><el-button type="primary" v-permission="'niuniu:update'" @click="open()"><el-icon><Plus /></el-icon>新增账号</el-button></ActionGroup></template>
    </PageHeader>
    <DataSurface title="牛牛账号台账" body-mode="inset">
      <el-table :data="accounts" v-loading="loading" row-key="id" class="niuniu-account-table">
        <el-table-column label="绑定免押商户" min-width="210"><template #default="{row}"><strong>{{ row.depositPlatformMerchantName }}</strong><small>{{ row.depositPlatformName }}</small></template></el-table-column>
        <el-table-column prop="username" label="登录账号" min-width="160" />
        <el-table-column label="状态" width="130"><template #default="{row}"><el-tag :type="row.enabled ? 'success':'info'" size="small">{{ row.enabled?'启用':'停用' }}</el-tag><el-tag v-if="row.default" type="primary" size="small">默认</el-tag></template></el-table-column>
        <el-table-column label="最近同步" min-width="250"><template #default="{row}"><div class="niuniu-sync-cell"><span>{{ row.lastSyncTime || '尚未同步' }}</span><small :class="row.lastSyncStatus==='FAILED'?'error':row.lastSyncStatus==='PARTIAL'?'warning':''">{{ syncStatusLabel(row) }}{{ row.lastSyncError ? `：${row.lastSyncError}` : '' }}</small><small :class="syncHealthClass(row.id)">{{ syncHealthText(row.id) }}</small></div></template></el-table-column>
        <el-table-column label="操作" min-width="250" fixed="right" align="left"><template #default="{row}"><div class="niuniu-account-actions"><el-button v-if="canUpdate" link type="primary" @click="open(row)">编辑</el-button><el-button v-if="canUpdate" link :loading="testingAccount === String(row.id)" @click="test(row)">测试连接</el-button><el-button v-if="canSync" v-permission="'niuniu:sync'" link type="primary" :loading="syncing === String(row.id)" :disabled="!row.enabled" @click="sync(row)">同步订单</el-button><el-button v-if="canUpdate && !row.default" link type="danger" @click="remove(row)">删除账号</el-button></div></template></el-table-column>
      </el-table>
    </DataSurface>
    <el-dialog v-model="visible" class="workbench-sheet workbench-sheet--standard" :title="form.id?'编辑牛牛账号':'新增牛牛账号'" width="520px" destroy-on-close>
      <el-form ref="formRef" :model="form" :rules="rules" label-width="105px">
        <el-form-item label="免押商户" prop="depositPlatformMerchantId"><el-select v-model="form.depositPlatformMerchantId" filterable style="width:100%" placeholder="选择牛牛免押商户"><el-option-group v-for="group in groups" :key="group.name" :label="group.name"><el-option v-for="item in group.items" :key="String(item.depositPlatformMerchantId)" :label="item.depositPlatformMerchantName" :value="String(item.depositPlatformMerchantId)" :disabled="item.occupied" /></el-option-group></el-select></el-form-item>
        <el-form-item label="登录账号" prop="username"><el-input v-model.trim="form.username" autocomplete="username" /></el-form-item>
        <el-form-item label="登录密码" prop="password"><el-input v-model="form.password" type="password" show-password autocomplete="new-password" :placeholder="form.id?'留空保持当前密码':'请输入登录密码'" /></el-form-item>
        <el-form-item label="启用账号"><el-switch v-model="form.enabled" /></el-form-item>
        <el-form-item label="默认账号"><el-switch v-model="form.isDefault" :disabled="!form.enabled" /></el-form-item>
      </el-form>
      <template #footer><el-button @click="visible=false">取消</el-button><el-button :loading="testing" @click="test()">测试连接</el-button><el-button type="primary" :loading="saving" @click="save">保存</el-button></template>
    </el-dialog>
  </PageFrame>
</template>
<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus } from '@element-plus/icons-vue'
import { useUserStore } from '@/store/user'
import { createNiuniuAccount, deleteNiuniuAccount, getNiuniuAccounts, getNiuniuMerchantOptions, getNiuniuSyncHealth, syncNiuniuAccount, testNiuniuAccount, updateNiuniuAccount } from '@/api/niuniu'
import PageFrame from '@/components/ui/PageFrame.vue'; import PageHeader from '@/components/ui/PageHeader.vue'; import ActionGroup from '@/components/ui/ActionGroup.vue'; import DataSurface from '@/components/ui/DataSurface.vue'
const accounts=ref([]), syncHealth=ref({}), loading=ref(false), visible=ref(false), saving=ref(false), testing=ref(false), testingAccount=ref(null), syncing=ref(null), formRef=ref(), options=ref([])
const userStore = useUserStore()
const canUpdate = computed(() => userStore.hasPermission('niuniu:update'))
const canSync = computed(() => userStore.hasPermission('niuniu:sync'))
const form=reactive({id:null,depositPlatformMerchantId:null,username:'',password:'',enabled:true,isDefault:false})
const rules={depositPlatformMerchantId:[{required:true,message:'请选择免押商户',trigger:'change'}],username:[{required:true,message:'请输入登录账号',trigger:'blur'}],password:[{validator:(_r,v,c)=>!form.id&&!v?c(new Error('请输入登录密码')):c(),trigger:'blur'}]}
const groups=computed(()=>Object.values(options.value.reduce((all,item)=>{const name=item.depositPlatformName||'牛牛免押';(all[name]||(all[name]={name,items:[]})).items.push(item);return all},{})))
const syncStatusLabel=row=>row.lastSyncStatus==='SUCCESS'?'同步成功':row.lastSyncStatus==='PARTIAL'?'同步部分完成':row.lastSyncStatus==='FAILED'?'同步失败':row.lastSyncStatus||'-'
const healthFor=id=>syncHealth.value[String(id)]
const syncHealthText=id=>{const h=healthFor(id);if(!h)return '自动同步状态读取中';if(!h.globalEnabled)return '自动同步总开关已关闭';if(h.delayed)return `自动同步延迟：应于 ${String(h.nextExpectedTime||'').replace('T',' ').slice(0,16)} 前完成`;if(!h.accountEnabled)return '账号已停用，不参与自动同步';return `自动同步：每 ${h.cadenceMinutes} 分钟；下次 ${String(h.nextExpectedTime||'待首轮执行').replace('T',' ').slice(0,16)}`}
const syncHealthClass=id=>{const h=healthFor(id);return h && (h.delayed || h.status==='FAILED')?'error':''}
const load=async()=>{loading.value=true;try{const [accountRes,healthRes]=await Promise.all([getNiuniuAccounts(),getNiuniuSyncHealth()]);accounts.value=accountRes.data||[];syncHealth.value=Object.fromEntries((healthRes.data||[]).filter(h=>h.accountId!=null).map(h=>[String(h.accountId),h]))}finally{loading.value=false}}
const open=async(row)=>{Object.assign(form,{id:row?.id||null,depositPlatformMerchantId:row?.depositPlatformMerchantId?String(row.depositPlatformMerchantId):null,username:row?.username||'',password:'',enabled:row?.enabled??true,isDefault:!!row?.default});options.value=(await getNiuniuMerchantOptions(form.id||undefined)).data||[];visible.value=true}
// 雪花 ID 可能超过 JavaScript 安全整数；请求中保持字符串，由后端 Long 解析。
const payload=()=>({...form,depositPlatformMerchantId:form.depositPlatformMerchantId == null ? null : String(form.depositPlatformMerchantId)})
const test=async(row)=>{if(row)Object.assign(form,{id:row.id,depositPlatformMerchantId:String(row.depositPlatformMerchantId),username:row.username,password:'',enabled:row.enabled,isDefault:row.default});await formRef.value?.validate?.();if(row)testingAccount.value=String(row.id);else testing.value=true;try{await testNiuniuAccount(payload());ElMessage.success('连接正常')}finally{if(row)testingAccount.value=null;else testing.value=false}}
const save=async()=>{await formRef.value.validate();saving.value=true;try{form.id?await updateNiuniuAccount(form.id,payload()):await createNiuniuAccount(payload());visible.value=false;await load();ElMessage.success('账号已保存')}finally{saving.value=false}}
const sync=async row=>{syncing.value=String(row.id);try{const result=(await syncNiuniuAccount(row.id)).data||{};await load();ElMessage[result.status==='FAILED'?'error':result.status==='PARTIAL'?'warning':'success'](result.status==='PARTIAL'?'同步部分完成':result.status==='FAILED'?'同步失败':'同步完成')}finally{syncing.value=null}}; const remove=async row=>{await ElMessageBox.confirm(`删除账号「${row.username}」？`,'删除账号',{type:'warning'});await deleteNiuniuAccount(row.id);await load()}
onMounted(load)
</script>
<style scoped>
.niuniu-account-table small{display:block;color:var(--text-3)}
.niuniu-sync-cell{min-height:42px;display:flex;flex-direction:column;justify-content:center;gap:3px;line-height:18px}
.niuniu-sync-cell>span{display:block;line-height:18px}
.niuniu-sync-cell small{min-height:16px;line-height:16px}
.niuniu-account-table .error{color:var(--el-color-danger)}
.niuniu-account-table .warning{color:var(--el-color-warning)}
.niuniu-account-actions{display:flex;flex-wrap:wrap;align-items:center;gap:2px 10px;min-width:0}
.niuniu-account-actions :deep(.el-button + .el-button){margin-left:0}
</style>
