<template>
  <PageFrame class="core-operation-page order-list-page">
    <PageHeader
      title="租赁订单"
      description="在同一台账中完成订单检索、状态流转、物流跟踪、押金处理与利润核对。"
      mobile-compact
    >
      <template #actions>
        <ActionGroup>
          <el-button v-if="scanWorkbenchEnabled" type="primary" plain @click="router.push('/scan-workbench')">扫码收发</el-button>
          <el-button type="danger" plain @click="cleanupHistoryRef?.open()">
            <el-icon><Delete /></el-icon>删除历史
          </el-button>
          <el-button type="success" @click="deliveryQueryRef?.open()">
            <el-icon><Clock /></el-icon>时效查询
          </el-button>
          <el-button type="primary" @click="handleAdd" v-permission="orderCreatePermissions">
            <el-icon><Plus /></el-icon>新增订单
          </el-button>
        </ActionGroup>
      </template>
    </PageHeader>

    <el-alert
      v-if="!canViewAllOrders"
      type="info"
      :closable="false"
      show-icon
      class="scope-alert"
      title="当前为本人数据范围：仅显示你创建的订单，以及待确认且暂无归属人的订单"
    />

    <FilterBar
      v-model:mobile-expanded="filtersExpanded"
      class="order-filter-bar"
      mobile-density="compact"
      :active-filter-count="mobileActiveFilterCount"
      @apply="handleSearch"
      @reset="handleReset"
    >
      <template #primary>
        <div class="order-filter-primary" data-order-primary-filters>
          <el-input v-model="searchKeyword" placeholder="搜索" class="filter-keyword" clearable @keyup.enter="handleSearch" @clear="handleSearch" />
        </div>
      </template>
      <template #advanced>
        <div class="order-filter-secondary" data-order-secondary-filters>
          <div data-filter-span="half">
            <el-select v-model="filterHistorySource" placeholder="记录来源" clearable class="filter-select" @change="handleSearch">
              <el-option label="全部来源" value="ALL" />
              <el-option label="旧站历史" value="LEGACY" />
              <el-option label="本系统" value="LOCAL" />
            </el-select>
          </div>
          <div data-filter-span="half">
            <el-select v-model="filterStatus" placeholder="订单状态" clearable class="filter-select" @change="handleSearch">
              <el-option v-for="s in ORDER_STATUSES" :key="s.value" :label="s.label" :value="s.value" />
            </el-select>
          </div>
          <div data-filter-span="half">
            <el-select v-model="filterGroup" placeholder="订单范围" clearable class="filter-select" @change="handleSearch">
              <el-option label="在租订单" value="RENTING" />
              <el-option label="完结订单" value="COMPLETED" />
            </el-select>
          </div>
          <div data-filter-span="half">
            <el-select v-model="filterPlatformMerchantIds" multiple filterable collapse-tags collapse-tags-tooltip clearable class="filter-select" placeholder="运营平台" @change="handleSearch">
              <el-option-group v-for="group in platformMerchantOptions" :key="group.id" :label="group.label">
                <el-option v-for="merchant in group.merchants" :key="merchant.id" :label="merchant.label" :value="merchant.id" />
              </el-option-group>
            </el-select>
          </div>
          <div data-filter-span="half">
            <el-select v-model="filterOwnerUserIds" multiple filterable collapse-tags collapse-tags-tooltip clearable class="filter-select" placeholder="归属用户" @change="handleSearch">
              <el-option v-for="user in ownerUserOptions" :key="user.id" :label="user.label" :value="user.id" />
            </el-select>
          </div>
          <div data-filter-span="full">
            <el-date-picker
              v-model="filterDateRange"
              type="daterange"
              range-separator="至"
              start-placeholder="开始日期"
              end-placeholder="结束日期"
              value-format="YYYY-MM-DD"
              class="filter-dates"
              @change="handleSearch"
            />
          </div>
        </div>
      </template>
    </FilterBar>

    <DataSurface
      body-mode="inset"
      title="订单台账"
      label="租赁订单台账"
      :data-contract-fields="orderFieldDescriptors.map(item => item.id).join(',')"
      :data-contract-actions="orderActionDescriptors.map(item => item.id).join(',')"
    >
      <template #header>
        <el-radio-group v-if="!isMobile" v-model="viewMode" size="default" class="view-mode-switch" aria-label="订单显示方式" @change="onViewModeChange">
          <el-radio-button value="table">列表</el-radio-button>
          <el-radio-button value="card">卡片</el-radio-button>
        </el-radio-group>
      </template>
    <TableSkeleton v-if="viewMode === 'card' || isMobile" :loading="loading" :rows="5">
      <div v-if="tableData.length" class="order-record-grid" data-order-record-list aria-label="订单卡片列表">
        <OrderRecordCard
          v-for="row in tableData"
          :key="row.id"
          :row="row"
          :fields="orderFieldDescriptors"
          :actions="permittedOrderActions(row)"
          :context="{ orderRevenue }"
          :cover-url="resolveCoverImage(row)"
          :status-text="getOrderStatusText(row.status)"
          :status-tone="orderStatusTone(row.status)"
          :status-color="getOrderStatusColor(row.status)"
          :risk="hasRiskAlert(row)"
          @action="handleOrderCardAction"
          @open-detail="openOrderDetail"
        >
        <template #field-status="{ row }">
          <StatusBadge :label="getOrderStatusText(row.status)" :tone="orderStatusTone(row.status)" :color="getOrderStatusColor(row.status)" />
        </template>
        <template #field-risk="{ row }">
          <RiskAlertBadges v-if="hasRiskAlert(row)" :item="row" compact />
          <span v-else>正常</span>
        </template>
        </OrderRecordCard>
      </div>
      <el-empty v-else description="暂无订单" />

      <PaginationBar
          v-model:current-page="pagination.current"
          v-model:page-size="pagination.size"
          :total="pagination.total"
          :page-sizes="[5, 10, 20, 50]"
          @size-change="loadData"
          @current-change="loadData"
      />
    </TableSkeleton>

    <TableSkeleton v-else :loading="loading" :rows="8">
      <el-table
        :key="'order-table-' + (themeStore.isDark ? 'dark' : 'light')"
        :data="tableData"
        class="order-ledger-table"
        border
        @sort-change="handleSortChange"
        @row-click="openOrderDetail"
        :row-key="row => row.id"
        :cell-style="cellStyle"
        :cell-class-name="seqCellClass"
        :row-class-name="orderRowClass"
      >
      <el-table-column label="#" width="60" align="center">
        <template #default="{ row, $index }">
          <el-tooltip placement="right" popper-class="seq-tooltip" effect="dark">
            <template #content>
              <span style="display:flex;align-items:center;gap:5px;white-space:nowrap">
                <span :style="{width:'7px',height:'7px',borderRadius:'50%',background:getOrderStatusColor(row.status),display:'inline-block',flexShrink:0}"></span>
                <span>{{ getOrderStatusText(row.status) }}</span>
              </span>
            </template>
            <span style="display:flex;align-items:center;justify-content:center;height:100%">{{ (pagination.current - 1) * pagination.size + $index + 1 }}</span>
          </el-tooltip>
        </template>
      </el-table-column>
      <el-table-column prop="orderNo" label="订单号" width="200" show-overflow-tooltip>
          <template #default="{ row }"><span class="action-cell"><button type="button" class="order-table-link" data-order-detail-trigger @click.stop="openOrderDetail(row)">{{ row.orderNo }}</button><el-tag v-if="row.legacyHistoryReadOnly" type="warning" size="small">旧站历史 · 只读</el-tag></span></template>
      </el-table-column>
      <el-table-column prop="customerName" label="客户" width="120" />
      <el-table-column prop="equipmentSn" label="设备SN" width="160" show-overflow-tooltip />
      <el-table-column prop="equipmentName" label="设备名称" width="230" show-overflow-tooltip />
      <el-table-column label="收货地址" min-width="280">
        <template #default="{ row }">
          <span class="delivery-address-cell">{{ String(row.customerAddress || '').trim() || '-' }}</span>
        </template>
      </el-table-column>
      <el-table-column label="运营平台" width="190" show-overflow-tooltip>
        <template #default="{ row }">
          <span>{{ formatPlatformMerchant(row.platformName, row.platformMerchantName) }}</span>
        </template>
      </el-table-column>
      <el-table-column prop="startDate" label="开始日期" width="140" sortable="custom" />
      <el-table-column label="结束日期" width="160" sortable="custom" prop="endDate">
        <template #default="{ row }">
          <span>{{ row.endDate }}</span>
          <el-tooltip v-if="row.leaseDatesUnconfirmed" content="闲管家同步时占位的假日期，闲鱼公开接口没透传真实租期，请人工核实后改成实际租期" placement="top">
            <el-tag type="danger" size="small" effect="dark" style="margin-left:4px">待核实</el-tag>
          </el-tooltip>
        </template>
      </el-table-column>
      <!-- 显示的是订单实收（租金 + 配件），和利润、平台费的基数保持一致；
           括号只在真有配件时出现，没配件的单不该多一段噪音 -->
      <el-table-column prop="totalRentalFee" label="租赁金额" width="150" align="center">
        <template #default="{ row }">
          <span v-if="orderRevenue(row) != null">
            ¥{{ orderRevenue(row) }}
            <small v-if="Number(row.accessoryFee) > 0" class="fee-extra">（含配件 ¥{{ Number(row.accessoryFee) }}）</small>
          </span>
          <span v-else>-</span>
        </template>
      </el-table-column>
      <el-table-column label="随心换权益" min-width="220"><template #default="{ row }"><BenefitBadge :row="row" /></template></el-table-column>
      <el-table-column label="利润" width="140" align="center">
        <template #default="{ row }">
          <span class="action-cell" @click.stop>
            <span :class="(Number(row.orderProfit) || 0) >= 0 ? 'profit-pos' : 'profit-neg'">
              ¥{{ row.orderProfit != null ? Number(row.orderProfit).toFixed(3) : '0.000' }}
            </span>
            <el-button type="primary" link @click="showProfitDetail(row)">明细</el-button>
          </span>
        </template>
      </el-table-column>
      <el-table-column prop="depositPlatformName" label="免押平台" width="260" align="center" show-overflow-tooltip>
        <template #default="{ row }">
          <span>{{ formatPlatformMerchant(row.depositPlatformName, row.depositPlatformMerchantName, '现金') }}</span>
        </template>
      </el-table-column>
      <el-table-column label="免押状态" width="220">
        <template #default="{ row }">
          <!-- 押金走现金/闲鱼的订单不涉及牛牛，只标一下押金方式 -->
          <span v-if="!needNiuniu(row)" class="action-cell" data-deposit-platform-status>
            <span class="muted">{{ row.depositPlatformName || '非牛牛押金' }}</span>
            <el-tag v-if="row.depositStatus" size="small" :type="row.depositStatus === 'PAID' ? 'success' : 'info'">
              押金状态：{{ getDepositStatusText(row.depositStatus) }}
            </el-tag>
          </span>
          <span v-else class="action-cell" @click.stop>
            <el-tag v-if="row.niuniuDepositNo" size="small" :type="row.depositStatus === 'PAID' ? 'success' : 'info'">
              {{ getDepositStatusText(row.depositStatus) }}
            </el-tag>
            <span v-else class="muted">未生成</span>
              <el-button v-if="row.niuniuDepositNo" v-permission="'niuniu:detail'" type="primary" link @click="openNiuniuDetail(row)">查看详情</el-button>
            <template v-else>
              <el-button v-if="!row.legacyHistoryReadOnly && !isSyncReadOnly(row)" type="warning" link @click="openNiuniuDialog(row)" v-permission="'niuniu:update'">生成免押码</el-button>
              <el-button v-if="!row.legacyHistoryReadOnly && !isSyncReadOnly(row) && scanWorkbenchEnabled" type="primary" link @click="openScanWorkbench(row)">扫码核验</el-button>
            <el-button v-if="!row.legacyHistoryReadOnly && !isSyncReadOnly(row) && canEditOrder(row)" type="primary" link @click="openIdCardWaive(row)" v-permission="'rental-order:update'">身份证免押</el-button>
            </template>
          </span>
        </template>
      </el-table-column>
      <el-table-column prop="trackingNoSend" label="发货快递" width="260">
        <template #default="{ row }">
          <span class="action-cell" @click.stop>
            <span>{{ row.trackingNoSend || '-' }}</span>
            <el-button v-if="row.trackingNoSend && !isJdTracking(row.trackingNoSend)"
              type="primary" link @click="openTrack(row, 'send')">跟踪</el-button>
            <el-button v-if="row.trackingNoSend && isJdTracking(row.trackingNoSend)"
              type="success" link @click="openJdTrack(row.trackingNoSend, row.id)">京东</el-button>
            <el-button v-if="!row.legacyHistoryReadOnly && !isSyncReadOnly(row) && row.trackingNoSend && isJdTracking(row.trackingNoSend)" v-permission="'rental-order:update'"
              :type="isJdImported(row.trackingNoSend) ? 'success' : 'warning'" link
              @click="openJdImport(row.trackingNoSend, row.id)">录入</el-button>
          </span>
        </template>
      </el-table-column>
      <el-table-column prop="trackingNoReturn" label="退货快递" width="260">
        <template #default="{ row }">
          <span class="action-cell" @click.stop>
            <span>{{ row.trackingNoReturn || '-' }}</span>
            <el-button v-if="row.trackingNoReturn && !isJdTracking(row.trackingNoReturn)"
              type="primary" link @click="openTrack(row, 'return')">跟踪</el-button>
            <el-button v-if="row.trackingNoReturn && isJdTracking(row.trackingNoReturn)"
              type="success" link @click="openJdTrack(row.trackingNoReturn, row.id)">京东</el-button>
            <el-button v-if="!row.legacyHistoryReadOnly && !isSyncReadOnly(row) && row.trackingNoReturn && isJdTracking(row.trackingNoReturn)" v-permission="'rental-order:update'"
              :type="isJdImported(row.trackingNoReturn) ? 'success' : 'warning'" link
              @click="openJdImport(row.trackingNoReturn, row.id)">录入</el-button>
          </span>
        </template>
      </el-table-column>
      <el-table-column prop="status" label="状态" width="110" align="center">
        <template #default="{ row }">
          <span class="status-dot" :style="{ color: getOrderStatusColor(row.status) }">
            ● {{ getOrderStatusText(row.status) }}
          </span>
        </template>
      </el-table-column>
      <el-table-column label="风险提醒" min-width="220" align="center">
        <template #default="{ row }">
          <RiskAlertBadges :item="row" />
          <span v-if="!hasRiskAlert(row)" class="muted">-</span>
        </template>
      </el-table-column>
      <el-table-column
        label="操作"
        width="240"
        align="center"
        :fixed="actionColumnFixed"
        class-name="col-actions"
        label-class-name="col-actions"
      >
        <template #default="{ row }">
          <span class="action-cell" @click.stop>
            <el-tag v-if="row.legacyHistoryReadOnly" type="warning" size="small">旧站历史 · 只读</el-tag>
            <template v-else-if="isSyncReadOnly(row)">
              <el-tag type="info" size="small">{{ syncRecordLabel(row) }}</el-tag>
              <el-button v-if="canEditOrder(row)" type="primary" link @click="handleEdit(row)" v-permission="orderEditPermissions">编辑</el-button>
            </template>
            <template v-else>
            <el-button v-if="canEditOrder(row)" type="primary" link @click="handleEdit(row)" v-permission="orderEditPermissions">编辑</el-button>
            <el-button type="success" link @click="handleChangeStatus(row, 'CONFIRMED')" v-if="row.status === 'PENDING'" v-permission="'rental-order:update'">确认</el-button>
            <template v-if="row.status === 'CONFIRMED'">
              <SfShipmentActions :order="row" @changed="loadData" @confirm-send="openSendDialog" v-permission="'rental-order:update'" />
              <el-button v-if="!row.trackingNoSend" type="success" link @click="openSendDialog(row)" class="btn-send" v-permission="'rental-order:update'">手工发货</el-button>
            </template>
            <SfWaybillFeeStatus v-if="row.status === 'SHIPPED' || row.status === 'DELIVERED'" :order="row" @changed="loadData" />
            <el-button type="success" link @click="handleDeliver(row)" v-if="row.status === 'SHIPPED'" v-permission="'rental-order:update'">送达</el-button>
            <el-button type="warning" link @click="openReturnDialog(row)" v-if="row.status === 'DELIVERED'" v-permission="'rental-order:update'">退货单号</el-button>
            <el-button type="success" link @click="openCompleteDialog(row)" v-if="row.status === 'RETURNING'" class="btn-complete" v-permission="'rental-order:update'">完成</el-button>
            <el-button type="danger" link @click="confirmCancel(row)" v-if="row.status === 'PENDING' || row.status === 'CONFIRMED'" v-permission="'rental-order:update'">取消</el-button>
            <el-button type="danger" link @click="confirmDelete(row)" v-if="row.status === 'PENDING' || row.status === 'CANCELLED'" v-permission="'rental-order:delete'">删除</el-button>
            </template>
          </span>
        </template>
      </el-table-column>
    </el-table>

    <PaginationBar
        v-model:current-page="pagination.current"
        v-model:page-size="pagination.size"
        :total="pagination.total"
        :page-sizes="[10, 20, 50]"
        @size-change="loadData"
        @current-change="loadData"
    />
    </TableSkeleton>
    </DataSurface>

    <SyncedOrderEditDialog v-model="syncedFormVisible" :edit-id="formEditId" :platform-list="platformList"
      :deposit-platform-list="depositPlatformList" :logistics-list="logisticsList" @saved="loadData" />
    <OrderDetailDrawer
      v-model="detailVisible"
      :order="selectedOrder"
      :detail="selectedOrderDetail"
      :loading="detailLoading"
      :actions="selectedOrder ? permittedOrderActions(selectedOrder) : []"
      :cover-url="selectedOrder ? resolveCoverImage(selectedOrder) : ''"
      :status-text="selectedOrder ? getOrderStatusText(selectedOrder.status) : ''"
      :status-tone="selectedOrder ? orderStatusTone(selectedOrder.status) : 'neutral'"
      :status-color="selectedOrder ? getOrderStatusColor(selectedOrder.status) : ''"
      :risk="selectedOrder ? hasRiskAlert(selectedOrder) : false"
      @action="handleOrderCardAction"
    />

    <OrderFormDialog
      v-model="formVisible"
      :edit-id="formEditId"
      :equipment-list="equipmentList"
      :logistics-list="logisticsList"
      :platform-list="platformList"
      :deposit-platform-list="depositPlatformList"
      @saved="loadData"
      @refresh="loadData"
    />

    <TrackDialog ref="trackRef" v-model="trackVisible" />
    <JdTrackDialog ref="jdTrackRef" v-model="jdTrackVisible" @imported="checkJdImported" />
    <DeliveryQueryDialog ref="deliveryQueryRef" />
    <OrderCleanupHistoryDialog ref="cleanupHistoryRef" />
    <IdCardWaiveDialog ref="idCardWaiveRef" @waived="loadData" />
    <ProfitDetailDialog
      v-model="profitVisible"
      :detail="profitDetail"
      :loading="profitLoading"
      :error="profitError"
      @retry="showProfitDetail(profitRow)"
    />
    <FilePreviewDialog v-model="previewVisible" :file-url="previewUrl" :file-name="previewFileName" />

    <el-dialog v-model="sendDialogVisible" title="填写发货单号" width="480px" class="workbench-sheet send-order-dialog workbench-sheet--compact" :close-on-click-modal="false">
      <div class="send-order-summary">
        <div class="summary-row">
          <span class="summary-label">订单编号</span>
          <span class="dialog-order-no">{{ sendOrderRow?.orderNo }}</span>
        </div>
        <div class="summary-row">
          <span class="summary-label">设备名称</span>
          <span class="summary-value">{{ sendOrderRow?.equipmentName }}</span>
        </div>
        <div class="summary-row">
          <span class="summary-label">客户信息</span>
          <span class="summary-value">{{ sendOrderRow?.customerName }} / {{ sendOrderRow?.customerMobile }}</span>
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

    <el-dialog v-model="returnDialogVisible" title="填写退货单号" width="480px" class="workbench-sheet workbench-sheet--compact">
      <el-form label-width="112px" class="send-order-form">
        <el-form-item label="退货快递单号">
          <el-input v-model="returnTrackingNo" placeholder="请输入退货快递单号" />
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
        <el-button type="primary" @click="handleReturnSubmit" :loading="returnSubmitting">确认退货</el-button>
      </template>
    </el-dialog>

    <OrderCompleteDialog ref="orderCompleteRef" @completed="loadData" />

    <!-- 牛牛免押码生成 -->
    <el-dialog v-model="niuniuDialogVisible" title="生成牛牛免押码" width="480px" class="workbench-sheet workbench-sheet--compact" :close-on-click-modal="false">
      <el-alert
        type="info"
        :closable="false"
        show-icon
        class="niuniu-tip"
        title="客户扫码完成免押授权后，系统最多 5 分钟内自动把免押号和押金状态回填到本订单，无需手动关联"
      />
      <el-form ref="niuniuFormRef" :model="niuniuForm" :rules="niuniuRules" label-width="110px">
        <el-form-item label="免押码类型" prop="goodsType">
          <el-radio-group v-model="niuniuForm.goodsType">
            <el-radio :value="2">临时有效</el-radio>
            <el-radio :value="3">一次有效</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item v-if="niuniuForm.goodsType === 2" label="二维码有效时间">
          <el-input-number v-model="niuniuForm.effectiveMinute" :min="1" :max="1440" controls-position="right" />
          <span class="field-unit">分钟</span>
        </el-form-item>
        <el-form-item label="免押金额（元）" prop="amount">
          <el-input-number v-model="niuniuForm.amount" :min="1" :max="20000" :precision="0" controls-position="right" style="width: 100%" />
        </el-form-item>
        <el-form-item label="实际总租金（元）" prop="totalRentPrice">
          <el-input-number v-model="niuniuForm.totalRentPrice" :min="20" :precision="0" controls-position="right" style="width: 100%" />
        </el-form-item>
        <el-form-item label="实际租赁周期" prop="dateRange">
          <el-date-picker
            v-model="niuniuForm.dateRange"
            type="daterange"
            range-separator="至"
            start-placeholder="开始日期"
            end-placeholder="结束日期"
            value-format="YYYY-MM-DD"
            style="width: 100%"
          />
        </el-form-item>
        <el-form-item label="免押时间（天）" prop="day">
          <el-input-number v-model="niuniuForm.day" :min="1" :max="360" controls-position="right" style="width: 100%" />
        </el-form-item>
        <el-form-item label="免押物品名称" prop="orderTitle">
          <el-input v-model="niuniuForm.orderTitle" maxlength="200" clearable placeholder="例如：大疆 Pocket 4 全能套装" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="niuniuDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="niuniuSubmitting" v-permission="'niuniu:update'" @click="handleNiuniuGenerate">生成二维码</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="niuniuResultVisible" width="360px" class="workbench-sheet workbench-sheet--compact" :show-close="false" align-center>
      <div class="qr-result">
        <img :src="niuniuResultBase64" alt="牛牛免押二维码" />
        <p>请客户使用支付宝扫码完成免押授权</p>
      </div>
      <template #footer>
        <el-button @click="niuniuResultVisible = false">关闭</el-button>
        <el-button type="primary" :icon="Download" @click="downloadNiuniuQrCode">下载二维码</el-button>
      </template>
    </el-dialog>

    <!-- 牛牛免押详情（按免押号直接查牛牛，展示接口返回的全部信息） -->
    <el-dialog v-model="niuniuDetailDialog.visible" title="牛牛免押详情" width="760px" class="workbench-sheet workbench-sheet--wide" destroy-on-close>
      <div v-loading="niuniuDetailDialog.loading" class="detail-dialog-body">
        <template v-if="niuniuDetailDialog.data">
          <div class="detail-title-row">
            <strong>免押号：{{ niuniuDetailDialog.data.out_order_no || niuniuDetailDialog.row?.niuniuDepositNo }}</strong>
            <el-tag :type="niuniuStatusMeta(niuniuDetailDialog.data).type" effect="light">{{ niuniuStatusMeta(niuniuDetailDialog.data).label }}</el-tag>
          </div>
          <div class="detail-money-grid">
            <div><small>免押金额</small><strong>{{ niuniuMoney(niuniuDetailDialog.data.amount) }}</strong></div>
            <div><small>总租金</small><strong>{{ niuniuMoney(niuniuDetailDialog.data.total_rent_price) }}</strong></div>
            <div><small>扣款金额</small><strong>{{ niuniuMoney(niuniuDetailDialog.data.dedu_amount_total) }}</strong></div>
          </div>
          <div class="detail-section">
            <h4>订单与租期</h4>
            <div class="detail-grid">
              <div><small>免押名称</small><span>{{ niuniuDetailDialog.data.order_title || '-' }}</span></div>
              <div><small>授权时间</small><span>{{ niuniuDetailDialog.data.day_num ?? '-' }} 天</span></div>
              <div><small>免押开始时间</small><span>{{ niuniuDetailDialog.data.start_time || '-' }}</span></div>
              <div><small>免押结束时间</small><span>{{ niuniuDetailDialog.data.end_time || '-' }}</span></div>
              <div><small>租赁开始时间</small><span>{{ niuniuDetailDialog.data.rent_start_time || '-' }}</span></div>
              <div><small>租赁结束时间</small><span>{{ niuniuDetailDialog.data.rent_end_time || '-' }}</span></div>
            </div>
          </div>
          <div class="detail-section">
            <h4>租客信息</h4>
            <div class="detail-grid">
              <div><small>租客姓名</small><span>{{ niuniuDetailDialog.data.name || '-' }}</span></div>
              <div><small>性别</small><span>{{ niuniuDetailDialog.data.sex || '-' }}</span></div>
              <div><small>身份证号</small><span>{{ niuniuDetailDialog.data.id_card || '-' }}</span></div>
              <div><small>支付宝账号</small><span>{{ niuniuDetailDialog.data.zfb_alipay || niuniuDetailDialog.data.zfb_mobile || '-' }}</span></div>
              <div><small>联系电话</small><span>{{ niuniuDetailDialog.data.mobile || '-' }}</span></div>
              <div><small>人脸认证</small><span>{{ niuniuFaceCertText(niuniuDetailDialog.data) }}</span></div>
              <div class="detail-grid-full"><small>下单所在地</small><span>{{ niuniuDetailDialog.data.ip_addr || '-' }}</span></div>
            </div>
          </div>
          <el-collapse class="niuniu-raw-collapse">
            <el-collapse-item title="查看接口原始返回（全部字段）">
              <pre class="niuniu-raw-json">{{ JSON.stringify(niuniuDetailDialog.data, null, 2) }}</pre>
            </el-collapse-item>
          </el-collapse>
        </template>
        <el-empty v-else-if="!niuniuDetailDialog.loading" description="未获取到详情" />
      </div>
      <template #footer><el-button @click="niuniuDetailDialog.visible = false">关闭</el-button></template>
    </el-dialog>
  </PageFrame>
