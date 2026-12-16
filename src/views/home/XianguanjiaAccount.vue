<template>
  <PageFrame class="core-operation-page xianguanjia-account-page">
    <PageHeader
      title="闲管家店铺"
      description="维护闲管家店铺凭据、发货地址与订单同步策略。"
      mobile-compact
    />
    <!-- 闲管家店铺管理（正规 API 接入方案，支持多店铺各自独立同步；跟闲鱼 Cookie 抓取方案并列，互不影响） -->
    <el-card class="account-card">
      <div class="account-header">
        <div>
          <div class="account-title">闲管家店铺管理</div>
          <div class="account-subtitle">每个店铺独立维护 AppKey/AppSecret；定时任务只同步来源订单快照。</div>
        </div>
        <div class="account-header-actions">
          <el-button
            v-permission="'xianguanjia:account:sync'"
            type="primary"
            size="small"
            :loading="syncingEnabledAccounts"
            :disabled="enabledAccountCount === 0"
            @click="handleSyncEnabledAccounts"
          >同步全部未停用店铺（{{ enabledAccountCount }}）</el-button>
          <el-button v-permission="'xianguanjia:account:manage'" size="small" @click="openAccountCreate">新增店铺</el-button>
        </div>
      </div>
      <el-table :data="accounts" border stripe size="small" v-loading="accountLoading">
        <el-table-column label="运营商户" min-width="180" show-overflow-tooltip>
          <template #default="{ row }">
            <div class="merchant-identity">
              <el-avatar :size="30" :src="shopAvatarSrc(row)" class="merchant-avatar" @error="markShopAvatarFailed(row)">{{ merchantInitial(row) }}</el-avatar>
              <div class="merchant-identity__copy">
                <div>{{ row.platformMerchantName || row.name }}</div>
                <span v-if="row.platformName" class="muted">{{ row.platformName }}</span>
              </div>
            </div>
          </template>
        </el-table-column>
        <el-table-column prop="merchantId" label="商家ID" min-width="120" show-overflow-tooltip>
          <template #default="{ row }">{{ row.merchantId || '-' }}</template>
        </el-table-column>
        <el-table-column label="凭据" width="100">
          <template #default="{ row }">
            <el-tag :type="row.credentialConfigured ? 'success' : 'danger'" size="small">
              {{ row.credentialConfigured ? '已配置' : '未配置' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="启用" width="90">
          <template #default="{ row }">
            <el-switch v-permission="'xianguanjia:account:manage'" :model-value="row.enabled" @change="(v) => toggleAccountEnabled(row, v)" />
          </template>
        </el-table-column>
        <el-table-column label="定时同步" width="100">
          <template #default="{ row }">
            <el-switch v-permission="'xianguanjia:account:manage'" :model-value="row.syncEnabled" @change="(v) => toggleAccountSyncEnabled(row, v)" />
          </template>
        </el-table-column>
        <el-table-column label="最近同步" min-width="260">
          <template #default="{ row }">
            <div v-if="row.lastSyncTime" class="sync-result">
              <div class="sync-result-main">
                <span>{{ formatSyncTime(row.lastSyncTime) }}</span>
                <el-tag :type="row.lastSyncSuccess === false ? 'danger' : 'success'" size="small">
                  {{ row.lastSyncSuccess === false ? '失败' : '成功' }}
                </el-tag>
              </div>
              <el-tooltip v-if="row.lastSyncMessage" :content="formatSyncMessage(row.lastSyncMessage)" placement="top">
                <span class="sync-result-detail">{{ formatSyncMessage(row.lastSyncMessage) }}</span>
              </el-tooltip>
              <span :class="['sync-result-detail', healthClass(row.id)]">{{ healthText(row.id) }}</span>
            </div>
            <span v-else class="muted">尚未同步</span>
          </template>
        </el-table-column>
        <el-table-column label="店铺操作" width="380" fixed="right" align="center">
          <template #default="{ row }">
            <div class="account-actions">
              <el-button v-permission="'xianguanjia:account:manage'" type="primary" link @click="openAccountEdit(row)">编辑</el-button>
              <el-button v-permission="'xianguanjia:account:manage'" type="warning" link @click="openAccountCredential(row)">更新凭据</el-button>
              <el-button v-permission="'xianguanjia:account:manage'" link @click="openSenderAddressList(row)">发货地址</el-button>
              <el-button v-permission="'xianguanjia:account:manage'" type="danger" link @click="handleDeleteAccount(row)">删除店铺</el-button>
            </div>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <!-- 同步状态摘要 -->
    <el-card class="status-card">
      <div class="status-row">
        <div class="sync-overview">
          <div class="overview-intro">
            <div class="overview-title">同步状态</div>
            <div class="overview-help">定时同步只负责拉取来源订单快照；转入租赁订单必须人工勾选并确认。</div>
          </div>
          <div class="overview-metric">
            <span class="overview-label">未停用店铺</span>
            <strong>{{ enabledAccountCount }} / {{ accounts.length }}</strong>
            <span class="overview-note">批量同步范围</span>
          </div>
          <div class="overview-metric">
            <span class="overview-label">凭据已配置</span>
            <strong>{{ credentialConfiguredAccountCount }} / {{ accounts.length }}</strong>
            <span class="overview-note">每个店铺独立维护</span>
          </div>
          <div class="overview-metric">
            <span class="overview-label">自动同步店铺</span>
            <strong>{{ scheduledAccountCount }} 个</strong>
            <span class="overview-note">每 10 分钟拉取一次</span>
          </div>
          <div class="overview-metric">
            <span class="overview-label">调度健康</span>
            <strong :class="schedulerSummary.delayed ? 'health-error' : ''">{{ schedulerSummary.label }}</strong>
            <span class="overview-note">{{ schedulerSummary.note }}</span>
          </div>
        </div>
      </div>
    </el-card>

    <!-- 本地订单快照列表 -->
    <el-card class="table-card">
      <div class="table-title">闲管家订单台账</div>
      <el-form :model="queryForm" inline class="filter-form">
        <FilterBar
          v-model:mobile-expanded="orderFiltersExpanded"
          mobile-density="compact"
          :active-filter-count="orderActiveFilterCount"
          :loading="loading"
          apply-label="查询"
          @apply="handleSearch"
          @reset="handleReset"
        >
          <template #primary>
            <el-form-item label="订单号">
              <el-input v-model="queryForm.orderNo" placeholder="闲管家订单号" clearable style="width:200px" @keyup.enter="handleSearch" />
            </el-form-item>
          </template>
          <template #advanced>
            <el-form-item data-filter-span="half" label="所属店铺">
              <el-select v-model="queryForm.accountId" placeholder="全部店铺" clearable style="width:160px" @change="handleSearch">
                <el-option v-for="a in accounts" :key="a.id" :label="a.name" :value="a.id" />
              </el-select>
            </el-form-item>
            <el-form-item data-filter-span="half" label="关联状态">
              <el-select v-model="queryForm.linkStatus" placeholder="全部状态" clearable style="width:140px" @change="handleSearch">
                <el-option label="未关联" value="UNLINKED" />
                <el-option label="已关联" value="LINKED" />
              </el-select>
            </el-form-item>
          </template>
        </FilterBar>
      </el-form>

      <div class="sync-rental-bar">
        <el-button
          v-permission="'xianguanjia:order:manage'"
          type="success"
          :disabled="!selectedRows.length"
          :loading="syncingRental === 'selected'"
          @click="handleSyncSelectedToRental"
        >
          预览选中订单（{{ selectedRows.length }}）
        </el-button>
        <span class="sync-rental-tip">仅勾选的订单会进入字段预览；确认关联闲管家后，ERP 发货才会同步给闲管家。</span>
      </div>

      <TableSkeleton :loading="loading" :rows="8">
        <el-table ref="orderTableRef" :data="orders" border stripe style="width:100%" @selection-change="handleSelectionChange">
          <el-table-column type="selection" width="45" :selectable="isSelectable" />
          <el-table-column prop="orderNo" label="闲管家订单号" width="200" show-overflow-tooltip />
          <el-table-column prop="accountName" label="所属店铺" min-width="110" show-overflow-tooltip />
          <el-table-column prop="buyerNick" label="买家" min-width="130" show-overflow-tooltip />
          <el-table-column prop="title" label="商品标题" min-width="160" show-overflow-tooltip>
            <template #default="{ row }">{{ row.title || '-' }}</template>
          </el-table-column>
          <el-table-column label="金额" min-width="100">
            <template #default="{ row }">{{ row.payAmount != null ? '¥' + row.payAmount : (row.totalAmount != null ? '¥' + row.totalAmount : '-') }}</template>
          </el-table-column>
          <el-table-column label="闲鱼订单状态" min-width="110">
            <template #default="{ row }">
              <el-tag :type="xianguanjiaStatusTag(row.orderStatus)" size="small">{{ xianguanjiaStatusText(row.orderStatus) }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column label="去程物流" min-width="140">
            <template #default="{ row }">
              <el-tooltip v-if="row.outboundWaybillNo" :content="row.outboundExpressName || ''" placement="top">
                <span>{{ row.outboundWaybillNo }}</span>
              </el-tooltip>
              <span v-else-if="row.outboundShipTime">{{ row.outboundExpressName || '已发货' }}</span>
              <span v-else class="muted">待发货（到租赁订单页发货）</span>
            </template>
          </el-table-column>
          <el-table-column label="关联租赁单" min-width="110">
            <template #default="{ row }">
              <el-tag v-if="row.rentalOrderId" type="success" size="small">已关联</el-tag>
              <span v-else class="muted">未关联</span>
            </template>
          </el-table-column>
        </el-table>

        <el-pagination
          v-if="total > 0"
          v-model:current-page="currentPage"
          :page-size="pageSize"
          :total="total"
          :page-sizes="[20, 50, 100]"
          layout="total, sizes, prev, pager, next"
          background
          small
          class="xianguanjia-pagination"
          @current-change="fetchOrders"
          @size-change="handleSizeChange"
        />
      </TableSkeleton>
    </el-card>

    <!-- 新增店铺弹窗 -->
    <el-dialog v-model="accountCreateDialog" title="新增闲管家店铺" width="440px" class="workbench-sheet workbench-sheet--compact">
      <el-form label-width="90px">
        <el-form-item label="运营商户">
          <el-select v-model="newAccountForm.platformMerchantId" placeholder="请选择运营商户" filterable style="width:100%">
            <el-option-group v-for="group in merchantOptionGroups" :key="group.platformId" :label="group.platformName">
              <el-option v-for="item in group.items" :key="item.platformMerchantId" :label="item.platformMerchantName" :value="String(item.platformMerchantId)" :disabled="item.occupied" />
            </el-option-group>
          </el-select>
        </el-form-item>
        <el-form-item label="商家ID">
          <el-input v-model="newAccountForm.merchantId" placeholder="商务对接模式商家ID，未开通留空" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="accountCreateDialog = false">取消</el-button>
        <el-button type="primary" :loading="creatingAccount" @click="handleCreateAccount">创建</el-button>
      </template>
    </el-dialog>

    <!-- 编辑店铺弹窗 -->
    <el-dialog v-model="accountEditDialog" title="编辑闲管家店铺" width="440px" class="workbench-sheet workbench-sheet--compact">
      <el-form label-width="90px">
        <el-form-item label="运营商户">
          <el-select v-model="editAccountForm.platformMerchantId" placeholder="请选择运营商户" filterable style="width:100%">
            <el-option-group v-for="group in merchantOptionGroups" :key="group.platformId" :label="group.platformName">
              <el-option v-for="item in group.items" :key="item.platformMerchantId" :label="item.platformMerchantName" :value="String(item.platformMerchantId)" :disabled="item.occupied" />
            </el-option-group>
          </el-select>
        </el-form-item>
        <el-form-item label="商家ID">
          <el-input v-model="editAccountForm.merchantId" placeholder="商务对接模式商家ID，未开通留空" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="accountEditDialog = false">取消</el-button>
        <el-button type="primary" :loading="savingAccount" @click="handleSaveAccount">保存</el-button>
      </template>
    </el-dialog>

    <!-- 店铺凭据更新弹窗 -->
    <el-dialog v-model="accountCredentialDialog" :title="`更新凭据（${accountCredentialTarget?.name || ''}）`" width="480px" class="workbench-sheet workbench-sheet--standard" destroy-on-close>
      <el-alert
        type="info"
        :closable="false"
        show-icon
        title="AppKey/AppSecret 加密存储且不会回显；请在闲管家开放平台商家后台获取"
        class="cookie-tip"
      />
      <el-form label-width="100px">
        <el-form-item label="AppKey">
          <el-input v-model="credentialForm.appKey" placeholder="请输入 AppKey" autocomplete="off" />
        </el-form-item>
        <el-form-item label="AppSecret">
          <el-input v-model="credentialForm.appSecret" type="password" show-password placeholder="请输入 AppSecret" autocomplete="new-password" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="accountCredentialDialog = false">取消</el-button>
        <el-button type="primary" :loading="savingCredential" @click="handleSaveCredential">保存</el-button>
      </template>
    </el-dialog>

    <!-- 发货地址列表弹窗 -->
    <el-dialog v-model="senderAddressListDialog" :title="`发货地址（${senderAddressAccount?.name || ''}）`" width="min(760px, 96vw)" class="workbench-sheet workbench-sheet--wide" destroy-on-close>
      <div class="sender-address-bar">
        <span class="sender-address-tip">发货时会在这些地址里选一个作为寄件人信息传给闲管家；不配的话退回闲管家后台默认发货地址</span>
        <el-button type="primary" size="small" @click="openSenderAddressForm(null)">新增地址</el-button>
      </div>
      <el-table :data="senderAddresses" border stripe size="small" v-loading="senderAddressLoading">
        <el-table-column prop="label" label="备注名" width="110" show-overflow-tooltip />
        <el-table-column label="寄件人" width="130">
          <template #default="{ row }">{{ row.contactName }} {{ row.contactMobile }}</template>
        </el-table-column>
        <el-table-column label="地址" min-width="220" show-overflow-tooltip>
          <template #default="{ row }">{{ row.provName }}{{ row.cityName }}{{ row.areaName }}{{ row.address }}</template>
        </el-table-column>
        <el-table-column label="默认" width="80">
          <template #default="{ row }">
            <el-tag v-if="row.isDefault" type="success" size="small">默认</el-tag>
            <el-button v-else link type="primary" size="small" @click="handleSetDefaultAddress(row)">设默认</el-button>
          </template>
        </el-table-column>
        <el-table-column label="启用" width="90">
          <template #default="{ row }">
            <el-tag :type="row.enabled ? 'success' : 'info'" size="small">{{ row.enabled ? '启用' : '停用' }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="150" fixed="right">
          <template #default="{ row }">
            <div style="white-space: nowrap">
              <el-button link type="primary" size="small" @click="openSenderAddressForm(row)">编辑</el-button>
              <el-button link type="danger" size="small" @click="handleDeleteAddress(row)" style="margin-left: 4px">删除</el-button>
            </div>
          </template>
        </el-table-column>
      </el-table>
      <el-empty v-if="!senderAddressLoading && !senderAddresses.length" description="还没有发货地址" />
    </el-dialog>

    <!-- 发货地址新增/编辑弹窗 -->
    <el-dialog v-model="senderAddressFormDialog" :title="senderAddressFormTarget ? '编辑发货地址' : '新增发货地址'" width="480px" class="workbench-sheet workbench-sheet--standard" destroy-on-close>
      <el-form label-width="90px">
        <el-form-item label="备注名" required>
          <el-input v-model="senderAddressForm.label" placeholder="如：广州仓 / 北京仓" />
        </el-form-item>
        <el-form-item label="寄件人" required>
          <el-input v-model="senderAddressForm.contactName" placeholder="寄件人姓名" />
        </el-form-item>
        <el-form-item label="联系电话" required>
          <el-input v-model="senderAddressForm.contactMobile" placeholder="寄件人手机号" />
        </el-form-item>
        <el-form-item label="省份" required>
          <el-select
            v-model="senderAddressProvId"
            placeholder="请选择省份"
            filterable
            style="width: 100%"
            @change="onSenderAddressProvinceChange"
          >
            <el-option v-for="p in senderAddressProvinceOptions" :key="p.prov_id" :label="p.prov_name" :value="p.prov_id" />
          </el-select>
        </el-form-item>
        <el-form-item label="城市" required>
          <el-select
            v-model="senderAddressCityId"
            placeholder="请先选省份"
            filterable
            style="width: 100%"
            :disabled="!senderAddressProvId"
            @change="onSenderAddressCityChange"
          >
            <el-option v-for="c in senderAddressCityOptions" :key="c.city_id" :label="c.city_name" :value="c.city_id" />
          </el-select>
        </el-form-item>
        <el-form-item label="区县" required>
          <el-select
            v-model="senderAddressAreaId"
            placeholder="请先选城市"
            filterable
            style="width: 100%"
            :disabled="!senderAddressCityId"
            @change="onSenderAddressAreaChange"
          >
            <el-option v-for="a in senderAddressAreaOptions" :key="a.area_id" :label="a.area_name" :value="a.area_id" />
          </el-select>
        </el-form-item>
        <el-form-item label="详细地址" required>
          <el-input v-model="senderAddressForm.address" type="textarea" :rows="2" placeholder="街道门牌号等详细地址" />
        </el-form-item>
        <el-form-item v-if="senderAddressFormTarget" label="启用">
          <el-switch v-model="senderAddressForm.enabled" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="senderAddressFormDialog = false">取消</el-button>
        <el-button type="primary" :loading="savingSenderAddress" @click="handleSaveSenderAddress">保存</el-button>
      </template>
    </el-dialog>

    <SourceOrderImportDialog v-model="sourceImportVisible" :preview="sourceImportPreview" primary-source-type="XIANGUANJIA" :loading="sourceImportLoading" @confirm="handleConfirmSourceImport" />
  </PageFrame>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import TableSkeleton from '@/components/TableSkeleton.vue'
import FilterBar from '@/components/ui/FilterBar.vue'
import PageFrame from '@/components/ui/PageFrame.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import SourceOrderImportDialog from '@/components/SourceOrderImportDialog.vue'
import { previewSourceOrderImport, confirmSourceOrderImport } from '@/api/sourceOrderImport'
import { getProvinces, getCities, getAreas } from '@/api/region'
import {
  listXianguanjiaAccounts,
  createXianguanjiaAccount,
  updateXianguanjiaAccount,
  updateXianguanjiaCredential,
  deleteXianguanjiaAccount,
  syncEnabledXianguanjiaAccounts,
  listXianguanjiaMerchantOptions,
  listXianguanjiaSyncHealth
} from '@/api/xianguanjiaAccount'
import { listXianguanjiaOrders } from '@/api/xianguanjiaOrder'
import {
  listXianguanjiaSenderAddresses,
  createXianguanjiaSenderAddress,
  updateXianguanjiaSenderAddress,
  setDefaultXianguanjiaSenderAddress,
  deleteXianguanjiaSenderAddress
} from '@/api/xianguanjiaSenderAddress'

// ── 店铺管理 ──
const accounts = ref([])
const schedulerHealth = ref({})
const accountLoading = ref(false)
const accountCreateDialog = ref(false)
const newAccountForm = reactive({ platformMerchantId: '', merchantId: '' })
const creatingAccount = ref(false)
const accountEditDialog = ref(false)
const accountEditTarget = ref(null)
const editAccountForm = reactive({ platformMerchantId: '', merchantId: '' })
const savingAccount = ref(false)
const merchantOptions = ref([])
const accountCredentialDialog = ref(false)
const accountCredentialTarget = ref(null)
const credentialForm = reactive({ appKey: '', appSecret: '' })
const savingCredential = ref(false)
const syncingEnabledAccounts = ref(false)
const failedShopAvatarUrls = ref(new Set())

const enabledAccountCount = computed(() => accounts.value.filter(a => a.enabled).length)
const credentialConfiguredAccountCount = computed(() => accounts.value.filter(a => a.credentialConfigured).length)
const scheduledAccountCount = computed(() => accounts.value.filter(a => a.enabled && a.syncEnabled).length)
const healthFor = id => schedulerHealth.value[String(id)]
const healthText = id => { const health = healthFor(id); if (!health) return '自动同步状态读取中'; if (!health.globalEnabled) return '自动同步总开关已关闭'; if (!health.accountEnabled || !health.accountSyncEnabled) return '该店铺未加入自动同步'; if (health.delayed) return `自动同步延迟：${health.errorSummary || '超过两倍周期未成功'}`; return `自动同步每 ${health.cadenceMinutes} 分钟；下次 ${formatSyncTime(health.nextExpectedTime) || '待首轮执行'}` }
const healthClass = id => { const health = healthFor(id); return health && (health.delayed || health.status === 'FAILED') ? 'health-error' : '' }
const schedulerSummary = computed(() => { const values = Object.values(schedulerHealth.value).filter(h => h.accountId != null); const delayed = values.some(h => h.delayed || h.status === 'FAILED'); const next = values.map(h => h.nextExpectedTime).filter(Boolean).sort()[0]; return { delayed, label: delayed ? '需处理' : (values.length ? '正常' : '读取中'), note: delayed ? '存在延迟或失败账号' : (next ? `下次 ${formatSyncTime(next)}` : '等待首轮执行') } })
const merchantOptionGroups = computed(() => {
  const groups = new Map()
  merchantOptions.value.forEach((item) => {
    const key = String(item.platformId)
    if (!groups.has(key)) groups.set(key, { platformId: key, platformName: item.platformName, items: [] })
    groups.get(key).items.push(item)
  })
  return Array.from(groups.values())
})

const formatSyncTime = (value) => String(value || '').replace('T', ' ').slice(0, 16)
const merchantName = row => String(row?.platformMerchantName || row?.name || '')
const merchantInitial = row => merchantName(row).trim().slice(0, 1) || '店'
const shopAvatarSrc = row => {
  const url = String(row?.shopAvatarUrl || '').trim()
  return url && !failedShopAvatarUrls.value.has(url) ? url : ''
}
const markShopAvatarFailed = row => {
  const url = String(row?.shopAvatarUrl || '').trim()
  if (!url || failedShopAvatarUrls.value.has(url)) return
  const next = new Set(failedShopAvatarUrls.value)
  next.add(url)
  failedShopAvatarUrls.value = next
}

// 闲管家订单状态枚举（官方 OpenAPI 规范确认过，不是猜的）：
// 11待付款 12待发货 21已发货 22已完成 23已退款 24已关闭
const XIANGUANJIA_STATUS_TEXT = { 11: '待付款', 12: '待发货', 21: '已发货', 22: '已完成', 23: '已退款', 24: '已关闭' }
const XIANGUANJIA_STATUS_TAG = { 11: 'info', 12: 'warning', 21: 'primary', 22: 'success', 23: 'danger', 24: 'info' }
const xianguanjiaStatusText = (status) => XIANGUANJIA_STATUS_TEXT[status] || (status != null ? String(status) : '-')
const xianguanjiaStatusTag = (status) => XIANGUANJIA_STATUS_TAG[status] || 'info'

const formatSyncMessage = (message) => {
  const text = String(message || '')
  const values = Object.fromEntries(
    Array.from(text.matchAll(/(upserted|created|updated)=(\d+)/g), match => [match[1], match[2]])
  )
  if (Object.keys(values).length) {
    return `拉取 ${values.upserted || 0}，新增 ${values.created || 0}，更新 ${values.updated || 0}`
  }
  return text
}

const fetchAccounts = async () => {
  accountLoading.value = true
  try {
    const [res, healthRes] = await Promise.all([listXianguanjiaAccounts(), listXianguanjiaSyncHealth()])
    accounts.value = res.data || []
    schedulerHealth.value = Object.fromEntries((healthRes.data || []).filter(item => item.accountId != null).map(item => [String(item.accountId), item]))
  } catch {
    // 拦截器已提示
  } finally {
    accountLoading.value = false
  }
}

const loadMerchantOptions = async (accountId) => {
  const res = await listXianguanjiaMerchantOptions(accountId)
  merchantOptions.value = Array.isArray(res.data) ? res.data : []
}

const openAccountCreate = async () => {
  newAccountForm.platformMerchantId = ''
  newAccountForm.merchantId = ''
  await loadMerchantOptions()
  accountCreateDialog.value = true
}

const handleCreateAccount = async () => {
  if (!newAccountForm.platformMerchantId) {
    ElMessage.warning('请选择运营商户')
    return
  }
  creatingAccount.value = true
  try {
    await createXianguanjiaAccount({
      platformMerchantId: newAccountForm.platformMerchantId,
      merchantId: newAccountForm.merchantId.trim() || undefined,
      enabled: true,
      syncEnabled: false,
      autoSyncRentalEnabled: false
    })
    ElMessage.success('店铺已创建，请点击"更新凭据"完成配置')
    accountCreateDialog.value = false
    fetchAccounts()
  } catch {
    // 拦截器已提示
  } finally {
    creatingAccount.value = false
  }
}

const openAccountEdit = async (row) => {
  accountEditTarget.value = row
  editAccountForm.platformMerchantId = row.platformMerchantId != null ? String(row.platformMerchantId) : ''
  editAccountForm.merchantId = row.merchantId || ''
  await loadMerchantOptions(row.id)
  accountEditDialog.value = true
}

const handleSaveAccount = async () => {
  if (!editAccountForm.platformMerchantId) {
    ElMessage.warning('请选择运营商户')
    return
  }
  savingAccount.value = true
  try {
    await updateXianguanjiaAccount(accountEditTarget.value.id, {
      platformMerchantId: editAccountForm.platformMerchantId,
      // 空字符串也要发（不能塞成 null）——后端拿 null 当"这次请求没带这个字段，不用管"，
      // 塞 null 会导致清空商家ID这个操作被后端直接忽略，字段值原样不变
      merchantId: editAccountForm.merchantId.trim()
    })
    ElMessage.success('店铺信息已更新')
    accountEditDialog.value = false
    await fetchAccounts()
  } catch {
    // 拦截器已提示
  } finally {
    savingAccount.value = false
  }
}

const toggleAccountEnabled = async (row, value) => {
  try {
    await updateXianguanjiaAccount(row.id, { platformMerchantId: row.platformMerchantId, enabled: value })
    row.enabled = value
    ElMessage.success(value ? '已启用' : '已停用')
  } catch {
    // 拦截器已提示
  }
}

const toggleAccountSyncEnabled = async (row, value) => {
  try {
    await updateXianguanjiaAccount(row.id, { platformMerchantId: row.platformMerchantId, syncEnabled: value })
    row.syncEnabled = value
    ElMessage.success(value ? '已加入定时同步' : '已移出定时同步')
  } catch {
    // 拦截器已提示
  }
}

const openAccountCredential = (row) => {
  accountCredentialTarget.value = row
  credentialForm.appKey = ''
  credentialForm.appSecret = ''
  accountCredentialDialog.value = true
}

const handleSaveCredential = async () => {
  const appKey = credentialForm.appKey.trim()
  const appSecret = credentialForm.appSecret.trim()
  if (!appKey || !appSecret) {
    ElMessage.warning('AppKey / AppSecret 不能为空')
    return
  }
  savingCredential.value = true
  try {
    await updateXianguanjiaCredential(accountCredentialTarget.value.id, appKey, appSecret)
    ElMessage.success('凭据已更新')
    accountCredentialDialog.value = false
    fetchAccounts()
  } catch {
    // 拦截器已提示
  } finally {
    savingCredential.value = false
  }
}

const handleSyncEnabledAccounts = async () => {
  syncingEnabledAccounts.value = true
  try {
    const res = await syncEnabledXianguanjiaAccounts()
    const r = res.data || {}
    if ((r.total ?? 0) === 0) {
      ElMessage.warning('没有未停用的店铺')
    } else if ((r.failed ?? 0) > 0) {
      ElMessage.warning(`批量同步完成：成功 ${r.success ?? 0}/${r.total ?? 0} 个店铺，失败 ${r.failed ?? 0} 个`)
    } else {
      ElMessage.success(`批量同步完成：${r.success ?? 0} 个店铺全部成功`)
    }
    await fetchAccounts()
    fetchOrders()
  } catch {
    // 拦截器已提示
  } finally {
    syncingEnabledAccounts.value = false
  }
}

const handleDeleteAccount = async (row) => {
  try {
    await ElMessageBox.confirm(`确定删除店铺「${row.name}」吗？删除后该店铺将不再参与同步（历史订单快照仍会保留）。`, '删除店铺', {
      type: 'warning', confirmButtonText: '删除', cancelButtonText: '取消'
    })
  } catch {
    return
  }
  try {
    await deleteXianguanjiaAccount(row.id)
    ElMessage.success('已删除')
    fetchAccounts()
  } catch {
    // 拦截器已提示
  }
}

// ── 本地订单快照 ──
const loading = ref(false)
const orders = ref([])
const total = ref(0)
const currentPage = ref(1)
const pageSize = ref(20)
const queryForm = reactive({ orderNo: '', accountId: undefined, linkStatus: undefined })
const orderFiltersExpanded = ref(false)
const orderActiveFilterCount = computed(() => [queryForm.accountId, queryForm.linkStatus].filter(value => value !== '' && value != null).length)

// ── 勾选同步到租赁订单（跟卖家订单模块同一套交互） ──
const orderTableRef = ref(null)
const selectedRows = ref([])
const syncingRental = ref('') // '' | 'selected' | 'all'

// 已退款/已关闭：压根没成交或钱已经退回去了，不用同步成租赁单，后端同步接口也会拦
const isSelectable = (row) => !row.rentalOrderId && row.orderStatus !== 23 && row.orderStatus !== 24

const handleSelectionChange = (rows) => {
  selectedRows.value = rows
}

const fetchOrders = async () => {
  loading.value = true
  try {
    const res = await listXianguanjiaOrders({
      current: currentPage.value,
      size: pageSize.value,
      orderNo: queryForm.orderNo || undefined,
      accountId: queryForm.accountId,
      linkStatus: queryForm.linkStatus
    })
    const data = res.data || {}
    orders.value = data.records || []
    total.value = data.total || 0
  } catch {
    // 拦截器已提示
  } finally {
    loading.value = false
  }
}

const handleSearch = () => {
  currentPage.value = 1
  fetchOrders()
}

const handleReset = () => {
  queryForm.orderNo = ''
  queryForm.accountId = undefined
  queryForm.linkStatus = undefined
  handleSearch()
}

const handleSizeChange = (size) => {
  pageSize.value = size
  currentPage.value = 1
  fetchOrders()
}

const sourceImportPreview = ref(null)
const sourceImportVisible = ref(false)
const sourceImportLoading = ref(false)

const reportSourceImportResult = (result) => {
  const created = result.created ?? 0
  const linked = result.linked ?? 0
  const failed = result.failed ?? 0
  const message = `处理完成：新建 ${created}，关联 ${linked}，失败 ${failed}`
  if (failed) ElMessage.warning(message)
  else ElMessage.success(message)
}

const handleSyncSelectedToRental = async () => {
  if (!selectedRows.value.length || syncingRental.value) return
  syncingRental.value = 'selected'
  try {
    const items = selectedRows.value.map(row => ({ sourceType: 'XIANGUANJIA', snapshotId: String(row.id) }))
    const res = await previewSourceOrderImport({ items })
    sourceImportPreview.value = res.data || {}
    sourceImportVisible.value = true
  } catch {
    // 拦截器已提示
  } finally {
    syncingRental.value = ''
  }
}

const handleConfirmSourceImport = async (items) => {
  sourceImportLoading.value = true
  try {
    const key = `source-import-${Date.now()}-${Math.random().toString(36).slice(2)}`
    const res = await confirmSourceOrderImport({ idempotencyKey: key, items })
    reportSourceImportResult(res.data || {})
    sourceImportVisible.value = false
    orderTableRef.value?.clearSelection()
    selectedRows.value = []
    fetchOrders()
  } catch {
    // 拦截器已提示
  } finally {
    sourceImportLoading.value = false
  }
}

// ── 发货地址库 ──
const senderAddressListDialog = ref(false)
const senderAddressAccount = ref(null)
const senderAddresses = ref([])
const senderAddressLoading = ref(false)
const senderAddressFormDialog = ref(false)
const senderAddressFormTarget = ref(null)
const savingSenderAddress = ref(false)
const senderAddressForm = reactive({
  label: '', contactName: '', contactMobile: '', provName: '', cityName: '', areaName: '', address: '', enabled: true
})
// 省市区级联下拉（数据来自 xgj_region 字典），避免自由文本填出闲管家校验不过的省份名
const senderAddressProvinceOptions = ref([])
const senderAddressCityOptions = ref([])
const senderAddressAreaOptions = ref([])
const senderAddressProvId = ref(null)
const senderAddressCityId = ref(null)
const senderAddressAreaId = ref(null)

const openSenderAddressList = async (account) => {
  senderAddressAccount.value = account
  senderAddressListDialog.value = true
  await fetchSenderAddresses()
}

const fetchSenderAddresses = async () => {
  if (!senderAddressAccount.value) return
  senderAddressLoading.value = true
  try {
    const res = await listXianguanjiaSenderAddresses(senderAddressAccount.value.id)
    senderAddresses.value = res.data || []
  } catch {
    // 拦截器已提示
  } finally {
    senderAddressLoading.value = false
  }
}

const openSenderAddressForm = async (row) => {
  senderAddressFormTarget.value = row
  senderAddressForm.label = row?.label || ''
  senderAddressForm.contactName = row?.contactName || ''
  senderAddressForm.contactMobile = row?.contactMobile || ''
  senderAddressForm.provName = row?.provName || ''
  senderAddressForm.cityName = row?.cityName || ''
  senderAddressForm.areaName = row?.areaName || ''
  senderAddressForm.address = row?.address || ''
  senderAddressForm.enabled = row?.enabled ?? true

  senderAddressProvId.value = null
  senderAddressCityId.value = null
  senderAddressAreaId.value = null
  senderAddressCityOptions.value = []
  senderAddressAreaOptions.value = []
  senderAddressFormDialog.value = true

  try {
    const res = await getProvinces()
    senderAddressProvinceOptions.value = res.data || []
  } catch {
    senderAddressProvinceOptions.value = []
  }

  // 编辑已有地址：按已存的名字反查省市区字典，把三级下拉都定位到位
  if (row?.provName) {
    const prov = senderAddressProvinceOptions.value.find(p => p.prov_name === row.provName)
    if (prov) {
      senderAddressProvId.value = prov.prov_id
      try {
        const cityRes = await getCities({ provId: prov.prov_id })
        senderAddressCityOptions.value = cityRes.data || []
      } catch {
        senderAddressCityOptions.value = []
      }
      const city = senderAddressCityOptions.value.find(c => c.city_name === row.cityName)
      if (city) {
        senderAddressCityId.value = city.city_id
        try {
          const areaRes = await getAreas({ cityId: city.city_id })
          senderAddressAreaOptions.value = areaRes.data || []
        } catch {
          senderAddressAreaOptions.value = []
        }
        const area = senderAddressAreaOptions.value.find(a => a.area_name === row.areaName)
        if (area) senderAddressAreaId.value = area.area_id
      }
    }
  }
}

const onSenderAddressProvinceChange = async (provId) => {
  const prov = senderAddressProvinceOptions.value.find(p => p.prov_id === provId)
  senderAddressForm.provName = prov?.prov_name || ''
  senderAddressCityId.value = null
  senderAddressAreaId.value = null
  senderAddressForm.cityName = ''
  senderAddressForm.areaName = ''
  senderAddressAreaOptions.value = []
  senderAddressCityOptions.value = []
  if (!provId) return
  try {
    const res = await getCities({ provId })
    senderAddressCityOptions.value = res.data || []
  } catch {
    senderAddressCityOptions.value = []
  }
}

const onSenderAddressCityChange = async (cityId) => {
  const city = senderAddressCityOptions.value.find(c => c.city_id === cityId)
  senderAddressForm.cityName = city?.city_name || ''
  senderAddressAreaId.value = null
  senderAddressForm.areaName = ''
  senderAddressAreaOptions.value = []
  if (!cityId) return
  try {
    const res = await getAreas({ cityId })
    senderAddressAreaOptions.value = res.data || []
  } catch {
    senderAddressAreaOptions.value = []
  }
}

const onSenderAddressAreaChange = (areaId) => {
  const area = senderAddressAreaOptions.value.find(a => a.area_id === areaId)
  senderAddressForm.areaName = area?.area_name || ''
}

const handleSaveSenderAddress = async () => {
  const { label, contactName, contactMobile, provName, cityName, areaName, address } = senderAddressForm
  if (!label.trim() || !contactName.trim() || !contactMobile.trim() || !provName.trim()
      || !cityName.trim() || !areaName.trim() || !address.trim()) {
    ElMessage.warning('请把地址信息填完整')
    return
  }
  savingSenderAddress.value = true
  try {
    const payload = {
      label: label.trim(), contactName: contactName.trim(), contactMobile: contactMobile.trim(),
      provName: provName.trim(), cityName: cityName.trim(), areaName: areaName.trim(), address: address.trim()
    }
    if (senderAddressFormTarget.value) {
      payload.enabled = senderAddressForm.enabled
      await updateXianguanjiaSenderAddress(senderAddressAccount.value.id, senderAddressFormTarget.value.id, payload)
    } else {
      await createXianguanjiaSenderAddress(senderAddressAccount.value.id, payload)
    }
    ElMessage.success('已保存')
    senderAddressFormDialog.value = false
    fetchSenderAddresses()
  } catch {
    // 拦截器已提示
  } finally {
    savingSenderAddress.value = false
  }
}

const handleSetDefaultAddress = async (row) => {
  try {
    await setDefaultXianguanjiaSenderAddress(senderAddressAccount.value.id, row.id)
    ElMessage.success('已设为默认地址')
    fetchSenderAddresses()
  } catch {
    // 拦截器已提示
  }
}

const handleDeleteAddress = async (row) => {
  try {
    await ElMessageBox.confirm(`确定删除地址「${row.label}」吗？`, '删除发货地址', {
      type: 'warning', confirmButtonText: '删除', cancelButtonText: '取消'
    })
  } catch {
    return
  }
  try {
    await deleteXianguanjiaSenderAddress(senderAddressAccount.value.id, row.id)
    ElMessage.success('已删除')
    fetchSenderAddresses()
  } catch {
    // 拦截器已提示
  }
}

onMounted(() => {
  fetchAccounts()
  fetchOrders()
})
</script>

<style scoped>
.account-card { margin-bottom: 16px; }
.account-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; }
.account-header-actions { display: flex; align-items: center; gap: 8px; }
.account-title { font-weight: 600; font-size: 15px; }
.account-subtitle { margin-top: 4px; color: var(--text-2); font-size: 12px; }
.account-actions { display: flex; justify-content: center; align-items: center; gap: 6px; white-space: nowrap; }
.account-actions .el-button { margin-left: 0 !important; padding: 0 11px !important; }
.merchant-identity { display: flex; min-width: 0; align-items: center; gap: 8px; }
.merchant-avatar { flex: 0 0 auto; color: var(--el-color-primary); background: var(--el-color-primary-light-9); font-size: 12px; font-weight: 600; }
.merchant-identity__copy { min-width: 0; overflow: hidden; }
.merchant-identity__copy > div, .merchant-identity__copy .muted { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.sync-result { min-width: 0; }
.sync-result-main { display: flex; align-items: center; gap: 8px; color: var(--text-1); }
.sync-result-detail {
  display: block;
  margin-top: 4px;
  color: var(--text-2);
  font-size: 12px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.health-error { color: var(--el-color-danger) !important; }
.status-card { margin-bottom: 16px; }
.status-row { display: flex; justify-content: space-between; gap: 24px; align-items: center; }
.sync-overview { display: flex; align-items: center; gap: 36px; min-width: 0; flex-wrap: wrap; }
.overview-intro { max-width: 280px; }
.overview-title { color: var(--text-1); font-size: 15px; font-weight: 600; }
.overview-help { margin-top: 4px; color: var(--text-2); font-size: 12px; line-height: 1.5; }
.overview-metric { display: flex; flex-direction: column; min-width: 110px; }
.overview-label { color: var(--text-2); font-size: 12px; }
.overview-metric strong { margin-top: 3px; color: var(--text-1); font-size: 16px; line-height: 1.3; }
.overview-note { margin-top: 2px; color: var(--text-2); font-size: 12px; }
.table-card { flex: 1; }
.table-title { margin-bottom: 16px; color: var(--text-1); font-size: 16px; font-weight: 600; letter-spacing: -.02em; }
.filter-form { margin-bottom: 12px; }
.sync-rental-bar { display: flex; align-items: center; gap: 12px; margin-bottom: 12px; flex-wrap: wrap; }
.sync-rental-tip { color: var(--text-2); font-size: 12px; }
.xianguanjia-pagination { margin-top: 16px; justify-content: center; }
.muted { color: var(--text-3); }
.cookie-tip { margin-bottom: 12px; }
.sender-address-bar { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 12px; }
.sender-address-tip { color: var(--text-2); font-size: 12px; }

@media (max-width: 720px) {
  .xianguanjia-account-page { padding: 10px; }
  .account-header { align-items: flex-start; flex-direction: column; gap: 12px; }
  .account-header-actions { width: 100%; flex-wrap: wrap; }
  .account-header-actions .el-button { flex: 1; }
  .filter-form :deep(.el-form-item), .filter-form :deep(.el-input), .filter-form :deep(.el-select) { width: 100% !important; }
}

@media (max-width: 1100px) {
  .status-row { align-items: flex-start; flex-direction: column; }
  .sync-overview { width: 100%; flex-wrap: wrap; gap: 20px 32px; }
  .overview-intro { flex: 1 0 100%; max-width: none; }
}
</style>
