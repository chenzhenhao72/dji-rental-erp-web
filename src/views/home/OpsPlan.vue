<template>
  <PageFrame class="core-operation-page ops-plan-page">
    <PageHeader
      title="运营计划"
      description="按寄出、送达、寄回和完结阶段推进订单，集中核对物流、凭证、设备标签与免押状态。"
      mobile-compact
    >
      <template #actions>
        <ActionGroup class="ops-mobile-toolbar">
          <el-button v-if="scanWorkbenchEnabled" type="primary" plain @click="scanRouter.push('/scan-workbench')">扫码收发</el-button>
          <StatusBadge :label="updateTime ? '已同步' : '待同步'" :tone="updateTime ? 'success' : 'warning'" />
          <span class="update-time">更新时间：{{ updateTime || '等待刷新' }}</span>
          <el-button @click="logDialogVisible = true">
            <el-icon><Document /></el-icon>运营记录
          </el-button>
          <el-button type="primary" @click="loadData" :loading="loading">
            <el-icon><Refresh /></el-icon>刷新
          </el-button>
        </ActionGroup>
      </template>
    </PageHeader>

    <DataSurface
      body-mode="inset"
      class="ops-plan-surface"
      label="运营计划阶段台账"
      :data-contract-actions="opsActionDescriptors.map(item => item.id).join(',')"
    >
    <el-tabs v-model="activeTab" class="plan-tabs" @tab-change="loadData">
      <el-tab-pane name="today">
        <template #label>
          <span class="tab-label">
            今日待办
            <el-tag v-if="tabCounts.today" size="small" type="danger" class="overdue-badge">{{ tabCounts.today }}</el-tag>
          </span>
        </template>
      </el-tab-pane>
      <el-tab-pane name="tomorrow">
        <template #label>
          <span class="tab-label">
            明日待办
            <el-tag v-if="tabCounts.tomorrow" size="small" type="info" class="overdue-badge">{{ tabCounts.tomorrow }}</el-tag>
          </span>
        </template>
      </el-tab-pane>
      <el-tab-pane name="dayafter">
        <template #label>
          <span class="tab-label">
            后日待办
            <el-tag v-if="tabCounts.dayafter" size="small" type="info" class="overdue-badge">{{ tabCounts.dayafter }}</el-tag>
          </span>
        </template>
      </el-tab-pane>
      <el-tab-pane name="3days">
        <template #label>
          <span class="tab-label">
            近3日待办
            <el-tag v-if="tabCounts['3days']" size="small" type="info" class="overdue-badge">{{ tabCounts['3days'] }}</el-tag>
          </span>
        </template>
      </el-tab-pane>
      <el-tab-pane name="7days">
        <template #label>
          <span class="tab-label">
            近7日待办
            <el-tag v-if="tabCounts['7days']" size="small" type="info" class="overdue-badge">{{ tabCounts['7days'] }}</el-tag>
          </span>
        </template>
      </el-tab-pane>
    </el-tabs>

    <!-- 子Tab -->
    <section class="sub-tab-bar" data-workflow-switcher aria-label="运营计划待办类型">
      <el-radio-group v-model="activeSubTab" size="small">
        <el-radio-button value="ship">
          寄出待办<template v-if="planData.toShip?.length">({{ planData.toShip.length }})</template>
        </el-radio-button>
        <el-radio-button value="deliver">
          送达待办<template v-if="planData.toDeliver?.length">({{ planData.toDeliver.length }})</template>
        </el-radio-button>
        <el-radio-button value="return">
          寄回待办<template v-if="planData.toReturn?.length">({{ planData.toReturn.length }})</template>
        </el-radio-button>
        <el-radio-button value="complete">
          完结待办<template v-if="planData.toComplete?.length">({{ planData.toComplete.length }})</template>
        </el-radio-button>
      </el-radio-group>
    </section>

    <div v-loading="loading" class="plan-content">
      <!-- 寄出待办 -->
      <div v-if="activeSubTab === 'ship'" class="plan-section">
        <div class="section-header">
          <div class="section-title">
            <el-icon class="section-icon ship-icon"><Top /></el-icon>
            <span>寄出待办</span>
            <el-tag v-if="planData.toShipOverdueCount" size="small" type="danger" class="overdue-badge">
              逾期 {{ planData.toShipOverdueCount }}
            </el-tag>
          </div>
          <span class="section-count">共 {{ planData.toShip?.length || 0 }} 单</span>
        </div>

        <div v-if="!planData.toShip?.length" class="empty-state">
          <el-empty description="暂无待寄出订单" :image-size="80" />
        </div>

        <template v-else>
          <!-- 逾期分区 -->
          <div v-if="overdueShipList.length" class="sub-section">
            <div class="sub-section-header overdue-header">
              <el-icon><WarningFilled /></el-icon> 已逾期（{{ overdueShipList.length }}）
            </div>
            <div class="order-card-list">
              <div v-for="item in overdueShipList" :key="item.id" class="order-card card-overdue" :class="{ 'risk-alert-card': hasRiskAlert(item) }">
                <div class="ops-card-header">
                  <OpsPlanOrderStatusGrid
                    :item="item"
                    :can-generate-niuniu="canGenerateNiuniu(item)"
                    :track-signed-hint="item.trackSignedHint"
                    @generate-niuniu="openNiuniuGenerate"
                    @id-card-waive="openIdCardWaive"
                  />
                  <div class="card-device-summary">
                      <span class="card-equipment-name" :title="item.equipmentName">{{ item.equipmentName }}</span>
                      <span class="card-sn" :title="item.equipmentSn">{{ item.equipmentSn }}</span>
                      <el-tag v-if="item.pickupMethod === 'SELF'" size="small" type="warning" effect="dark" class="pickup-method-tag">自提</el-tag>
                      <el-button data-mobile-inline-action data-mobile-action-tone="warning"
                        v-if="item.equipmentId"
                        link type="warning" size="small" class="label-btn"
                        v-permission="'equipment:query'"
                        @click="openLabel(item)"
                      >设备标签</el-button>
                    </div>
                </div>
                <div class="card-left">
                  <div class="card-info">
                    <div class="card-customer-summary">
                      <span class="card-customer-name">{{ item.customerName }}</span>
                      <CopyableText class="card-customer-mobile" :value="item.customerMobile" label="手机号" />
                      <span class="create-user">创建人：{{ item.createUserName }}</span>
                    </div>
                    <div v-if="hasRecipientInfo(item)" class="card-recipient-summary" data-recipient-info>
                      <span class="recipient-label">收货信息：</span>
                      <span class="recipient-value">{{ formatRecipientInfo(item) }}</span>
                      <el-button data-mobile-inline-action data-mobile-action-tone="primary" class="recipient-copy-btn" link type="primary" size="small" @click="copyRecipientInfo(item)">复制</el-button>
                    </div>
                    <div v-if="item.niuniuDepositNo" class="card-niuniu-summary">
                      <span>牛牛免押：</span>
                      <CopyableText :value="item.niuniuDepositNo" label="牛牛免押号" />
                    </div>
                    <div class="card-platform-summary" aria-label="订单平台归属">
                      <span class="card-platform-context">运营：{{ formatPlatformMerchant(item.platformName, item.platformMerchantName) }}</span>
                      <span class="card-platform-context">免押：{{ formatPlatformMerchant(item.depositPlatformName, item.depositPlatformMerchantName) }}</span>
                    </div>
                  </div>
                  <div class="card-dates">
                    <span>租期：{{ item.startDate }} ~ {{ item.endDate }}</span>
                    <el-tooltip v-if="item.leaseDatesUnconfirmed" content="闲管家同步时占位的假日期，闲鱼公开接口没透传真实租期，请人工核实后改成实际租期" placement="top">
                      <el-tag type="danger" size="small" effect="dark">租期待核实</el-tag>
                    </el-tooltip>
                    <span class="date-divider">|</span>
                    <span class="date-label">计划寄出：</span>
                    <span class="date-value">{{ item.planDate }}</span>
                    <span class="date-divider">|</span>
                    <span class="date-label">发货时效：</span>
                    <span class="date-value">{{ getShipDays(item) }}天</span>
                    <el-tag size="small" type="danger" class="overdue-tag">已逾期</el-tag>
                  </div>
                  <!-- 已直发下家：本单停在退货中不是漏点了，是机器直接寄给下一位了。
                       不标出来的话，运营看到一张卡住的单只会以为是忘了操作 -->
                  <div v-if="item.directShipToOrderId" class="card-direct-ship">
                    <el-tag type="warning" size="small" effect="dark">已直发下家 · 待验机</el-tag>
                    <span class="ds-text">
                      发给 {{ item.directShipToCustomerName || '下一位租客' }}
                      <template v-if="item.directShipToOrderNo">（{{ item.directShipToOrderNo }}）</template>
                    </span>
                  </div>
                  <!-- 随机配件：仓库照着这行装箱，放在凭证上方最显眼 -->
                  <OpsPlanAccessorySummary :summary="item.accessorySummary" />
                  <div class="card-voucher" data-mobile-inline-actions>
                    <span class="voucher-label">发货凭证：</span>
                    <template v-if="getVoucherFiles(item, 'send').length">
                      <span v-for="(url, idx) in getVoucherFiles(item, 'send')" :key="idx" class="voucher-file" @click="viewVoucher(url)">文件{{ idx + 1 }}</span>
                    </template>
                    <span v-else class="voucher-empty">-</span>
                    <el-button data-mobile-inline-action data-mobile-action-tone="primary" type="primary" link size="small" v-permission="'rental-order:update'" @click="openVoucherDialog(item, 'send')">上传</el-button>
                  </div>
                </div>
                <OpsPlanNeighborFlow
                  class="neighbor-flow-slot"
                  :previous-renter="item.previousRenter"
                  :next-renter="item.nextRenter"
                  :can-query-tracking="canQueryTracking"
                  :can-import-tracking="canUpdateOrder"
                  :imported-nos="importedNos"
                  @track="openNeighborTrack"
                  @import-track="importNeighborTrack"
                />
                <div class="card-right" data-mobile-inline-actions>
                  <el-button v-if="scanWorkbenchEnabled && !item.plannedIncomingDirectShip && !item.plannedOutgoingDirectShip && !item.directShipToOrderId" data-mobile-inline-action type="primary" plain size="small" @click="openScanWorkbench(item)">扫码核验</el-button>
                  <span class="card-amount" v-if="item.totalRentalFee">¥{{ item.totalRentalFee }}</span>
                  <template v-if="item.pickupMethod === 'SELF'">
                    <el-button data-mobile-inline-action data-mobile-action-tone="warning" type="warning" size="small" @click="confirmSelfPickup(item)" v-if="canUpdateOrder">
                      确认已自提
                    </el-button>
                  </template>
                  <template v-else-if="isPlannedDirectShipTarget(item)">
                    <el-tag type="warning" effect="dark" size="small">等待上一租客直发</el-tag>
                    <el-button data-mobile-inline-action data-mobile-action-tone="warning" type="warning" size="small" @click="openPlannedDirectShip(item, 'incoming')" v-if="canUpdateOrder">
                      接收上一租客直发
                    </el-button>
                  </template>
                  <template v-else>
                    <SfShipmentActions v-if="canUpdateOrder" :order="item" @changed="refreshOpsPlan" @confirm-send="openSendDialog" />
                    <el-button data-mobile-inline-action data-mobile-action-tone="primary" type="primary" size="small" @click="openSendDialog(item)" v-if="canUpdateOrder && !item.trackingNoSend">
                      手工填写单号发货
                    </el-button>
                    <span v-else-if="item.trackingNoSend" class="tracking-done">已填单号</span>
                  </template>
                </div>
              </div>
            </div>
          </div>

          <!-- 正常待办 -->
          <div v-if="normalShipList.length" class="sub-section">
            <div class="sub-section-header">
              <el-icon><CircleCheck /></el-icon> 待处理（{{ normalShipList.length }}）
            </div>
            <div class="order-card-list">
              <div v-for="item in normalShipList" :key="item.id" class="order-card" :class="{ 'risk-alert-card': hasRiskAlert(item) }">
                <div class="ops-card-header">
                  <OpsPlanOrderStatusGrid
                    :item="item"
                    :can-generate-niuniu="canGenerateNiuniu(item)"
                    :track-signed-hint="item.trackSignedHint"
                    @generate-niuniu="openNiuniuGenerate"
                    @id-card-waive="openIdCardWaive"
                  />
                  <div class="card-device-summary">
                      <span class="card-equipment-name" :title="item.equipmentName">{{ item.equipmentName }}</span>
                      <span class="card-sn" :title="item.equipmentSn">{{ item.equipmentSn }}</span>
                      <el-tag v-if="item.pickupMethod === 'SELF'" size="small" type="warning" effect="dark" class="pickup-method-tag">自提</el-tag>
                      <el-button data-mobile-inline-action data-mobile-action-tone="warning"
                        v-if="item.equipmentId"
                        link type="warning" size="small" class="label-btn"
                        v-permission="'equipment:query'"
                        @click="openLabel(item)"
                      >设备标签</el-button>
                    </div>
                </div>
                <div class="card-left">
                  <div class="card-info">
                    <div class="card-customer-summary">
                      <span class="card-customer-name">{{ item.customerName }}</span>
                      <CopyableText class="card-customer-mobile" :value="item.customerMobile" label="手机号" />
                      <span class="create-user">创建人：{{ item.createUserName }}</span>
                    </div>
                    <div v-if="hasRecipientInfo(item)" class="card-recipient-summary" data-recipient-info>
                      <span class="recipient-label">收货信息：</span>
                      <span class="recipient-value">{{ formatRecipientInfo(item) }}</span>
                      <el-button data-mobile-inline-action data-mobile-action-tone="primary" class="recipient-copy-btn" link type="primary" size="small" @click="copyRecipientInfo(item)">复制</el-button>
                    </div>
                    <div v-if="item.niuniuDepositNo" class="card-niuniu-summary">
                      <span>牛牛免押：</span>
                      <CopyableText :value="item.niuniuDepositNo" label="牛牛免押号" />
                    </div>
                    <div class="card-platform-summary" aria-label="订单平台归属">
                      <span class="card-platform-context">运营：{{ formatPlatformMerchant(item.platformName, item.platformMerchantName) }}</span>
                      <span class="card-platform-context">免押：{{ formatPlatformMerchant(item.depositPlatformName, item.depositPlatformMerchantName) }}</span>
                    </div>
                  </div>
                  <div class="card-dates">
                    <span>租期：{{ item.startDate }} ~ {{ item.endDate }}</span>
                    <el-tooltip v-if="item.leaseDatesUnconfirmed" content="闲管家同步时占位的假日期，闲鱼公开接口没透传真实租期，请人工核实后改成实际租期" placement="top">
                      <el-tag type="danger" size="small" effect="dark">租期待核实</el-tag>
                    </el-tooltip>
                    <span class="date-divider">|</span>
                    <span class="date-label">计划寄出：</span>
                    <span class="date-value">{{ item.planDate }}</span>
                    <span class="date-divider">|</span>
                    <span class="date-label">发货时效：</span>
                    <span class="date-value">{{ getShipDays(item) }}天</span>
                  </div>
                  <!-- 已直发下家：本单停在退货中不是漏点了，是机器直接寄给下一位了。
                       不标出来的话，运营看到一张卡住的单只会以为是忘了操作 -->
                  <div v-if="item.directShipToOrderId" class="card-direct-ship">
                    <el-tag type="warning" size="small" effect="dark">已直发下家 · 待验机</el-tag>
                    <span class="ds-text">
                      发给 {{ item.directShipToCustomerName || '下一位租客' }}
                      <template v-if="item.directShipToOrderNo">（{{ item.directShipToOrderNo }}）</template>
                    </span>
                  </div>
                  <!-- 随机配件：仓库照着这行装箱，放在凭证上方最显眼 -->
                  <OpsPlanAccessorySummary :summary="item.accessorySummary" />
                  <div class="card-voucher" data-mobile-inline-actions>
                    <span class="voucher-label">发货凭证：</span>
                    <template v-if="getVoucherFiles(item, 'send').length">
                      <span v-for="(url, idx) in getVoucherFiles(item, 'send')" :key="idx" class="voucher-file" @click="viewVoucher(url)">文件{{ idx + 1 }}</span>
                    </template>
                    <span v-else class="voucher-empty">-</span>
                    <el-button data-mobile-inline-action data-mobile-action-tone="primary" type="primary" link size="small" v-permission="'rental-order:update'" @click="openVoucherDialog(item, 'send')">上传</el-button>
                  </div>
                </div>
                <OpsPlanNeighborFlow
                  class="neighbor-flow-slot"
                  :previous-renter="item.previousRenter"
                  :next-renter="item.nextRenter"
                  :can-query-tracking="canQueryTracking"
                  :can-import-tracking="canUpdateOrder"
                  :imported-nos="importedNos"
                  @track="openNeighborTrack"
                  @import-track="importNeighborTrack"
                />
                <div class="card-right" data-mobile-inline-actions>
                  <el-button v-if="scanWorkbenchEnabled && !item.plannedIncomingDirectShip && !item.plannedOutgoingDirectShip && !item.directShipToOrderId" data-mobile-inline-action type="primary" plain size="small" @click="openScanWorkbench(item)">扫码核验</el-button>
                  <span class="card-amount" v-if="item.totalRentalFee">¥{{ item.totalRentalFee }}</span>
                  <template v-if="item.pickupMethod === 'SELF'">
                    <el-button data-mobile-inline-action data-mobile-action-tone="warning" type="warning" size="small" @click="confirmSelfPickup(item)" v-if="canUpdateOrder">
                      确认已自提
                    </el-button>
                  </template>
                  <template v-else-if="isPlannedDirectShipTarget(item)">
                    <el-tag type="warning" effect="dark" size="small">等待上一租客直发</el-tag>
                    <el-button data-mobile-inline-action data-mobile-action-tone="warning" type="warning" size="small" @click="openPlannedDirectShip(item, 'incoming')" v-if="canUpdateOrder">
                      接收上一租客直发
                    </el-button>
                  </template>
                  <template v-else>
                    <SfShipmentActions v-if="canUpdateOrder" :order="item" @changed="refreshOpsPlan" @confirm-send="openSendDialog" />
                    <el-button data-mobile-inline-action data-mobile-action-tone="primary" type="primary" size="small" @click="openSendDialog(item)" v-if="canUpdateOrder && !item.trackingNoSend">
                      手工填写单号发货
                    </el-button>
                  </template>
                </div>
              </div>
            </div>
          </div>
        </template>
      </div>

      <!-- 送达待办 -->
      <div v-else-if="activeSubTab === 'deliver'" class="plan-section">
        <div class="section-header">
          <div class="section-title">
            <el-icon class="section-icon" style="color:var(--workbench-primary);"><Top /></el-icon>
            <span>送达待办</span>
            <el-tag v-if="planData.toDeliverOverdueCount" size="small" type="danger" class="overdue-badge">
              逾期 {{ planData.toDeliverOverdueCount }}
            </el-tag>
          </div>
          <span class="section-count">共 {{ planData.toDeliver?.length || 0 }} 单</span>
        </div>

        <div v-if="!planData.toDeliver?.length" class="empty-state">
          <el-empty description="暂无待送达订单" :image-size="80" />
        </div>

        <template v-else>
          <div v-if="overdueDeliverList.length" class="sub-section">
            <div class="sub-section-header overdue-header">
              <el-icon><WarningFilled /></el-icon> 已逾期（{{ overdueDeliverList.length }}）
            </div>
            <div class="order-card-list">
              <div v-for="item in overdueDeliverList" :key="item.id" class="order-card card-overdue" :class="{ 'risk-alert-card': hasRiskAlert(item) }">
                <div class="ops-card-header">
                  <OpsPlanOrderStatusGrid
                    :item="item"
                    :can-generate-niuniu="canGenerateNiuniu(item)"
                    :track-signed-hint="item.trackSignedHint"
                    @generate-niuniu="openNiuniuGenerate"
                    @id-card-waive="openIdCardWaive"
                  />
                  <div class="card-device-summary">
                      <span class="card-equipment-name" :title="item.equipmentName">{{ item.equipmentName }}</span>
                      <span class="card-sn" :title="item.equipmentSn">{{ item.equipmentSn }}</span>
                      <el-button data-mobile-inline-action data-mobile-action-tone="warning"
                        v-if="item.equipmentId"
                        link type="warning" size="small" class="label-btn"
                        v-permission="'equipment:query'"
                        @click="openLabel(item)"
                      >设备标签</el-button>
                    </div>
                </div>
                <div class="card-left">
                  <div class="card-info">
                    <div class="card-customer-summary">
                      <span class="card-customer-name">{{ item.customerName }}</span>
                      <CopyableText class="card-customer-mobile" :value="item.customerMobile" label="手机号" />
                      <span class="create-user">创建人：{{ item.createUserName }}</span>
                    </div>
                    <div v-if="hasRecipientInfo(item)" class="card-recipient-summary" data-recipient-info>
                      <span class="recipient-label">收货信息：</span>
                      <span class="recipient-value">{{ formatRecipientInfo(item) }}</span>
                      <el-button data-mobile-inline-action data-mobile-action-tone="primary" class="recipient-copy-btn" link type="primary" size="small" @click="copyRecipientInfo(item)">复制</el-button>
                    </div>
                    <div v-if="item.niuniuDepositNo" class="card-niuniu-summary">
                      <span>牛牛免押：</span>
                      <CopyableText :value="item.niuniuDepositNo" label="牛牛免押号" />
                    </div>
                    <div class="card-platform-summary" aria-label="订单平台归属">
                      <span class="card-platform-context">运营：{{ formatPlatformMerchant(item.platformName, item.platformMerchantName) }}</span>
                      <span class="card-platform-context">免押：{{ formatPlatformMerchant(item.depositPlatformName, item.depositPlatformMerchantName) }}</span>
                    </div>
                  </div>
                  <div class="card-dates">
                    <span>租期：{{ item.startDate }} ~ {{ item.endDate }}</span>
                    <el-tooltip v-if="item.leaseDatesUnconfirmed" content="闲管家同步时占位的假日期，闲鱼公开接口没透传真实租期，请人工核实后改成实际租期" placement="top">
                      <el-tag type="danger" size="small" effect="dark">租期待核实</el-tag>
                    </el-tooltip>
                    <span class="date-divider">|</span>
                    <span class="date-label">计划送达：</span>
                    <span class="date-value">{{ item.planDate }}</span>
                    <el-tag size="small" type="danger" class="overdue-tag">已逾期</el-tag>
                  </div>
                  <div class="card-tracking" v-if="normalizeTrackingNo(item.trackingNoSend)" data-ops-tracking-actions>
                    <span class="tracking-label">发货快递：</span>
                    <CopyableText class="tracking-value" :value="item.trackingNoSend" label="发货单号" />
                    <button type="button" data-ops-tracking-action data-mobile-action-tone="primary" v-if="item.trackingNoSend && !isJdTracking(item.trackingNoSend)"   @click.stop="openTrack(item, 'send')">跟踪</button>
                    <button type="button" data-ops-tracking-action data-mobile-action-tone="success" v-if="item.trackingNoSend && isJdTracking(item.trackingNoSend)"   @click.stop="openJdTrack(item.trackingNoSend, item.id)">京东</button>
                    <button type="button" data-ops-tracking-action :data-mobile-action-tone="isJdImported(item.trackingNoSend) ? 'success' : 'warning'" v-if="item.trackingNoSend && isJdTracking(item.trackingNoSend)" v-permission="'rental-order:update'"  @click.stop="openJdImport(item.trackingNoSend, item.id)">录入</button>
                    <SfWaybillFeeStatus v-if="item.status === 'SHIPPED' || item.status === 'DELIVERED'" :order="item" @changed="refreshOpsPlan" />
                  </div>
                  <div class="card-tracking" v-else data-ops-tracking-actions>
                    <span class="tracking-label">发货快递：</span>
                    <span v-if="editingSendId !== item.id" class="tracking-value">-</span>
                    <el-input v-else v-model="editSendNo" size="small" class="tracking-input" placeholder="输入单号" />
                    <button type="button" data-ops-tracking-action data-mobile-action-tone="primary" v-if="editingSendId !== item.id" v-permission="'rental-order:update'"   @click.stop="startEditSend(item)">填写</button>
                    <template v-if="editingSendId === item.id">
                      <button type="button" data-ops-tracking-action data-mobile-action-tone="primary" v-permission="'rental-order:update'"   @click.stop="saveSend(item)">保存</button>
                      <button type="button" data-ops-tracking-action data-mobile-action-tone="neutral"  @click.stop="editingSendId = null">取消</button>
                    </template>
                  </div>
                </div>
                <OpsPlanNeighborFlow
                  class="neighbor-flow-slot"
                  :previous-renter="item.previousRenter"
                  :next-renter="item.nextRenter"
                  :can-query-tracking="canQueryTracking"
                  :can-import-tracking="canUpdateOrder"
                  :imported-nos="importedNos"
                  @track="openNeighborTrack"
                  @import-track="importNeighborTrack"
                />
                <div class="card-right" data-mobile-inline-actions>
                  <el-button v-if="scanWorkbenchEnabled && !item.plannedIncomingDirectShip && !item.plannedOutgoingDirectShip && !item.directShipToOrderId" data-mobile-inline-action type="primary" plain size="small" @click="openScanWorkbench(item)">扫码核验</el-button>
                  <span class="card-amount" v-if="item.totalRentalFee">¥{{ item.totalRentalFee }}</span>
                  <el-tag v-if="item.trackSignedHint" type="success" size="small" style="margin-bottom:6px;">轨迹已签收</el-tag>
                  <el-button data-mobile-inline-action data-mobile-action-tone="primary" type="primary" size="small" @click="handleDeliver(item)" v-if="canUpdateOrder">
                    确认送达
                  </el-button>
                </div>
              </div>
            </div>
          </div>

          <div v-if="normalDeliverList.length" class="sub-section">
            <div class="sub-section-header">
              <el-icon><CircleCheck /></el-icon> 待处理（{{ normalDeliverList.length }}）
            </div>
            <div class="order-card-list">
              <div v-for="item in normalDeliverList" :key="item.id" class="order-card" :class="{ 'risk-alert-card': hasRiskAlert(item) }">
                <div class="ops-card-header">
                  <OpsPlanOrderStatusGrid
                    :item="item"
                    :can-generate-niuniu="canGenerateNiuniu(item)"
                    :track-signed-hint="item.trackSignedHint"
                    @generate-niuniu="openNiuniuGenerate"
                    @id-card-waive="openIdCardWaive"
                  />
                  <div class="card-device-summary">
                      <span class="card-equipment-name" :title="item.equipmentName">{{ item.equipmentName }}</span>
                      <span class="card-sn" :title="item.equipmentSn">{{ item.equipmentSn }}</span>
                      <el-button data-mobile-inline-action data-mobile-action-tone="warning"
                        v-if="item.equipmentId"
                        link type="warning" size="small" class="label-btn"
                        v-permission="'equipment:query'"
                        @click="openLabel(item)"
                      >设备标签</el-button>
                    </div>
                </div>
                <div class="card-left">
                  <div class="card-info">
                    <div class="card-customer-summary">
                      <span class="card-customer-name">{{ item.customerName }}</span>
                      <CopyableText class="card-customer-mobile" :value="item.customerMobile" label="手机号" />
                      <span class="create-user">创建人：{{ item.createUserName }}</span>
                    </div>
                    <div v-if="hasRecipientInfo(item)" class="card-recipient-summary" data-recipient-info>
                      <span class="recipient-label">收货信息：</span>
                      <span class="recipient-value">{{ formatRecipientInfo(item) }}</span>
                      <el-button data-mobile-inline-action data-mobile-action-tone="primary" class="recipient-copy-btn" link type="primary" size="small" @click="copyRecipientInfo(item)">复制</el-button>
                    </div>
                    <div v-if="item.niuniuDepositNo" class="card-niuniu-summary">
                      <span>牛牛免押：</span>
                      <CopyableText :value="item.niuniuDepositNo" label="牛牛免押号" />
                    </div>
                    <div class="card-platform-summary" aria-label="订单平台归属">
                      <span class="card-platform-context">运营：{{ formatPlatformMerchant(item.platformName, item.platformMerchantName) }}</span>
                      <span class="card-platform-context">免押：{{ formatPlatformMerchant(item.depositPlatformName, item.depositPlatformMerchantName) }}</span>
                    </div>
                  </div>
                  <div class="card-dates">
                    <span>租期：{{ item.startDate }} ~ {{ item.endDate }}</span>
                    <el-tooltip v-if="item.leaseDatesUnconfirmed" content="闲管家同步时占位的假日期，闲鱼公开接口没透传真实租期，请人工核实后改成实际租期" placement="top">
                      <el-tag type="danger" size="small" effect="dark">租期待核实</el-tag>
                    </el-tooltip>
                    <span class="date-divider">|</span>
                    <span class="date-label">计划送达：</span>
                    <span class="date-value">{{ item.planDate }}</span>
                  </div>
                  <div class="card-tracking" v-if="normalizeTrackingNo(item.trackingNoSend)" data-ops-tracking-actions>
                    <span class="tracking-label">发货快递：</span>
                    <CopyableText class="tracking-value" :value="item.trackingNoSend" label="发货单号" />
                    <button type="button" data-ops-tracking-action data-mobile-action-tone="primary" v-if="item.trackingNoSend && !isJdTracking(item.trackingNoSend)"   @click.stop="openTrack(item, 'send')">跟踪</button>
                    <button type="button" data-ops-tracking-action data-mobile-action-tone="success" v-if="item.trackingNoSend && isJdTracking(item.trackingNoSend)"   @click.stop="openJdTrack(item.trackingNoSend, item.id)">京东</button>
                    <button type="button" data-ops-tracking-action :data-mobile-action-tone="isJdImported(item.trackingNoSend) ? 'success' : 'warning'" v-if="item.trackingNoSend && isJdTracking(item.trackingNoSend)" v-permission="'rental-order:update'"  @click.stop="openJdImport(item.trackingNoSend, item.id)">录入</button>
                    <SfWaybillFeeStatus v-if="item.status === 'SHIPPED' || item.status === 'DELIVERED'" :order="item" @changed="refreshOpsPlan" />
                  </div>
                  <div class="card-tracking" v-else data-ops-tracking-actions>
                    <span class="tracking-label">发货快递：</span>
                    <span v-if="editingSendId !== item.id" class="tracking-value">-</span>
                    <el-input v-else v-model="editSendNo" size="small" class="tracking-input" placeholder="输入单号" />
                    <button type="button" data-ops-tracking-action data-mobile-action-tone="primary" v-if="editingSendId !== item.id" v-permission="'rental-order:update'"   @click.stop="startEditSend(item)">填写</button>
                    <template v-if="editingSendId === item.id">
                      <button type="button" data-ops-tracking-action data-mobile-action-tone="primary" v-permission="'rental-order:update'"   @click.stop="saveSend(item)">保存</button>
                      <button type="button" data-ops-tracking-action data-mobile-action-tone="neutral"  @click.stop="editingSendId = null">取消</button>
                    </template>
                  </div>
                </div>
                <OpsPlanNeighborFlow
                  class="neighbor-flow-slot"
                  :previous-renter="item.previousRenter"
                  :next-renter="item.nextRenter"
                  :can-query-tracking="canQueryTracking"
                  :can-import-tracking="canUpdateOrder"
                  :imported-nos="importedNos"
                  @track="openNeighborTrack"
                  @import-track="importNeighborTrack"
                />
                <div class="card-right" data-mobile-inline-actions>
                  <el-button v-if="scanWorkbenchEnabled && !item.plannedIncomingDirectShip && !item.plannedOutgoingDirectShip && !item.directShipToOrderId" data-mobile-inline-action type="primary" plain size="small" @click="openScanWorkbench(item)">扫码核验</el-button>
                  <span class="card-amount" v-if="item.totalRentalFee">¥{{ item.totalRentalFee }}</span>
                  <el-tag v-if="item.trackSignedHint" type="success" size="small" style="margin-bottom:6px;">轨迹已签收</el-tag>
                  <el-button data-mobile-inline-action data-mobile-action-tone="primary" type="primary" size="small" @click="handleDeliver(item)" v-if="canUpdateOrder">
                    确认送达
                  </el-button>
                </div>
              </div>
            </div>
          </div>
        </template>
      </div>

      <!-- 寄回待办 -->
      <div v-else-if="activeSubTab === 'return'" class="plan-section">
        <div class="section-header">
          <div class="section-title">
            <el-icon class="section-icon return-icon"><Bottom /></el-icon>
            <span>寄回待办</span>
            <el-tag v-if="planData.toReturnOverdueCount" size="small" type="danger" class="overdue-badge">
              逾期 {{ planData.toReturnOverdueCount }}
            </el-tag>
          </div>
          <span class="section-count">共 {{ planData.toReturn?.length || 0 }} 单</span>
        </div>

        <div v-if="!planData.toReturn?.length" class="empty-state">
          <el-empty description="暂无待寄回订单" :image-size="80" />
        </div>

        <template v-else>
          <!-- 逾期分区 -->
          <div v-if="overdueReturnList.length" class="sub-section">
            <div class="sub-section-header overdue-header">
              <el-icon><WarningFilled /></el-icon> 已逾期（{{ overdueReturnList.length }}）
            </div>
            <div class="order-card-list">
              <div v-for="item in overdueReturnList" :key="item.id" class="order-card card-overdue" :class="{ 'risk-alert-card': hasRiskAlert(item) }">
                <div class="ops-card-header">
                  <OpsPlanOrderStatusGrid
                    :item="item"
                    :can-generate-niuniu="canGenerateNiuniu(item)"
                    :track-signed-hint="item.trackSignedHint"
                    @generate-niuniu="openNiuniuGenerate"
                    @id-card-waive="openIdCardWaive"
                  />
                  <div class="card-device-summary">
                      <span class="card-equipment-name" :title="item.equipmentName">{{ item.equipmentName }}</span>
                      <span class="card-sn" :title="item.equipmentSn">{{ item.equipmentSn }}</span>
                      <el-button data-mobile-inline-action data-mobile-action-tone="warning"
                        v-if="item.equipmentId"
                        link type="warning" size="small" class="label-btn"
                        v-permission="'equipment:query'"
                        @click="openLabel(item)"
                      >设备标签</el-button>
                    </div>
                </div>
                <div class="card-left">
                  <div class="card-info">
                    <div class="card-customer-summary">
                      <span class="card-customer-name">{{ item.customerName }}</span>
                      <CopyableText class="card-customer-mobile" :value="item.customerMobile" label="手机号" />
                      <span class="create-user">创建人：{{ item.createUserName }}</span>
                    </div>
                    <div v-if="hasRecipientInfo(item)" class="card-recipient-summary" data-recipient-info>
                      <span class="recipient-label">收货信息：</span>
                      <span class="recipient-value">{{ formatRecipientInfo(item) }}</span>
                      <el-button data-mobile-inline-action data-mobile-action-tone="primary" class="recipient-copy-btn" link type="primary" size="small" @click="copyRecipientInfo(item)">复制</el-button>
                    </div>
                    <div v-if="item.niuniuDepositNo" class="card-niuniu-summary">
                      <span>牛牛免押：</span>
                      <CopyableText :value="item.niuniuDepositNo" label="牛牛免押号" />
                    </div>
                    <div class="card-platform-summary" aria-label="订单平台归属">
                      <span class="card-platform-context">运营：{{ formatPlatformMerchant(item.platformName, item.platformMerchantName) }}</span>
                      <span class="card-platform-context">免押：{{ formatPlatformMerchant(item.depositPlatformName, item.depositPlatformMerchantName) }}</span>
                    </div>
                  </div>
                  <div class="card-dates">
                    <span>租期：{{ item.startDate }} ~ {{ item.endDate }}</span>
                    <el-tooltip v-if="item.leaseDatesUnconfirmed" content="闲管家同步时占位的假日期，闲鱼公开接口没透传真实租期，请人工核实后改成实际租期" placement="top">
                      <el-tag type="danger" size="small" effect="dark">租期待核实</el-tag>
                    </el-tooltip>
                    <span class="date-divider">|</span>
                    <span class="date-label">应归还：</span>
                    <span class="date-value">{{ getReturnDueDate(item) }}</span>
                    <span class="date-divider">|</span>
                    <span class="date-label">退货时效：</span>
                    <span class="date-value">{{ getReturnDays(item) }}天</span>
                    <el-tag size="small" type="danger" class="overdue-tag">已逾期</el-tag>
                  </div>
                </div>
                <OpsPlanNeighborFlow
                  class="neighbor-flow-slot"
                  :previous-renter="item.previousRenter"
                  :next-renter="item.nextRenter"
                  :can-query-tracking="canQueryTracking"
                  :can-import-tracking="canUpdateOrder"
                  :imported-nos="importedNos"
                  @track="openNeighborTrack"
                  @import-track="importNeighborTrack"
                />
                <div class="card-right" data-mobile-inline-actions>
                  <el-button v-if="scanWorkbenchEnabled && !item.plannedIncomingDirectShip && !item.plannedOutgoingDirectShip && !item.directShipToOrderId" data-mobile-inline-action type="primary" plain size="small" @click="openScanWorkbench(item)">扫码核验</el-button>
                  <span class="card-amount" v-if="item.totalRentalFee">¥{{ item.totalRentalFee }}</span>
                  <el-button v-if="canUpdateOrder && isPlannedDirectShipSource(item)" data-mobile-inline-action data-mobile-action-tone="warning" type="warning" size="small" @click="openPlannedDirectShip(item, 'outgoing')">
                    直发给下一租客
                  </el-button>
                  <el-button v-else-if="canUpdateOrder && !item.trackingNoReturn" data-mobile-inline-action data-mobile-action-tone="warning" type="warning" size="small" @click="openReturnDialog(item)">
                    填写单号寄回
                  </el-button>
                  <span v-else class="tracking-done">已填单号</span>
                </div>
              </div>
            </div>
          </div>

          <!-- 正常待办 -->
          <div v-if="normalReturnList.length" class="sub-section">
            <div class="sub-section-header">
              <el-icon><CircleCheck /></el-icon> 待处理（{{ normalReturnList.length }}）
            </div>
            <div class="order-card-list">
              <div v-for="item in normalReturnList" :key="item.id" class="order-card" :class="{ 'risk-alert-card': hasRiskAlert(item) }">
                <div class="ops-card-header">
                  <OpsPlanOrderStatusGrid
                    :item="item"
                    :can-generate-niuniu="canGenerateNiuniu(item)"
                    :track-signed-hint="item.trackSignedHint"
                    @generate-niuniu="openNiuniuGenerate"
                    @id-card-waive="openIdCardWaive"
                  />
                  <div class="card-device-summary">
                      <span class="card-equipment-name" :title="item.equipmentName">{{ item.equipmentName }}</span>
                      <span class="card-sn" :title="item.equipmentSn">{{ item.equipmentSn }}</span>
                      <el-button data-mobile-inline-action data-mobile-action-tone="warning"
                        v-if="item.equipmentId"
                        link type="warning" size="small" class="label-btn"
                        v-permission="'equipment:query'"
                        @click="openLabel(item)"
                      >设备标签</el-button>
                    </div>
                </div>
                <div class="card-left">
                  <div class="card-info">
                    <div class="card-customer-summary">
                      <span class="card-customer-name">{{ item.customerName }}</span>
                      <CopyableText class="card-customer-mobile" :value="item.customerMobile" label="手机号" />
                      <span class="create-user">创建人：{{ item.createUserName }}</span>
                    </div>
                    <div v-if="hasRecipientInfo(item)" class="card-recipient-summary" data-recipient-info>
                      <span class="recipient-label">收货信息：</span>
                      <span class="recipient-value">{{ formatRecipientInfo(item) }}</span>
                      <el-button data-mobile-inline-action data-mobile-action-tone="primary" class="recipient-copy-btn" link type="primary" size="small" @click="copyRecipientInfo(item)">复制</el-button>
                    </div>
                    <div v-if="item.niuniuDepositNo" class="card-niuniu-summary">
                      <span>牛牛免押：</span>
                      <CopyableText :value="item.niuniuDepositNo" label="牛牛免押号" />
                    </div>
                    <div class="card-platform-summary" aria-label="订单平台归属">
                      <span class="card-platform-context">运营：{{ formatPlatformMerchant(item.platformName, item.platformMerchantName) }}</span>
                      <span class="card-platform-context">免押：{{ formatPlatformMerchant(item.depositPlatformName, item.depositPlatformMerchantName) }}</span>
                    </div>
                  </div>
                  <div class="card-dates">
                    <span>租期：{{ item.startDate }} ~ {{ item.endDate }}</span>
                    <el-tooltip v-if="item.leaseDatesUnconfirmed" content="闲管家同步时占位的假日期，闲鱼公开接口没透传真实租期，请人工核实后改成实际租期" placement="top">
                      <el-tag type="danger" size="small" effect="dark">租期待核实</el-tag>
                    </el-tooltip>
                    <span class="date-divider">|</span>
                    <span class="date-label">应归还：</span>
                    <span class="date-value">{{ getReturnDueDate(item) }}</span>
                    <span class="date-divider">|</span>
                    <span class="date-label">退货时效：</span>
                    <span class="date-value">{{ getReturnDays(item) }}天</span>
                  </div>
                </div>
                <OpsPlanNeighborFlow
                  class="neighbor-flow-slot"
                  :previous-renter="item.previousRenter"
                  :next-renter="item.nextRenter"
                  :can-query-tracking="canQueryTracking"
                  :can-import-tracking="canUpdateOrder"
                  :imported-nos="importedNos"
                  @track="openNeighborTrack"
                  @import-track="importNeighborTrack"
                />
                <div class="card-right" data-mobile-inline-actions>
                  <el-button v-if="scanWorkbenchEnabled && !item.plannedIncomingDirectShip && !item.plannedOutgoingDirectShip && !item.directShipToOrderId" data-mobile-inline-action type="primary" plain size="small" @click="openScanWorkbench(item)">扫码核验</el-button>
                  <span class="card-amount" v-if="item.totalRentalFee">¥{{ item.totalRentalFee }}</span>
                  <el-button v-if="canUpdateOrder && isPlannedDirectShipSource(item)" data-mobile-inline-action data-mobile-action-tone="warning" type="warning" size="small" @click="openPlannedDirectShip(item, 'outgoing')">
                    直发给下一租客
                  </el-button>
                  <el-button v-else-if="canUpdateOrder" data-mobile-inline-action data-mobile-action-tone="warning" type="warning" size="small" @click="openReturnDialog(item)">
                    填写单号寄回
                  </el-button>
                </div>
              </div>
            </div>
          </div>
        </template>
      </div>

      <!-- 完结待办 -->
      <div v-else-if="activeSubTab === 'complete'" class="plan-section">
        <div class="section-header">
          <div class="section-title">
            <el-icon class="section-icon" style="color:#10b981;"><CircleCheck /></el-icon>
            <span>完结待办</span>
            <el-tag v-if="planData.toCompleteOverdueCount" size="small" type="danger" class="overdue-badge">
              逾期 {{ planData.toCompleteOverdueCount }}
            </el-tag>
          </div>
          <span class="section-count">共 {{ planData.toComplete?.length || 0 }} 单</span>
        </div>

        <div v-if="!planData.toComplete?.length" class="empty-state">
          <el-empty description="暂无待完结订单" :image-size="80" />
        </div>

        <template v-else>
          <div v-if="overdueCompleteList.length" class="sub-section">
            <div class="sub-section-header overdue-header">
              <el-icon><WarningFilled /></el-icon> 已逾期（{{ overdueCompleteList.length }}）
            </div>
            <div class="order-card-list">
              <div v-for="item in overdueCompleteList" :key="item.id" class="order-card card-overdue" :class="{ 'risk-alert-card': hasRiskAlert(item) }">
                <div class="ops-card-header">
                  <OpsPlanOrderStatusGrid
                    :item="item"
                    :can-generate-niuniu="canGenerateNiuniu(item)"
                    :track-signed-hint="item.trackSignedHint"
                    @generate-niuniu="openNiuniuGenerate"
                    @id-card-waive="openIdCardWaive"
                  />
                  <div class="card-device-summary">
                      <span class="card-equipment-name" :title="item.equipmentName">{{ item.equipmentName }}</span>
                      <span class="card-sn" :title="item.equipmentSn">{{ item.equipmentSn }}</span>
                      <el-button data-mobile-inline-action data-mobile-action-tone="warning"
                        v-if="item.equipmentId"
                        link type="warning" size="small" class="label-btn"
                        v-permission="'equipment:query'"
                        @click="openLabel(item)"
                      >设备标签</el-button>
                    </div>
                </div>
                <div class="card-left">
                  <div class="card-info">
                    <div class="card-customer-summary">
                      <span class="card-customer-name">{{ item.customerName }}</span>
                      <CopyableText class="card-customer-mobile" :value="item.customerMobile" label="手机号" />
                      <span class="create-user">创建人：{{ item.createUserName }}</span>
                    </div>
                    <div v-if="hasRecipientInfo(item)" class="card-recipient-summary" data-recipient-info>
                      <span class="recipient-label">收货信息：</span>
                      <span class="recipient-value">{{ formatRecipientInfo(item) }}</span>
                      <el-button data-mobile-inline-action data-mobile-action-tone="primary" class="recipient-copy-btn" link type="primary" size="small" @click="copyRecipientInfo(item)">复制</el-button>
                    </div>
                    <div v-if="item.niuniuDepositNo" class="card-niuniu-summary">
                      <span>牛牛免押：</span>
                      <CopyableText :value="item.niuniuDepositNo" label="牛牛免押号" />
                    </div>
                    <div class="card-platform-summary" aria-label="订单平台归属">
                      <span class="card-platform-context">运营：{{ formatPlatformMerchant(item.platformName, item.platformMerchantName) }}</span>
                      <span class="card-platform-context">免押：{{ formatPlatformMerchant(item.depositPlatformName, item.depositPlatformMerchantName) }}</span>
                    </div>
                  </div>
                  <div class="card-dates">
                    <span>租期：{{ item.startDate }} ~ {{ item.endDate }}</span>
                    <el-tooltip v-if="item.leaseDatesUnconfirmed" content="闲管家同步时占位的假日期，闲鱼公开接口没透传真实租期，请人工核实后改成实际租期" placement="top">
                      <el-tag type="danger" size="small" effect="dark">租期待核实</el-tag>
                    </el-tooltip>
                    <span class="date-divider">|</span>
                    <span class="date-label">计划完结：</span>
                    <span class="date-value">{{ item.planDate }}</span>
                    <el-tag size="small" type="danger" class="overdue-tag">已逾期</el-tag>
                  </div>
                  <div class="card-tracking" v-if="normalizeTrackingNo(item.trackingNoReturn)" data-ops-tracking-actions>
                    <span class="tracking-label">退货快递：</span>
                    <CopyableText class="tracking-value" :value="item.trackingNoReturn" label="退货单号" />
                    <button type="button" data-ops-tracking-action data-mobile-action-tone="primary" v-if="item.trackingNoReturn && !isJdTracking(item.trackingNoReturn)"   @click.stop="openTrack(item, 'return')">跟踪</button>
                    <button type="button" data-ops-tracking-action data-mobile-action-tone="success" v-if="item.trackingNoReturn && isJdTracking(item.trackingNoReturn)"   @click.stop="openJdTrack(item.trackingNoReturn, item.id)">京东</button>
                    <button type="button" data-ops-tracking-action :data-mobile-action-tone="isJdImported(item.trackingNoReturn) ? 'success' : 'warning'" v-if="item.trackingNoReturn && isJdTracking(item.trackingNoReturn)" v-permission="'rental-order:update'"  @click.stop="openJdImport(item.trackingNoReturn, item.id)">录入</button>
                  </div>
                  <!-- 已直发下家：本单停在退货中不是漏点了，是机器直接寄给下一位了。
                       不标出来的话，运营看到一张卡住的单只会以为是忘了操作 -->
                  <div v-if="item.directShipToOrderId" class="card-direct-ship">
                    <el-tag type="warning" size="small" effect="dark">已直发下家 · 待验机</el-tag>
                    <span class="ds-text">
                      发给 {{ item.directShipToCustomerName || '下一位租客' }}
                      <template v-if="item.directShipToOrderNo">（{{ item.directShipToOrderNo }}）</template>
                    </span>
                  </div>
                  <!-- 随机配件：仓库照着这行装箱，放在凭证上方最显眼 -->
                  <OpsPlanAccessorySummary :summary="item.accessorySummary" />
                  <div class="card-voucher" data-mobile-inline-actions>
                    <span class="voucher-label">收货凭证：</span>
                    <template v-if="getVoucherFiles(item, 'receive').length">
                      <span v-for="(url, idx) in getVoucherFiles(item, 'receive')" :key="idx" class="voucher-file" @click="viewVoucher(url)">文件{{ idx + 1 }}</span>
                    </template>
                    <span v-else class="voucher-empty">-</span>
                    <el-button data-mobile-inline-action data-mobile-action-tone="primary" type="primary" link size="small" v-permission="'rental-order:update'" @click="openVoucherDialog(item, 'receive')">上传</el-button>
                  </div>
                </div>
                <OpsPlanNeighborFlow
                  class="neighbor-flow-slot"
                  :previous-renter="item.previousRenter"
                  :next-renter="item.nextRenter"
                  :can-query-tracking="canQueryTracking"
                  :can-import-tracking="canUpdateOrder"
                  :imported-nos="importedNos"
                  @track="openNeighborTrack"
                  @import-track="importNeighborTrack"
                />
                <div class="card-right" data-mobile-inline-actions>
                  <el-button v-if="scanWorkbenchEnabled && !item.plannedIncomingDirectShip && !item.plannedOutgoingDirectShip && !item.directShipToOrderId" data-mobile-inline-action type="primary" plain size="small" @click="openScanWorkbench(item)">扫码核验</el-button>
                  <span class="card-amount" v-if="item.totalRentalFee">¥{{ item.totalRentalFee }}</span>
                  <el-tag v-if="item.trackSignedHint" type="success" size="small" style="margin-bottom:6px;">轨迹已签收</el-tag>
                  <el-button data-mobile-inline-action data-mobile-action-tone="primary" type="primary" size="small" @click="handleComplete(item)" v-if="canUpdateOrder">
                    完成订单
                  </el-button>
                </div>
              </div>
            </div>
          </div>

          <div v-if="normalCompleteList.length" class="sub-section">
            <div class="sub-section-header">
              <el-icon><CircleCheck /></el-icon> 待处理（{{ normalCompleteList.length }}）
            </div>
            <div class="order-card-list">
              <div v-for="item in normalCompleteList" :key="item.id" class="order-card" :class="{ 'risk-alert-card': hasRiskAlert(item) }">
                <div class="ops-card-header">
                  <OpsPlanOrderStatusGrid
                    :item="item"
                    :can-generate-niuniu="canGenerateNiuniu(item)"
                    :track-signed-hint="item.trackSignedHint"
                    @generate-niuniu="openNiuniuGenerate"
                    @id-card-waive="openIdCardWaive"
                  />
                  <div class="card-device-summary">
                      <span class="card-equipment-name" :title="item.equipmentName">{{ item.equipmentName }}</span>
                      <span class="card-sn" :title="item.equipmentSn">{{ item.equipmentSn }}</span>
                      <el-button data-mobile-inline-action data-mobile-action-tone="warning"
                        v-if="item.equipmentId"
                        link type="warning" size="small" class="label-btn"
                        v-permission="'equipment:query'"
                        @click="openLabel(item)"
                      >设备标签</el-button>
                    </div>
                </div>
                <div class="card-left">
                  <div class="card-info">
                    <div class="card-customer-summary">
                      <span class="card-customer-name">{{ item.customerName }}</span>
                      <CopyableText class="card-customer-mobile" :value="item.customerMobile" label="手机号" />
                      <span class="create-user">创建人：{{ item.createUserName }}</span>
                    </div>
                    <div v-if="hasRecipientInfo(item)" class="card-recipient-summary" data-recipient-info>
                      <span class="recipient-label">收货信息：</span>
                      <span class="recipient-value">{{ formatRecipientInfo(item) }}</span>
                      <el-button data-mobile-inline-action data-mobile-action-tone="primary" class="recipient-copy-btn" link type="primary" size="small" @click="copyRecipientInfo(item)">复制</el-button>
                    </div>
                    <div v-if="item.niuniuDepositNo" class="card-niuniu-summary">
                      <span>牛牛免押：</span>
                      <CopyableText :value="item.niuniuDepositNo" label="牛牛免押号" />
                    </div>
                    <div class="card-platform-summary" aria-label="订单平台归属">
                      <span class="card-platform-context">运营：{{ formatPlatformMerchant(item.platformName, item.platformMerchantName) }}</span>
                      <span class="card-platform-context">免押：{{ formatPlatformMerchant(item.depositPlatformName, item.depositPlatformMerchantName) }}</span>
                    </div>
                  </div>
                  <div class="card-dates">
                    <span>租期：{{ item.startDate }} ~ {{ item.endDate }}</span>
                    <el-tooltip v-if="item.leaseDatesUnconfirmed" content="闲管家同步时占位的假日期，闲鱼公开接口没透传真实租期，请人工核实后改成实际租期" placement="top">
                      <el-tag type="danger" size="small" effect="dark">租期待核实</el-tag>
                    </el-tooltip>
                    <span class="date-divider">|</span>
                    <span class="date-label">计划完结：</span>
                    <span class="date-value">{{ item.planDate }}</span>
                  </div>
                  <div class="card-tracking" v-if="normalizeTrackingNo(item.trackingNoReturn)" data-ops-tracking-actions>
                    <span class="tracking-label">退货快递：</span>
                    <CopyableText class="tracking-value" :value="item.trackingNoReturn" label="退货单号" />
                    <button type="button" data-ops-tracking-action data-mobile-action-tone="primary" v-if="item.trackingNoReturn && !isJdTracking(item.trackingNoReturn)"   @click.stop="openTrack(item, 'return')">跟踪</button>
                    <button type="button" data-ops-tracking-action data-mobile-action-tone="success" v-if="item.trackingNoReturn && isJdTracking(item.trackingNoReturn)"   @click.stop="openJdTrack(item.trackingNoReturn, item.id)">京东</button>
                    <button type="button" data-ops-tracking-action :data-mobile-action-tone="isJdImported(item.trackingNoReturn) ? 'success' : 'warning'" v-if="item.trackingNoReturn && isJdTracking(item.trackingNoReturn)" v-permission="'rental-order:update'"  @click.stop="openJdImport(item.trackingNoReturn, item.id)">录入</button>
                  </div>
                  <!-- 已直发下家：本单停在退货中不是漏点了，是机器直接寄给下一位了。
                       不标出来的话，运营看到一张卡住的单只会以为是忘了操作 -->
                  <div v-if="item.directShipToOrderId" class="card-direct-ship">
                    <el-tag type="warning" size="small" effect="dark">已直发下家 · 待验机</el-tag>
                    <span class="ds-text">
                      发给 {{ item.directShipToCustomerName || '下一位租客' }}
                      <template v-if="item.directShipToOrderNo">（{{ item.directShipToOrderNo }}）</template>
                    </span>
                  </div>
                  <!-- 随机配件：仓库照着这行装箱，放在凭证上方最显眼 -->
                  <OpsPlanAccessorySummary :summary="item.accessorySummary" />
                  <div class="card-voucher" data-mobile-inline-actions>
                    <span class="voucher-label">收货凭证：</span>
                    <template v-if="getVoucherFiles(item, 'receive').length">
                      <span v-for="(url, idx) in getVoucherFiles(item, 'receive')" :key="idx" class="voucher-file" @click="viewVoucher(url)">文件{{ idx + 1 }}</span>
                    </template>
                    <span v-else class="voucher-empty">-</span>
                    <el-button data-mobile-inline-action data-mobile-action-tone="primary" type="primary" link size="small" v-permission="'rental-order:update'" @click="openVoucherDialog(item, 'receive')">上传</el-button>
                  </div>
                </div>
                <OpsPlanNeighborFlow
                  class="neighbor-flow-slot"
                  :previous-renter="item.previousRenter"
                  :next-renter="item.nextRenter"
                  :can-query-tracking="canQueryTracking"
                  :can-import-tracking="canUpdateOrder"
                  :imported-nos="importedNos"
                  @track="openNeighborTrack"
                  @import-track="importNeighborTrack"
                />
                <div class="card-right" data-mobile-inline-actions>
                  <el-button v-if="scanWorkbenchEnabled && !item.plannedIncomingDirectShip && !item.plannedOutgoingDirectShip && !item.directShipToOrderId" data-mobile-inline-action type="primary" plain size="small" @click="openScanWorkbench(item)">扫码核验</el-button>
                  <span class="card-amount" v-if="item.totalRentalFee">¥{{ item.totalRentalFee }}</span>
                  <el-tag v-if="item.trackSignedHint" type="success" size="small" style="margin-bottom:6px;">轨迹已签收</el-tag>
                  <el-button data-mobile-inline-action data-mobile-action-tone="primary" type="primary" size="small" @click="handleComplete(item)" v-if="canUpdateOrder">
                    完成订单
                  </el-button>
                </div>
              </div>
            </div>
          </div>
        </template>
      </div>
    </div>
    </DataSurface>

    <!-- 发货弹窗 -->
    <el-dialog v-model="sendDialogVisible" title="填写发货单号" width="480px" class="workbench-sheet send-order-dialog workbench-sheet--compact" :close-on-click-modal="false">
      <div class="send-order-summary">
        <div class="summary-row">
          <span class="summary-label">订单编号</span>
          <span class="dialog-order-no">{{ sendTarget?.orderNo }}</span>
        </div>
        <div class="summary-row">
          <span class="summary-label">设备名称</span>
          <span class="summary-value">{{ sendTarget?.equipmentName }}</span>
        </div>
        <div class="summary-row">
          <span class="summary-label">客户信息</span>
          <span class="summary-value">{{ sendTarget?.customerName }} / {{ sendTarget?.customerMobile }}</span>
        </div>
      </div>
      <el-form label-width="112px" class="send-order-form">
        <el-form-item label="发货快递单号">
          <el-input v-model="sendTrackingNo" placeholder="选填" clearable />
        </el-form-item>
        <el-form-item v-if="sendXianguanjiaLinked" label="快递公司" required>
          <el-select
            v-model="sendXianguanjiaExpressCode"
            placeholder="该订单来自闲管家店铺，填了运单号必须选快递公司"
            filterable
            style="width: 100%"
            :loading="sendXianguanjiaLoading"
          >
            <el-option
              v-for="c in sendXianguanjiaCompanies"
              :key="c.code"
              :label="c.alias ? `${c.name}（${c.alias}）` : c.name"
              :value="c.code"
            />
          </el-select>
        </el-form-item>
        <el-form-item v-if="sendXianguanjiaAddresses.length" label="发货地址" required>
          <el-select
            v-model="sendXianguanjiaAddressId"
            placeholder="选择寄件地址"
            style="width: 100%"
            :loading="sendXianguanjiaLoading"
          >
            <el-option
              v-for="a in sendXianguanjiaAddresses"
              :key="a.id"
              :label="`${a.label}（${a.contactName} ${a.contactMobile}）`"
              :value="a.id"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="发货时效(天)">
          <el-input-number
            v-model="sendEstimateDays"
            :min="0"
            placeholder="留空默认1天"
            :precision="0"
            :controls="true"
            class="send-cost-input"
          />
        </el-form-item>
        <el-form-item label="寄件成本">
          <el-input-number
            v-model="sendCost"
            :min="0"
            :precision="2"
            :controls="false"
            placeholder="0.00"
            class="send-cost-input"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="sendDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="handleSendSubmit" :loading="sendSubmitting">确认发货</el-button>
      </template>
    </el-dialog>

    <!-- 退货弹窗 -->
    <el-dialog v-model="returnDialogVisible" title="填写退货单号" width="480px" class="workbench-sheet workbench-sheet--compact" :close-on-click-modal="false">
      <el-form label-width="112px" class="send-order-form">
        <el-form-item label="订单编号">
          <span class="dialog-order-no">{{ returnTarget?.orderNo }}</span>
        </el-form-item>
        <el-form-item label="设备名称">
          <span>{{ returnTarget?.equipmentName }}</span>
        </el-form-item>
        <el-form-item label="客户信息">
          <span>{{ returnTarget?.customerName }} / {{ returnTarget?.customerMobile }}</span>
        </el-form-item>
        <el-form-item label="退货快递单号">
          <el-input v-model="returnTrackingNo" placeholder="选填" clearable />
        </el-form-item>
        <el-form-item label="退货时效(天)">
          <el-input-number
            v-model="returnEstimateDays"
            :min="0"
            placeholder="留空默认1天"
            :precision="0"
            :controls="true"
            class="send-cost-input"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="returnDialogVisible = false">取消</el-button>
        <el-button type="warning" @click="handleReturnSubmit" :loading="returnSubmitting">确认寄回</el-button>
      </template>
    </el-dialog>

    <!-- 已保存直发计划的两个入口共用同一个确认弹窗；只提交一次原子联动接口。 -->
    <el-dialog
      v-model="directShipDialogVisible"
      title="录入上一租客直发单号"
      width="92%"
      style="max-width: 980px"
      class="workbench-sheet workbench-sheet--standard direct-ship-dialog"
      :close-on-click-modal="false"
      @closed="clearDirectShipCountdown"
    >
      <el-alert
        type="warning"
        :closable="false"
        show-icon
        title="这是上一租客直发单号，仓库不要再发相机"
        description="确认后会同时登记上一单寄回、下一单寄出，并执行排机看板中已保存的直发计划。"
        class="direct-ship-warning"
      />
      <div v-if="directShipContextLoading" class="direct-ship-loading">正在校验绿色直发计划与排期…</div>
      <template v-else-if="directShipContext">
        <div class="direct-ship-flow">
          <strong>{{ directShipContext.fromOrder?.orderNo || '-' }}</strong>
          <span>上一租客直发</span>
          <strong>{{ directShipContext.toOrder?.orderNo || '-' }}</strong>
          <em>设备 {{ directShipContext.equipmentSn || '-' }}</em>
        </div>
        <section class="direct-ship-timeline" aria-label="设备排期">
          <div class="direct-ship-timeline-head">
            <strong>设备排期</strong>
            <span>蓝色租期 · 紫色寄出 · 橙色寄回 · 深绿色直发</span>
            <div class="direct-ship-timeline-actions">
              <el-button link size="small" @click="moveDirectShipTimeline(-7)">前 7 天</el-button>
              <el-button link size="small" @click="moveDirectShipTimeline(7)">后 7 天</el-button>
              <el-button link size="small" @click="moveDirectShipTimeline(0)">返回交接日</el-button>
            </div>
          </div>
          <div class="direct-ship-timeline-grid">
            <div v-for="day in directShipContext.timeline || []" :key="day.date" :class="directShipTimelineClass(day)" :title="`${day.date} ${day.state}`">
              <span>{{ directShipDayLabel(day) }}</span>
              <i v-if="day.state === 'DIRECT_SHIP_PLANNED'">直</i>
            </div>
          </div>
          <p v-if="directShipContext.handoffStartDate" class="direct-ship-handoff">绿色交接：{{ directShipContext.handoffStartDate }} 至 {{ directShipContext.handoffEndDate }}</p>
        </section>
        <div class="direct-ship-order-cards">
          <article v-for="card in directShipOrderCards" :key="card.label" :class="['direct-ship-order-card', { 'is-current': card.label === '当前单' }]">
            <span>{{ card.label }}</span>
            <strong>{{ card.value?.anonymous ? '其他订单占用' : (card.value?.orderNo || '无相邻订单') }}</strong>
            <em>{{ card.value?.anonymous ? '订单信息无权限查看' : (card.value?.customerName || '-') }}</em>
            <p>{{ formatDirectShipPeriod(card.value) }}</p>
            <small v-if="card.value && !card.value.anonymous">寄出 {{ card.value.sendEstimateDays ?? '-' }} 天 · 寄回 {{ card.value.returnEstimateDays ?? '-' }} 天</small>
          </article>
        </div>
        <div class="direct-ship-summary">
          <div><span>上一单</span><strong>{{ directShipContext.fromOrder?.orderNo || '-' }}</strong><em>{{ directShipContext.fromOrder?.customerName || '-' }} · {{ formatDirectShipPeriod(directShipContext.fromOrder) }}</em></div>
          <div><span>下一单</span><strong>{{ directShipContext.toOrder?.orderNo || '-' }}</strong><em>{{ directShipContext.toOrder?.customerName || '-' }} · {{ formatDirectShipPeriod(directShipContext.toOrder) }}</em></div>
          <div><span>上一单地址</span><strong>{{ directShipContext.fromOrder?.anonymous ? '无权限查看' : (String(directShipContext.fromOrder?.customerAddress || '').trim() || '未填写') }}</strong></div>
          <div><span>下一单收件人</span><strong>{{ hasRecipientInfo(directShipTarget) ? formatRecipientInfo(directShipTarget) : (directShipContext.toOrder?.customerName || '-') }}</strong></div>
        </div>
      </template>
      <el-form v-if="directShipContext" label-width="126px" class="send-order-form direct-ship-form">
        <el-form-item label="共享快递单号" required>
          <el-input v-model="directShipTrackingNo" placeholder="上一单寄回与下一单寄出使用同一单号" clearable />
        </el-form-item>
        <el-form-item label="实际发出日期" required>
          <el-date-picker
            v-model="directShipActualShipDate"
            type="date"
            value-format="YYYY-MM-DD"
            placeholder="默认当天，可补录过去日期"
            :disabled-date="disableDirectShipActualShipDate"
          />
          <span class="direct-ship-hint">可补录上一单租期结束日至今天的真实发出日期</span>
        </el-form-item>
        <el-form-item label="预计送达日期" required>
          <el-date-picker
            v-model="directShipExpectedDeliveryDate"
            type="date"
            value-format="YYYY-MM-DD"
            placeholder="运营确认预计送达日期"
            :disabled-date="disableDirectShipExpectedDeliveryDate"
            :disabled="!directShipActualShipDate"
          />
          <span class="direct-ship-hint">不得早于实际发出日期，且须早于下一单 {{ directShipContext.toOrder?.startDate || '-' }} 起租；确认后按实际行程回写两单时效</span>
          <span v-if="directShipActualShipDate && directShipExpectedDeliveryDate === directShipActualShipDate" class="direct-ship-date-warning">同日送达，请人工核实到达时间。</span>
          <span v-if="!hasAvailableDirectShipExpectedDate" class="direct-ship-date-warning">当前实际发出日期与下一单起租日之间没有可选到达日，请补录更早的实际发出日期。</span>
        </el-form-item>
        <el-form-item label="下一单寄件成本">
          <el-input-number v-model="directShipSendCost" :min="0" :max="20" :precision="2" :controls="false" />
          <span class="direct-ship-hint">默认 8 元，可修改</span>
        </el-form-item>
        <el-form-item v-if="directShipXianguanjiaLinked" label="快递公司" required>
          <el-select v-model="directShipXianguanjiaExpressCode" filterable style="width:100%" placeholder="选择闲管家快递公司">
            <el-option v-for="company in directShipXianguanjiaCompanies" :key="company.code" :label="company.name" :value="company.code" />
          </el-select>
        </el-form-item>
        <el-form-item v-if="directShipXianguanjiaAddresses.length" label="发货地址" required>
          <el-select v-model="directShipXianguanjiaAddressId" style="width:100%" placeholder="选择寄件地址">
            <el-option v-for="address in directShipXianguanjiaAddresses" :key="address.id" :label="`${address.label}（${address.contactName} ${address.contactMobile}）`" :value="address.id" />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="directShipDialogVisible = false">取消</el-button>
        <el-button
          type="warning"
          :loading="directShipSubmitting"
          :disabled="directShipCountdown > 0 || !String(directShipTrackingNo || '').trim() || !directShipActualShipDate || !directShipExpectedDeliveryDate"
          @click="submitPlannedDirectShip"
        >
          {{ directShipCountdown > 0 ? `请阅读 ${directShipCountdown} 秒` : '确认直发并联动两单' }}
        </el-button>
      </template>
    </el-dialog>

    <OrderCompleteDialog ref="orderCompleteRef" @completed="loadData" />

    <TrackDialog v-if="trackVisible" v-model="trackVisible" ref="trackRef" />
    <JdTrackDialog ref="jdTrackRef" v-model="jdTrackVisible" @imported="checkJdImported" />
    <!-- 凭证编辑弹窗 -->
    <el-dialog
      v-model="voucherDialogVisible"
      :title="voucherDialogTitle"
      width="500px"
      class="workbench-sheet voucher-sheet workbench-sheet--standard"
      :close-on-click-modal="false"
      :close-on-press-escape="!voucherSubmitting"
      :show-close="!voucherSubmitting"
      @open="initVoucherDialog"
      @closed="resetVoucherDialog"
    >
      <el-upload
        ref="voucherUploadRef"
        :file-list="voucherFileList"
        :auto-upload="false"
        :on-change="onVoucherFileChange"
        :on-remove="onVoucherFileRemove"
        :on-preview="handleVoucherPreview"
        multiple
        accept="image/*,video/*"
        list-type="picture-card"
      >
        <el-icon><Plus /></el-icon>
      </el-upload>
      <div v-if="voucherSubmitting" class="voucher-progress-row">
        <el-progress :percentage="voucherProgress" :stroke-width="8" class="voucher-progress-bar" />
        <span class="voucher-speed">{{ voucherSpeed || '0.0 MB/s' }}</span>
      </div>
      <template #footer>
        <el-button @click="voucherDialogVisible = false" :disabled="voucherSubmitting">取消</el-button>
        <el-button type="primary" @click="submitVoucher" :loading="voucherSubmitting">保存</el-button>
      </template>
    </el-dialog>

    <!-- 运营记录弹窗 -->
    <el-dialog v-model="logDialogVisible" title="运营记录" width="700px" top="5vh" class="workbench-sheet ops-log-sheet workbench-sheet--wide" :close-on-click-modal="false" @open="loadLogs">
      <div class="log-filter">
        <div class="log-date-filter">
          <el-button :type="logDateScope === '' ? 'primary' : 'default'" size="small" @click="logDateScope = ''; loadLogs()">全部</el-button>
          <el-button :type="logDateScope === 'today' ? 'primary' : 'default'" size="small" @click="logDateScope = 'today'; loadLogs()">今日</el-button>
          <el-button :type="logDateScope === 'yesterday' ? 'primary' : 'default'" size="small" @click="logDateScope = 'yesterday'; loadLogs()">昨日</el-button>
          <el-button :type="logDateScope === '3days' ? 'primary' : 'default'" size="small" @click="logDateScope = '3days'; loadLogs()">最近3天</el-button>
        </div>
        <div class="log-search-box">
          <el-input v-model="logKeyword" placeholder="搜索订单号" style="width: 200px;" clearable @keyup.enter="loadLogs" />
          <el-button type="primary" @click="loadLogs">搜索</el-button>
        </div>
      </div>
      <div v-loading="logLoading" class="log-card-list">
        <div v-for="item in logRecords" :key="item.logId" class="log-card">
          <div class="log-card-header">
            <div class="log-card-left">
              <el-tag :type="actionTagType(item.action)" size="small" class="log-action-tag">{{ item.action }}</el-tag>
              <span class="log-time">{{ item.createTime }}</span>
            </div>
            <div class="log-card-right">
              <span class="log-operator"><el-icon><User /></el-icon>{{ item.operatorName || '-' }}</span>
            </div>
          </div>
          <div class="log-card-body">
            <div class="log-card-top">
              <span class="log-order-no">{{ item.orderNo }}</span>
              <span class="log-create-user" v-if="item.createUserName">创建人：{{ item.createUserName }}</span>
            </div>
            <div class="log-card-info">
              <span>{{ item.equipmentName || '-' }}</span>
              <span class="info-divider">|</span>
              <span>{{ item.customerName || '-' }}</span>
              <span class="info-divider">|</span>
              <span>{{ item.customerMobile || '-' }}</span>
              <span class="info-divider">|</span>
              <span v-if="item.startDate">租期：{{ item.startDate }} ~ {{ item.endDate }}</span>
              <el-tooltip v-if="item.leaseDatesUnconfirmed" content="闲管家同步时占位的假日期，请人工核实后改成实际租期" placement="top">
                <el-tag type="danger" size="small" effect="dark">待核实</el-tag>
              </el-tooltip>
            </div>
          </div>
          <div class="log-card-footer" v-if="item.orderId">
            <div class="tracking-row" data-mobile-inline-actions>
              <span class="tracking-label">发货单号：</span>
              <span v-if="editingSendId !== item.logId" class="tracking-value">{{ item.trackingNoSend || '-' }}</span>
              <el-input v-else v-model="editSendNo" size="small" class="tracking-input" placeholder="输入单号" />
              <el-button data-mobile-inline-action data-mobile-action-tone="primary" v-if="editingSendId !== item.logId" v-permission="'rental-order:update'" class="tracking-edit-btn" type="primary" link size="small" @click="startEditSend(item)">修改</el-button>
              <template v-if="editingSendId === item.logId">
                <el-button data-mobile-inline-action data-mobile-action-tone="primary" v-permission="'rental-order:update'" type="primary" link size="small" @click="saveSend(item)">保存</el-button>
                <el-button data-mobile-inline-action data-mobile-action-tone="neutral" link size="small" @click="editingSendId = null">取消</el-button>
              </template>
              <span class="tracking-timeliness" v-if="item.sendEstimateDays !== undefined">发货时效：{{ item.sendEstimateDays !== null && item.sendEstimateDays !== undefined ? item.sendEstimateDays : 'null' }}天</span>
            </div>
            <div class="tracking-row" data-mobile-inline-actions>
              <span class="tracking-label">退货单号：</span>
              <span v-if="editingReturnId !== item.logId" class="tracking-value">{{ item.trackingNoReturn || '-' }}</span>
              <el-input v-else v-model="editReturnNo" size="small" class="tracking-input" placeholder="输入单号" />
              <el-button data-mobile-inline-action data-mobile-action-tone="primary" v-if="editingReturnId !== item.logId" v-permission="'rental-order:update'" class="tracking-edit-btn" type="primary" link size="small" @click="startEditReturn(item)">修改</el-button>
              <template v-if="editingReturnId === item.logId">
                <el-button data-mobile-inline-action data-mobile-action-tone="primary" v-permission="'rental-order:update'" type="primary" link size="small" @click="saveReturn(item)">保存</el-button>
                <el-button data-mobile-inline-action data-mobile-action-tone="neutral" link size="small" @click="editingReturnId = null">取消</el-button>
              </template>
              <span class="tracking-timeliness" v-if="item.returnEstimateDays !== undefined">退货时效：{{ item.returnEstimateDays !== null && item.returnEstimateDays !== undefined ? item.returnEstimateDays : 'null' }}天</span>
            </div>
          </div>
        </div>
        <el-empty v-if="!logLoading && logRecords.length === 0" description="暂无运营记录" :image-size="80" />
      </div>
      <PaginationBar v-if="logTotal > logPageSize"
          v-model:current-page="logPage"
          v-model:page-size="logPageSize"
          :total="logTotal"
          :page-sizes="[10, 20, 50]"
          @size-change="loadLogs"
          @current-change="loadLogs"
      />
    </el-dialog>

    <teleport to="body">
    <div v-if="previewVisible" class="preview-overlay" @click.self="closePreview">
      <div class="preview-topbar">
        <button class="preview-close-btn" type="button" aria-label="关闭预览" @click.stop="closePreview">✕</button>
      </div>
      <div class="preview-content">
        <video
          v-if="isPreviewVideo"
          ref="previewVideoRef"
          :src="previewUrl"
          controls
          autoplay
          playsinline
          webkit-playsinline
          x5-playsinline
          controlsList="nofullscreen nodownload"
          disablePictureInPicture
          @click.stop
        />
        <img v-else :src="previewUrl" alt="" @click="closePreview" />
      </div>
    </div>
    </teleport>

    <NiuniuGenerateDialog ref="niuniuGenerateRef" @generated="loadData" />
    <IdCardWaiveDialog ref="idCardWaiveRef" @waived="loadData" />
    <EquipmentLabelDialog ref="labelRef" />
  </PageFrame>