</template>

<script setup>
import BenefitBadge from '@/components/benefit/BenefitBadge.vue'
import { ref, reactive, computed, nextTick, onMounted, onUnmounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus, Clock, Download, Delete } from '@element-plus/icons-vue'
import { getOrderPage, getOrder, getOrderProfitDetail, updateOrderStatus, sendOrder, deliverOrder, returnOrder, deleteOrder, getXianguanjiaShipOptions } from '@/api/order'
import { getEquipmentList } from '@/api/equipment'
import { orderRevenue } from '@/utils/orderAmount'
import { getLogisticsList } from '@/api/logistics'
import SyncedOrderEditDialog from '@/components/SyncedOrderEditDialog.vue'
import { filterSyncActions, isSyncReadOnly, syncRecordLabel } from '@/utils/crossSiteSync'
import { canEditOrder } from '@/utils/orderEditPolicy'
import { useScanWorkbenchCapability } from '@/composables/useScanWorkbenchCapability'
import { useUserStore } from '@/store/user'
import { useThemeStore } from '@/store/theme'
import { checkImported } from '@/api/logisticsTrack'
import { getPlatformTree } from '@/api/platform'
import { getDepositPlatformTree } from '@/api/depositPlatform'
import { getOrderStatusColor, getOrderStatusText, getOrderStatusTone } from '@/constants/status'
import OrderFormDialog from './order/OrderFormDialog.vue'
import TrackDialog from './order/TrackDialog.vue'
import JdTrackDialog from './order/JdTrackDialog.vue'
import DeliveryQueryDialog from './order/DeliveryQueryDialog.vue'
import OrderCleanupHistoryDialog from './order/OrderCleanupHistoryDialog.vue'
import ProfitDetailDialog from './order/ProfitDetailDialog.vue'
import FilePreviewDialog from './order/FilePreviewDialog.vue'
import IdCardWaiveDialog from '@/components/IdCardWaiveDialog.vue'
import SfShipmentActions from '@/components/SfShipmentActions.vue'
import SfWaybillFeeStatus from '@/components/SfWaybillFeeStatus.vue'
import OrderCompleteDialog from '@/components/OrderCompleteDialog.vue'
import { ORDER_STATUSES } from '@/constants/status'
import TableSkeleton from '@/components/TableSkeleton.vue'
import RiskAlertBadges from '@/components/RiskAlertBadges.vue'
import { hasRiskAlert } from '@/utils/riskAlert'
import { createNiuniuQrCode, getNiuniuOrderDetailByOrderNo } from '@/api/niuniu'
import { getCategoryList } from '@/api/category'
import { normalizeEstimateDays } from '@/utils/estimateDays'
import { parseSendCost } from '@/utils/sendCost'
import PageFrame from '@/components/ui/PageFrame.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import FilterBar from '@/components/ui/FilterBar.vue'
import DataSurface from '@/components/ui/DataSurface.vue'
import ActionGroup from '@/components/ui/ActionGroup.vue'
import StatusBadge from '@/components/ui/StatusBadge.vue'
import OrderRecordCard from '@/components/ui/OrderRecordCard.vue'
import OrderDetailDrawer from '@/components/ui/OrderDetailDrawer.vue'
import PaginationBar from '@/components/ui/PaginationBar.vue'
import {
  orderFieldDescriptors,
  orderActionDescriptors,
  getOrderActionDescriptors,
  orderEditPermission,
  formatPlatformMerchant
} from '@/config/coreOperations'

