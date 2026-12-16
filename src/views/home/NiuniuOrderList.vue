<template>
  <PageFrame class="core-operation-page niuniu-page">
    <PageHeader title="牛牛订单" :description="`最近同步：${status.lastSyncTime || '尚未同步'}`" mobile-compact>
      <template #actions>
        <ActionGroup>
        <el-tag :type="status.configured ? 'success' : 'danger'" effect="plain">
          {{ status.configured ? (status.scheduledSyncEnabled ? '自动同步中' : '已配置') : '未配置' }}
        </el-tag>
        <el-button
          type="primary"
          :icon="Refresh"
          :loading="syncing"
          :disabled="!status.configured"
          v-permission="'niuniu:sync'"
          @click="handleSync"
        >同步订单</el-button>
        </ActionGroup>
      </template>
    </PageHeader>

    <el-alert
      v-if="!status.configured"
      class="config-alert"
      type="warning"
      :closable="false"
      show-icon
      title="牛牛免押账号尚未配置"
      description="请在后端运行环境设置 NIUNIU_USERNAME、NIUNIU_PASSWORD，配置后即可同步。"
    />

    <div class="summary-strip" aria-label="牛牛免押订单概览">
      <div class="summary-item">
        <span class="summary-label">同步订单</span>
        <strong>{{ status.totalOrders || 0 }}</strong>
      </div>
      <button
        type="button"
        class="summary-item summary-filter"
        :class="{ active: filters.linked === true }"
        @click="filterByLinked(true)"
      >
        <span class="summary-label">已关联</span>
        <strong>{{ status.linkedOrders || 0 }}</strong>
      </button>
      <button
        type="button"
        class="summary-item summary-filter attention"
        :class="{ active: filters.linked === false }"
        @click="filterByLinked(false)"
      >
        <span class="summary-label">待关联</span>
        <strong>{{ status.unlinkedOrders || 0 }}</strong>
      </button>
      <div class="summary-item">
        <span class="summary-label">当前结果</span>
        <strong>{{ pagination.total }}</strong>
      </div>
    </div>

    <FilterBar
      v-model:mobile-expanded="filtersExpanded"
      mobile-density="compact"
      :active-filter-count="niuniuActiveFilterCount"
      :loading="loading"
      apply-label="查询"
      @apply="handleSearch"
      @reset="handleReset"
    >
      <template #primary>
        <el-input
          v-model="filters.keyword"
          :prefix-icon="Search"
          clearable
          placeholder="牛牛免押号 / 备注 / 姓名 / 手机号"
          class="keyword-input"
          @keyup.enter="handleSearch"
          @clear="handleSearch"
        />
      </template>
      <template #advanced>
        <div data-filter-span="half">
          <el-select v-model="filters.status" clearable placeholder="牛牛状态" class="filter-select" @change="handleSearch">
            <el-option label="未生效" :value="0" />
            <el-option label="进行中" :value="1" />
            <el-option label="已完结" :value="2" />
          </el-select>
        </div>
        <div data-filter-span="half">
          <el-select v-model="filters.niuniuAccountId" clearable placeholder="全部牛牛账号" class="filter-select" @change="handleSearch"><el-option v-for="account in accounts" :key="String(account.id)" :label="account.depositPlatformMerchantName || account.username" :value="String(account.id)" /></el-select>
        </div>
        <div data-filter-span="half">
          <el-select v-model="filters.linked" clearable placeholder="关联状态" class="filter-select" @change="handleSearch">
            <el-option label="已关联" :value="true" />
            <el-option label="待关联" :value="false" />
          </el-select>
        </div>
      </template>
    </FilterBar>

    <DataSurface body-mode="inset" title="牛牛订单台账" label="牛牛订单台账">
      <TableSkeleton :loading="loading" :rows="8">
      <!-- ══════ 手机端：卡片式 ══════
           这张表有 9 列、横向近 1700px，手机上左右拖动根本没法用。
           卡片按「先看什么」重排：状态和单号在最上面，其余按段落分组。 -->
      <div v-if="isMobile" class="mobile-cards">
        <el-empty
          v-if="!tableData.length"
          :description="status.configured ? '暂无牛牛免押订单' : '完成后端配置后同步订单'"
        />
        <div v-for="(row, index) in tableData" :key="row.id || index" class="mo-card" data-niuniu-order-mobile-card data-mobile-record-card>
          <div class="mo-head">
            <el-tag :type="statusMeta(row).type" size="small" effect="light">{{ statusMeta(row).label }}</el-tag>
            <span class="mo-order-no">{{ row.externalOrderNo }}</span>
          </div>

          <div class="mo-section" data-mobile-card-facts>
            <div class="mo-line" data-mobile-card-field data-mobile-span="full">
              <span class="mo-k">免押说明</span>
              <span class="mo-v">{{ row.orderTitle || '-' }}</span>
            </div>
            <div class="mo-line" data-mobile-card-field>
              <span class="mo-k">租客</span>
              <span class="mo-v">
                {{ row.customerName || '-' }}<small v-if="row.customerGender"> · {{ row.customerGender }}</small>
              </span>
            </div>
            <div class="mo-line" data-mobile-card-field><span class="mo-k">联系电话</span><span class="mo-v">{{ row.customerMobileMasked || '-' }}</span></div>
            <div class="mo-line" data-mobile-card-field><span class="mo-k">支付宝</span><span class="mo-v">{{ row.customerAlipayMobileMasked || '-' }}</span></div>
            <div class="mo-line" data-mobile-card-field><span class="mo-k">收货人</span><span class="mo-v">{{ row.receiverName || '-' }}</span></div>
            <div class="mo-line" data-mobile-card-field><span class="mo-k">收货电话</span><span class="mo-v">{{ row.receiverMobile || '-' }}</span></div>
            <div class="mo-line" data-mobile-card-field data-mobile-span="full"><span class="mo-k">收货地址</span><span class="mo-v address-value">{{ row.receiverAddress || '-' }}</span></div>
          </div>

          <div class="mo-section" data-mobile-card-facts>
            <div class="mo-line" data-mobile-card-field><span class="mo-k">免押金额</span><span class="mo-v strong">{{ money(row.depositAmount) }}</span></div>
            <div class="mo-line" data-mobile-card-field><span class="mo-k">总租金</span><span class="mo-v">{{ money(row.totalRentPrice) }}</span></div>
          </div>

          <div class="mo-section" data-mobile-card-facts>
            <div class="mo-line" data-mobile-card-field data-mobile-span="full"><span class="mo-k">免押期</span><span class="mo-v nowrap">{{ formatDay(row.guaranteeStartTime) }} ~ {{ formatDay(row.guaranteeEndTime) }}</span></div>
            <div class="mo-line" data-mobile-card-field><span class="mo-k">免押天数</span><span class="mo-v">{{ row.dayNum ?? '-' }} 天</span></div>
            <div v-if="row.elapsedDays != null" class="mo-line" data-mobile-card-field>
              <span class="mo-k">剩余情况</span>
              <span class="mo-v" :class="{ overdue: Number(row.elapsedDays) < 0 }">{{ guaranteeDaysText(row) }}</span>
            </div>
            <div class="mo-line" data-mobile-card-field data-mobile-span="full"><span class="mo-k">租期</span><span class="mo-v nowrap">{{ formatDay(row.rentStartTime) }} ~ {{ formatDay(row.rentEndTime) }}</span></div>
          </div>

          <div class="mo-section" data-mobile-card-facts>
            <div class="mo-line" data-mobile-card-field data-mobile-span="full">
              <span class="mo-k">关联</span>
              <span class="mo-v">
                <template v-if="row.rentalOrderId">
                  <el-tag :type="isInactive(row) ? 'danger' : 'success'" size="small" effect="plain">
                    {{ isInactive(row) ? '关联已失效' : '已关联' }}
                  </el-tag>
                  <span class="mo-linked">{{ row.rentalOrderNo || row.rentalOrderId }} · {{ row.equipmentName || '—' }}</span>
                </template>
                <el-tag v-else-if="isInactive(row)" type="info" size="small" effect="plain">未生效，无需关联</el-tag>
                <el-tag v-else type="warning" size="small" effect="plain">待关联</el-tag>
              </span>
            </div>
          </div>

          <div class="mo-actions" data-mobile-record-actions>
            <el-button size="small" type="primary" plain v-permission="'niuniu:detail'" @click="openDetail(row)">订单详情</el-button>
            <el-button size="small" type="warning" plain v-permission="'niuniu:risk'" @click="openSharedRisk(row)">共租风险</el-button>
            <el-button size="small" type="danger" plain v-permission="'niuniu:risk'" @click="openRiskHistory(row)">深度风控</el-button>
            <el-button
              v-if="!row.rentalOrderId && !isInactive(row)"
              size="small" type="primary" plain :icon="Link"
              v-permission="'niuniu:update'" @click="openLinkDialog(row)"
            >关联订单</el-button>
            <el-button
              v-else-if="row.rentalOrderId"
              size="small" type="danger" plain :icon="Link"
              v-permission="'niuniu:update'" @click="handleUnlink(row)"
            >解除关联</el-button>
            <el-button
              v-if="canComplete(row)"
              size="small" type="danger"
              :disabled="!hasCompletionIdentity(row)" :title="hasCompletionIdentity(row) ? '' : '缺少账号或快照身份，不能完结'"
              v-permission="'niuniu:complete'" @click="openCompleteDialog(row)"
            >完结</el-button>
          </div>
        </div>
      </div>

      <el-table v-else :data="tableData" stripe class="niuniu-order-table">
        <el-table-column label="序号" width="70" fixed="left" align="center">
          <template #default="{ $index }">{{ (pagination.current - 1) * pagination.size + $index + 1 }}</template>
        </el-table-column>
        <el-table-column label="状态" width="96" fixed="left" align="center">
          <template #default="{ row }">
            <el-tag :type="statusMeta(row).type" size="small" effect="light">{{ statusMeta(row).label }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="订单号 / 免押说明" width="220">
          <template #default="{ row }">
            <div class="stack-cell order-cell">
              <span class="order-no" :title="row.externalOrderNo">{{ row.externalOrderNo }}</span>
              <span>{{ row.orderTitle || '-' }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="租客信息" width="240">
          <template #default="{ row }">
            <div class="stack-cell customer-cell">
              <strong>{{ row.customerName || '-' }}<small v-if="row.customerGender"> · {{ row.customerGender }}</small></strong>
              <span>身份证：{{ row.customerIdCardMasked || '-' }}</span>
              <span>支付宝电话：{{ row.customerAlipayMobileMasked || '-' }}</span>
              <span>联系电话：{{ row.customerMobileMasked || '-' }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="收货信息" width="280">
          <template #default="{ row }">
            <div class="stack-cell delivery-cell">
              <span>收货人：{{ row.receiverName || '-' }}</span>
              <span>电话：{{ row.receiverMobile || '-' }}</span>
              <span>地址：{{ row.receiverAddress || '-' }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="金额" width="160">
          <template #default="{ row }">
            <div class="stack-cell amount-cell">
              <span>免押金额：<b>{{ money(row.depositAmount) }}</b></span>
              <span>扣款金额：{{ money(row.deductedAmount) }}</span>
              <span>总租金：{{ money(row.totalRentPrice) }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="免押时间" width="260">
          <template #default="{ row }">
            <div class="stack-cell time-cell guarantee-time-cell">
              <div class="time-row">
                <span class="time-label">免押开始</span>
                <time class="time-value" :datetime="row.guaranteeStartTime || ''">{{ formatDateTime(row.guaranteeStartTime) }}</time>
              </div>
              <div class="time-row">
                <span class="time-label">免押结束</span>
                <time class="time-value" :datetime="row.guaranteeEndTime || ''">{{ formatDateTime(row.guaranteeEndTime) }}</time>
              </div>
              <div class="time-row time-row-metric">
                <span class="time-label">免押天数</span>
                <span class="time-value">{{ row.dayNum ?? '-' }} 天</span>
              </div>
              <div v-if="row.elapsedDays != null" class="time-row time-row-metric">
                <span class="time-label">剩余情况</span>
                <span class="time-value" :class="{ overdue: Number(row.elapsedDays) < 0 }">{{ guaranteeDaysText(row) }}</span>
              </div>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="订单时间" width="260">
          <template #default="{ row }">
            <div class="stack-cell time-cell">
              <span>订单创建：{{ formatDateTime(row.sourceCreateTime) }}</span>
              <span>租赁开始：{{ formatDateTime(row.rentStartTime) }}</span>
              <span>租赁结束：{{ formatDateTime(row.rentEndTime) }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="DJI 租赁订单" width="200">
          <template #default="{ row }">
            <div v-if="row.rentalOrderId" class="linked-order">
              <el-tag :type="isInactive(row) ? 'danger' : 'success'" size="small" effect="plain">
                {{ isInactive(row) ? '关联已失效' : '已关联' }}
              </el-tag>
              <small class="linked-order-label">租赁订单号</small>
              <strong class="linked-order-no">{{ row.rentalOrderNo || row.rentalOrderId }}</strong>
              <small>{{ row.equipmentName || '已关联' }}</small>
            </div>
            <el-tag v-else-if="isInactive(row)" type="info" size="small" effect="plain">未生效，无需关联</el-tag>
            <el-tag v-else type="warning" size="small" effect="plain">待关联</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="190" fixed="right" align="center">
          <template #default="{ row }">
            <div class="operation-cell">
              <el-button type="primary" link v-permission="'niuniu:detail'" @click="openDetail(row)">订单详情</el-button>
              <el-button type="warning" link v-permission="'niuniu:risk'" @click="openSharedRisk(row)">共租风险</el-button>
              <el-button type="danger" link v-permission="'niuniu:risk'" @click="openRiskHistory(row)">深度风控</el-button>
              <el-button
                v-if="!row.rentalOrderId && !isInactive(row)"
                type="primary"
                link
                :icon="Link"
                v-permission="'niuniu:update'"
                @click="openLinkDialog(row)"
              >关联订单</el-button>
              <el-button
                v-else-if="row.rentalOrderId"
                type="danger"
                link
                :icon="Link"
                v-permission="'niuniu:update'"
                @click="handleUnlink(row)"
              >解除关联</el-button>
              <!-- 已完结、未生效的不给入口，避免误点；完结不可逆，单独权限 -->
              <el-button
                v-if="canComplete(row)"
                type="danger"
                link
                :disabled="!hasCompletionIdentity(row)" :title="hasCompletionIdentity(row) ? '' : '缺少账号或快照身份，不能完结'"
                v-permission="'niuniu:complete'"
                @click="openCompleteDialog(row)"
              >完结</el-button>
            </div>
          </template>
        </el-table-column>
        <template #empty>
          <el-empty :description="status.configured ? '暂无牛牛免押订单' : '完成后端配置后同步订单'" />
        </template>
      </el-table>

      </TableSkeleton>
    </DataSurface>

    <PaginationBar
      v-model:current-page="pagination.current"
      v-model:page-size="pagination.size"
      :total="pagination.total"
      :page-sizes="[10, 20, 50, 100]"
      @size-change="loadData"
      @current-change="loadData"
    />

    <NiuniuCompleteDialog ref="niuniuCompleteRef" @completed="onNiuniuCompleted" />

    <el-dialog class="workbench-sheet workbench-sheet--wide" v-model="detailDialog.visible" title="订单详情" width="760px" destroy-on-close @closed="handleDetailClosed">
      <div v-loading="detailDialog.loading" class="detail-dialog-body">
        <template v-if="detailDialog.data">
          <div class="detail-title-row">
            <strong>订单号：{{ detailDialog.data.out_order_no || detailDialog.row?.externalOrderNo }}</strong>
            <el-tag :type="statusMeta(detailDialog.data).type" effect="light">{{ statusMeta(detailDialog.data).label }}</el-tag>
          </div>
          <div class="detail-money-grid">
            <div><small>免押金额</small><strong>{{ money(detailDialog.data.amount) }}</strong></div>
            <div><small>总租金</small><strong>{{ money(detailDialog.data.total_rent_price) }}</strong></div>
            <div><small>扣款金额</small><strong>{{ money(detailDialog.data.dedu_amount_total) }}</strong></div>
          </div>
          <div class="detail-section">
            <h4>订单与租期</h4>
            <div class="detail-grid">
              <div><small>免押名称</small><span>{{ detailDialog.data.order_title || '-' }}</span></div>
              <div><small>授权时间</small><span>{{ detailDialog.data.day_num ?? '-' }} 天</span></div>
              <div><small>免押开始时间</small><span>{{ formatDateTime(detailDialog.data.start_time) }}</span></div>
              <div><small>免押结束时间</small><span>{{ formatDateTime(detailDialog.data.end_time) }}</span></div>
              <div><small>租赁开始时间</small><span>{{ formatDateTime(detailDialog.data.rent_start_time) }}</span></div>
              <div><small>租赁结束时间</small><span>{{ formatDateTime(detailDialog.data.rent_end_time) }}</span></div>
            </div>
          </div>
          <div class="detail-section">
            <h4>租客信息</h4>
            <div class="detail-grid">
              <div><small>租客姓名</small><span>{{ detailDialog.data.name || '-' }}</span></div>
              <div><small>性别</small><span>{{ detailDialog.data.sex || detailDialog.row?.customerGender || '-' }}</span></div>
              <div><small>身份证号</small><span>{{ detailDialog.data.id_card || '-' }}</span></div>
              <div><small>支付宝账号</small><span>{{ detailDialog.data.zfb_alipay || detailDialog.data.zfb_mobile || '-' }}</span></div>
              <div><small>联系电话</small><span>{{ detailDialog.data.mobile || '-' }}</span></div>
              <div><small>人脸认证</small><span>{{ faceCertText(detailDialog.data) }}</span></div>
              <div class="detail-grid-full"><small>下单所在地</small><span>{{ detailDialog.data.ip_addr || '-' }}</span></div>
            </div>
          </div>
        </template>
      </div>
      <template #footer><el-button @click="detailDialog.visible = false">关闭</el-button></template>
    </el-dialog>

    <el-dialog class="workbench-sheet workbench-sheet--wide" v-model="sharedRiskDialog.visible" title="共租风险信息" width="640px" destroy-on-close @closed="handleSharedRiskClosed">
      <div v-loading="sharedRiskDialog.loading" class="risk-dialog-body">
        <div class="risk-customer">{{ sharedRiskDialog.row?.customerName || '-' }}</div>
        <template v-if="sharedRiskDialog.data">
          <div class="risk-grid">
            <div><small>当日申请租机商家数</small><strong>{{ sharedRiskDialog.data.day_applied_rent_val ?? 0 }}</strong></div>
            <div><small>7日申请租机商家数</small><strong>{{ sharedRiskDialog.data.seven_applied_rent_val ?? 0 }}</strong></div>
            <div><small>30日申请租机商家数</small><strong>{{ sharedRiskDialog.data.thirty_applied_rent_val ?? 0 }}</strong></div>
          </div>
          <div class="risk-result">
            <span>共租风险</span>
            <el-tag :type="sharedRiskTag(sharedRiskDialog.data).type">{{ sharedRiskTag(sharedRiskDialog.data).label }}</el-tag>
          </div>
        </template>
        <el-empty v-else-if="!sharedRiskDialog.loading" description="暂无共租风险数据" />
      </div>
      <template #footer><el-button @click="sharedRiskDialog.visible = false">关闭</el-button></template>
    </el-dialog>

    <el-dialog class="workbench-sheet workbench-sheet--wide" v-model="riskHistoryDialog.visible" title="深度风控历史" width="760px" destroy-on-close @closed="handleRiskHistoryClosed">
      <div v-loading="riskHistoryDialog.loading" class="risk-dialog-body">
        <el-alert type="info" :closable="false" show-icon title="仅展示牛牛已有风控记录，不会发起新的付费查询。" />
        <el-table v-if="riskHistoryDialog.records.length" :data="riskHistoryDialog.records" class="risk-history-table">
          <el-table-column prop="create_time" label="查询时间" width="180" />
          <el-table-column prop="risk_level" label="风险等级" width="110" />
          <el-table-column prop="models_risk_types" label="风险类型" min-width="180" />
          <el-table-column prop="note" label="说明" min-width="220" show-overflow-tooltip />
        </el-table>
        <el-empty v-else-if="!riskHistoryDialog.loading" description="暂无深度风控历史" />
      </div>
      <template #footer><el-button @click="riskHistoryDialog.visible = false">关闭</el-button></template>
    </el-dialog>

    <el-dialog class="workbench-sheet workbench-sheet--wide" v-model="linkDialog.visible" title="关联租赁订单" width="720px" destroy-on-close @closed="handleLinkClosed">
      <div class="link-order-context">
        <span class="context-label">牛牛免押号</span>
        <strong>{{ linkDialog.row?.externalOrderNo }}</strong>
        <span class="context-title">{{ linkDialog.row?.orderTitle || '-' }}</span>
        <span class="context-label">牛牛租期</span>
        <span>{{ formatDateTime(linkDialog.row?.rentStartTime) }} ～ {{ formatDateTime(linkDialog.row?.rentEndTime) }}</span>
        <span class="context-label">牛牛租金</span>
        <strong class="context-rent">{{ money(linkDialog.row?.totalRentPrice) }}</strong>
      </div>
      <el-form label-position="top" @submit.prevent>
        <el-form-item label="可能归属的租赁订单" required>
          <el-select
            v-model="linkDialog.rentalOrderId"
            filterable
            remote
            reserve-keyword
            clearable
            :remote-method="searchRentalOrders"
            :loading="linkDialog.searching"
            :no-data-text="candidateEmptyText"
            placeholder="默认推荐租金、租期一致订单；输入关键字扩展搜索"
            popper-class="niuniu-candidate-picker"
            style="width: 100%"
          >
            <el-option
              v-for="order in linkDialog.options"
              :key="order.id"
              :label="rentalOrderLabel(order)"
              :value="order.id"
            >
              <div class="candidate-option">
                <div class="candidate-title">
                  <strong>{{ order.orderNo }}</strong>
                  <el-tag v-if="order.exactMatched" type="success" size="small">完全匹配</el-tag>
                  <template v-else>
                    <el-tag v-if="order.periodMatched" type="primary" size="small">租期一致</el-tag>
                    <el-tag v-if="order.amountMatched" type="warning" size="small">金额一致</el-tag>
                    <el-tag v-if="!order.periodMatched && !order.amountMatched" type="info" size="small">扩展结果</el-tag>
                  </template>
                </div>
                <div class="candidate-meta">
                  <span>{{ order.customerName || '-' }} · {{ order.equipmentName || '-' }}</span>
                  <span>租期：{{ order.startDate || '-' }} ～ {{ order.endDate || '-' }}　金额：{{ money(order.totalRentalFee) }}</span>
                </div>
              </div>
            </el-option>
          </el-select>
        </el-form-item>
        <el-alert
          v-if="candidateResultHint"
          :title="candidateResultHint"
          type="warning"
          :closable="false"
          show-icon
          class="candidate-empty-alert"
        />
        <div class="candidate-tip">无关键字时列出全部完全匹配订单；输入订单号、客户或设备可扩展搜索。</div>
      </el-form>
      <template #footer>
        <el-button @click="linkDialog.visible = false">取消</el-button>
        <el-button
          type="primary"
          :icon="Link"
          :loading="linkDialog.submitting"
          :disabled="!linkDialog.rentalOrderId"
          @click="submitLink"
        >确认关联</el-button>
      </template>
    </el-dialog>
  </PageFrame>
</template>

<script setup>
import { computed, onMounted, onUnmounted, reactive, ref } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Link, Refresh, Search } from '@element-plus/icons-vue'
import TableSkeleton from '@/components/TableSkeleton.vue'
import NiuniuCompleteDialog from '@/components/NiuniuCompleteDialog.vue'
import { useBreakpoint } from '@/composables/useBreakpoint'
import PageFrame from '@/components/ui/PageFrame.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import FilterBar from '@/components/ui/FilterBar.vue'
import DataSurface from '@/components/ui/DataSurface.vue'
import ActionGroup from '@/components/ui/ActionGroup.vue'
import PaginationBar from '@/components/ui/PaginationBar.vue'
import {
  getNiuniuAccounts,
  getNiuniuOrderDetail,
  getNiuniuOrders,
  getNiuniuRiskHistory,
  getNiuniuSharedRisk,
  getNiuniuStatus,
  getNiuniuRentalOrderCandidates,
  linkNiuniuOrder,
  syncNiuniuOrders,
  unlinkNiuniuOrder
} from '@/api/niuniu'

const loading = ref(true)
const route = useRoute()
const syncing = ref(false)
const tableData = ref([])
// 复用全局断点（< 768px 判为手机），别再各页面自己写一套 resize 监听
const { isMobile } = useBreakpoint()

const status = reactive({
  configured: false,
  scheduledSyncEnabled: false,
  totalOrders: 0,
  linkedOrders: 0,
  unlinkedOrders: 0,
  lastSyncTime: null
})
const accounts = ref([])
const filters = reactive({ keyword: '', status: null, linked: null, niuniuAccountId: null })
const filtersExpanded = ref(false)
const niuniuActiveFilterCount = computed(() => (filters.status !== null ? 1 : 0) + (filters.linked !== null ? 1 : 0) + (filters.niuniuAccountId ? 1 : 0))
const pagination = reactive({ current: 1, size: 10, total: 0 })
const linkDialog = reactive({
  visible: false,
  row: null,
  rentalOrderId: null,
  options: [],
  searching: false,
  submitting: false,
  keyword: ''
})
const detailDialog = reactive({ visible: false, loading: false, row: null, data: null })
const sharedRiskDialog = reactive({ visible: false, loading: false, row: null, data: null })
const riskHistoryDialog = reactive({ visible: false, loading: false, row: null, records: [] })
let linkSearchRequestSeq = 0
let linkSearchTimer = null
let listRequestSeq = 0
let statusRequestSeq = 0
let detailRequestSeq = 0
let sharedRiskRequestSeq = 0
let riskHistoryRequestSeq = 0

const loadStatus = async () => {
  const requestSeq = ++statusRequestSeq
  const res = await getNiuniuStatus()
  if (requestSeq !== statusRequestSeq) return
  Object.assign(status, res.data || {})
}

const loadData = async () => {
  const requestSeq = ++listRequestSeq
  loading.value = true
  try {
    const res = await getNiuniuOrders({
      current: pagination.current,
      size: pagination.size,
      keyword: filters.keyword.trim() || undefined,
      status: filters.status ?? undefined,
      linked: filters.linked ?? undefined,
      niuniuAccountId: filters.niuniuAccountId || undefined
    })
    if (requestSeq !== listRequestSeq) return
    tableData.value = res.data?.records || []
    pagination.total = Number(res.data?.total || 0)
  } finally {
    if (requestSeq === listRequestSeq) loading.value = false
  }
}

const handleSearch = () => {
  pagination.current = 1
  loadData()
}

const filterByLinked = (linked) => {
  filters.linked = filters.linked === linked ? null : linked
  handleSearch()
}

const handleReset = () => {
  Object.assign(filters, { keyword: '', status: null, linked: null, niuniuAccountId: null })
  handleSearch()
}

const handleSync = async () => {
  syncing.value = true
  try {
    const res = await syncNiuniuOrders()
    const result = res.data || {}
    ElMessage.success(`同步完成：获取 ${result.fetched || 0} 单，新增 ${result.inserted || 0} 单`)
    pagination.current = 1
    await Promise.all([loadStatus(), loadData()])
  } finally {
    syncing.value = false
  }
}

const fetchRentalOrderCandidates = async (keyword, requestSeq) => {
  const rowId = linkDialog.row?.id
  linkDialog.searching = true
  try {
    const res = await getNiuniuRentalOrderCandidates(rowId, {
      keyword: String(keyword || '').trim() || undefined
    })
    if (requestSeq !== linkSearchRequestSeq || !linkDialog.visible || linkDialog.row?.id !== rowId) return
    linkDialog.options = res.data || []
  } finally {
    if (requestSeq === linkSearchRequestSeq) linkDialog.searching = false
  }
}

const cancelRentalOrderSearch = () => {
  if (linkSearchTimer) clearTimeout(linkSearchTimer)
  linkSearchTimer = null
  linkSearchRequestSeq++
  linkDialog.searching = false
}

const searchRentalOrders = (keyword = '') => {
  cancelRentalOrderSearch()
  linkDialog.options = []
  linkDialog.keyword = String(keyword || '').trim()
  const requestSeq = linkSearchRequestSeq
  linkSearchTimer = setTimeout(() => {
    linkSearchTimer = null
    fetchRentalOrderCandidates(linkDialog.keyword, requestSeq)
  }, 300)
}

const openLinkDialog = (row) => {
  cancelRentalOrderSearch()
  Object.assign(linkDialog, { visible: true, row, rentalOrderId: null, options: [], keyword: '' })
  fetchRentalOrderCandidates('', linkSearchRequestSeq)
}

const handleLinkClosed = () => {
  cancelRentalOrderSearch()
  Object.assign(linkDialog, { row: null, rentalOrderId: null, options: [], searching: false, keyword: '' })
}

const submitLink = async () => {
  if (!linkDialog.rentalOrderId) return
  linkDialog.submitting = true
  try {
    await linkNiuniuOrder(linkDialog.row.id, linkDialog.rentalOrderId)
    ElMessage.success('租赁订单已关联')
    linkDialog.visible = false
    await Promise.all([loadStatus(), loadData()])
  } finally {
    linkDialog.submitting = false
  }
}

const handleUnlink = async (row) => {
  try {
    await ElMessageBox.confirm(
      `确定解除牛牛免押号 ${row.externalOrderNo} 与租赁订单的关联？`,
      '解除关联',
      { type: 'warning', confirmButtonText: '解除关联', cancelButtonText: '取消' }
    )
  } catch {
    return
  }
  await unlinkNiuniuOrder(row.id)
  ElMessage.success('关联已解除')
  await Promise.all([loadStatus(), loadData()])
}

const openDetail = async (row) => {
  const requestSeq = ++detailRequestSeq
  const rowId = row.id
  Object.assign(detailDialog, { visible: true, loading: true, row, data: null })
  try {
    const res = await getNiuniuOrderDetail(row.id)
    if (requestSeq !== detailRequestSeq || !detailDialog.visible || detailDialog.row?.id !== rowId) return
    detailDialog.data = res.data || {}
  } finally {
    if (requestSeq === detailRequestSeq) detailDialog.loading = false
  }
}

const openSharedRisk = async (row) => {
  const requestSeq = ++sharedRiskRequestSeq
  const rowId = row.id
  Object.assign(sharedRiskDialog, { visible: true, loading: true, row, data: null })
  try {
    const res = await getNiuniuSharedRisk(row.id)
    if (requestSeq !== sharedRiskRequestSeq || !sharedRiskDialog.visible || sharedRiskDialog.row?.id !== rowId) return
    sharedRiskDialog.data = res.data?.zuandunInfo || null
  } finally {
    if (requestSeq === sharedRiskRequestSeq) sharedRiskDialog.loading = false
  }
}

const openRiskHistory = async (row) => {
  const requestSeq = ++riskHistoryRequestSeq
  const rowId = row.id
  Object.assign(riskHistoryDialog, { visible: true, loading: true, row, records: [] })
  try {
    const res = await getNiuniuRiskHistory(row.id)
    if (requestSeq !== riskHistoryRequestSeq || !riskHistoryDialog.visible || riskHistoryDialog.row?.id !== rowId) return
    riskHistoryDialog.records = res.data?.orderRiskListData || []
  } finally {
    if (requestSeq === riskHistoryRequestSeq) riskHistoryDialog.loading = false
  }
}

const handleDetailClosed = () => {
  detailRequestSeq++
  Object.assign(detailDialog, { loading: false, row: null, data: null })
}

const handleSharedRiskClosed = () => {
  sharedRiskRequestSeq++
  Object.assign(sharedRiskDialog, { loading: false, row: null, data: null })
}

const handleRiskHistoryClosed = () => {
  riskHistoryRequestSeq++
  Object.assign(riskHistoryDialog, { loading: false, row: null, records: [] })
}

const statusMeta = (row) => {
  const statusValue = row.externalStatus ?? row.status
  const orderStatusValue = row.externalOrderStatus ?? row.order_status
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

const isInactive = (row) => Number(row?.externalStatus ?? row?.status) === 0

// ============================================================
// 完结免押订单（不可逆：牛牛侧完结后不能再扣款）
// ============================================================
const niuniuCompleteRef = ref()

/** 只有「进行中」才给完结入口：0 未生效、2 已完结都不该出现按钮 */
const canComplete = (row) => Number(row?.externalStatus ?? row?.status) === 1
const hasCompletionIdentity = (row) => !!row?.id && !!row?.niuniuAccountId

const openCompleteDialog = (row) => {
  niuniuCompleteRef.value?.open({
    depositNo: row.externalOrderNo,
    snapshotId: row.id,
    rentalOrderId: row.rentalOrderId,
    accountId: row.niuniuAccountId,
    customerName: row.customerName,
    depositAmount: row.depositAmount,
    deductedAmount: row.deductedAmount
  })
}

const onNiuniuCompleted = async () => {
  await Promise.all([loadStatus(), loadData()])
}

const candidateEmptyText = computed(() => linkDialog.keyword
  ? '没有匹配到符合关键字的未占用租赁订单'
  : '没有匹配到租金和租期完全一致的订单')
const candidateResultHint = computed(() => {
  if (linkDialog.searching || linkDialog.options.length > 0) return ''
  return linkDialog.keyword
    ? '没有匹配到符合关键字的未占用租赁订单，请更换关键字重试。'
    : '没有匹配到租金和租期完全一致的订单，可输入订单号、客户或设备扩展搜索。'
})

const money = (value) => value == null ? '-' : `¥${Number(value).toFixed(2)}`
const formatDateTime = (value) => value ? String(value) : '-'

/**
 * 只取日期部分，用于手机卡片里的区间展示。
 * <p>「2026-08-13 20:47:30 ~ 2026-08-28 20:47:30」有 41 个字符，手机上一定折行；
 * 而免押期、租期这类区间，运营关心的是哪天到哪天，时分秒去详情里看就够了。</p>
 */
const formatDay = (value) => value ? String(value).slice(0, 10) : '-'
const guaranteeDaysText = (row) => {
  return Number(row.elapsedDays) < 0
    ? `已超过 ${Math.abs(Number(row.elapsedDays))} 天`
    : `剩余 ${Number(row.elapsedDays)} 天`
}
const faceCertText = (data) => {
  if (Number(data.is_face_cert) === 1) return '已通过'
  if (Number(data.face_cert_state) !== 2 && Number(data.elements_verify) === 1) return '三要素已验证'
  if (Number(data.face_cert_state) === 2) return '已通过'
  return '身份未验证'
}
const sharedRiskTag = (data) => {
  const total = Number(data.day_applied_rent_val || 0) + Number(data.seven_applied_rent_val || 0) + Number(data.thirty_applied_rent_val || 0)
  return total > 0 ? { label: '存在共租行为', type: 'danger' } : { label: '无共租行为', type: 'success' }
}
const rentalOrderLabel = (order) => [order.orderNo, order.customerName, order.equipmentName,
  `${order.startDate || '-'}～${order.endDate || '-'}`, money(order.totalRentalFee)]
  .filter(Boolean)
  .join(' · ')

onMounted(async () => {
  try {
    accounts.value = (await getNiuniuAccounts()).data || []
    if (route.query.accountId) filters.niuniuAccountId = String(route.query.accountId)
    if (route.query.linked === 'false') filters.linked = false
    if (route.query.linked === 'true') filters.linked = true
    await Promise.all([loadStatus(), loadData()])
  } catch (_) {
    // 全局请求拦截器统一提示。
  }
})

onUnmounted(() => cancelRentalOrderSearch())
</script>

<style scoped>

.niuniu-page { min-width: 0; }
.config-alert { margin-bottom: 16px; }
.summary-strip {
  display: flex;
  align-items: stretch;
  margin-bottom: 16px;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--bg-hover);
  overflow: hidden;
}
.summary-item {
  min-width: 150px;
  padding: 12px 18px;
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 24px;
  border-right: 1px solid var(--border);
}
.summary-item:last-child { border-right: 0; }
.summary-item strong { font-size: 20px; color: var(--text-1); font-variant-numeric: tabular-nums; }
.summary-item.attention strong { color: var(--warning); }
.summary-filter { border: 0; border-right: 1px solid var(--border); background: transparent; font: inherit; text-align: left; cursor: pointer; transition: background-color .18s ease, box-shadow .18s ease; }
.summary-filter:hover { background: var(--bg-hover); }
.summary-filter:focus-visible { outline: 2px solid var(--primary); outline-offset: -2px; }
.summary-filter.active { background: var(--primary-light); box-shadow: inset 0 -2px 0 var(--primary); }
.summary-label { color: var(--text-2); font-size: 13px; white-space: nowrap; }
.keyword-input { width: min(360px, 100%); }
.filter-select { width: 140px; }
.niuniu-order-table { width: 100%; }
.niuniu-order-table :deep(.el-table__cell) { vertical-align: top; }
.niuniu-order-table :deep(.cell) { line-height: 1.45; }
.stack-cell { display: flex; flex-direction: column; gap: 4px; min-width: 0; padding: 4px 0; }
.stack-cell > span { white-space: nowrap; }
.order-no { display: block; font-weight: 700; color: var(--primary-dark); white-space: nowrap; font-variant-numeric: tabular-nums; }
.linked-order { display: flex; flex-direction: column; align-items: flex-start; gap: 3px; min-width: 0; padding: 2px 0; }
.order-cell > span:last-child { white-space: normal; color: var(--text-2); }
.customer-cell strong { font-weight: 600; color: var(--text-1); }
.customer-cell strong small { color: var(--text-3); font-weight: 400; }
.customer-cell > span,
.amount-cell > span,
.delivery-cell > span { color: var(--text-2); font-size: 13px; font-variant-numeric: tabular-nums; }
.delivery-cell > span { white-space: normal; overflow-wrap: anywhere; }
.address-value { overflow-wrap: anywhere; }
.amount-cell b { color: var(--success); font-weight: 700; }
.time-cell { gap: 5px; }
.time-row {
  display: grid;
  grid-template-columns: 62px minmax(0, 1fr);
  align-items: baseline;
  gap: 8px;
  min-width: 0;
  color: var(--text-2);
  font-size: 12.5px;
  font-variant-numeric: tabular-nums;
}
.time-label { color: var(--text-3); white-space: nowrap; }
.time-value { min-width: 0; color: var(--text-2); white-space: nowrap; }
.time-row time.time-value { font-family: 'SF Mono', 'Fira Code', Menlo, Consolas, monospace; font-size: 12px; letter-spacing: -0.15px; }
.time-row-metric .time-value { font-size: 13px; }
.time-value.overdue { color: var(--danger); font-weight: 600; }
.linked-order .linked-order-label { color: var(--text-3); font-size: 12px; }
.linked-order-no { color: var(--primary-dark); font-size: 13px; font-weight: 700; white-space: nowrap; font-variant-numeric: tabular-nums; }
.linked-order small:last-child { max-width: 100%; color: var(--text-2); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
/* ══════ 手机端卡片 ══════ */
.mobile-cards {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.mo-card {
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 12px;
  background: var(--bg-card);
  background-image: none;
}
.mo-head {
  display: flex;
  align-items: center;
  gap: 8px;
}
.mo-order-no {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1);
  /* 免押号很长，允许断行，别把卡片撑出屏幕 */
  word-break: break-all;
  font-variant-numeric: tabular-nums;
}
.mo-section {
  margin-top: 10px;
  padding-top: 10px;
  border-top: 1px dashed var(--border);
}
.mo-line {
  display: flex;
  gap: 10px;
  font-size: 13px;
  line-height: 1.7;
}
.mo-k {
  flex: 0 0 68px;
  color: var(--text-3);
}
.mo-v {
  flex: 1;
  min-width: 0;
  color: var(--text-1);
  word-break: break-all;
}
.mo-v.strong { font-weight: 600; }
/* 日期区间已缩到「日期 ~ 日期」共 23 字符，禁止折行让它整段落在一行 */
.mo-v.nowrap { white-space: nowrap; font-variant-numeric: tabular-nums; }
/* 和桌面端 .time-value.overdue 用同一个变量与字重，两边视觉一致 */
.mo-v.overdue { color: var(--danger); font-weight: 600; }
.mo-linked {
  display: block;
  margin-top: 2px;
  font-size: 12px;
  color: var(--text-3);
  word-break: break-all;
}
.mo-actions {
  margin-top: 12px;
  padding-top: 10px;
  border-top: 1px solid var(--border);
  display: flex;
  flex-wrap: nowrap;
  gap: 8px;
  overflow-x: auto;
  scrollbar-width: none;
}
.mo-actions::-webkit-scrollbar { display: none; }
/* 手机上是手指点，按钮要够大——和桌面端表格里那排收窄的文字链相反 */
.mo-actions :deep(.el-button) {
  margin: 0;
  flex: 1 0 68px;
  min-width: 68px;
  min-height: 44px;
}

.operation-cell {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  align-items: center;
  gap: 2px 6px;
  width: 100%;
  padding: 2px 0;
}
/* 这些都是 link 型按钮，本质是一串文字链接，
   撑到 34px 高再加内边距会显得比数据本身还抢眼 */
.operation-cell :deep(.el-button) {
  width: 100%;
  min-width: 0;
  height: 24px;
  margin: 0;
  padding: 0 4px;
  font-size: 12px;
  justify-content: center;
  border-radius: 4px;
}
/* 带图标的「关联订单 / 解除关联」图标和文字之间默认留 6px，一起收窄 */
.operation-cell :deep(.el-button .el-icon) {
  margin-right: 3px;
}
.detail-dialog-body,
.risk-dialog-body { min-height: 180px; }
.detail-title-row { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding-bottom: 16px; border-bottom: 1px solid var(--border); }
.detail-title-row strong { font-size: 17px; color: var(--text-1); font-variant-numeric: tabular-nums; }
.detail-money-grid,
.risk-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; margin: 18px 0; }
.detail-money-grid > div,
.risk-grid > div { display: flex; flex-direction: column; gap: 7px; padding: 16px; border: 1px solid var(--border); border-radius: 8px; background: var(--bg-hover); }
.detail-money-grid small,
.risk-grid small,
.detail-grid small { color: var(--text-3); }
.detail-money-grid strong { color: var(--success); font-size: 20px; font-variant-numeric: tabular-nums; }
.detail-section { padding-top: 18px; margin-top: 18px; border-top: 1px solid var(--border); }
.detail-section h4 { margin: 0 0 14px; color: var(--text-1); font-size: 15px; }
.detail-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px 24px; }
.detail-grid > div { display: flex; flex-direction: column; gap: 5px; min-width: 0; }
.detail-grid .detail-grid-full { grid-column: 1 / -1; }
.detail-grid span { color: var(--text-1); overflow-wrap: anywhere; }
.risk-customer { color: var(--text-1); font-weight: 700; font-size: 16px; }
.risk-grid strong { color: var(--primary); font-size: 22px; }
.risk-result { display: flex; align-items: center; justify-content: space-between; padding: 14px 16px; border: 1px solid var(--border); border-radius: 8px; }
.risk-history-table { margin-top: 16px; }
.link-order-context {
  display: grid;
  grid-template-columns: 86px minmax(0, 1fr);
  gap: 6px 12px;
  padding-bottom: 18px;
  margin-bottom: 18px;
  border-bottom: 1px solid var(--border);
}
.context-label { color: var(--text-2); }
.context-title { grid-column: 2; color: var(--text-3); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.context-rent { color: var(--success); }
.candidate-empty-alert { margin: -8px 0 12px; }
.candidate-tip { margin-top: -8px; color: var(--text-3); font-size: 12px; }
.candidate-option { display: flex; flex-direction: column; gap: 5px; padding: 7px 0; line-height: 1.35; }
.candidate-title { display: flex; align-items: center; gap: 7px; }
.candidate-title strong { color: var(--text-1); font-variant-numeric: tabular-nums; }
.candidate-meta { display: flex; flex-direction: column; gap: 3px; color: var(--text-2); font-size: 12px; font-variant-numeric: tabular-nums; }
:global(.niuniu-candidate-picker .el-select-dropdown__item) { height: auto; min-height: 66px; padding-top: 3px; padding-bottom: 3px; }
@media (max-width: 767px) {
  .summary-strip { overflow-x: auto; }
  .summary-item { min-width: 130px; padding: 10px 14px; }
  .detail-money-grid,
  .risk-grid,
  .detail-grid { grid-template-columns: 1fr; }
}
@media (prefers-reduced-motion: reduce) {
  .niuniu-page { animation: none; }
}
</style>