</template>

<script setup>
import { ref, reactive, computed, onMounted, onUnmounted, nextTick, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { getOpsPlan, getOpsLogs, getOpsPlanDirectShipContext } from '@/api/opsPlan'
import { sendOrder, deliverOrder, returnOrder, updateOrder, updateOrderTracking, getXianguanjiaShipOptions, confirmSelfPickup as confirmSelfPickupOrder, directShipToNext } from '@/api/order'
import { getLogisticsList } from '@/api/logistics'
import { useRouter } from 'vue-router'
import { useScanWorkbenchCapability } from '@/composables/useScanWorkbenchCapability'
import { useUserStore } from '@/store/user'
import { useOpsPlanStore } from '@/store/opsPlan'
import { checkImported } from '@/api/logisticsTrack'
import { collectOpsPlanJdTrackingNos, getOrderTracking, isJdTracking, normalizeTrackingNo } from '@/utils/orderTracking'
import TrackDialog from '@/views/home/order/TrackDialog.vue'
import JdTrackDialog from '@/views/home/order/JdTrackDialog.vue'
import OpsPlanNeighborFlow from '@/components/OpsPlanNeighborFlow.vue'
import OpsPlanOrderStatusGrid from '@/components/OpsPlanOrderStatusGrid.vue'
import CopyableText from '@/components/ui/CopyableText.vue'
import OpsPlanAccessorySummary from '@/components/OpsPlanAccessorySummary.vue'
import OrderCompleteDialog from '@/components/OrderCompleteDialog.vue'
import NiuniuGenerateDialog from '@/components/NiuniuGenerateDialog.vue'
import IdCardWaiveDialog from '@/components/IdCardWaiveDialog.vue'
import EquipmentLabelDialog from '@/components/EquipmentLabelDialog.vue'
import SfShipmentActions from '@/components/SfShipmentActions.vue'
import SfWaybillFeeStatus from '@/components/SfWaybillFeeStatus.vue'
import { compressForUpload } from '@/utils/mediaCompress'
import { hasRiskAlert } from '@/utils/riskAlert'
import { uploadFile, deleteOssFile } from '@/api/oss'
import { normalizeEstimateDays } from '@/utils/estimateDays'
import { parseSendCost } from '@/utils/sendCost'
import { copyToClipboard } from '@/utils/clipboard'
import PageFrame from '@/components/ui/PageFrame.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import DataSurface from '@/components/ui/DataSurface.vue'
import ActionGroup from '@/components/ui/ActionGroup.vue'
import StatusBadge from '@/components/ui/StatusBadge.vue'
import PaginationBar from '@/components/ui/PaginationBar.vue'
import { opsActionDescriptors } from '@/config/coreOperations'
const userStore = useUserStore()
const scanRouter = useRouter()
const { enabled: scanWorkbenchEnabled } = useScanWorkbenchCapability()
const openScanWorkbench = item => scanRouter.push({ path: '/scan-workbench', query: {
  orderId: item.id, intent: ['PENDING', 'CONFIRMED'].includes(item.status) ? 'SEND' : 'RECEIVE'
} })
const opsPlanStore = useOpsPlanStore()
const canUpdateOrder = computed(() => userStore.hasPermission('rental-order:update'))
const canQueryTracking = computed(() => userStore.hasPermission('rental-order:list'))

// 明确显示订单生成时锁定的平台与商户快照，避免运营执行时只看到来源店铺而无法核对结算归属。
const formatPlatformMerchant = (platformName, merchantName) => {
  const platform = String(platformName || '').trim() || '未设置平台'
  const merchant = String(merchantName || '').trim()
  return merchant ? `${platform}（${merchant}）` : platform
}

const recipientParts = item => [item?.customerMobile, item?.customerName, item?.customerAddress]
  .map(value => String(value || '').trim())
  .filter(Boolean)
const hasRecipientInfo = item => recipientParts(item).length > 0
const formatRecipientInfo = item => recipientParts(item).join(' ')
const copyRecipientInfo = item => copyToClipboard(formatRecipientInfo(item))
const loading = ref(false)
const activeTab = ref('today')
const activeSubTab = ref('ship')
const updateTime = ref('')
const planData = reactive({
  toShip: [],
  toDeliver: [],
  toReturn: [],
  toComplete: [],
  toShipOverdueCount: 0,
  toDeliverOverdueCount: 0,
  toReturnOverdueCount: 0,
  toCompleteOverdueCount: 0
})

const tabCounts = reactive({
  today: 0,
  tomorrow: 0,
  dayafter: 0,
  '3days': 0,
  '7days': 0
})

// Send dialog
const sendDialogVisible = ref(false)
const sendTarget = ref(null)
const sendTrackingNo = ref('')
const sendCost = ref(0)
const sendEstimateDays = ref(1)
const sendSubmitting = ref(false)
// 该订单是否来自闲管家店铺；是的话填了运单号就必须选快递公司（闲管家发货接口强制要求）
const sendXianguanjiaLinked = ref(false)
const sendXianguanjiaLoading = ref(false)
const sendXianguanjiaCompanies = ref([])
const sendXianguanjiaExpressCode = ref('')
const sendXianguanjiaAddresses = ref([])
const sendXianguanjiaAddressId = ref('')

// Return dialog
const returnDialogVisible = ref(false)
const returnTarget = ref(null)
const returnTrackingNo = ref('')
const returnEstimateDays = ref(1)
const returnSubmitting = ref(false)

// 已保存的直发计划：寄回、寄出两个入口共用，前端只调用一次原子接口。
const directShipDialogVisible = ref(false)
const directShipTarget = ref(null)
const directShipContext = ref(null)
const directShipContextLoading = ref(false)
const directShipTimelineAnchor = ref('')
const directShipContextItemId = ref(null)
// Keep the clicked edge while the dialog timeline reloads; never fall back to the other edge on a middle order.
const directShipSelectedPlan = ref(null)
const directShipPlan = computed(() => directShipContext.value?.plan || directShipSelectedPlan.value || null)
const directShipTrackingNo = ref('')
const directShipActualShipDate = ref('')
const directShipExpectedDeliveryDate = ref('')
const directShipSendCost = ref(8)
const directShipSubmitting = ref(false)
const directShipCountdown = ref(0)
let directShipCountdownTimer = null
const directShipXianguanjiaLinked = ref(false)
const directShipXianguanjiaCompanies = ref([])
const directShipXianguanjiaExpressCode = ref('')
const directShipXianguanjiaAddresses = ref([])
const directShipXianguanjiaAddressId = ref('')

const toLocalDateText = value => {
  if (!value) return ''
  const date = value instanceof Date ? value : new Date(`${value}T00:00:00`)
  if (Number.isNaN(date.getTime())) return ''
  const pad = number => String(number).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

const directShipDayStart = value => value ? new Date(`${value}T00:00:00`) : null

const disableDirectShipActualShipDate = date => {
  const candidate = new Date(date)
  candidate.setHours(0, 0, 0, 0)
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const previousEnd = directShipDayStart(directShipContext.value?.fromOrder?.endDate)
  const nextStart = directShipDayStart(directShipContext.value?.toOrder?.startDate)
  return candidate > today || (previousEnd && candidate < previousEnd) || (nextStart && candidate >= nextStart)
}

const disableDirectShipExpectedDeliveryDate = date => {
  const candidate = new Date(date)
  candidate.setHours(0, 0, 0, 0)
  const actualShipDate = directShipDayStart(directShipActualShipDate.value)
  const nextStartDate = directShipDayStart(directShipContext.value?.toOrder?.startDate)
  return !actualShipDate || candidate < actualShipDate || (nextStartDate && candidate >= nextStartDate)
}

const hasAvailableDirectShipExpectedDate = computed(() => {
  const actualShipDate = directShipDayStart(directShipActualShipDate.value)
  const nextStartDate = directShipDayStart(directShipContext.value?.toOrder?.startDate)
  if (!actualShipDate || !nextStartDate) return true
  const firstExpected = new Date(actualShipDate)
  return firstExpected < nextStartDate
})

watch(directShipActualShipDate, value => {
  const expectedDate = directShipDayStart(directShipExpectedDeliveryDate.value)
  const actualDate = directShipDayStart(value)
  const nextStartDate = directShipDayStart(directShipContext.value?.toOrder?.startDate)
  if (expectedDate && (!actualDate || expectedDate < actualDate || (nextStartDate && expectedDate >= nextStartDate))) {
    directShipExpectedDeliveryDate.value = ''
  }
})

const orderCompleteRef = ref()

// Tracking
const trackVisible = ref(false)
const trackRef = ref(null)

const jdTrackRef = ref()
const jdTrackVisible = ref(false)
const importedNos = ref([])

const findRealUrl = (file) => file._realUrl || file.originalUrl || file.url

const previewUrl = ref('')
const previewFileName = ref('')
const previewVisible = ref(false)
const previewVideoRef = ref(null)

const isPreviewVideo = computed(() => {
  const name = previewFileName.value || ''
  const ext = name.split('.').pop()?.toLowerCase()
  return ['mp4', 'webm', 'ogg', 'mov', 'avi', 'wmv', 'flv', 'mkv'].includes(ext)
})

function closePreview() {
  if (previewVideoRef.value) {
    previewVideoRef.value.pause()
    previewVideoRef.value.removeAttribute('src')
  }
  previewFileName.value = ''
  previewUrl.value = ''
  previewVisible.value = false
}

function onPreviewKeydown(e) {
  if (e.key === 'Escape' && previewVisible.value) closePreview()
}

onMounted(() => document.addEventListener('keydown', onPreviewKeydown))
onUnmounted(() => document.removeEventListener('keydown', onPreviewKeydown))

const viewVoucher = (url) => {
  previewUrl.value = url
  previewFileName.value = decodeURIComponent(url.split('/').pop())
  previewVisible.value = true
}

// Voucher edit dialog
const voucherDialogVisible = ref(false)
const voucherDialogItem = ref(null)
const voucherDialogType = ref('send')
const voucherFileList = ref([])
const voucherSubmitting = ref(false)
const voucherProgress = ref(0)
const voucherSpeed = ref('')
const voucherUploadRef = ref(null)

const voucherDialogTitle = computed(() =>
  voucherDialogType.value === 'send' ? '编辑发货凭证' : '编辑收货凭证'
)

const getVoucherFiles = (item, type) => {
  const raw = type === 'send' ? item.sendVoucher : item.receiveVoucher
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : [raw]
  } catch {
    return raw ? [raw] : []
  }
}

const parseVoucherToFileList = (raw) => {
  if (!raw) return []
  try {
    const arr = JSON.parse(raw)
    return Array.isArray(arr) ? arr.map((item) => {
      const url = typeof item === 'string' ? item : item.url
      const name = typeof item === 'string'
        ? decodeURIComponent(url.split('/').pop())
        : (item.name || decodeURIComponent(url.split('/').pop()))
      return { url, name, uid: url, status: 'success' }
    }) : []
  } catch {
    return []
  }
}

const initVoucherDialog = () => {
  const raw = voucherDialogType.value === 'send'
    ? voucherDialogItem.value?.sendVoucher
    : voucherDialogItem.value?.receiveVoucher
  voucherFileList.value = parseVoucherToFileList(raw)
}

const openVoucherDialog = (item, type) => {
  voucherDialogItem.value = item
  voucherDialogType.value = type
  voucherDialogVisible.value = true
}

const onVoucherFileChange = (uploadFile, uploadFiles) => {
  voucherFileList.value = [...uploadFiles]
}

const voucherRemovedFiles = ref([])

const resetVoucherDialog = () => {
  voucherFileList.value = []
  voucherRemovedFiles.value = []
  voucherDialogItem.value = null
}

const onVoucherFileRemove = (uploadFile, uploadFiles) => {
  if (uploadFile.url && !uploadFile.raw) {
    voucherRemovedFiles.value.push(uploadFile.url)
  }
  voucherFileList.value = [...uploadFiles]
}

const handleVoucherPreview = (file) => {
  previewUrl.value = findRealUrl(file)
  previewFileName.value = file.name || ''
  previewVisible.value = true
}

const submitVoucher = async () => {
  voucherSubmitting.value = true
  voucherProgress.value = 0
  voucherSpeed.value = '0.0 MB/s'
  try {
    const existed = voucherFileList.value
      .filter(f => f.url && !f.raw)
      .map(f => ({ url: f.url, name: f.name }))
    const newFiles = voucherFileList.value.filter(f => f.raw)
    let newUploaded = []
    if (newFiles.length) {
      const perFile = 100 / newFiles.length
      for (let i = 0; i < newFiles.length; i++) {
        // 复用上一次已经传好的结果：失败后再点保存不该把几分钟的视频压缩和上传重来一遍，
        // 而且重传还会在 OSS 上留下一份没人引用的孤儿文件
        if (newFiles[i]._uploaded) {
          newUploaded.push(newFiles[i]._uploaded)
          voucherProgress.value = Math.min(Math.round((i + 1) * perFile), 99)
          continue
        }
        // 先压缩再上传：凭证只要看清机况，原图原片会很快吃掉 OSS 空间。
        // 视频压缩走实时重录，耗时约等于视频时长，所以单独给一段进度提示。
        voucherSpeed.value = '压缩中…'
        const source = await compressForUpload(newFiles[i].raw, {
          onProgress: (pct) => {
            voucherSpeed.value = `压缩中 ${pct}%`
            voucherProgress.value = Math.min(Math.round(i * perFile + pct * perFile / 200), 99)
          }
        })
        const t0 = Date.now()
        const res = await uploadFile(source, (e) => {
          if (e.loaded && e.total) {
            const mbPerSec = e.loaded / ((Date.now() - t0 + 1) / 1000) / 1_048_576
            voucherSpeed.value = mbPerSec.toFixed(1) + ' MB/s'
          }
          // 压缩已经占掉这个文件配额的前一半，上传只能填后一半，否则进度条会倒退
          const filePct = e.total ? (e.loaded * perFile) / e.total : 0
          voucherProgress.value = Math.min(Math.round(i * perFile + perFile / 2 + filePct / 2), 99)
        })
        const entry = {
          url: res.data.url || res.data,
          name: res.data.name || source.name || newFiles[i].name
        }
        newFiles[i]._uploaded = entry
        newUploaded.push(entry)
      }
    }
    const merged = [...existed, ...newUploaded]
    // 视频压缩可能跑好几分钟，期间弹窗若被关掉，上下文已经被 resetVoucherDialog 清空，
    // 再往下走就会发出一条 id 为空的更新请求
    if (!voucherDialogItem.value?.id) {
      ElMessage.warning('凭证窗口已关闭，本次保存已取消')
      return
    }
    const key = voucherDialogType.value === 'send' ? 'sendVoucher' : 'receiveVoucher'
    voucherProgress.value = 99
    await updateOrder({ id: voucherDialogItem.value.id, [key]: JSON.stringify(merged) })
    voucherDialogItem.value[key] = JSON.stringify(merged)
    voucherProgress.value = 100
    ElMessage.success('保存成功')
    voucherDialogVisible.value = false
    voucherRemovedFiles.value.forEach(url => deleteOssFile(url).catch(() => {}))
    voucherRemovedFiles.value = []
  } catch (err) {
    ElMessage.error(err?.message || '保存失败')
  } finally {
    voucherSubmitting.value = false
    voucherSpeed.value = ''
  }
}

const isJdImported = (no) => importedNos.value.includes(normalizeTrackingNo(no))

let importedCheckVersion = 0
const checkJdImported = async () => {
  const version = ++importedCheckVersion
  const jdNos = collectOpsPlanJdTrackingNos(planData)
  importedNos.value = []
  if (!jdNos.length || !userStore.hasPermission('logistics-track:list')) return
  try {
    const res = await checkImported(jdNos)
    if (version === importedCheckVersion) {
      importedNos.value = Array.isArray(res.data) ? res.data.filter(no => jdNos.includes(no)) : []
    }
  } catch {}
}
onUnmounted(() => { importedCheckVersion++ })

const openTrack = async (item, type) => {
  const { trackingNo, phoneLast4 } = getOrderTracking(item, type)
  if (!trackingNo) return
  trackVisible.value = true
  await nextTick()
  trackRef.value?.load(trackingNo, phoneLast4)
}

const openNeighborTrack = ({ renter, type }) => {
  if (!canQueryTracking.value) return
  const { trackingNo, orderId } = getOrderTracking(renter, type)
  if (!trackingNo) return
  if (isJdTracking(trackingNo)) return openJdTrack(trackingNo, orderId)
  return openTrack(renter, type)
}

const importNeighborTrack = ({ renter, type }) => {
  if (!canUpdateOrder.value) return
  const { trackingNo, orderId } = getOrderTracking(renter, type)
  if (orderId == null || !isJdTracking(trackingNo)) return
  return openJdImport(trackingNo, orderId)
}

const openJdTrack = async (trackingNo, orderId = null, options = {}) => {
  jdTrackVisible.value = true
  await nextTick()
  jdTrackRef.value?.load(trackingNo, orderId, options)
}

const openJdImport = (trackingNo, orderId) => {
  openJdTrack(trackingNo, orderId, { tab: 'paste' })
}

const getShipDays = (item) => {
  const days = item.sendEstimateDays
  if (days === null || days === undefined) return 1
  return Math.max(Number(days), 0)
}

const getReturnDays = (item) => {
  const days = item.returnEstimateDays
  if (days === null || days === undefined) return 1
  return Math.max(Number(days), 0)
}

const getReturnDueDate = (item) => {
  if (!item.endDate) return '-'
  const d = new Date(item.endDate)
  d.setDate(d.getDate() + 1)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

const overdueShipList = computed(() => (planData.toShip || []).filter(i => i.overdue))
const normalShipList = computed(() => (planData.toShip || []).filter(i => !i.overdue))
const overdueDeliverList = computed(() => (planData.toDeliver || []).filter(i => i.overdue))
const normalDeliverList = computed(() => (planData.toDeliver || []).filter(i => !i.overdue))
const overdueReturnList = computed(() => (planData.toReturn || []).filter(i => i.overdue))
const normalReturnList = computed(() => (planData.toReturn || []).filter(i => !i.overdue))
const overdueCompleteList = computed(() => (planData.toComplete || []).filter(i => i.overdue))
const normalCompleteList = computed(() => (planData.toComplete || []).filter(i => !i.overdue))

const loadData = async () => {
  loading.value = true
  try {
              const res = await getOpsPlan(activeTab.value)
              Object.assign(planData, res.data)
              tabCounts[activeTab.value] = (planData.toShip?.length || 0) + (planData.toDeliver?.length || 0) +
                (planData.toReturn?.length || 0) + (planData.toComplete?.length || 0)
              if (activeTab.value === 'today') {
                opsPlanStore.setTodayCount(tabCounts.today)
              }
              updateTime.value = new Date().toLocaleString()
              autoSelectSubTab()
              checkJdImported()
  } catch (e) {
    ElMessage.error(e?.data?.msg || e?.message || '加载运营计划失败')
    planData.toShip = []
    planData.toDeliver = []
    planData.toReturn = []
    planData.toComplete = []
    planData.toShipOverdueCount = 0
    planData.toDeliverOverdueCount = 0
    planData.toReturnOverdueCount = 0
    planData.toCompleteOverdueCount = 0
  } finally {
    loading.value = false
  }
}

const loadAllTabCounts = async () => {
  const scopes = ['today', 'tomorrow', 'dayafter', '3days', '7days']
  try {
    const results = await Promise.all(scopes.map(s => getOpsPlan(s)))
    results.forEach((res, i) => {
      const d = res.data
      tabCounts[scopes[i]] = (d.toShip?.length || 0) + (d.toDeliver?.length || 0) +
        (d.toReturn?.length || 0) + (d.toComplete?.length || 0)
    })
    opsPlanStore.setTodayCount(tabCounts.today)
  } catch (_) {}
}

const autoSelectSubTab = () => {
  const order = ['ship', 'deliver', 'return', 'complete']
  for (const tab of order) {
    const key = tab === 'ship' ? 'toShip' : tab === 'deliver' ? 'toDeliver' : tab === 'return' ? 'toReturn' : 'toComplete'
    if (planData[key]?.length) {
      activeSubTab.value = tab
      return
    }
  }
  activeSubTab.value = 'ship'
}

const submitDeliverLoading = ref(false)

const handleDeliver = async (item) => {
  submitDeliverLoading.value = true
  try {
    await deliverOrder(item.id)
    ElMessage.success('确认送达成功')
    await loadData()
  } catch (e) {
    ElMessage.error(e?.data?.msg || e?.message || '确认送达失败')
  } finally {
    submitDeliverLoading.value = false
  }
}

const niuniuGenerateRef = ref()
const idCardWaiveRef = ref()
const labelRef = ref()

/** 押金走牛牛且免押码还没生成，才给「生成免押码」入口；现金/闲鱼押金的订单本来就不需要 */
const canGenerateNiuniu = (item) => !!item?.niuniuRequired && !item?.niuniuDepositNo

const openNiuniuGenerate = (item) => {
  niuniuGenerateRef.value?.open(item)
}

// 牛牛免押走不通（客户不愿授权/卡住）时的替代方案：人工核验身份证号直接免押。
// 跟「生成免押码」共用同一个显示条件——切成身份证之后 niuniuRequired 会变 false，两个按钮一起消失。
const openIdCardWaive = (item) => {
  idCardWaiveRef.value?.open(item)
}

const openLabel = (item) => {
  labelRef.value?.open({
    equipmentId: item.equipmentId,
    name: item.equipmentName,
    sn: item.equipmentSn
  })
}

const handleComplete = item => {
  orderCompleteRef.value?.open(item)
}

const confirmSelfPickup = async (item) => {
  try {
    await ElMessageBox.confirm(
      `确认客户已领取设备“${item.equipmentName || item.orderNo}”？订单将直接进入已送达。`,
      '确认已自提',
      { type: 'warning', confirmButtonText: '确认已自提', cancelButtonText: '取消' }
    )
    await confirmSelfPickupOrder(item.id)
    ElMessage.success('已确认自提，订单已进入已送达')
    await loadData()
  } catch (error) {
    if (error === 'cancel' || error === 'close') return
    ElMessage.error(error?.data?.msg || error?.message || '确认自提失败')
  }
}

const allPlanItems = () => [
  ...(planData.toShip || []), ...(planData.toDeliver || []),
  ...(planData.toReturn || []), ...(planData.toComplete || [])
]
const outgoingDirectShipPlan = item => item?.plannedOutgoingDirectShip || null
const incomingDirectShipPlan = item => item?.plannedIncomingDirectShip || null
// A middle order can have both edges. The action itself decides which immutable edge is executed.
const directShipPlanForItem = (item, direction) => {
  if (direction === 'incoming') return incomingDirectShipPlan(item)
  if (direction === 'outgoing') return outgoingDirectShipPlan(item)
  return null
}
const isPlannedDirectShipSource = item => !!outgoingDirectShipPlan(item)
const isPlannedDirectShipTarget = item => !!incomingDirectShipPlan(item)
const findPlanItem = id => allPlanItems().find(item => item.id === id)
const directShipTimelineClass = day => `timeline-day timeline-day--${String(day?.state || 'VACANT').toLowerCase()}`
const directShipDayLabel = day => String(day?.date || '').slice(5)
const formatDirectShipPeriod = order => {
  if (!order) return '无相邻订单'
  if (order.anonymous) return '其他订单占用'
  const period = order.startDate && order.endDate ? `${order.startDate} ~ ${order.endDate}` : '租期待确认'
  return `${period}${order.rentalDays != null ? ` · ${order.rentalDays}天` : ''}`
}
const directShipOrderCards = computed(() => [
  { label: '上一单', value: directShipContext.value?.previousOrder },
  { label: '当前单', value: directShipContext.value?.currentOrder },
  { label: '下一单', value: directShipContext.value?.nextOrder }
])

const clearDirectShipCountdown = () => {
  if (directShipCountdownTimer) window.clearInterval(directShipCountdownTimer)
  directShipCountdownTimer = null
  directShipCountdown.value = 0
}

const startDirectShipCountdown = () => {
  clearDirectShipCountdown()
  directShipCountdown.value = 3
  directShipCountdownTimer = window.setInterval(() => {
    directShipCountdown.value -= 1
    if (directShipCountdown.value <= 0) clearDirectShipCountdown()
  }, 1000)
}

watch(directShipTrackingNo, () => {
  if (directShipDialogVisible.value) startDirectShipCountdown()
})
onUnmounted(clearDirectShipCountdown)

const loadDirectShipContext = async (item, plan, anchorDate = '') => {
  if (!plan?.planId || !plan?.fromOrderId || !plan?.toOrderId) {
    throw new Error('直发计划已变化，请刷新运营计划')
  }
  directShipContextLoading.value = true
  try {
    const windowDays = window.matchMedia?.('(max-width: 768px)').matches ? 14 : 30
    const response = await getOpsPlanDirectShipContext(item.id, {
      planId: plan.planId,
      windowDays,
      anchorDate: anchorDate || undefined
    })
    const context = response?.data || {}
    if (!context.executable || !context.plan) {
      throw new Error(context.blockedReason || '直发计划不是当前绿色交接，请按普通流程处理')
    }
    directShipContext.value = context
    directShipTimelineAnchor.value = anchorDate || context.handoffStartDate || ''
    directShipTarget.value = {
      ...(context.toOrder || {}),
      equipmentName: context.equipmentName,
      equipmentSn: context.equipmentSn,
      plannedDirectShip: context.plan
    }
    return context
  } finally {
    directShipContextLoading.value = false
  }
}

const moveDirectShipTimeline = async offset => {
  const plan = directShipSelectedPlan.value || directShipPlan.value
  const currentItem = allPlanItems().find(item => item.id === directShipContextItemId.value)
    || allPlanItems().find(item => item.id === plan?.fromOrderId || item.id === plan?.toOrderId)
  if (!currentItem || !plan?.planId) return
  const date = new Date(`${directShipTimelineAnchor.value || directShipContext.value?.handoffStartDate}T00:00:00`)
  date.setDate(date.getDate() + offset)
  await loadDirectShipContext(currentItem, plan, date.toISOString().slice(0, 10))
}

const openPlannedDirectShip = async (item, direction) => {
  const plan = directShipPlanForItem(item, direction)
  if (!plan?.planId || !plan?.fromOrderId || !plan?.toOrderId) {
    ElMessage.warning('直发计划已变化，请刷新运营计划')
    await loadData()
    return
  }
  directShipContext.value = null
  directShipContextItemId.value = item.id
  directShipSelectedPlan.value = plan
  directShipTrackingNo.value = ''
  directShipActualShipDate.value = toLocalDateText(new Date())
  directShipExpectedDeliveryDate.value = ''
  directShipSendCost.value = 8
  directShipXianguanjiaLinked.value = false
  directShipXianguanjiaCompanies.value = []
  directShipXianguanjiaExpressCode.value = ''
  directShipXianguanjiaAddresses.value = []
  directShipXianguanjiaAddressId.value = ''
  directShipDialogVisible.value = true
  try {
    const context = await loadDirectShipContext(item, plan)
    const res = await getXianguanjiaShipOptions(context.plan.toOrderId)
    const data = res.data || {}
    directShipXianguanjiaLinked.value = !!data.linked
    directShipXianguanjiaCompanies.value = data.companies || []
    const defaultCompany = directShipXianguanjiaCompanies.value.find(company => company.code === 'shunfeng')
      || directShipXianguanjiaCompanies.value[0]
    directShipXianguanjiaExpressCode.value = defaultCompany?.code || ''
    directShipXianguanjiaAddresses.value = data.addresses || []
    const defaultAddress = directShipXianguanjiaAddresses.value.find(address => address.isDefault)
      || directShipXianguanjiaAddresses.value[0]
    directShipXianguanjiaAddressId.value = defaultAddress?.id || ''
    startDirectShipCountdown()
  } catch (error) {
    directShipDialogVisible.value = false
    ElMessage.warning(error?.data?.msg || error?.message || '直发计划已变化，请刷新运营计划')
    await loadData()
  }
}

const refreshOpsPlan = async () => {
  await loadData()
  await loadAllTabCounts()
}

const submitPlannedDirectShip = async () => {
  const plan = directShipPlan.value
  const trackingNo = String(directShipTrackingNo.value || '').trim()
  if (!plan?.planId || !trackingNo || directShipCountdown.value > 0) return
  const actualShipDate = String(directShipActualShipDate.value || '')
  if (!actualShipDate) {
    ElMessage.warning('请确认实际发出日期')
    return
  }
  const expectedDeliveryDate = String(directShipExpectedDeliveryDate.value || '')
  if (!expectedDeliveryDate) {
    ElMessage.warning('请确认预计送达日期')
    return
  }
  const actualDate = directShipDayStart(actualShipDate)
  const expectedDate = directShipDayStart(expectedDeliveryDate)
  const nextStartDate = directShipDayStart(directShipContext.value?.toOrder?.startDate)
  const previousEndDate = directShipDayStart(directShipContext.value?.fromOrder?.endDate)
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  if (!actualDate || !expectedDate || !nextStartDate) {
    ElMessage.warning('实际发出日期、预计送达日期或下一单起租日期无效，请刷新后重试')
    return
  }
  if (actualDate > today) {
    ElMessage.warning('实际发出日期不能晚于今天')
    return
  }
  if (previousEndDate && actualDate < previousEndDate) {
    ElMessage.warning('实际发出日期不能早于上一单租期结束日')
    return
  }
  if (actualDate >= nextStartDate) {
    ElMessage.warning('实际发出日期必须早于下一单起租日')
    return
  }
  if (expectedDate < actualDate) {
    ElMessage.warning('预计送达日期不能早于实际发出日')
    return
  }
  if (expectedDate >= nextStartDate) {
    ElMessage.warning('预计送达日期必须早于下一单起租日')
    return
  }
  const cost = parseSendCost(directShipSendCost.value, 8)
  if (!cost.valid) {
    ElMessage.warning(cost.message)
    return
  }
  if (directShipXianguanjiaLinked.value && !directShipXianguanjiaExpressCode.value) {
    ElMessage.warning('下一单来自闲管家店铺，请选择快递公司')
    return
  }
  if (directShipXianguanjiaAddresses.value.length && !directShipXianguanjiaAddressId.value) {
    ElMessage.warning('请选择闲管家寄件地址')
    return
  }
  const company = directShipXianguanjiaCompanies.value
    .find(value => value.code === directShipXianguanjiaExpressCode.value)
  directShipSubmitting.value = true
  try {
    await directShipToNext(plan.fromOrderId, {
      directShipPlanId: plan.planId,
      nextOrderId: plan.toOrderId,
      trackingNo,
      actualShipDate: directShipActualShipDate.value,
      expectedDeliveryDate: directShipExpectedDeliveryDate.value,
      sendCost: cost.value,
      xianguanjiaExpressCode: directShipXianguanjiaLinked.value ? directShipXianguanjiaExpressCode.value : undefined,
      xianguanjiaExpressName: directShipXianguanjiaLinked.value ? company?.name : undefined,
      xianguanjiaSenderAddressId: directShipXianguanjiaLinked.value ? directShipXianguanjiaAddressId.value : undefined
    })
    directShipDialogVisible.value = false
    ElMessage.success('直发已确认：上一单寄回与下一单寄出已同步登记')
    await refreshOpsPlan()
  } catch (error) {
    directShipDialogVisible.value = false
    ElMessage.error(error?.data?.msg || error?.message || '直发联动失败，订单未发生部分变更')
    await refreshOpsPlan()
  } finally {
    directShipSubmitting.value = false
  }
}

const openSendDialog = async (item) => {
  sendTarget.value = item
  sendTrackingNo.value = item.trackingNoSend || ''
  sendCost.value = item.sendCost ?? 0
  sendEstimateDays.value = item.sendEstimateDays != null ? Number(item.sendEstimateDays) : (item.pickupMethod === 'SELF' ? 1 : 2)
  sendXianguanjiaLinked.value = false
  sendXianguanjiaCompanies.value = []
  sendXianguanjiaExpressCode.value = ''
  sendXianguanjiaAddresses.value = []
  sendXianguanjiaAddressId.value = ''
  sendDialogVisible.value = true

  // 探测这单是不是闲管家来源；不是的话 linked=false，弹窗照旧不多问
  sendXianguanjiaLoading.value = true
  try {
    const res = await getXianguanjiaShipOptions(item.id)
    const data = res.data || {}
    sendXianguanjiaLinked.value = !!data.linked
    sendXianguanjiaCompanies.value = data.companies || []
    const defaultCompany = sendXianguanjiaCompanies.value.find(c => c.code === 'shunfeng')
    if (defaultCompany) sendXianguanjiaExpressCode.value = defaultCompany.code
    sendXianguanjiaAddresses.value = data.addresses || []
    const defaultAddr = sendXianguanjiaAddresses.value.find(a => a.isDefault)
    if (defaultAddr) sendXianguanjiaAddressId.value = defaultAddr.id
  } catch {
    sendXianguanjiaLinked.value = false
  } finally {
    sendXianguanjiaLoading.value = false
  }
}

const handleSendSubmit = async () => {
  const tracking = (sendTrackingNo.value || '').trim()
  const sendCostResult = parseSendCost(sendCost.value, 0)
  const days = normalizeEstimateDays(sendEstimateDays.value)
  if (!sendCostResult.valid) {
    ElMessage.warning(sendCostResult.message)
    return
  }
  const parsedSendCost = sendCostResult.value
  if (!Number.isInteger(days) || days < 0) {
    ElMessage.warning('发货时效必须为非负整数')
    return
  }
  let xianguanjiaExpressCode = ''
  let xianguanjiaExpressName = ''
  if (sendXianguanjiaLinked.value && tracking) {
    if (!sendXianguanjiaExpressCode.value) {
      ElMessage.warning('该订单来自闲管家店铺，填了运单号必须选快递公司')
      return
    }
    if (sendXianguanjiaAddresses.value.length && !sendXianguanjiaAddressId.value) {
      ElMessage.warning('该店铺已配置发货地址，请选一个')
      return
    }
    const company = sendXianguanjiaCompanies.value.find(c => c.code === sendXianguanjiaExpressCode.value)
    xianguanjiaExpressCode = sendXianguanjiaExpressCode.value
    xianguanjiaExpressName = company?.name || ''
  }
  sendSubmitting.value = true
  try {
    await sendOrder(sendTarget.value.id, {
      trackingNoSend: tracking || null,
      sendEstimateDays: days,
      sendCost: parsedSendCost,
      xianguanjiaExpressCode: xianguanjiaExpressCode || undefined,
      xianguanjiaExpressName: xianguanjiaExpressName || undefined,
      xianguanjiaSenderAddressId: (sendXianguanjiaLinked.value && tracking) ? (sendXianguanjiaAddressId.value || undefined) : undefined
    })
    sendDialogVisible.value = false
    ElMessage.success('发货成功')
    await loadData()
  } catch (e) {
    ElMessage.error(e?.data?.msg || e?.message || '发货失败')
  } finally {
    sendSubmitting.value = false
  }
}

const openReturnDialog = (item) => {
  returnTarget.value = item
  returnTrackingNo.value = ''
  returnEstimateDays.value = item.returnEstimateDays != null ? Number(item.returnEstimateDays) : (item.pickupMethod === 'SELF' ? 1 : 2)
  returnDialogVisible.value = true
}

const handleReturnSubmit = async () => {
  const days = normalizeEstimateDays(returnEstimateDays.value)
  if (!Number.isInteger(days) || days < 0) {
    ElMessage.warning('退货时效必须为非负整数')
    return
  }
  returnSubmitting.value = true
  try {
    await returnOrder(returnTarget.value.id, {
      trackingNoReturn: returnTrackingNo.value || null,
      returnEstimateDays: days
    })
    returnDialogVisible.value = false
    ElMessage.success('退货单号已录入')
    await loadData()
  } catch (e) {
    ElMessage.error(e?.data?.msg || e?.message || '退货失败')
  } finally {
    returnSubmitting.value = false
  }
}

// Log dialog
const logDialogVisible = ref(false)
const logKeyword = ref('')
const logDateScope = ref('')
const logLoading = ref(false)
const logRecords = ref([])
const logPage = ref(1)
const logPageSize = ref(20)
const logTotal = ref(0)

const editingSendId = ref(null)
const editSendNo = ref('')
const editingReturnId = ref(null)
const editReturnNo = ref('')

const actionTagType = (action) => {
  const map = { '新增': 'success', '修改': 'warning', '删除': 'danger', '发货': 'primary', '取消': 'info', '确认': '', '退货': 'warning' }
  return map[action] || ''
}

const loadLogs = async () => {
  logLoading.value = true
  try {
    const params = { current: logPage.value, size: logPageSize.value, keyword: logKeyword.value || undefined }
    if (logDateScope.value) params.dateScope = logDateScope.value
    const res = await getOpsLogs(params)
    logRecords.value = res.data.records || []
    logTotal.value = Number(res.data.total) || 0
  } catch (e) {
    ElMessage.error(e?.data?.msg || e?.message || '加载日志失败')
    logRecords.value = []
  } finally {
    logLoading.value = false
  }
}

const startEditSend = (row) => {
  editingSendId.value = row.logId ?? row.id
  editSendNo.value = row.trackingNoSend || ''
}

const saveSend = async (row) => {
  if (!editSendNo.value) { ElMessage.warning('请输入单号'); return }
  try {
    await updateOrderTracking(row.orderId ?? row.id, { trackingNoSend: editSendNo.value })
    row.trackingNoSend = editSendNo.value
    editingSendId.value = null
    ElMessage.success('发货单号已更新')
  } catch (e) {
    ElMessage.error(e?.data?.msg || e?.message || '更新失败')
  }
}

const startEditReturn = (row) => {
  editingReturnId.value = row.logId
  editReturnNo.value = row.trackingNoReturn || ''
}

const saveReturn = async (row) => {
  if (!editReturnNo.value) { ElMessage.warning('请输入单号'); return }
  try {
    await updateOrderTracking(row.orderId, { trackingNoReturn: editReturnNo.value })
    row.trackingNoReturn = editReturnNo.value
    editingReturnId.value = null
    ElMessage.success('退货单号已更新')
  } catch (e) {
    ElMessage.error(e?.data?.msg || e?.message || '更新失败')
  }
}

onMounted(() => {
  loadData()
  loadAllTabCounts()
})
</script>

<style scoped>
.ops-plan-page { color: var(--workbench-text); }
.ops-plan-surface { min-width: 0; }
.ops-plan-surface :deep(.workbench-data-surface__body) { min-width: 0; overflow-x: hidden; }
/* 子Tab栏 */
.sub-tab-bar {
  display: flex;
  align-items: center;
  margin: 0 14px 16px;
  padding: var(--table-filter-padding);
  border: 1px solid color-mix(in srgb, var(--workbench-divider) 72%, transparent);
  border-radius: var(--workbench-inner-radius);
  background: color-mix(in srgb, var(--workbench-surface) 92%, var(--workbench-canvas));
}
.sub-tab-bar .el-radio-group {
  display: flex;
  gap: 0;
}
.sub-tab-bar :deep(.el-radio-button__inner) {
  font-size: 13px;
  padding: 8px 16px;
}

.update-time {
  font-size: 12px;
  color: var(--text-2);
}

.plan-tabs {
  margin: 0 14px 16px;
  overflow-x: auto;
}

.tab-label {
  display: flex;
  align-items: center;
  gap: 6px;
}

.overdue-badge {
  margin-left: 2px;
}

.plan-content {
  min-height: 300px;
  padding: 0 14px 14px;
}

.plan-section {
  margin-bottom: 24px;
}

.plan-section:last-child {
  margin-bottom: 0;
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
  padding: 10px 14px;
  background: var(--bg-hover);
  border-radius: 8px;
  border: 1px solid var(--border);
}

.section-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
}

.section-icon {
  font-size: 16px;
}

.ship-icon { color: var(--primary); }
.return-icon { color: var(--warning); }

.section-count {
  font-size: 12px;
  color: var(--text-2);
}

.sub-section {
  margin-bottom: 12px;
}

.sub-section:last-child {
  margin-bottom: 0;
}

.sub-section-header {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  font-weight: 500;
  color: var(--text-2);
  padding: 8px 4px;
}

.overdue-header {
  color: var(--danger);
}

.order-card-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  container-type: inline-size;
}