const userStore = useUserStore()
const themeStore = useThemeStore()
const route = useRoute()
const router = useRouter()
const { enabled: scanWorkbenchEnabled } = useScanWorkbenchCapability()
const openScanWorkbench = row => router.push({ path: '/scan-workbench', query: {
  orderId: row.id, intent: ['PENDING', 'CONFIRMED'].includes(row.status) ? 'SEND' : 'RECEIVE',
  ...(row.directShipToOrderId || row.plannedIncomingDirectShip || row.plannedOutgoingDirectShip ? { direct: '1' } : {})
} })
const isMobile = ref(false)
/** 电脑端右侧固定操作列；手机端取消固定，整表一起横滑 */
const actionColumnFixed = computed(() => (isMobile.value ? false : 'right'))
const canViewAllOrders = computed(() =>
  userStore.hasPermission('rental-order:view-all')
)
const orderAuxiliaryPermissions = [
  'equipment:list',
  'logistics-company:list',
  'platform:list',
  'deposit-platform:list'
]
const orderCreatePermissions = {
  allOf: ['rental-order:create', ...orderAuxiliaryPermissions]
}
// 与卡片动作描述共用同一权限对象，保证两种视图的“编辑”入口严格一致。
const orderEditPermissions = orderEditPermission

const checkMobile = () => {
  isMobile.value = window.innerWidth < 768
}
const normalizeViewMode = mode => mode === 'card' ? 'card' : 'table'
const viewMode = ref(normalizeViewMode(localStorage.getItem('orderListViewMode')))
watch(viewMode, (v) => localStorage.setItem('orderListViewMode', v))
const filtersExpanded = ref(false)
const mobileActiveFilterCount = computed(() => [
  filterStatus.value, filterGroup.value,
  filterHistorySource.value && filterHistorySource.value !== 'ALL' ? filterHistorySource.value : '',
  filterPlatformMerchantIds.value.length ? 'platform' : '',
  filterOwnerUserIds.value.length ? 'owner' : '',
  filterDateRange.value?.length === 2 ? 'range' : ''
].filter(Boolean).length)
const detailVisible = ref(false)
const detailLoading = ref(false)
const selectedOrder = ref(null)
const selectedOrderDetail = ref(null)
let detailRequestToken = 0
const tableData = ref([])
const equipmentList = ref([])
const logisticsList = ref([])
const platformList = ref([])
const depositPlatformList = ref([])
const loading = ref(true)
const searchKeyword = ref('')
const filterStatus = ref('')
const filterGroup = ref('')
const filterHistorySource = ref('ALL')
const filterPlatformMerchantIds = ref([])
const filterOwnerUserIds = ref([])
const filterDateRange = ref([])
const platformMerchantOptions = computed(() => platformList.value
  .map(platform => ({
    id: String(platform.id),
    label: platform.name,
    merchants: (platform.merchants ?? []).map(merchant => ({
      id: String(merchant.id),
      label: formatPlatformMerchant(platform.name, merchant.name)
    }))
  }))
  .filter(group => group.merchants.length))
const ownerUserOptions = computed(() => {
  const users = new Map()
  for (const platform of platformList.value) {
    for (const merchant of platform.merchants ?? []) {
      if (merchant.ownerUserId == null || users.has(String(merchant.ownerUserId))) continue
      users.set(String(merchant.ownerUserId), { id: String(merchant.ownerUserId), label: merchant.ownerUserName || String(merchant.ownerUserId) })
    }
  }
  return [...users.values()]
})
const tableSortProp = ref('')
const tableSortOrder = ref('')
// 卡片与列表各自保留分页密度；切回列表时绝不把卡片的 5 条/页带过去。
const pageSizeByViewMode = reactive({ table: 10, card: 5 })
const activeViewMode = ref(viewMode.value)
const pagination = reactive({ current: 1, size: pageSizeByViewMode[activeViewMode.value], total: 0 })
const orderRowClass = ({ row }) => [hasRiskAlert(row) ? 'risk-alert-row' : '', selectedOrder.value && String(selectedOrder.value.id) === String(row.id) ? 'is-selected-order-row' : ''].filter(Boolean).join(' ')
const permittedOrderActions = row => {
  const actions = getOrderActionDescriptors(row, userStore.permissions)
  if (row?.legacyHistoryReadOnly) return actions.filter(action => ['profit', 'sendTrack', 'returnTrack', 'sendJdView', 'returnJdView'].includes(action.id))
  if (isSyncReadOnly(row)) return filterSyncActions(row, actions)
  return scanWorkbenchEnabled.value
    ? [{ id: 'scanWorkbench', label: '扫码核验', tone: 'primary', handler: 'openScanWorkbench' }, ...actions]
    : actions
}
const orderStatusTone = getOrderStatusTone

const formVisible = ref(false)
const formEditId = ref(null)
const syncedFormVisible = ref(false)

const trackRef = ref()
const trackVisible = ref(false)

const jdTrackRef = ref()
const jdTrackVisible = ref(false)
const importedNos = ref([])

const deliveryQueryRef = ref()
const cleanupHistoryRef = ref()

const profitVisible = ref(false)
const profitDetail = ref({})
const profitLoading = ref(false)
const profitError = ref('')
const profitRow = ref(null)
let profitRequestToken = 0

const previewVisible = ref(false)
const previewUrl = ref('')
const previewFileName = ref('')

const sendDialogVisible = ref(false)
const sendTrackingNo = ref('')
const sendCost = ref(0)
const sendEstimateDays = ref(1)
const sendSubmitting = ref(false)
const sendOrderRow = ref(null)
// 该订单是否来自闲管家店铺；是的话填了运单号就必须选快递公司（闲管家发货接口强制要求）
const sendXianguanjiaLinked = ref(false)
const sendXianguanjiaLoading = ref(false)
const sendXianguanjiaCompanies = ref([])
const sendXianguanjiaExpressCode = ref('')
const sendXianguanjiaAddresses = ref([])
const sendXianguanjiaAddressId = ref('')

const returnDialogVisible = ref(false)
const returnTrackingNo = ref('')
const returnEstimateDays = ref(1)
const returnSubmitting = ref(false)
const returnOrderRow = ref(null)

const orderCompleteRef = ref()