.order-card {
  display: grid;
  /* 摘要只承接本单信息；流转区内还要并排两张租客卡，因此优先分配宽度。 */
  grid-template-columns: minmax(0, 1fr) minmax(500px, 1.12fr) 104px;
  align-items: stretch;
  gap: 16px;
  padding: 16px;
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: 10px;
  transition: background-color 0.2s, border-color 0.2s, color 0.2s, box-shadow 0.2s, transform 0.2s;
}

.order-card:hover {
  border-color: var(--text-3);
  box-shadow: var(--shadow-sm);
}
.order-card.risk-alert-card {
  border-color: var(--danger);
  animation: risk-ops-card-pulse 1.2s ease-in-out infinite;
}
@keyframes risk-ops-card-pulse {
  0%, 100% { box-shadow: inset 0 0 0 1px rgba(239, 68, 68, 0.15); }
  50% { box-shadow: inset 0 0 0 2px rgba(220, 38, 38, 0.65), 0 0 12px rgba(239, 68, 68, 0.2); }
}
@media (prefers-reduced-motion: reduce) {
  .order-card.risk-alert-card { animation: none; }
}

.card-overdue {
  background: var(--danger-light);
  border-left-width: 3px;
  border-left-color: var(--danger);
}

.card-overdue:hover {
  border-left-color: var(--danger);
}