// 牛牛免押码
const niuniuFormRef = ref()
const niuniuDialogVisible = ref(false)
const niuniuSubmitting = ref(false)
const niuniuOrderRow = ref(null)
const niuniuRequestKey = ref('')
const niuniuResultVisible = ref(false)
const niuniuResultBase64 = ref('')
const niuniuForm = reactive({
  goodsType: 3,
  qrMode: 2,
  effectiveMinute: 5,
  amount: null,
  totalRentPrice: null,
  dateRange: [],
  day: 30,
  orderTitle: ''
})
const niuniuRules = {
  goodsType: [{ required: true, message: '请选择免押码类型', trigger: 'change' }],
  amount: [{ required: true, message: '请填写免押金额', trigger: 'change' }],
  totalRentPrice: [{ required: true, message: '请填写实际总租金', trigger: 'change' }],
  dateRange: [{ type: 'array', required: true, len: 2, message: '请选择完整租赁周期', trigger: 'change' }],
  day: [{ required: true, message: '请填写免押时间', trigger: 'change' }],
  orderTitle: [{ required: true, message: '请填写免押物品名称', trigger: 'blur' }]
}

const DEPOSIT_STATUS_TEXT = { PENDING: '待生效', PAID: '已生效', RETURNED: '已退押', DEDUCTED: '已扣款' }
const getDepositStatusText = (status) => DEPOSIT_STATUS_TEXT[status] || (status || '-')

const newNiuniuRequestKey = () =>
  globalThis.crypto?.randomUUID?.() || `qr-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`

// 牛牛免押走不通时的替代方案：人工核验身份证号直接免押，切走之后
// row.niuniuRequired 会变 false（见后端 RentalRiskEnrichmentService#isNiuniuRequired），
// needNiuniu(row) 自然也跟着变 false，两个按钮一起消失。
const idCardWaiveRef = ref()
const openIdCardWaive = (row) => {
  if (!canEditOrder(row)) return
  idCardWaiveRef.value?.open(row)
}

const openNiuniuDialog = (row) => {
  niuniuOrderRow.value = row
  niuniuRequestKey.value = newNiuniuRequestKey()
  Object.assign(niuniuForm, {
    goodsType: 3,
    qrMode: 2,
    effectiveMinute: 5,
    amount: resolveDepositAmount(row),
    // 客户实付含随机配件，只填租金会让免押金额比实收少，
    // 事后自动关联也会因为金额对不上而失败
    totalRentPrice: orderRevenue(row),
    dateRange: [row.startDate, row.endDate].filter(Boolean),
    day: resolveNiuniuDay(row),
    orderTitle: row.equipmentName || '闲鱼租赁物品'
  })
  niuniuDialogVisible.value = true
}

const handleNiuniuGenerate = async () => {
  const valid = await niuniuFormRef.value?.validate().catch(() => false)
  if (!valid || !niuniuOrderRow.value) return
  niuniuSubmitting.value = true
  try {
    const res = await createNiuniuQrCode({
      goodsType: niuniuForm.goodsType,
      qrMode: niuniuForm.qrMode,
      effectiveMinute: niuniuForm.effectiveMinute,
      amount: niuniuForm.amount,
      totalRentPrice: niuniuForm.totalRentPrice,
      rentStartTime: niuniuForm.dateRange[0],
      rentEndTime: niuniuForm.dateRange[1],
      day: niuniuForm.day,
      orderTitle: niuniuForm.orderTitle.trim(),
      requestKey: niuniuRequestKey.value,
      rentalOrderId: niuniuOrderRow.value.id
    })
    niuniuResultBase64.value = res.data?.base64 || ''
    niuniuResultVisible.value = true
    niuniuDialogVisible.value = false
    ElMessage.success('免押二维码已生成，客户扫码完成后最多 5 分钟内自动回填')
  } catch (e) {
    ElMessage.error(e?.data?.msg || e?.message || '生成免押码失败')
  } finally {
    niuniuSubmitting.value = false
  }
}

const downloadNiuniuQrCode = () => {
  if (!niuniuResultBase64.value) return
  const link = document.createElement('a')
  link.href = niuniuResultBase64.value
  const orderNo = niuniuOrderRow.value?.orderNo || Date.now()
  link.download = `牛牛免押码_${orderNo}.png`
  link.click()
}

// 牛牛免押详情（按免押号直接查，展示接口返回的全部信息）
const niuniuDetailDialog = reactive({ visible: false, loading: false, row: null, data: null })

const openNiuniuDetail = async (row) => {
  if (!row.niuniuDepositNo) return
  Object.assign(niuniuDetailDialog, { visible: true, loading: true, row, data: null })
  try {
    const res = await getNiuniuOrderDetailByOrderNo(row.niuniuDepositNo, row.niuniuAccountId)
    niuniuDetailDialog.data = res.data || {}
  } catch (e) {
    ElMessage.error(e?.data?.msg || e?.message || '获取免押详情失败')
  } finally {
    niuniuDetailDialog.loading = false
  }
}

const niuniuStatusMeta = (data) => {
  const statusValue = data.status
  const orderStatusValue = data.order_status
  if (Number(statusValue) === 1 && Number(orderStatusValue) === 1) {
    return { label: '待审核', type: 'warning' }
  }
  const map = {
    0: { label: '未生效', type: 'info' },
    1: { label: '进行中', type: 'success' },
    2: { label: '已完结', type: '' }
  }
  return map[Number(statusValue)] || { label: '未知', type: 'info' }
}
const niuniuMoney = (value) => value == null ? '-' : `¥${Number(value).toFixed(2)}`
const niuniuFaceCertText = (data) => {
  if (Number(data.is_face_cert) === 1) return '已通过'
  if (Number(data.face_cert_state) !== 2 && Number(data.elements_verify) === 1) return '三要素已验证'
  if (Number(data.face_cert_state) === 2) return '已通过'
  return '身份未验证'
}

/**
 * 这张订单是否走牛牛免押。
 * <p>后端 RentalRiskEnrichmentService 已经算好 niuniuRequired（押金类型 NIUNIU/FREE，
 * 或押金平台名带「牛牛」）。老接口没下发该字段时按押金类型兜底判断，
 * 避免现金押金的订单也被判成需要免押。</p>
 */
const needNiuniu = (row) => {
  if (row?.niuniuRequired != null) return !!row.niuniuRequired
  const platformName = String(row?.depositPlatformName || '').trim()
  if (platformName) return platformName.includes('牛牛')
  const type = row?.depositType
  if (type) return type === 'NIUNIU' || type === 'FREE'
  return !!row?.niuniuDepositNo
}

const isJdTracking = (no) => {
  if (!no) return false
  const upper = no.toUpperCase()
  return upper.startsWith('JD') || upper.startsWith('JDX') || /^\d{12,20}$/.test(no)
}

const isJdImported = (no) => no && importedNos.value.includes(no)

const hexToSolidOnWhite = (hex, alpha) => {
  const red = parseInt(hex.slice(1, 3), 16)
  const green = parseInt(hex.slice(3, 5), 16)
  const blue = parseInt(hex.slice(5, 7), 16)
  const mix = channel => Math.round(channel * alpha + 255 * (1 - alpha))
  return `rgb(${mix(red)}, ${mix(green)}, ${mix(blue)})`
}

const cellStyle = ({ row, column }) => {
  // 使用可计算的实色恢复各状态整行底色；固定列继承同一变量，避免透明叠色和色块断层。
  const statusColor = getOrderStatusColor(row.status)
  const backgroundColor = themeStore.isDark
    ? `color-mix(in srgb, ${statusColor} 18%, var(--workbench-surface))`
    : hexToSolidOnWhite(statusColor, column.label === '#' ? 0.27 : 0.2)
  if (column.label === '#') {
    return { '--order-row-status-background': backgroundColor, '--el-table-current-row-bg-color': backgroundColor, backgroundColor, color: statusColor, fontWeight: 700, fontSize: '13px' }
  }
  return { '--order-row-status-background': backgroundColor, '--el-table-current-row-bg-color': backgroundColor, backgroundColor }
}

const seqCellClass = ({ column }) => {
  if (column.label === '#') return 'col-seq'
}

const showProfitDetail = async (row) => {
  if (!row?.id) return
  const token = ++profitRequestToken
  profitRow.value = row
  profitDetail.value = {}
  profitError.value = ''
  profitLoading.value = true
  profitVisible.value = true
  try {
    const res = await getOrderProfitDetail(row.id)
    if (token !== profitRequestToken) return
    const d = res.data
    profitDetail.value = {
      benefitRecordId: d.benefitRecordId, benefitOrderNo: d.benefitOrderNo, benefitIncome: d.benefitIncome, benefitPlatformFee: d.benefitPlatformFee, benefitReviewStatus: d.benefitReviewStatus,
      // 后端返回的 totalRentalFee 已是实收（租金 + 配件），与利润基数一致
      C: Number(d.totalRentalFee ?? 0).toFixed(3),
      accessoryFee: Number(d.accessoryFee ?? 0),
      rentOnly: (Number(d.totalRentalFee ?? 0) - Number(d.accessoryFee ?? 0)).toFixed(3),
      B: Number(d.sendCost ?? 0).toFixed(3),
      A: Number(d.niuniuCost ?? 0).toFixed(3),
      A_desc: d.aDesc || '-',
      depositRateCost: Number(d.depositRateCost ?? 0).toFixed(3),
      depositFixedFee: Number(d.depositFixedFee ?? 0).toFixed(3),
      D: Number(d.cashCost ?? 0).toFixed(3),
      D_desc: d.dDesc || '-',
      promoterCommission: Number(d.promoterCommission ?? 0).toFixed(3),
      promoterName: d.promoterName || '-',
      promoterCommissionUserName: d.promoterCommissionUserName || '-',
      E_desc: d.eDesc || '-',
      E: Number(d.orderProfit ?? 0).toFixed(3),
      incomeUserName: d.incomeUserName || '-',
      expressUserName: d.expressUserName || '-',
      depositFeeUserName: d.depositFeeUserName || '-',
      softwareFeeUserName: d.softwareFeeUserName || '-'
    }
  } catch (e) {
    if (token !== profitRequestToken) return
    profitError.value = e?.data?.msg || e?.message || '获取利润明细失败，请稍后重试'
    ElMessage.error('获取利润明细失败')
  } finally {
    if (token === profitRequestToken) profitLoading.value = false
  }
}

const openOrderDetail = async (row) => {
  if (!row?.id) return
  selectedOrder.value = row
  selectedOrderDetail.value = null
  detailVisible.value = true
  detailLoading.value = true
  const token = ++detailRequestToken
  try {
    const res = await getOrder(row.id)
    if (token === detailRequestToken && detailVisible.value) selectedOrderDetail.value = res.data || null
  } catch (e) {
    if (token === detailRequestToken) ElMessage.info('订单详情暂不可用，已展示列表数据')
  } finally {
    if (token === detailRequestToken) detailLoading.value = false
  }
}

const clearOrderDetail = () => {
  detailRequestToken += 1
  detailLoading.value = false
  selectedOrder.value = null
  selectedOrderDetail.value = null
}

const closeOrderDetail = () => {
  detailVisible.value = false
  clearOrderDetail()
}

watch(detailVisible, visible => {
  if (!visible && selectedOrder.value) clearOrderDetail()
})

const loadData = async () => {
  loading.value = true
  try {
    const params = {
      current: pagination.current, size: pagination.size,
      keyword: searchKeyword.value || undefined,
      status: filterStatus.value || undefined,
      filterGroup: filterGroup.value || undefined,
      historySource: filterHistorySource.value || 'ALL',
      platformMerchantIds: filterPlatformMerchantIds.value.join(',') || undefined,
      ownerUserIds: filterOwnerUserIds.value.join(',') || undefined,
    }
    if (tableSortProp.value && tableSortOrder.value) {
      params.sortProp = tableSortProp.value
      params.sortOrder = tableSortOrder.value
    }
    if (filterDateRange.value?.length === 2) {
      params.startDate = filterDateRange.value[0]
      params.endDate = filterDateRange.value[1]
    }
    const res = await getOrderPage(params)
    tableData.value = res.data.records
    pagination.total = Number(res.data.total) || 0
    if (selectedOrder.value) {
      const refreshed = tableData.value.find(item => String(item.id) === String(selectedOrder.value.id))
      if (refreshed) selectedOrder.value = refreshed
      else if (detailVisible.value) detailVisible.value = false
    }
    checkJdImported()
  } catch (e) {
    ElMessage.error(e?.data?.msg || e?.message || '加载订单数据失败')
  } finally {
    loading.value = false
  }
}

/** 视图分别保存分页密度：卡片默认 5 条，列表默认 10 条。 */
const onViewModeChange = (mode) => {
  const nextMode = normalizeViewMode(mode)
  pageSizeByViewMode[activeViewMode.value] = pagination.size
  activeViewMode.value = nextMode
  const nextSize = pageSizeByViewMode[nextMode]
  if (pagination.size !== nextSize) {
    pagination.size = nextSize
    pagination.current = 1
    loadData()
  }
}

const checkJdImported = async () => {
  const jdNos = []
  tableData.value.forEach(row => {
    if (isJdTracking(row.trackingNoSend) && !jdNos.includes(row.trackingNoSend)) jdNos.push(row.trackingNoSend)
    if (isJdTracking(row.trackingNoReturn) && !jdNos.includes(row.trackingNoReturn)) jdNos.push(row.trackingNoReturn)
  })
  if (jdNos.length === 0) return
  try {
    const res = await checkImported(jdNos)
    importedNos.value = res.data || []
  } catch {}
}

const loadEquipment = async () => {
  try {
    const res = await getEquipmentList()
    equipmentList.value = res.data ?? []
  } catch (e) {
    console.error('加载设备列表失败', e)
    ElMessage.error('加载设备列表失败')
  }
}

const categoryList = ref([])
const loadCategory = async () => {
  try {
    const res = await getCategoryList()
    categoryList.value = res.data ?? []
  } catch (e) {
    console.error('加载设备分类失败', e)
  }
}

/** 免押时间（天）= 从今天到"租赁结束日 + 7 天"的天数，用于覆盖免押生成时到实际归还宽限期的整段周期 */
const resolveNiuniuDay = (row) => {
  const endDateStr = row.endDate
  if (!endDateStr) return Number(row.rentalDays || 1)
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const end = new Date(endDateStr)
  end.setHours(0, 0, 0, 0)
  if (Number.isNaN(end.getTime())) return Number(row.rentalDays || 1)
  end.setDate(end.getDate() + 7)
  const diffDays = Math.round((end.getTime() - today.getTime()) / 86400000)
  return diffDays > 0 ? diffDays : 1
}

/** 免押金额优先取设备分类里配置的"押金价格"（设备管理-设备分类页维护），取不到再回退订单已有押金金额 */
const resolveDepositAmount = (row) => {
  const equipment = equipmentList.value.find(e => String(e.id) === String(row.equipmentId))
  const category = equipment
    ? categoryList.value.find(c => String(c.id) === String(equipment.categoryId))
    : null
  if (category?.depositPrice != null) return Number(category.depositPrice)
  return row.depositAmount != null ? Number(row.depositAmount) : null
}

/**
 * 封面图优先用订单自带的闲鱼同步图；没有的话，只要订单已经绑定了设备，就退回该设备所属分类
 * 在"设备分类"页配置的展示图，这样已绑机的老订单不用等重新同步也能出图。
 */
const resolveCoverImage = (row) => {
  if (row.coverImageUrl) return row.coverImageUrl
  if (row.equipmentCategoryImageUrl) return row.equipmentCategoryImageUrl
  if (!row.equipmentId) return ''
  const equipment = equipmentList.value.find(e => String(e.id) === String(row.equipmentId))
  const category = equipment
    ? categoryList.value.find(c => String(c.id) === String(equipment.categoryId))
    : null
  return category?.image || ''
}

const loadLogistics = async () => {
  try {
    const res = await getLogisticsList()
    logisticsList.value = res.data ?? []
  } catch (e) {
    console.error('加载物流列表失败', e)
    ElMessage.error('加载物流列表失败')
  }
}

const loadPlatform = async () => {
  try {
    const res = await getPlatformTree()
    platformList.value = res.data ?? []
  } catch (e) {
    console.error('加载平台列表失败', e)
    ElMessage.error('加载平台列表失败')
  }
}

const loadDepositPlatform = async () => {
  try {
    const res = await getDepositPlatformTree()
    depositPlatformList.value = res.data ?? []
  } catch (e) {
    console.error('加载免押平台列表失败', e)
    ElMessage.error('加载免押平台列表失败')
  }
}

const syncingStatusFromUi = ref(false)

const syncStatusQuery = async () => {
  const nextQuery = { ...route.query }
  if (filterStatus.value) nextQuery.status = filterStatus.value
  else delete nextQuery.status
  const cur = route.query.status ? String(route.query.status) : ''
  const next = filterStatus.value ? String(filterStatus.value) : ''
  if (cur === next) return
  syncingStatusFromUi.value = true
  try {
    await router.replace({ query: nextQuery })
  } finally {
    syncingStatusFromUi.value = false
  }
}

const handleSearch = async () => {
  pagination.current = 1
  await syncStatusQuery()
  loadData()
}

const handleReset = async () => {
  searchKeyword.value = ''
  filterStatus.value = ''
  filterGroup.value = ''
  filterHistorySource.value = 'ALL'
  filterPlatformMerchantIds.value = []
  filterOwnerUserIds.value = []
  filterDateRange.value = []
  tableSortProp.value = ''
  tableSortOrder.value = ''
  pagination.current = 1
  await syncStatusQuery()
  loadData()
}

const handleSortChange = ({ prop, order }) => {
  tableSortProp.value = prop || ''
  tableSortOrder.value = order === 'ascending' ? 'asc' : order === 'descending' ? 'desc' : ''
  pagination.current = 1
  loadData()
}

const handleAdd = () => {
  formEditId.value = null
  formVisible.value = true
}

const handleEdit = (row) => {
  if (!canEditOrder(row)) {
    ElMessage.warning('已完结订单仅超级管理员可编辑')
    return
  }
  closeOrderDetail()
  formEditId.value = row.id
  if (isSyncReadOnly(row)) syncedFormVisible.value = true
  else formVisible.value = true
}

const handleChangeStatus = async (row, status) => {
  if (row.status === status) return
  try {
    await updateOrderStatus(row.id, status)
    ElMessage.success('状态已更新')
    loadData()
  } catch (e) {
    ElMessage.error(e?.data?.msg || e?.message || '更新订单状态失败')
  }
}