.card-left {
  min-width: 0;
  align-self: start;
}

.card-top {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
}

.card-order-no {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1);
  font-family: 'SF Mono', 'Fira Code', monospace;
}
.card-niuniu {
  font-size: 12px;
  color: var(--workbench-primary);
  font-family: 'SF Mono', 'Fira Code', monospace;
}
.label-btn { padding: 0; min-height: 28px; height: auto; vertical-align: baseline; }
.card-sn {
  font-size: 12px;
  color: var(--text-2);
  font-family: 'SF Mono', 'Fira Code', monospace;
}

.card-info {
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 0;
  margin-bottom: 5px;
  color: var(--text-2);
  font-size: 13px;
}

.card-device-summary,
.card-customer-summary {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px 8px;
  min-width: 0;
}

.card-niuniu-summary {
  display: grid;
  grid-template-columns: max-content minmax(0, 1fr);
  align-items: center;
  gap: 4px 8px;
  min-width: 0;
  color: var(--workbench-warning);
  font-size: 12px;
}
.card-niuniu-summary > span { color: var(--text-2); white-space: nowrap; }

.card-recipient-summary {
  display: grid;
  grid-template-columns: max-content minmax(0, 1fr) max-content;
  align-items: start;
  gap: 4px 8px;
  min-width: 0;
  color: var(--text-2);
  font-size: 12px;
}