const openSendDialog = async (row) => {
  sendOrderRow.value = row
  sendTrackingNo.value = row.trackingNoSend || ''
  sendCost.value = row.sendCost != null ? Number(row.sendCost) : 0
  sendEstimateDays.value = row.sendEstimateDays != null ? Number(row.sendEstimateDays) : 1
  sendXianguanjiaLinked.value = false
  sendXianguanjiaCompanies.value = []
  sendXianguanjiaExpressCode.value = ''
  sendXianguanjiaAddresses.value = []
  sendXianguanjiaAddressId.value = ''
  sendDialogVisible.value = true

  // 探测这单是不是闲管家来源；不是的话 linked=false，弹窗照旧不多问
  sendXianguanjiaLoading.value = true
  try {
    const res = await getXianguanjiaShipOptions(row.id)
    const data = res.data || {}
    sendXianguanjiaLinked.value = !!data.linked
    sendXianguanjiaCompanies.value = data.companies || []
    const defaultCompany = sendXianguanjiaCompanies.value.find(c => c.code === 'shunfeng')
    if (defaultCompany) sendXianguanjiaExpressCode.value = defaultCompany.code
    sendXianguanjiaAddresses.value = data.addresses || []
    const defaultAddr = sendXianguanjiaAddresses.value.find(a => a.isDefault)
    if (defaultAddr) sendXianguanjiaAddressId.value = defaultAddr.id
  } catch {
    // 查询失败就当作非闲管家来源处理，不阻塞正常发货；真要发货时后端还会再校验一次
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
    await sendOrder(sendOrderRow.value.id, {
      trackingNoSend: tracking || null,
      sendEstimateDays: days,
      sendCost: parsedSendCost,
      xianguanjiaExpressCode: xianguanjiaExpressCode || undefined,
      xianguanjiaExpressName: xianguanjiaExpressName || undefined,
      xianguanjiaSenderAddressId: (sendXianguanjiaLinked.value && tracking) ? (sendXianguanjiaAddressId.value || undefined) : undefined
    })
    sendDialogVisible.value = false
    ElMessage.success('发货单号已录入，状态变更为已发货')
    loadData()
  } catch (e) {
    ElMessage.error(e?.data?.msg || e?.message || '发货失败')
  } finally {
    sendSubmitting.value = false
  }
}

const handleDeliver = async (row) => {
  try {
    await deliverOrder(row.id)
    ElMessage.success('已确认送达')
    loadData()
  } catch (e) {
    ElMessage.error(e?.data?.msg || e?.message || '确认送达失败')
  }
}

const openReturnDialog = (row) => {
  returnOrderRow.value = row
  returnTrackingNo.value = ''
  returnEstimateDays.value = row.returnEstimateDays != null ? Number(row.returnEstimateDays) : 1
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
    await returnOrder(returnOrderRow.value.id, {
      trackingNoReturn: returnTrackingNo.value || null,
      returnEstimateDays: days
    })
    returnDialogVisible.value = false
    ElMessage.success('退货单号已录入，状态变更为退货中')
    loadData()
  } catch (e) {
    ElMessage.error(e?.data?.msg || e?.message || '退货失败')
  } finally {
    returnSubmitting.value = false
  }
}

const openCompleteDialog = row => {
  orderCompleteRef.value?.open(row)
}

const confirmCancel = async (row) => {
  try {
    await ElMessageBox.confirm('确定要取消该订单吗？', '确认取消', { type: 'warning' })
    await updateOrderStatus(row.id, 'CANCELLED')
    ElMessage.success('已取消')
    loadData()
  } catch (e) {
    if (e === 'cancel' || e === 'close' || e?.message === 'cancel' || e?.message === 'close') return
    ElMessage.error(e?.data?.msg || e?.message || '取消订单失败')
  }
}

const confirmDelete = async (row) => {
  try {
    await ElMessageBox.confirm('确定要删除该订单吗？此操作不可恢复。', '确认删除', { type: 'warning' })
    await deleteOrder(row.id)
    ElMessage.success('已删除')
    loadData()
  } catch (e) {
    // ElMessageBox 取消不提示
  }
}

const openTrack = async (row, type) => {
  const trackingNo = type === 'return' ? row.trackingNoReturn : row.trackingNoSend
  const phoneLast4 = row.customerMobile?.slice(-4) || null
  trackVisible.value = true
  await nextTick()
  trackRef.value?.load(trackingNo, phoneLast4)
}

const openJdTrack = async (trackingNo, orderId = null, options = {}) => {
  jdTrackVisible.value = true
  await nextTick()
  jdTrackRef.value?.load(trackingNo, orderId, options)
}

const openJdImport = (trackingNo, orderId) => {
  openJdTrack(trackingNo, orderId, { tab: 'paste' })
}

const handleOrderCardAction = (descriptor, row) => {
  const trackingNo = descriptor.tracking === 'return' ? row.trackingNoReturn : row.trackingNoSend
  const handlers = {
    scanWorkbench: () => openScanWorkbench(row),
    profit: () => showProfitDetail(row),
    sendTrack: () => openTrack(row, 'send'),
    returnTrack: () => openTrack(row, 'return'),
    sendJdView: () => openJdTrack(trackingNo, row.id),
    returnJdView: () => openJdTrack(trackingNo, row.id),
    sendJdImport: () => openJdImport(trackingNo, row.id),
    returnJdImport: () => openJdImport(trackingNo, row.id),
    niuniuDetail: () => openNiuniuDetail(row),
    niuniuGenerate: () => openNiuniuDialog(row),
    idCardWaive: () => openIdCardWaive(row),
    edit: () => handleEdit(row),
    confirm: () => handleChangeStatus(row, 'CONFIRMED'),
    send: () => openSendDialog(row),
    deliver: () => handleDeliver(row),
    return: () => openReturnDialog(row),
    complete: () => openCompleteDialog(row),
    cancel: () => confirmCancel(row),
    delete: () => confirmDelete(row)
  }
  handlers[descriptor.id]?.()
}

const applyRouteQuery = () => {
  filterStatus.value = route.query.status ? String(route.query.status) : ''
  // 支持从排机看板等页面带订单号跳转过来直接定位到这一单
  if (route.query.keyword) searchKeyword.value = String(route.query.keyword)
}

onMounted(() => {
  checkMobile()
  window.addEventListener('resize', checkMobile)
  applyRouteQuery()
  const auxiliaryLoads = [
    ['equipment:list', loadEquipment],
    ['category:list', loadCategory],
    ['logistics-company:list', loadLogistics],
    ['platform:list', loadPlatform],
    ['deposit-platform:list', loadDepositPlatform]
  ].filter(([permission]) => userStore.hasPermission(permission)).map(([, load]) => load())
  Promise.all([...auxiliaryLoads, loadData()])
})

onUnmounted(() => {
  window.removeEventListener('resize', checkMobile)
})

watch(() => route.query.status, (status) => {
  if (syncingStatusFromUi.value) return
  filterStatus.value = status ? String(status) : ''
  pagination.current = 1
  loadData()
})
onMounted(() => window.addEventListener('rental-benefit-changed', loadData))
onUnmounted(() => window.removeEventListener('rental-benefit-changed', loadData))
</script>