.recipient-label {
  flex: 0 0 auto;
  white-space: nowrap;
}

.recipient-value {
  grid-column: 2;
  min-width: 0;
  white-space: normal;
  overflow-wrap: anywhere;
  word-break: break-word;
}

/* Keep the copy action immediately after the recipient text and vertically
   centered against the complete text block when a long address wraps. */
.recipient-copy-btn {
  grid-column: 3;
  grid-row: 1;
  align-self: start;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 20px;
  height: auto;
  padding: 0;
}

.card-equipment-name {
  min-width: 0;
  max-width: 100%;
  overflow-wrap: anywhere;
  color: var(--text-1);
  font-weight: 600;

  white-space: normal;
}

.pickup-method-tag {
  flex: 0 0 auto;
  margin-left: 2px;
  font-weight: 700;
}

.card-sn {
  min-width: 0;
  overflow-wrap: anywhere;

  white-space: normal;
  font-size: 12px;
  color: var(--text-2);
  font-family: 'SF Mono', 'Fira Code', monospace;
}

.card-customer-name,
.card-customer-mobile,
.create-user {
  overflow-wrap: anywhere;
  white-space: normal;
}

.card-platform-summary {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px 10px;
  min-width: 0;
  color: var(--text-2);
  font-size: 12px;
}

.card-platform-context {
  min-width: 0;
  overflow-wrap: anywhere;

  white-space: normal;
}

.create-user {
  color: var(--text-2);
  font-size: 12px;
}

.card-direct-ship {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  margin-bottom: 6px;
}
.card-direct-ship .ds-text {
  font-size: 12px;
  color: var(--text-2);
}
.card-voucher {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: var(--text-2);
  margin-top: 6px;
}
.voucher-label {
  color: var(--text-2);
  font-size: 12px;
  white-space: nowrap;
}
.voucher-file {
  display: inline-flex;
  align-items: center;
  padding: 1px 8px;
  font-size: 12px;
  border-radius: 4px;
  background: var(--success-light);
  color: var(--success);
  cursor: pointer;
  font-family: 'SF Mono', 'Fira Code', monospace;
}
.voucher-file:hover {
  background: var(--bg-hover);
}
.voucher-empty {
  color: var(--text-2);
  font-size: 12px;
}

.card-dates {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--text-2);
  flex-wrap: wrap;
}

.date-divider {
  color: var(--border);
}

.date-label {
  color: var(--text-2);
}

.date-value {
  color: var(--text-2);
  font-weight: 500;
}

.overdue-tag {
  margin-left: 4px;
}

.card-right {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 8px;
  justify-content: center;
  margin-left: 0;
  flex-shrink: 0;
}