<style scoped>
.order-list-page { color: var(--workbench-text); }
.scope-alert {
  margin-bottom: 16px;
}
.view-mode-switch {
  margin-left: auto;
}
.order-row-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.order-row {
  display: flex;
  align-items: stretch;
  gap: 14px;
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 12px 14px;
  background: var(--bg-card);
  transition: box-shadow .15s ease;
}
.order-row:hover {
  box-shadow: var(--shadow-sm);
}
.order-row.risk-alert-card {
  border-color: var(--danger);
  animation: risk-card-pulse 1.2s ease-in-out infinite;
}
.risk-text { color: var(--danger); font-weight: 700; }
:deep(.el-table .risk-alert-row > td.el-table__cell) {
  background: var(--order-row-status-background, var(--workbench-surface)) !important;
}
:deep(.el-table .risk-alert-row) {
  box-shadow: inset 3px 0 0 var(--workbench-danger);
}
@keyframes risk-card-pulse {
  0%, 100% { box-shadow: inset 0 0 0 1px rgba(239, 68, 68, 0.2); }
  50% { box-shadow: inset 0 0 0 2px rgba(220, 38, 38, 0.7), 0 0 12px rgba(239, 68, 68, 0.2); }
}
@media (prefers-reduced-motion: reduce) {
  .order-row.risk-alert-card, :deep(.el-table .risk-alert-row) { animation: none; }
}
.order-row-cover {
  flex-shrink: 0;
  width: 96px;
  height: 96px;
  border-radius: 10px;
  overflow: hidden;
  background: var(--bg-hover);
}
.order-row-cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.order-row-cover-placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-3);
  font-size: 32px;
}
.order-row-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
  justify-content: center;
}
.order-row-line1 {
  display: flex;
  align-items: center;
  gap: 14px;
  font-size: 14px;
}
.order-row-title {
  font-weight: 600;
  color: var(--text-1);
  max-width: 320px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.order-row-sn {
  color: var(--text-2);
  font-size: 12.5px;
}
.order-row-line2 {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 20px;
  font-size: 12.5px;
  color: var(--text-2);
}
.order-row-line2 .mono {
  font-family: Menlo, Consolas, monospace;
  font-size: 11.5px;
}
.order-row-line2 .amount {
  color: var(--danger);
  font-weight: 600;
}
.order-row-actions {
  flex-shrink: 0;
  width: 96px;
  display: flex;
  flex-direction: column;
  align-items: stretch;
  justify-content: center;
  gap: 2px;
  border-left: 1px solid var(--border-light);
  padding-left: 12px;
}
.order-row-actions :deep(.el-button) {
  margin-left: 0 !important;
  justify-content: flex-start;
  height: 22px;
}
/* ══════ 卡片视图的手机端适配 ══════
   桌面是「封面 96 + 内容 + 操作 96」三栏，手机上中间只剩 100 多像素，
   字全挤成一列。改成两行：第一行 [小封面][信息]，操作整行铺在下面。
   用 flex-wrap 实现，不动模板结构 */
@media (max-width: 767px) {
  .order-row {
    flex-wrap: wrap;
    align-items: flex-start;
    gap: 10px;
    padding: 12px;
  }
  .order-row-cover {
    width: 64px;
    height: 64px;
  }
  .order-row-cover-placeholder { font-size: 22px; }

  /* 和封面并排，吃掉剩余宽度 */
  .order-row-main {
    flex: 1 1 140px;
    min-width: 0;
    gap: 4px;
  }
  /* 信息行改成竖排：一行挤 3 条字段在手机上只会折成一团 */
  .order-row-line1,
  .order-row-line2 {
    flex-direction: column;
    align-items: flex-start;
    gap: 3px;
  }
  .order-row-line1 { font-size: 13px; }
  .order-row-line2 { font-size: 12px; }
  /* 租期是「标签 + 两个日期 + 天数」，比其他字段长一截，
     差几像素就会把天数甩到下一行。禁止折行 + 用等宽数字压缩宽度 */
  .period-line {
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
  }
  .order-row-title {
    max-width: 100%;
    white-space: normal;
  }

  /* 操作整行换到下面，横向排布并允许换行 */
  .order-row-actions {
    flex: 0 0 100%;
    width: 100%;
    flex-direction: row;
    flex-wrap: wrap;
    justify-content: flex-start;
    gap: 4px 10px;
    border-left: none;
    border-top: 1px solid var(--border-light);
    padding-left: 0;
    padding-top: 8px;
  }
  .order-row-actions :deep(.el-button) {
    height: 26px;
    flex: none;
  }
  /* 快递单号那几行的内嵌按钮也收一收 */
  .order-row-line2 :deep(.el-button) {
    height: 22px;
    padding: 0 4px;
  }
}

.order-filter-bar {
  min-width: 0;
}
.order-filter-primary,
.order-filter-secondary { display: contents; }
.order-record-grid { min-width: 0; display: grid; gap: 12px; padding: 12px; }
.order-table-link { max-width: 100%; overflow: hidden; padding: 0; border: 0; background: transparent; color: var(--workbench-text); font: inherit; font-weight: 400; text-align: left; text-decoration: none; text-overflow: ellipsis; white-space: nowrap; cursor: pointer; }
.order-table-link:hover { color: var(--workbench-text); text-decoration: none; }
.order-table-link:focus-visible { color: var(--workbench-text); outline: 2px solid color-mix(in srgb, var(--workbench-primary) 55%, transparent); outline-offset: 2px; border-radius: 4px; text-decoration: none; }
.order-list-page :deep(.order-ledger-table .el-table__row) { cursor: pointer; }
.order-list-page :deep(.order-ledger-table .el-table__row > td) { border-bottom-color: color-mix(in srgb, var(--workbench-divider) 66%, transparent); }
.order-list-page :deep(.order-ledger-table .el-table__row:hover > td) { background: var(--order-row-status-background, var(--workbench-surface)) !important; }
.order-list-page :deep(.order-ledger-table .is-selected-order-row:not(.risk-alert-row) > td) { background: var(--order-row-status-background) !important; box-shadow: none; }
.order-list-page :deep(.order-ledger-table .is-selected-order-row > td:first-child) { box-shadow: inset 3px 0 0 var(--workbench-primary); }
.order-list-page :deep(.order-ledger-table .risk-alert-row > td:first-child) { box-shadow: inset 3px 0 0 var(--workbench-danger); }
.order-list-page :deep(.order-ledger-table .el-table__header-wrapper th) { height: var(--table-header-height); background: color-mix(in srgb, var(--workbench-surface-raised) 94%, var(--workbench-canvas)); }
.order-list-page :deep(.order-ledger-table .el-table__body td) { height: var(--table-row-height); }
.delivery-address-cell { display: block; min-width: 0; white-space: normal; overflow-wrap: anywhere; word-break: break-word; line-height: 1.45; }
.filter-keyword { width: min(100%, 280px); }
.filter-select { width: min(100%, 140px); }
.filter-dates { width: min(100%, 280px) !important; }
.order-record-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-width: 0;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--workbench-divider);
}
.order-record-identity {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}
.order-record-identity img {
  width: 48px;
  height: 48px;
  flex: none;
  border: 1px solid var(--workbench-divider);
  border-radius: var(--workbench-control-radius);
  object-fit: cover;
}
.order-record-identity div { display: grid; min-width: 0; gap: 3px; }
.order-record-identity strong { color: var(--workbench-text); overflow-wrap: anywhere; }
.order-record-identity .mono { color: var(--workbench-text-muted); font-size: 12px; overflow-wrap: anywhere; }
.status-dot { font-weight: 600; font-size: 13px; }
.fee-extra {
  font-size: 11px;
  color: var(--text-3);
  white-space: nowrap;
}
.profit-pos { color: var(--success); font-weight: 700; }
.profit-neg { color: var(--danger); font-weight: 700; }
.action-cell { display: flex; align-items: center; gap: 2px; flex-wrap: wrap; }
.muted { color: var(--text-2); }
.niuniu-tip { margin-bottom: 16px; }
.field-unit { margin-left: 10px; color: var(--text-2); }
.qr-result { display: flex; flex-direction: column; align-items: center; gap: 14px; }
.qr-result img { width: min(280px, 100%); aspect-ratio: 1; object-fit: contain; }
.qr-result p { margin: 0; color: var(--text-2); }
.detail-title-row { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding-bottom: 16px; border-bottom: 1px solid var(--border-light); }
.detail-title-row strong { font-size: 17px; color: var(--text-1); font-variant-numeric: tabular-nums; }
.detail-money-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px; padding: 16px 0; }
.detail-money-grid > div { display: flex; flex-direction: column; gap: 5px; }
.detail-money-grid small, .detail-grid small { color: var(--text-2); }
.detail-money-grid strong { color: var(--success); font-size: 20px; font-variant-numeric: tabular-nums; }
.detail-section { padding-top: 18px; margin-top: 18px; border-top: 1px solid var(--border-light); }
.detail-section h4 { margin: 0 0 14px; color: var(--text-1); font-size: 15px; }
.detail-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px 24px; }
.detail-grid > div { display: flex; flex-direction: column; gap: 5px; min-width: 0; }
.detail-grid .detail-grid-full { grid-column: 1 / -1; }
.detail-grid span { color: var(--text-1); overflow-wrap: anywhere; }
.niuniu-raw-collapse { margin-top: 18px; }
.niuniu-raw-json { max-height: 320px; overflow: auto; font-size: 12px; background: var(--bg-hover); padding: 10px; border-radius: 4px; }
.btn-send { --el-button-text-color: #047857 !important; color: #047857 !important; }
.btn-complete { --el-button-text-color: #16a34a !important; color: #16a34a !important; }

.col-seq { transition: background-color 0.25s, box-shadow 0.25s; cursor: default; border-radius: 6px; font-weight: 700; font-size: 13px; }
.col-seq:hover { box-shadow: inset 0 0 0 1.5px currentColor; }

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
.dialog-order-no {
  font-weight: 700;
  color: var(--text-1);
}
.send-order-form {
  padding: 0 4px;
}
.send-cost-input {
  width: 100%;
}
.send-cost-input :deep(.el-input__wrapper) {
  padding-left: 12px;
}
.send-cost-input :deep(.el-input__inner) {
  text-align: left;
}

@media (max-width: 767px) {
  .detail-money-grid, .detail-grid { grid-template-columns: 1fr; }
  .detail-grid .detail-grid-full { grid-column: auto; }
}
</style>

<style>
.seq-tooltip { padding: 1px 5px; border-radius: 6px; font-size: 11px; font-weight: 600; border-left: 3px solid rgba(255,255,255,0.3); }

/* EP2 sticky 固定列强制铺底；这里读取每个单元格的行状态变量，避免右侧退回纯白。 */
.order-list-page .el-table .el-table__header th.el-table-fixed-column--right {
  background-color: var(--workbench-surface-raised) !important;
}
.order-list-page .order-ledger-table .el-table__body td.el-table-fixed-column--right,
.order-list-page .order-ledger-table .el-table__body td.col-actions {
  background-color: var(--order-row-status-background, var(--workbench-surface)) !important;
}
.order-list-page .el-table.order-ledger-table .el-table__body tr.risk-alert-row > td.el-table-fixed-column--right,
.order-list-page .el-table.order-ledger-table .el-table__body tr.risk-alert-row > td.col-actions {
  background-color: var(--order-row-status-background, var(--workbench-surface)) !important;
}
.order-list-page .el-table.order-ledger-table .el-table__body tr:hover > td.el-table-fixed-column--right,
.order-list-page .el-table.order-ledger-table .el-table__body tr:hover > td.col-actions {
  background-color: var(--order-row-status-background, var(--workbench-surface)) !important;
}

.order-list-page .el-table.order-ledger-table .el-table__body tr.is-selected-order-row:not(.risk-alert-row) > td.el-table-fixed-column--right,
.order-list-page .el-table.order-ledger-table .el-table__body tr.is-selected-order-row:not(.risk-alert-row) > td.col-actions {
  background-color: var(--order-row-status-background) !important;
}
</style>