.card-amount {
  font-size: 14px;
  font-weight: 700;
  color: var(--success);
}

.tracking-done {
  font-size: 12px;
  color: var(--text-2);
}

.empty-state {
  padding: 20px 0;
}

.dialog-order-no {
  font-family: 'SF Mono', 'Fira Code', monospace;
  font-size: 13px;
  color: var(--text-1);
  font-weight: 600;
}

.send-order-summary {
  padding: 2px 4px 16px;
  margin-bottom: 18px;
  border-bottom: 1px solid var(--border);
}

.summary-row {
  display: grid;
  grid-template-columns: 76px minmax(0, 1fr);
  align-items: center;
  gap: 12px;
  min-height: 32px;
}

.summary-label {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1);
  white-space: nowrap;
}

.summary-value {
  min-width: 0;
  font-size: 13px;
  color: var(--text-2);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.send-order-form {
  padding: 0 4px;
}

.send-order-form :deep(.el-form-item) {
  margin-bottom: 14px !important;
}

.send-order-form :deep(.el-form-item:last-child) {
  margin-bottom: 0 !important;
}

.send-order-form :deep(.el-form-item__label) {
  justify-content: flex-start;
  padding-right: 14px;
  font-size: 13px !important;
  font-weight: 600 !important;
  color: #1e293b !important;
  line-height: 34px;
  white-space: nowrap;
}

.send-order-form :deep(.el-input__wrapper) {
  min-height: 34px;
  border-radius: 8px;
}

.send-cost-input {
  width: 100%;
}

.send-cost-input :deep(.el-input__inner) {
  text-align: left;
}

.direct-ship-warning {
  margin-bottom: 16px;
}

.direct-ship-loading { min-height: 160px; display: grid; place-items: center; color: var(--text-2); }
.direct-ship-flow { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 12px; color: var(--text-1); }
.direct-ship-flow span { color: #b45309; font-weight: 700; }
.direct-ship-flow em { margin-left: auto; color: var(--text-2); font-size: 12px; font-style: normal; }
.direct-ship-timeline { margin-bottom: 14px; border: 1px solid var(--border); border-radius: 12px; padding: 12px; background: var(--bg-hover); }
.direct-ship-timeline-head { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; font-size: 12px; color: var(--text-2); margin-bottom: 9px; }
.direct-ship-timeline-actions { margin-left: auto; display: flex; gap: 4px; }
.direct-ship-timeline-grid { display: grid; grid-template-columns: repeat(30, minmax(0, 1fr)); gap: 2px; overflow: hidden; }
.timeline-day { min-width: 0; min-height: 30px; padding: 3px 0; display: grid; place-items: center; border-radius: 3px; background: #edf2f7; color: #64748b; font-size: 10px; }
.timeline-day--rent { background: #3b82f6; color: #fff; }
.timeline-day--send { background: #8b5cf6; color: #fff; }
.timeline-day--return { background: #f59e0b; color: #fff; }
.timeline-day--direct_ship_planned { background: #047857; color: #fff; box-shadow: inset 0 0 0 2px rgba(255,255,255,.55); }
.timeline-day--overlap { background: #ef4444; color: #fff; }
.timeline-day i { font-style: normal; font-weight: 800; }
.direct-ship-handoff { margin: 8px 0 0; color: #047857; font-size: 12px; font-weight: 700; }
.direct-ship-order-cards { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; margin-bottom: 14px; }
.direct-ship-order-card { min-width: 0; border: 1px solid var(--border); border-radius: 10px; padding: 10px; background: #fff; }
.direct-ship-order-card.is-current { border-color: #2563eb; box-shadow: 0 0 0 2px rgba(37,99,235,.10); }
.direct-ship-order-card > span,.direct-ship-order-card em,.direct-ship-order-card small { display:block; color:var(--text-2); font-size:12px; font-style:normal; overflow-wrap:anywhere; }
.direct-ship-order-card strong { display:block; margin:4px 0; overflow-wrap:anywhere; }
.direct-ship-order-card p { margin: 5px 0; font-size:12px; color:var(--text-1); overflow-wrap:anywhere; }

.direct-ship-summary {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  margin-bottom: 18px;
}

.direct-ship-summary > div {
  min-width: 0;
  padding: 10px 12px;
  border: 1px solid var(--border);
  border-radius: 10px;
  background: var(--bg-hover);
}

.direct-ship-summary span,
.direct-ship-summary em {
  display: block;
  color: var(--text-2);
  font-size: 12px;
  font-style: normal;
}

.direct-ship-summary strong {
  display: block;
  overflow-wrap: anywhere;
  margin: 4px 0;
  color: var(--text-1);
}

.direct-ship-hint {
  margin-left: 10px;
  color: var(--text-2);
  font-size: 12px;
}

.direct-ship-date-warning {
  display: block;
  margin-top: 6px;
  color: #b45309;
  font-size: 12px;
  line-height: 1.5;
}


.card-tracking {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 4px 8px;
  min-width: 0;
  margin-top: 6px;
  font-size: 12px;
  color: var(--text-2);
}
.card-tracking .tracking-value { min-width: 0; max-width: 100%; }
.card-tracking [data-ops-tracking-action] {
  appearance: none;
  cursor: pointer;
  color: var(--workbench-primary);
  font-family: inherit;
  height: 24px !important;
  min-height: 24px !important;
  margin: 0 !important;
  padding: 0 3px !important;
  border: 0 !important;
  border-radius: 3px !important;
  background: transparent !important;
  box-shadow: none !important;
  font-size: 12px;
}
.card-tracking [data-ops-tracking-action][data-mobile-action-tone="success"] { color: var(--workbench-success); }
.card-tracking [data-ops-tracking-action][data-mobile-action-tone="warning"] { color: var(--workbench-warning); }
.card-tracking [data-ops-tracking-action]:hover { text-decoration: underline; text-underline-offset: 3px; }
.card-tracking [data-ops-tracking-action]:focus-visible { outline: 2px solid var(--workbench-primary); outline-offset: 2px; }
@media (max-width: 767px) {
  .card-tracking [data-ops-tracking-action] { height: 44px !important; min-height: 44px !important; min-width: 44px; }
}

.log-filter {
  margin-bottom: 20px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.log-date-filter {
  display: flex;
  gap: 6px;
}

.log-search-box {
  display: flex;
  gap: 8px;
  align-items: center;
}

.log-card-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-height: 200px;
  max-height: 520px;
  overflow-y: auto;
  padding-right: 4px;
}

.log-card {
  background: var(--bg-card);
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  padding: 14px 18px;
  transition: border-color .2s;
}

.log-card:hover {
  border-color: var(--text-3);
}

.log-card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 10px;
}

.log-card-left {
  display: flex;
  align-items: center;
  gap: 10px;
}

.log-action-tag {
  flex-shrink: 0;
}

.log-time {
  font-size: 12px;
  color: var(--text-2);
  font-family: 'SF Mono', 'Fira Code', monospace;
}

.log-card-right {
  display: flex;
  align-items: center;
}

.log-operator {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: var(--text-2);
}

.log-operator .el-icon {
  font-size: 14px;
}

.log-card-body {
  margin-bottom: 10px;
}

.log-card-top {
  margin-bottom: 4px;
}

.log-order-no {
  font-family: 'SF Mono', 'Fira Code', monospace;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
}

.log-card-top {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 4px;
}

.log-create-user {
  font-size: 12px;
  color: var(--text-2);
}

.log-card-info {
  font-size: 13px;
  color: var(--text-2);
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 2px;
}

.info-divider {
  color: #d1d5db;
  margin: 0 6px;
  font-size: 12px;
}

.log-card-footer {
  padding-top: 10px;
  border-top: 1px solid var(--border-light);
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.tracking-row {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
}

.tracking-label {
  color: var(--text-2);
  flex-shrink: 0;
}

.card-tracking {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-top: 6px;
  font-size: 13px;
}

.plan-section .el-button--small {
  font-size: 12px !important;
  padding: 4px 10px !important;
  min-height: auto !important;
  height: auto !important;
  line-height: 1.5 !important;
}

.tracking-value {
  font-family: 'SF Mono', 'Fira Code', monospace;
  font-size: 12px;
  color: var(--text-1);
}

.tracking-input {
  width: 160px;
}


.tracking-edit-btn {
  font-size: 11px;
  min-width: auto;
  padding: 0 2px;
}

.tracking-timeliness {
  margin-left: auto;
  font-size: 11px;
  color: var(--text-2);
  flex-shrink: 0;
}

.voucher-progress-row {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 12px;
}
.voucher-progress-bar {
  flex: 1;
}
.voucher-speed {
  font-size: 12px;
  color: var(--text-2);
  white-space: nowrap;
  min-width: 4em;
  text-align: right;
  font-weight: 500;
}

@media (min-width: 768px) {
  .plan-section .card-info .label-btn { min-height: 28px !important; }
  .card-left { align-self: start; }
  .card-info { gap: 4px; margin-bottom: 4px; }
  .card-device-summary,
  .card-customer-summary { gap: 4px 7px; }
  .card-recipient-summary { gap: 3px 7px; }
}

/* 以实际内容区宽度而不是窗口宽度决定卡片结构；窄桌面优先让流转模块整行，避免压窄两张租客卡。 */
@container (max-width: 940px) {
  .order-card {
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 8px;
    padding: 10px;
  }

  .card-left {
    grid-column: 1;
    display: grid;
    /* 1024px 桌面内容区只有约 660px。状态区与订单资料并排时，
       资料栏会被压到约 200px，完整收货地址被迫换成十余行，整卡反而
       比手机布局更高。两块改为顺序占满宽度，底部配件/凭证仍并排。 */
    grid-template-columns: repeat(2, minmax(0, 1fr));
    grid-template-rows: auto auto auto auto;
    align-items: start;
    column-gap: 12px;
    row-gap: 5px;
  }
  .card-left > :deep(.ops-order-status-grid) {
    grid-column: 1 / -1;
    grid-row: 1;
    margin: 0;
  }
  .card-left > .card-info {
    grid-column: 1 / -1;
    grid-row: 2;
    margin: 0;
  }
  .card-left > .card-dates {
    grid-column: 1 / -1;
    grid-row: 3;
  }
  .card-left > :deep(.ops-accessory-summary) {
    grid-column: 1;
    grid-row: 4;
    margin: 0;
  }
  .card-left > .card-voucher {
    grid-column: 2;
    grid-row: 4;
    align-self: center;
    margin: 0;
  }
  .card-left > .card-direct-ship,
  .card-left > .card-tracking {
    grid-column: 1 / -1;
    margin: 0;
  }
  .card-right {
    grid-column: 2;
    grid-row: 1;
    align-self: start;
    padding: 0;
    border: 0;
  }
  .neighbor-flow-slot { grid-column: 1 / -1; }
}


/* ── 手机端适配 ── */
@media (max-width: 767px) {
  .ops-plan-page, .ops-plan-page > .workbench-page-header, .ops-plan-surface { width: 100%; max-width: 100%; min-width: 0; box-sizing: border-box; }
  .ops-plan-page :deep(.workbench-page-header--mobile-compact .ops-mobile-toolbar) { width: 100%; min-width: 0; flex-wrap: nowrap; gap: 6px; }
  .ops-mobile-toolbar :deep(.workbench-status-badge) { flex: none; white-space: nowrap; }
  .ops-mobile-toolbar .update-time { flex: 1 1 auto; min-width: 0; overflow: hidden; color: var(--workbench-text-muted); font-size: 11px; text-overflow: ellipsis; white-space: nowrap; }
  .ops-mobile-toolbar :deep(.el-button) { flex: none; min-height: 44px; padding-inline: 9px; font-size: 12px; white-space: nowrap; }
  .ops-plan-page :deep(.workbench-page-header--mobile-compact .workbench-page-header__actions) { width: 100%; overflow: hidden; }
  .order-card {
    grid-template-columns: minmax(0, 1fr);
    align-items: stretch;
    padding: 12px;
    gap: 10px;
  }

  .direct-ship-summary,
  .direct-ship-order-cards {
    grid-template-columns: minmax(0, 1fr);
  }

  .direct-ship-timeline-grid {
    grid-template-columns: repeat(7, minmax(0, 1fr));
  }

  .direct-ship-timeline-actions { margin-left: 0; width: 100%; }

  .direct-ship-form :deep(.el-form-item) {
    display: block;
  }

  .direct-ship-form :deep(.el-form-item__label) {
    width: auto !important;
  }

  .direct-ship-form :deep(.el-form-item__content) {
    margin-left: 0 !important;
    min-width: 0;
  }

  .card-left {
    display: block;
    grid-column: auto;
    grid-row: auto;
    width: 100%;
  }

  .card-left > :deep(.ops-order-status-grid) {
    margin-bottom: 6px;
  }

  .neighbor-flow-slot {
    grid-column: auto;
    grid-row: auto;
    width: 100%;
  }

  .card-top {
    flex-wrap: wrap;
    gap: 6px;
  }

  .card-info {
    flex-wrap: wrap;
    gap: 4px;
    font-size: 12px;
  }

  .card-info .info-divider {
    display: none;
  }

  .card-info span:not(.create-user) {
    display: inline-block;
    background: transparent;
    padding: 0;
    font-size: 12px;
    color: var(--text-2);
  }

  /* 创建人仅用于桌面运营追溯，手机卡片不占用操作空间。 */
  .card-info .create-user {
    display: none;
  }

  .card-info .card-recipient-summary {
    align-items: center;
    width: 100%;
    padding: 0;
    background: transparent;
  }

  .card-info .card-recipient-summary span {
    padding: 0;
    background: transparent;
  }

  .card-info .recipient-value {
    grid-column: 2;
    min-width: 0;
  }

  .card-dates {
    gap: 4px;
    font-size: 11px;
  }

  .card-right {
    grid-column: auto;
    grid-row: auto;
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
    margin-left: 0;
    width: 100%;
    padding-top: 8px;
    border-top: 1px solid var(--border-light);
  }

  .card-amount {
    font-size: 13px;
  }

  /* The page used to stretch every card-side button to 44px. Inline text
     actions now consume the shared compact contract while retaining a 44px
     generated hit target; desktop and dialog controls keep their old rules. */
  .plan-section :deep(.el-button[data-mobile-inline-action]:not([data-ops-order-status-action])) {
    flex: 0 0 auto !important;
    width: auto !important;
    min-width: 0 !important;
    height: var(--mobile-inline-action-visual-height) !important;
    min-height: var(--mobile-inline-action-visual-height) !important;
    max-height: var(--mobile-inline-action-visual-height) !important;
    margin: 3px 0 !important;
    padding: 0 10px !important;
    border-width: 1px !important;
    border-style: solid !important;
    border-color: color-mix(in srgb, var(--mobile-inline-action-color, var(--workbench-primary)) 58%, var(--workbench-divider)) !important;
    border-radius: var(--mobile-inline-action-radius) !important;
    background-color: color-mix(in srgb, var(--mobile-inline-action-color, var(--workbench-primary)) 11%, var(--workbench-surface)) !important;
    background-image: none !important;
    color: var(--mobile-inline-action-color, var(--workbench-primary)) !important;
    line-height: 1 !important;
    justify-content: center;
  }

  /* Device labels and recipient copying live inside the compact card info stack,
     outside the section action wrapper; keep both on the same mobile hit-target contract. */
  .card-info .label-btn[data-mobile-inline-action],
  .card-info .recipient-copy-btn[data-mobile-inline-action] {
    height: var(--mobile-inline-action-visual-height) !important;
    min-height: var(--mobile-inline-action-visual-height) !important;
    max-height: var(--mobile-inline-action-visual-height) !important;
    margin: 3px 0 !important;
    padding: 0 10px !important;
  }

  .log-card {
    padding: 10px 12px;
  }

  .log-card-header {
    flex-direction: column;
    align-items: flex-start;
    gap: 4px;
  }

  .log-card-info {
    font-size: 12px;
    gap: 4px;
  }

  .log-card-info .info-divider {
    display: none;
  }

  .log-card-info span {
    display: inline-block;
    background: var(--bg-hover);
    padding: 2px 6px;
    border-radius: 4px;
    font-size: 11px;
    color: var(--text-2);
  }

  .log-filter {
    flex-direction: column;
    align-items: stretch;
  }

  .log-search-box {
    width: 100%;
  }

  .log-search-box .el-input {
    flex: 1;
  }

  .log-search-box .el-button {
    flex-shrink: 0;
  }

  .log-date-filter {
    order: -1;
  }

  .log-card-list {
    max-height: none;
  }

  .tracking-row {
    flex-wrap: wrap;
    gap: 4px;
    font-size: 12px;
  }

  .tracking-timeliness {
    margin-left: 0;
    width: 100%;
    font-size: 10px;
  }

  .tracking-input {
    width: 120px;
  }

  /* 子Tab栏手机适配 */
  .sub-tab-bar {
    width: auto;
    max-width: 100%;
    box-sizing: border-box;
    margin: 0 10px 10px;
    overflow-x: auto;
    padding: 10px 12px;
  }
  .sub-tab-bar .el-radio-group { flex-wrap: nowrap; min-width: max-content; }
  .sub-tab-bar :deep(.el-radio-button__inner) {
    font-size: 12px;
    padding: 6px 10px;
    white-space: nowrap;
  }
  .plan-tabs { min-width: 0; max-width: 100%; margin-inline: 10px; overflow-x: auto; }
  .plan-tabs :deep(.el-tabs__header), .plan-tabs :deep(.el-tabs__nav-wrap), .plan-tabs :deep(.el-tabs__nav-scroll) { min-width: 0; overflow: visible; }
  .plan-tabs :deep(.el-tabs__nav) { min-width: max-content; white-space: nowrap; }
  .plan-content { padding-inline: 10px; }
  .plan-section :deep(.el-button) { min-height: 44px !important; }
}
</style>

<style>
/* Accepted Operations Plan visual layout, scoped to this route only. */
/* Only layout and visual overrides. All business nodes and handlers remain original. */
.ops-plan-page .order-card {
  /* Two readable 230px renter cards and their 10px gutter. */
  grid-template-columns: minmax(0, 1fr) minmax(470px, 1.12fr) 116px;
  gap: 16px 20px;
  padding: 16px;
  border: 1px solid #dbe3ef;
  border-radius: 14px;
  background: #fff;
  box-shadow: none;
}
.ops-plan-page .order-card.card-overdue { background: #fff1f3; border-color: #f16c7b; }
.ops-plan-page .order-card.risk-alert-card { background: #fff0f2; border-color: var(--workbench-danger); }
.ops-plan-page .ops-card-header {
  grid-column: 1 / -1;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px 18px;
  padding-bottom: 12px;
  border-bottom: 1px solid color-mix(in srgb, var(--workbench-divider) 75%, transparent);
  min-width: 0;
}
.ops-plan-page .ops-card-header .ops-order-status-grid { display: contents; }
.ops-plan-page .ops-card-header .ops-order-status-grid__order-no { flex: none; margin: 0; }
.ops-plan-page .ops-card-header .ops-order-status-grid__actions { order: 3; margin-left: auto; }
.ops-plan-page .ops-card-header .card-device-summary { margin: 0; flex: 1 1 320px; min-width: 0; flex-wrap: wrap; }
.ops-plan-page .card-left { min-width: 0; }
.ops-plan-page .card-info { min-width: 0; }
.ops-plan-page .card-customer-summary { margin-top: 2px; }
.ops-plan-page .card-right { min-width: 0; justify-content: center; gap: 10px; }
.ops-plan-page .card-amount { font-size: 19px; }
.ops-plan-page .ops-neighbor-flow { min-width: 0; padding: 0; border: 0; background: transparent; }
.ops-plan-page .ops-neighbor-flow__header { margin-bottom: 8px; }
.ops-plan-page .ops-neighbor-flow__stack { display: grid; grid-template-columns: minmax(0,1fr) minmax(0,1fr); gap: 10px; align-items: stretch; }
.ops-plan-page .neighbor-card { min-width: 0; padding: 12px; background: #f5f7ff; border: 1px solid #d6e0f3; border-radius: 12px; }
.ops-plan-page .neighbor-card--next { background: #eff9f5; border-color: #aed3c4; }
.ops-plan-page .neighbor-card.is-empty { display: flex; align-items: stretch; min-height: 174px; }
.ops-plan-page .neighbor-card.is-empty .neighbor-content { display: flex; flex-direction: column; width: 100%; }
.ops-plan-page .neighbor-empty { flex: 1; display: grid; place-items: center; margin-top: 12px; min-height: 84px; }
.ops-plan-page .neighbor-card.has-conflict,
.ops-plan-page .neighbor-card.risk-alert-card { background: #fff0f2; border-color: var(--workbench-danger); }
.ops-plan-page .neighbor-facts { gap: 5px; }
.ops-plan-page .neighbor-fact { grid-template-columns: 48px minmax(0,1fr); }
.ops-plan-page .neighbor-fact--tracking dd { align-items: center; }
.ops-plan-page .recipient-value,
.ops-plan-page .card-sn,
.ops-plan-page .copyable-text { overflow-wrap: anywhere; word-break: normal; white-space: normal; }
.ops-plan-page .card-dates,
.ops-plan-page .card-platforms { display: flex; flex-wrap: wrap; line-height: 1.9; }
@media (max-width: 1380px) {
 .ops-plan-page .order-card { grid-template-columns: minmax(0,1fr) minmax(0,1.2fr); }
 .ops-plan-page .card-right { grid-column: 1 / -1; grid-row: auto; display: flex; flex-direction: row; flex-wrap: wrap; justify-content: flex-end; padding-top: 8px; border-top: 1px solid var(--workbench-divider); }
}
@media (max-width: 1000px) {
 .ops-plan-page .order-card { grid-template-columns: minmax(0,1fr); }
 .ops-plan-page .ops-card-header { gap: 8px; }
 .ops-plan-page .ops-card-header .ops-order-status-grid__actions { margin-left: 0; }
 .ops-plan-page .ops-card-header .card-device-summary { flex-basis: 100%; }
}
@media (max-width: 767px) {
 .ops-plan-page .order-card { padding: 14px; gap: 14px; }
 .ops-plan-page .ops-neighbor-flow__stack { grid-template-columns: minmax(0,1fr); }
 .ops-plan-page .neighbor-card { padding: 12px; }
 .ops-plan-page .card-right { justify-content: flex-start; }
 .ops-plan-page .card-right .el-button { margin-left: 0; }
 .ops-plan-page .recipient-value { min-width: 0; }
}
html.dark .ops-plan-page .order-card { background: var(--workbench-surface); border-color: var(--workbench-divider); }
html.dark .ops-plan-page .order-card.card-overdue { background: color-mix(in srgb, var(--workbench-danger) 12%, var(--workbench-surface)); }
html.dark .ops-plan-page .neighbor-card { background: color-mix(in srgb, var(--workbench-primary) 9%, var(--workbench-surface)); border-color: var(--workbench-divider); }
html.dark .ops-plan-page .neighbor-card--next { background: color-mix(in srgb, var(--workbench-success) 9%, var(--workbench-surface)); }
/* Preserve danger precedence over directional fills in dark mode. */
html.dark .ops-plan-page .neighbor-card.has-conflict,
html.dark .ops-plan-page .neighbor-card.risk-alert-card {
  background: color-mix(in srgb, var(--workbench-danger) 12%, var(--workbench-surface));
  border-color: var(--workbench-danger);
}
/* The sidebar can make a desktop viewport's content narrower than 940px. */
@container (max-width: 940px) {
  .ops-plan-page .card-left { grid-column: 1 / -1; }
}
</style>
