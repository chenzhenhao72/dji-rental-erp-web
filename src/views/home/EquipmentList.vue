<template>
  <PageFrame class="core-operation-page equipment-workbench">
    <PageHeader title="设备档案" description="维护设备状态、当前持有人、标签与单机租赁日程。" mobile-compact>
      <template #actions>
        <ActionGroup>
          <el-button v-if="canViewSoldEquipment" @click="openSoldEquipment">已卖出设备</el-button>
          <el-button @click="handleSyncStatus" v-permission="'equipment:update'">
            <el-icon><Refresh /></el-icon>同步设备状态
          </el-button>
          <el-button type="primary" @click="handleAdd" v-permission="'equipment:create'">
            <el-icon><Plus /></el-icon>新增设备
          </el-button>
        </ActionGroup>
      </template>
    </PageHeader>

    <!-- 搜索栏 -->
    <FilterBar
      v-model:mobile-expanded="equipmentFiltersExpanded"
      class="equipment-filter-bar"
      mobile-density="compact"
      :active-filter-count="mobileActiveFilterCount"
      @apply="handleSearch"
      @reset="handleReset"
    >
      <template #primary>
        <el-input v-model="searchKeyword" placeholder="搜索序列号/设备名称" class="filter-keyword" clearable @keyup.enter="handleSearch" @clear="handleSearch" />
      </template>
      <template #advanced>
        <div data-filter-span="half">
          <el-select v-model="filterCategory" placeholder="选择分类" clearable class="filter-category" @change="handleSearch">
            <el-option v-for="c in categoryList" :key="c.id" :label="c.name" :value="c.id" />
          </el-select>
        </div>
        <div data-filter-span="half">
          <el-select v-model="filterStatus" placeholder="选择状态" clearable class="filter-status" @change="handleSearch">
            <el-option label="可租" value="AVAILABLE" />
            <el-option label="已租" value="RENTED" />
            <el-option label="维修中" value="MAINTENANCE" />
            <el-option label="已禁用" value="DISABLED" />
            <el-option label="已售出" value="SOLD" />
          </el-select>
        </div>
        <div data-filter-span="full">
          <el-date-picker
            v-model="filterDateRange"
            type="daterange"
            range-separator="至"
            start-placeholder="租赁开始"
            end-placeholder="租赁结束"
            value-format="YYYY-MM-DD"
            class="filter-dates"
            @change="handleSearch"
          />
        </div>
      </template>
    </FilterBar>

    <!-- 数据表格 -->
    <DataSurface
      body-mode="inset"
      title="设备台账"
      label="设备档案台账"
      :data-contract-fields="equipmentFieldDescriptors.map(item => item.id).join(',')"
      :data-contract-actions="equipmentActionDescriptors.map(item => item.id).join(',')"
    >
      <TableSkeleton :loading="loading" :rows="8">
        <RecordCardList
          v-if="isMobile"
          :records="tableData"
          :fields="equipmentFieldDescriptors"
          :actions="permittedEquipmentActions"
          :action-resolver="equipmentActionsForRow"
          material="solid"
          label="设备档案卡片"
          @action="runEquipmentAction"
        >
          <template #header="{ row }">
            <div class="record-heading">
              <div><strong>{{ row.name }}</strong><span class="mono">{{ row.sn }}</span></div>
              <StatusBadge :label="getEquipmentStatusText(row.status)" :tone="equipmentStatusTone(row.status)" />
            </div>
          </template>
          <template #field-status="{ row }">{{ getEquipmentStatusText(row.status) }}</template>
        </RecordCardList>

        <el-table v-else :data="tableData" border stripe size="small">
      <el-table-column type="index" label="#" width="60" />
      <!-- 文本列用 min-width：窗口变宽时按比例分摊剩余空间，变窄到下限后才出横向滚动条 -->
      <el-table-column prop="sn" label="序列号" min-width="180" show-overflow-tooltip />
      <el-table-column prop="name" label="设备名称" min-width="230" show-overflow-tooltip />
      <el-table-column prop="categoryName" label="分类" min-width="190" show-overflow-tooltip />
      <el-table-column prop="currentHolderName" label="当前持有人" min-width="110" align="center" show-overflow-tooltip>
        <template #default="{ row }">{{ row.currentHolderName || '-' }}</template>
      </el-table-column>
      <el-table-column prop="status" label="状态" width="100" align="center">
        <template #default="{ row }">
          <span class="status-dot" :style="{ color: getEquipmentStatusColor(row.status) }">
            ● {{ getEquipmentStatusText(row.status) }}
          </span>
        </template>
      </el-table-column>
      <el-table-column prop="activateDate" label="激活日期" width="120" />
      <el-table-column prop="warrantyEnd" label="保修截止" width="120" />
      <el-table-column prop="purchaseDate" label="购买日期" width="120" />
      <el-table-column prop="purchaser" label="购买方" min-width="140" show-overflow-tooltip>
        <template #default="{ row }">{{ row.purchaser || '-' }}</template>
      </el-table-column>
      <el-table-column prop="price" label="价格" width="100" align="center">
        <template #default="{ row }">{{ row.price ? '¥' + row.price : '-' }}</template>
      </el-table-column>
      <el-table-column label="操作" width="340" align="center">
        <template #default="{ row }">
          <span class="action-cell">
            <el-tag v-if="isSyncReadOnly(row)" type="info" size="small">新站同步（只读）</el-tag>
            <el-button v-if="!isSyncReadOnly(row) && (row.status !== 'SOLD')" type="primary" link @click="handleEdit(row)" v-permission="{ allOf: ['equipment:query', 'equipment:update'] }">编辑</el-button>
            <el-button type="success" link @click="handleViewSchedule(row)">日期</el-button>
            <el-button v-if="!isSyncReadOnly(row)" type="warning" link @click="handleShowLabel(row)" v-permission="'equipment:query'">标签</el-button>
            <el-button v-if="!isSyncReadOnly(row) && (row.status !== 'SOLD')" type="danger" link @click="openSell(row)" v-permission="'equipment:sell'">卖出</el-button>
            <el-button
              v-if="!isSyncReadOnly(row) && row.status !== 'DISABLED' && row.status !== 'SOLD'"
              type="danger"
              link
              @click="handleToggleDisabled(row)"
              v-permission="'equipment:update'"
            >禁用设备</el-button>
            <el-button
              v-else-if="!isSyncReadOnly(row) && row.status === 'DISABLED'"
              type="success"
              link
              @click="handleToggleDisabled(row)"
              v-permission="'equipment:update'"
            >恢复启用</el-button>
            <el-button v-if="!isSyncReadOnly(row) && (row.status !== 'SOLD')" type="danger" link @click="handleDelete(row)" v-permission="'equipment:delete'">删除</el-button>
          </span>
        </template>
      </el-table-column>
        </el-table>
      </TableSkeleton>

    </DataSurface>
    <PaginationBar
      v-model:current-page="pagination.current"
      v-model:page-size="pagination.size"
      :total="pagination.total"
      :page-sizes="[10, 20, 50]"
      @size-change="loadData"
      @current-change="loadData"
    />

    <!-- ============================================================ -->
    <!-- 新增 / 编辑设备弹窗 -->
    <!-- ============================================================ -->
    <el-dialog v-model="dialogVisible" :title="dialogTitle" width="600px" class="workbench-sheet workbench-sheet--standard" destroy-on-close>
      <el-form ref="formRef" :model="form" :rules="rules" label-width="100px">
        <el-form-item label="序列号" prop="sn">
          <el-input v-model="form.sn" placeholder="请输入序列号" />
        </el-form-item>
        <el-form-item label="设备名称" prop="name">
          <el-input v-model="form.name" placeholder="请输入设备名称" />
        </el-form-item>
        <el-form-item label="分类" prop="categoryId">
          <el-select v-model="form.categoryId" placeholder="请选择分类" style="width: 100%;">
            <el-option v-for="c in categoryList" :key="c.id" :label="c.name" :value="c.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="状态">
          <el-select v-model="form.status" style="width: 100%;">
            <el-option :label="form.id && form.rentalStatus === 'RENTED' ? '已租' : '可租'" :value="form.id && form.rentalStatus === 'RENTED' ? 'RENTED' : 'AVAILABLE'" />
            <el-option v-if="form.status === 'BROKEN'" label="故障" value="BROKEN" disabled />
            <el-option label="维修中" value="MAINTENANCE" />
            <el-option label="已禁用" value="DISABLED" />
          </el-select>
        </el-form-item>
        <el-form-item label="当前持有人">
          <el-select
            v-model="form.currentHolderUserId"
            placeholder="请选择员工"
            clearable
            filterable
            style="width: 100%;"
            @change="handleHolderChange"
            @clear="handleHolderClear"
          >
            <el-option
              v-for="user in holderUserList"
              :key="String(user.id)"
              :label="user.name || user.username"
              :value="String(user.id)"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="激活日期">
          <el-date-picker v-model="form.activateDate" type="date" placeholder="选择日期" style="width: 100%;" value-format="YYYY-MM-DD" />
        </el-form-item>
        <el-form-item label="保修开始">
          <el-date-picker v-model="form.warrantyStart" type="date" placeholder="选择日期" style="width: 100%;" value-format="YYYY-MM-DD" />
        </el-form-item>
        <el-form-item label="保修截止">
          <el-date-picker v-model="form.warrantyEnd" type="date" placeholder="选择日期" style="width: 100%;" value-format="YYYY-MM-DD" />
        </el-form-item>
        <el-form-item label="购买日期">
          <el-date-picker v-model="form.purchaseDate" type="date" placeholder="选择日期" style="width: 100%;" value-format="YYYY-MM-DD" />
        </el-form-item>
        <el-form-item label="购买方">
          <el-select
            v-model="form.purchaserUserId"
            placeholder="请选择购买方用户"
            clearable
            filterable
            style="width: 100%;"
          >
            <el-option
              v-for="user in purchaserUserOptions"
              :key="String(user.id)"
              :label="user.label"
              :value="String(user.id)"
              :disabled="user.disabled"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="购买价格">
          <el-input-number v-model="form.price" :precision="2" :min="0" style="width: 100%;" />
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="form.description" type="textarea" :rows="3" placeholder="请输入备注" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitLoading" @click="handleSubmit">确定</el-button>
      </template>
    </el-dialog>

    <!-- ============================================================ -->
    <!-- 租赁日程弹窗 -->
    <!-- ============================================================ -->
    <el-dialog v-model="scheduleVisible" title="租赁日程" width="950px" class="workbench-sheet workbench-sheet--wide" destroy-on-close>
      <!-- 设备信息 -->
      <div class="schedule-info">
        <span><strong>设备：</strong>{{ currentEquipment?.name }}</span>
        <span><strong>序列号：</strong>{{ currentEquipment?.sn }}</span>
        <span><strong>分类：</strong>{{ currentEquipment?.categoryName }}</span>
      </div>
      <el-divider />

      <!-- 操作栏 -->
      <div class="schedule-toolbar">
        <el-button v-if="!isSyncReadOnly(currentEquipment)" type="primary" size="small" @click="handleAddSchedule" v-permission="'rental-order:create'">添加订单</el-button>
        <el-button size="small" @click="showCalendarVisible = !showCalendarVisible">
          {{ showCalendarVisible ? '隐藏日历' : '显示日历' }}
        </el-button>
      </div>

      <!-- 日历视图（可选） -->
      <div v-if="showCalendarVisible" class="calendar-wrap">
        <el-calendar>
          <template #date-cell="{ data }">
            <div class="calendar-cell">
              <span class="day-num">{{ data.day.split('-').slice(2).join('') }}</span>
              <div
                v-if="getDateStatus(data.day)"
                class="rental-tag"
                :style="{ backgroundColor: getDateStatus(data.day).color }"
              >
                {{ getDateStatus(data.day).text }}
              </div>
            </div>
          </template>
        </el-calendar>
      </div>

      <!-- 日程列表：移动端使用完整字段卡片，桌面保留高密度表格。 -->
      <div v-if="isMobile" class="schedule-mobile-list" data-schedule-mobile-list>
        <div v-if="!schedulePaged.length" class="schedule-mobile-list__empty">暂无租赁日程</div>
        <article v-for="row in schedulePaged" :key="row.id" class="schedule-mobile-card" data-schedule-mobile-card data-mobile-record-card>
          <header class="schedule-mobile-card__header">
            <div class="schedule-mobile-card__identity">
              <span class="schedule-mobile-card__label">订单号</span>
              <el-input v-if="!isSyncReadOnly(row)" v-permission="'rental-order:update'" v-model="row.orderNo" size="small" @blur="handleOrderNoChange(row)" />
              <span v-if="isSyncReadOnly(row) || !userStore.permissions.includes('rental-order:update')">{{ row.orderNo || '-' }}</span>
            </div>
            <el-dropdown v-if="!isSyncReadOnly(row)" v-permission="'rental-order:update'" trigger="click" @command="(cmd) => handleOrderStatusChange(row, cmd)">
              <button type="button" class="schedule-mobile-card__status" :style="{ color: getOrderStatusColor(row.status) }">
                ● {{ getOrderStatusText(row.status) }}
                <el-icon><ArrowDown /></el-icon>
              </button>
              <template #dropdown>
                <el-dropdown-menu>
                  <el-dropdown-item v-for="s in ORDER_STATUSES" :key="s.value" :command="s.value">
                    <span :style="{ color: s.color }">● {{ s.label }}</span>
                  </el-dropdown-item>
                </el-dropdown-menu>
              </template>
            </el-dropdown>
            <span v-if="isSyncReadOnly(row) || !userStore.permissions.includes('rental-order:update')" class="schedule-mobile-card__status" :style="{ color: getOrderStatusColor(row.status) }">● {{ getOrderStatusText(row.status) }}</span>
          </header>
          <dl class="schedule-mobile-card__facts" data-mobile-card-facts>
            <div data-mobile-card-field><dt>开始日期</dt><dd>{{ row.startDate || '-' }}</dd></div>
            <div data-mobile-card-field><dt>结束日期</dt><dd>{{ row.endDate || '-' }}</dd></div>
            <div data-mobile-card-field><dt>客户</dt><dd>{{ row.customerName || '-' }}</dd></div>
            <div data-mobile-card-field><dt>金额</dt><dd>{{ row.totalRentalFee ? '¥' + row.totalRentalFee : '-' }}</dd></div>
            <div data-mobile-card-field><dt>押金</dt><dd>{{ row.depositPlatformName || '¥' + (row.depositAmount || 0) }}</dd></div>
          </dl>
        </article>
      </div>
      <el-table v-else :data="schedulePaged" border stripe size="small" :max-height="scheduleTableHeight" class="schedule-table">
        <el-table-column type="index" label="#" width="45" align="center"
          :index="(i) => (schedulePageCurrent - 1) * schedulePageSize + i + 1"
        />
        <el-table-column prop="orderNo" label="订单号" width="180">
          <template #default="{ row }">
            <el-input v-if="!isSyncReadOnly(row)" v-permission="'rental-order:update'" v-model="row.orderNo" size="small" style="width: 150px;" @blur="handleOrderNoChange(row)" /><span v-if="isSyncReadOnly(row) || !userStore.permissions.includes('rental-order:update')">{{ row.orderNo || '-' }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="startDate" label="开始日期" width="110" />
        <el-table-column prop="endDate" label="结束日期" width="110" />
        <el-table-column prop="customerName" label="客户" width="80" align="center"/>
        <el-table-column prop="totalRentalFee" label="金额" width="100" align="center">
          <template #default="{ row }">{{ row.totalRentalFee ? '¥' + row.totalRentalFee : '-' }}</template>
        </el-table-column>
        <!-- 状态切换下拉 -->
        <el-table-column prop="status" label="状态" width="120" align="center">
          <template #default="{ row }">
            <el-dropdown v-if="!isSyncReadOnly(row)" v-permission="'rental-order:update'" trigger="click" @command="(cmd) => handleOrderStatusChange(row, cmd)">
              <span class="status-dropdown" :style="{ color: getOrderStatusColor(row.status) }">
                ● {{ getOrderStatusText(row.status) }}
                <el-icon class="el-icon--right"><ArrowDown /></el-icon>
              </span>
              <template #dropdown>
                <el-dropdown-menu>
                  <el-dropdown-item v-for="s in ORDER_STATUSES" :key="s.value" :command="s.value">
                    <span :style="{ color: s.color }">● {{ s.label }}</span>
                  </el-dropdown-item>
                </el-dropdown-menu>
              </template>
            </el-dropdown><span v-if="isSyncReadOnly(row) || !userStore.permissions.includes('rental-order:update')" :style="{ color: getOrderStatusColor(row.status) }">{{ getOrderStatusText(row.status) }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="depositPlatformName" label="押金" min-width="100" align="center">
          <template #default="{ row }">
            <span>{{ row.depositPlatformName || '¥' + (row.depositAmount || 0) }}</span>
          </template>
        </el-table-column>
      </el-table>
      <PaginationBar
          class="schedule-pagination"
          v-model:current-page="schedulePageCurrent"
          v-model:page-size="schedulePageSize"
          :page-sizes="[5, 10, 20, 50]"
          :total="schedulePageTotal"
          desktop-layout="sizes, prev, pager, next"
          mobile-layout="prev, pager, next"
          background
          small
          @current-change="handleSchedulePageChange"
          @size-change="handleSchedulePageSizeChange"
      />

      <template #footer>
        <el-button @click="scheduleVisible = false">关闭</el-button>
      </template>
    </el-dialog>

    <EquipmentLabelDialog ref="labelRef" />

    <!-- ============================================================ -->
    <!-- 添加日程订单弹窗 -->
    <!-- ============================================================ -->
    <el-dialog
      v-model="scheduleFormVisible"
      :title="scheduleDialogTitle"
      width="500px"
      class="workbench-sheet workbench-sheet--standard"
      destroy-on-close
    >
      <el-form ref="scheduleFormRef" :model="scheduleForm" :rules="scheduleRules" label-width="100px">
        <el-form-item label="客户姓名" prop="customerName">
          <el-input v-model="scheduleForm.customerName" placeholder="请输入客户姓名" />
        </el-form-item>
        <el-form-item label="客户电话" prop="customerMobile">
          <el-input v-model="scheduleForm.customerMobile" placeholder="请输入客户电话" />
        </el-form-item>
        <el-form-item label="开始日期" prop="startDate">
          <el-date-picker
            v-model="scheduleForm.startDate"
            type="date"
            placeholder="选择日期"
            style="width: 100%;"
            value-format="YYYY-MM-DD"
            @change="calculateScheduleDays"
          />
        </el-form-item>
        <el-form-item label="结束日期" prop="endDate">
          <el-date-picker
            v-model="scheduleForm.endDate"
            type="date"
            placeholder="选择日期"
            style="width: 100%;"
            value-format="YYYY-MM-DD"
            @change="calculateScheduleDays"
          />
        </el-form-item>
        <el-form-item label="租赁天数">
          <el-input-number v-model="scheduleForm.rentalDays" :min="1" style="width: 100%;" />
        </el-form-item>
        <el-form-item label="押金平台">
          <el-select v-model="scheduleForm.depositPlatformId" placeholder="请选择" style="width: 100%;" @change="id => { const p = depositPlatformListForSchedule.find(x => String(x.id) === String(id)); if (p) scheduleForm.depositPlatformName = p.name }">
            <el-option v-for="p in depositPlatformListForSchedule" :key="String(p.id)" :label="p.name" :value="String(p.id)" />
          </el-select>
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="scheduleForm.remark" type="textarea" :rows="2" placeholder="请输入备注" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="scheduleFormVisible = false">取消</el-button>
        <el-button type="primary" :loading="scheduleSubmitLoading" @click="handleScheduleSubmit">确定</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="saleDialogVisible" title="卖出设备" width="480px" class="workbench-sheet workbench-sheet--standard" destroy-on-close>
      <div v-if="saleEquipment" class="sale-confirm-summary">
        <strong>{{ saleEquipment.name }}</strong><span class="mono">{{ saleEquipment.sn }}</span>
        <div>购买价：¥{{ formatMoney(saleEquipment.price) }}</div>
      </div>
      <el-form label-width="90px">
        <el-form-item label="卖出金额" required>
          <el-input-number v-model="salePrice" :min="0.01" :precision="2" :step="10" style="width: 100%;" />
        </el-form-item>
      </el-form>
      <p v-if="saleEquipment" class="sale-cost-preview">卖出后计入机器成本：¥{{ formatMoney(Number(saleEquipment.price || 0) - Number(salePrice || 0)) }}</p>
      <template #footer>
        <el-button @click="saleDialogVisible = false">取消</el-button>
        <el-button type="danger" :loading="saleSubmitting" @click="confirmSale">继续</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="soldDialogVisible" title="已卖出设备" width="1180px" class="workbench-sheet workbench-sheet--wide sold-equipment-dialog" destroy-on-close>
      <div class="sold-toolbar">
        <el-input v-model="soldKeyword" placeholder="搜索设备名称/序列号" clearable @keyup.enter="loadSoldEquipment" @clear="loadSoldEquipment" />
        <el-button type="primary" @click="loadSoldEquipment">搜索</el-button>
      </div>
      <div v-if="isMobile" class="sold-mobile-list">
        <article v-for="row in soldRecords" :key="String(row.id)" class="sold-mobile-card">
          <header><strong>{{ row.equipmentName }}</strong><StatusBadge v-if="canViewSettlementDetails" :label="row.settlementStatus === 'SETTLED' ? '已结算' : '未结算'" :tone="row.settlementStatus === 'SETTLED' ? 'success' : 'warning'" /></header>
          <p>{{ row.sn || '-' }} · {{ row.categoryName || '-' }}</p>
          <dl>
            <div v-if="canViewSaleAmounts"><dt>购买价</dt><dd>¥{{ formatMoney(row.purchasePrice) }}</dd></div>
            <div v-if="canViewSaleAmounts"><dt>卖出价</dt><dd>¥{{ formatMoney(row.salePrice) }}</dd></div>
            <div><dt>卖出人</dt><dd>{{ row.soldByName || '未记录' }}</dd></div>
            <div><dt>卖出时间</dt><dd>{{ formatDateTime(row.soldAt) }}</dd></div>
            <div v-if="canViewSettlementDetails"><dt>结算日期</dt><dd>{{ row.settlementDate || '-' }}</dd></div>
            <div v-if="canViewSettlementDetails" class="sold-mobile-card__note"><dt>结算备注</dt><dd>{{ row.settlementNote || '-' }}</dd></div>
          </dl>
          <el-button v-if="!isSyncReadOnly(row) && (row.settlementStatus !== 'SETTLED' && userStore.permissions.includes('equipment:settle'))" type="primary" @click="openSettlement(row)">结算</el-button>
        </article>
        <div v-if="!soldRecords.length" class="sold-mobile-empty">暂无卖出记录</div>
      </div>
      <el-table v-else :data="soldRecords" border stripe size="small" v-loading="soldLoading">
        <el-table-column prop="equipmentName" label="设备名称" min-width="180" show-overflow-tooltip />
        <el-table-column prop="sn" label="序列号" min-width="150" />
        <el-table-column prop="categoryName" label="分类" min-width="150" />
        <el-table-column v-if="canViewSaleAmounts" label="购买价" width="110" align="right"><template #default="{ row }">¥{{ formatMoney(row.purchasePrice) }}</template></el-table-column>
        <el-table-column v-if="canViewSaleAmounts" label="卖出价" width="110" align="right"><template #default="{ row }">¥{{ formatMoney(row.salePrice) }}</template></el-table-column>
        <el-table-column prop="soldByName" label="卖出人" min-width="120"><template #default="{ row }">{{ row.soldByName || '未记录' }}</template></el-table-column>
        <el-table-column prop="soldAt" label="卖出时间" min-width="165" />
        <el-table-column v-if="canViewSettlementDetails" label="结算状态" width="100" align="center"><template #default="{ row }"><StatusBadge :label="row.settlementStatus === 'SETTLED' ? '已结算' : '未结算'" :tone="row.settlementStatus === 'SETTLED' ? 'success' : 'warning'" /></template></el-table-column>
        <el-table-column v-if="canViewSettlementDetails" prop="settlementDate" label="结算日期" width="115" />
        <el-table-column v-if="canViewSettlementDetails" prop="settlementNote" label="结算备注" min-width="180" show-overflow-tooltip />
        <el-table-column label="操作" width="90" fixed="right"><template #default="{ row }"><el-button v-if="!isSyncReadOnly(row) && (row.settlementStatus !== 'SETTLED')" type="primary" link @click="openSettlement(row)" v-permission="'equipment:settle'">结算</el-button><span v-else>-</span></template></el-table-column>
      </el-table>
      <PaginationBar v-model:current-page="soldPagination.current" v-model:page-size="soldPagination.size" :total="soldPagination.total" :page-sizes="[10, 20, 50]" @size-change="loadSoldEquipment" @current-change="loadSoldEquipment" />
      <template #footer><el-button @click="soldDialogVisible = false">关闭</el-button></template>
    </el-dialog>

    <el-dialog v-model="settlementDialogVisible" title="结算卖出款" width="520px" class="workbench-sheet workbench-sheet--standard" destroy-on-close>
      <div v-if="settlementRecord" class="sale-confirm-summary"><strong>{{ settlementRecord.equipmentName }}</strong><span>{{ settlementRecord.sn }}</span><div>卖出金额：¥{{ formatMoney(settlementRecord.salePrice) }}</div></div>
      <el-form label-width="90px">
        <el-form-item label="结算日期" required><el-date-picker v-model="settlementForm.settlementDate" type="date" value-format="YYYY-MM-DD" :disabled-date="disableFutureDate" style="width: 100%;" /></el-form-item>
        <el-form-item label="结算备注" required><el-input v-model="settlementForm.settlementNote" type="textarea" :rows="3" maxlength="500" show-word-limit placeholder="订单号等结算凭证" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="settlementDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="settlementSubmitting" @click="submitSettlement">确认结算</el-button>
      </template>
    </el-dialog>
  </PageFrame>
</template>

<script setup>
import { isSyncReadOnly, syncReadOnlyMessage } from '@/utils/crossSiteSync'
import { ref, reactive, onMounted, computed, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus, ArrowDown, Refresh } from '@element-plus/icons-vue'
import {
  getEquipmentPage, getEquipment, addEquipment,
  updateEquipment, deleteEquipment, toggleEquipmentStatus,
  getOrdersByEquipment, syncEquipmentStatus, sellEquipment,
  getSoldEquipmentPage, settleEquipmentSale
} from '@/api/equipment'
import { addOrder, updateOrder, updateOrderStatus } from '@/api/order'
import { getDepositPlatformList } from '@/api/depositPlatform'
import { getCategoryList } from '@/api/category'
import { getUserSimpleList } from '@/api/user'
import { getEquipmentStatusColor, getEquipmentStatusText, getOrderStatusColor, getOrderStatusText } from '@/constants/status'
import { daysBetween, toDateString, formatMoney as formatAmount, formatDate } from '@/utils/format'
import TableSkeleton from '@/components/TableSkeleton.vue'
import EquipmentLabelDialog from '@/components/EquipmentLabelDialog.vue'
import { useBreakpoint } from '@/composables/useBreakpoint'
import { useUserStore } from '@/store/user'
import PageFrame from '@/components/ui/PageFrame.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import FilterBar from '@/components/ui/FilterBar.vue'
import DataSurface from '@/components/ui/DataSurface.vue'
import ActionGroup from '@/components/ui/ActionGroup.vue'
import StatusBadge from '@/components/ui/StatusBadge.vue'
import RecordCardList from '@/components/ui/RecordCardList.vue'
import PaginationBar from '@/components/ui/PaginationBar.vue'
import { equipmentFieldDescriptors, equipmentActionDescriptors, hasDescriptorPermission } from '@/config/coreOperations'

const { isMobile } = useBreakpoint()
const userStore = useUserStore()
const canViewSaleAmounts = computed(() => userStore.permissions.includes('equipment:sell'))
const canViewSettlementDetails = computed(() => userStore.permissions.includes('equipment:settle'))
const canViewSoldEquipment = computed(() => canViewSaleAmounts.value || canViewSettlementDetails.value)
const equipmentFiltersExpanded = ref(false)
const mobileActiveFilterCount = computed(() => [filterCategory.value, filterStatus.value, filterDateRange.value?.length === 2 ? 'range' : ''].filter(Boolean).length)
const permittedEquipmentActions = computed(() => equipmentActionDescriptors.filter(action => hasDescriptorPermission(action, userStore.permissions)))
const equipmentActionsForRow = row => row.status === 'SOLD'
  ? permittedEquipmentActions.value.filter(action => action.id === 'schedule' || action.id === 'label')
  : permittedEquipmentActions.value
const equipmentStatusTone = status => status === 'AVAILABLE'
  ? 'success'
  : status === 'MAINTENANCE'
    ? 'warning'
    : status === 'DISABLED'
      ? 'danger'
      : 'neutral'
const runEquipmentAction = (action, row) => {
  if (action.id === 'edit') handleEdit(row)
  if (action.id === 'schedule') handleViewSchedule(row)
  if (action.id === 'label') handleShowLabel(row)
  if (action.id === 'sell') openSell(row)
  if (action.id === 'delete') handleDelete(row)
}
const formatMoney = value => formatAmount(value, 2)
const formatDateTime = value => value ? formatDate(value, 'YYYY-MM-DD hh:mm') : '-'

// ============================================================
// 常量
// ============================================================
import { ORDER_STATUSES } from '@/constants/status'

/** 订单状态列表（用于下拉） */
// 复用 constants/status.js 的数组，同时提取颜色用于日历
const ORDER_STATUSES_WITH_COLOR = [...ORDER_STATUSES]

/** 日历格子中显示的订单状态颜色映射 */
const STATUS_COLOR_MAP = Object.fromEntries(ORDER_STATUSES_WITH_COLOR.map(s => [s.value, s.color]))
const STATUS_SHORT_TEXT = {
  PENDING: '待', CONFIRMED: '已', SHIPPED: '发',
  DELIVERED: '送', RETURNING: '退', COMPLETED: '完', CANCELLED: '取'
}

// ============================================================
// 响应式数据
// ============================================================
const tableData = ref([])
const categoryList = ref([])
const route = useRoute()
const router = useRouter()
const holderUserList = ref([])
const purchaserUserOptions = computed(() => {
  const options = holderUserList.value.map(user => ({
    id: user.id,
    label: user.name || user.username,
    disabled: false
  }))
  const selectedId = form.purchaserUserId
  if (selectedId && !options.some(user => String(user.id) === String(selectedId))) {
    options.unshift({
      id: selectedId,
      label: `${form.purchaser || selectedId}（已停用）`,
      disabled: true
    })
  }
  return options
})
const loading = ref(true)
const submitLoading = ref(false)
const searchKeyword = ref('')
const filterCategory = ref('')
const filterStatus = ref('')
const filterDateRange = ref([])
const filterStartDate = ref('')
const filterEndDate = ref('')
const pagination = reactive({ current: 1, size: 10, total: 0 })
const syncingStatusFromUi = ref(false)

const saleDialogVisible = ref(false)
const saleEquipment = ref(null)
const salePrice = ref(null)
const saleSubmitting = ref(false)
const soldDialogVisible = ref(false)
const soldLoading = ref(false)
const soldRecords = ref([])
const soldKeyword = ref('')
const soldPagination = reactive({ current: 1, size: 10, total: 0 })
const settlementDialogVisible = ref(false)
const settlementRecord = ref(null)
const settlementSubmitting = ref(false)
const settlementForm = reactive({ settlementDate: '', settlementNote: '' })

// 设备表单 Dialog
const dialogVisible = ref(false)
const dialogTitle = ref('新增设备')
const formRef = ref()

const form = reactive({
  id: null, sn: '', name: '', categoryId: null, status: 'AVAILABLE',
  currentHolderType: null, currentHolderUserId: null, currentHolderName: null,
  activateDate: '', warrantyStart: '', warrantyEnd: '', purchaseDate: '',
  purchaserUserId: null, purchaser: '', price: null, description: ''
})

const rules = {
  sn: [{ required: true, message: '请输入序列号', trigger: 'blur' }],
  name: [{ required: true, message: '请输入设备名称', trigger: 'blur' }],
  categoryId: [{ required: true, message: '请选择分类', trigger: 'change' }]
}

// 日程 Dialog
const scheduleVisible = ref(false)
const scheduleFormVisible = ref(false)
const showCalendarVisible = ref(false)
const scheduleDialogTitle = ref('添加订单')
const scheduleSubmitLoading = ref(false)
const currentEquipment = ref(null)
const scheduleList = ref([])
const schedulePageCurrent = ref(1)
const schedulePageSize = ref(5)
const scheduleFormRef = ref()

const scheduleForm = reactive({
  id: null, customerName: '', customerMobile: '',
  startDate: '', endDate: '', rentalDays: 1,
  depositPlatformId: null, depositPlatformName: '', status: 'PENDING', remark: ''
})

const depositPlatformListForSchedule = ref([])
const loadDepositPlatformForSchedule = async () => {
  // 设备档案的只读浏览不依赖免押平台。仅在创建排期订单时请求，避免无此权限的用户产生 403。
  if (!userStore.permissions.includes('deposit-platform:list')) return null
  if (depositPlatformListForSchedule.value.length) return true
  try {
    const res = await getDepositPlatformList()
    depositPlatformListForSchedule.value = res.data ?? []
    return true
  } catch (e) {
    console.error('加载押金平台列表失败', e)
    ElMessage.error('加载押金平台列表失败')
    return false
  }
}

const scheduleEndDateRule = {
  validator: (_rule, value, callback) => {
    if (!value || !scheduleForm.startDate) return callback()
    if (new Date(value) < new Date(scheduleForm.startDate)) return callback(new Error('结束日期不能早于开始日期'))
    callback()
  },
  trigger: ['change', 'blur']
}
const scheduleRules = {
  customerName: [{ required: true, message: '请输入客户姓名', trigger: 'blur' }],
  customerMobile: [{ required: true, message: '请输入客户电话', trigger: 'blur' }],
  startDate: [{ required: true, message: '请选择开始日期', trigger: 'change' }],
  endDate: [{ required: true, message: '请选择结束日期', trigger: 'change' }, scheduleEndDateRule]
}

// ============================================================
// 数据加载
// ============================================================
/** 加载设备列表 */
const loadData = async () => {
  loading.value = true
  try {
    if (filterDateRange.value?.length === 2) {
      filterStartDate.value = filterDateRange.value[0]
      filterEndDate.value = filterDateRange.value[1]
    } else {
      filterStartDate.value = ''
      filterEndDate.value = ''
    }
    const res = await getEquipmentPage({
      current: pagination.current,
      size: pagination.size,
      keyword: searchKeyword.value,
      categoryId: filterCategory.value || undefined,
      status: filterStatus.value || undefined,
      startDate: filterStartDate.value || undefined,
      endDate: filterEndDate.value || undefined
    })
    tableData.value = res.data.records
    pagination.total = Number(res.data.total) || 0
  } catch (e) {
    ElMessage.error(e?.data?.msg || e?.message || '加载设备数据失败')
  } finally {
    loading.value = false
  }
}

const openSell = (row) => {
  if (isSyncReadOnly(row)) { ElMessage.warning(syncReadOnlyMessage()); return }
  if (row.price == null || row.price === '' || !(Number(row.price) > 0)) {
    ElMessage.warning('请先编辑设备档案补充购买价格，再办理卖出')
    return
  }
  saleEquipment.value = row
  salePrice.value = null
  saleDialogVisible.value = true
}

const confirmSale = async () => {
  if (!saleEquipment.value || !(Number(salePrice.value) > 0)) {
    ElMessage.warning('请输入大于 0 的卖出金额')
    return
  }
  try {
    await ElMessageBox.confirm(
      `确认以 ¥${formatMoney(salePrice.value)} 卖出“${saleEquipment.value.name}”吗？卖出后设备退出新订单库存，原订单和已有直发计划继续履约，机器成本按购买价减卖出价重算。`,
      '二次确认卖出',
      { type: 'warning', confirmButtonText: '确认卖出', cancelButtonText: '再检查一下' }
    )
  } catch {
    return
  }
  saleSubmitting.value = true
  try {
    await sellEquipment(saleEquipment.value.id, Number(salePrice.value))
    ElMessage.success('设备已卖出，机器成本已按卖出金额更新')
    saleDialogVisible.value = false
    await loadData()
  } catch (e) {
    ElMessage.error(e?.data?.msg || e?.message || '设备卖出失败')
  } finally {
    saleSubmitting.value = false
  }
}

const openSoldEquipment = async () => {
  soldDialogVisible.value = true
  soldPagination.current = 1
  await loadSoldEquipment()
}

const loadSoldEquipment = async () => {
  soldLoading.value = true
  try {
    const res = await getSoldEquipmentPage({
      current: soldPagination.current,
      size: soldPagination.size,
      keyword: soldKeyword.value || undefined
    })
    soldRecords.value = res.data?.records || []
    soldPagination.total = Number(res.data?.total) || 0
  } catch (e) {
    ElMessage.error(e?.data?.msg || e?.message || '加载已卖出设备失败')
  } finally {
    soldLoading.value = false
  }
}

const openSettlement = (row) => {
  if (isSyncReadOnly(row)) { ElMessage.warning(syncReadOnlyMessage()); return }
  if (!userStore.permissions.includes('equipment:settle')) return
  settlementRecord.value = row
  settlementForm.settlementDate = toDateString(new Date())
  settlementForm.settlementNote = ''
  settlementDialogVisible.value = true
}

const disableFutureDate = (date) => {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const candidate = new Date(date)
  candidate.setHours(0, 0, 0, 0)
  return candidate > today
}

const submitSettlement = async () => {
  if (!settlementRecord.value || !settlementForm.settlementDate || !settlementForm.settlementNote.trim()) {
    ElMessage.warning('结算日期和结算备注均为必填项')
    return
  }
  settlementSubmitting.value = true
  try {
    await settleEquipmentSale(settlementRecord.value.id, {
      settlementDate: settlementForm.settlementDate,
      settlementNote: settlementForm.settlementNote.trim()
    })
    ElMessage.success('结算状态已更新')
    settlementDialogVisible.value = false
    await loadSoldEquipment()
  } catch (e) {
    ElMessage.error(e?.data?.msg || e?.message || '结算失败')
  } finally {
    settlementSubmitting.value = false
  }
}

/** 加载分类列表（用于下拉框） */
const handleSyncStatus = async () => {
  try {
    await ElMessageBox.confirm('确定要手动同步所有设备状态吗？', '同步设备状态', { type: 'warning' })
    await syncEquipmentStatus()
    ElMessage.success('同步完成')
    loadData()
  } catch (e) {
    if (e !== 'cancel') ElMessage.error(e?.data?.msg || e?.message || '同步失败')
  }
}

const loadCategory = async () => {
  try {
    const res = await getCategoryList()
    categoryList.value = res.data ?? []
  } catch (e) {
    console.error('加载分类列表失败', e)
    ElMessage.error('加载分类列表失败')
  }
}

const loadHolderUsers = async () => {
  try {
    const res = await getUserSimpleList('active')
    holderUserList.value = res.data ?? []
  } catch (e) {
    console.error('加载持有人列表失败', e)
    ElMessage.error('加载持有人列表失败')
  }
}

// ============================================================
// 搜索 & 重置
// ============================================================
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
  filterCategory.value = ''
  filterStatus.value = ''
  filterDateRange.value = []
  filterStartDate.value = ''
  filterEndDate.value = ''
  pagination.current = 1
  await syncStatusQuery()
  loadData()
}

// ============================================================
// 新增 / 编辑设备
// ============================================================
const handleAdd = () => {
  Object.assign(form, {
    id: null, sn: '', name: '', categoryId: null, status: 'AVAILABLE',
    currentHolderType: null, currentHolderUserId: null, currentHolderName: null,
    activateDate: '', warrantyStart: '', warrantyEnd: '',
    purchaseDate: '', purchaserUserId: null, purchaser: '', price: null, description: ''
  })
  dialogTitle.value = '新增设备'
  dialogVisible.value = true
}

const handleHolderChange = (userId) => {
  const user = holderUserList.value.find(item => String(item.id) === String(userId))
  if (!user) {
    handleHolderClear()
    return
  }
  form.currentHolderType = 'EMPLOYEE'
  form.currentHolderUserId = String(user.id)
  form.currentHolderName = user.name || user.username
}

const handleHolderClear = () => {
  form.currentHolderType = null
  form.currentHolderUserId = null
  form.currentHolderName = null
}

const handleEdit = async (row) => {
  if (isSyncReadOnly(row)) { ElMessage.warning(syncReadOnlyMessage()); return }
  try {
    const res = await getEquipment(row.id)
    const detail = res.data ?? {}
    Object.assign(form, detail, {
      // Snowflake 用户 ID 在前端始终按字符串传递，避免精度丢失。
      currentHolderUserId: detail.currentHolderUserId != null ? String(detail.currentHolderUserId) : null,
      purchaserUserId: detail.purchaserUserId != null ? String(detail.purchaserUserId) : null
    })
    dialogTitle.value = '编辑设备'
    dialogVisible.value = true
  } catch (e) {
    ElMessage.error('加载数据失败')
  }
}

const handleSubmit = async () => {
  await formRef.value.validate()
  submitLoading.value = true
  try {
    // 克隆一份，防止污染 form
    const data = { ...form }
    // 购买方名称由服务端依据 purchaserUserId 权威派生，前端不提交可伪造的文本。
    delete data.rentalStatus
    delete data.purchaser
    // null → 新增，有值 → 编辑（id 保持字符串，防止精度丢失）
    if (data.id) {
      await updateEquipment(data)
      ElMessage.success('修改成功')
    } else {
      delete data.id
      await addEquipment(data)
      ElMessage.success('新增成功')
    }
    dialogVisible.value = false
    loadData()
  } catch (e) {
    ElMessage.error(e?.data?.msg || e?.message || '操作失败')
  } finally {
    submitLoading.value = false
  }
}

const handleDelete = async (row) => {
  if (isSyncReadOnly(row)) { ElMessage.warning(syncReadOnlyMessage()); return }
  try {
    await ElMessageBox.confirm(`确定删除设备 "${row.name}"？`, '确认删除', { type: 'warning' })
  } catch {
    return
  }
  try {
    await deleteEquipment(row.id)
    ElMessage.success('删除成功')
    loadData()
  } catch (e) {
    ElMessage.error(e?.data?.msg || e?.message || '删除失败')
  }
}

const handleChangeStatus = async (row, status) => {
  if (isSyncReadOnly(row)) { ElMessage.warning(syncReadOnlyMessage()); return }
  if (row.status === status) return
  try {
    await toggleEquipmentStatus(row.id, status)
    row.status = status
    ElMessage.success('状态已更新')
  } catch (e) {
    ElMessage.error(e?.data?.msg || e?.message || '状态更新失败')
  }
}

const handleToggleDisabled = async (row) => {
  const restoring = row.status === 'DISABLED'
  const targetStatus = restoring ? 'AVAILABLE' : 'DISABLED'
  const title = restoring ? '恢复启用设备' : '禁用设备'
  const message = restoring
    ? `确认恢复启用设备“${row.name}”吗？系统会按当前订单占用规则重新校验。`
    : `确认禁用设备“${row.name}”吗？禁用后保留档案，但会从排机看板、选机和自动推荐中排除。`
  try {
    await ElMessageBox.confirm(message, title, { type: restoring ? 'success' : 'warning' })
    const resolvedTarget = restoring ? (await getEquipment(row.id)).data.rentalStatus : targetStatus
    await toggleEquipmentStatus(row.id, resolvedTarget)
    ElMessage.success(restoring ? '设备已恢复启用' : '设备已禁用')
    loadData()
  } catch (e) {
    if (e !== 'cancel' && e !== 'close') {
      ElMessage.error(e?.data?.msg || e?.message || '状态更新失败')
    }
  }
}

// ============================================================
// 租赁日程
// ============================================================
/** 打开日程弹窗 */
const handleViewSchedule = async (row) => {
  currentEquipment.value = row
  scheduleVisible.value = true
  showCalendarVisible.value = false
  await loadScheduleList(row.id)
}

// ============================================================
// 设备二维码标签
// ============================================================
const labelRef = ref()

const handleShowLabel = (row) => {
  if (isSyncReadOnly(row)) { ElMessage.warning(syncReadOnlyMessage()); return }
  labelRef.value?.open({ equipmentId: row.id, name: row.name, sn: row.sn })
}

/**
 * 加载指定设备的订单列表
 * 之前错误地调了 getOrderList() 全量拉取再前端过滤，
 * 现改为直接调 /api/order/equipment/{equipmentId} 按设备筛选
 */
const loadScheduleList = async (equipmentId) => {
  try {
    const res = await getOrdersByEquipment(equipmentId)
    scheduleList.value = res.data ?? []
    schedulePageCurrent.value = 1
  } catch (e) {
    ElMessage.error('加载日程失败')
  }
}

// 租赁日程表格分页数据
const schedulePaged = computed(() => {
  const start = (schedulePageCurrent.value - 1) * schedulePageSize.value
  return scheduleList.value.slice(start, start + schedulePageSize.value)
})
const schedulePageTotal = computed(() => scheduleList.value.length)
const scheduleTableHeight = computed(() => {
  const rowHeight = 42
  const headerHeight = 40
  if (schedulePageSize.value <= 5) {
    return schedulePageSize.value * rowHeight + headerHeight + 65
  }
  return 5 * rowHeight + headerHeight + 65
})
const handleSchedulePageChange = (page) => {
  schedulePageCurrent.value = page
}
const handleSchedulePageSizeChange = (size) => {
  schedulePageSize.value = size
  schedulePageCurrent.value = 1
}

/**
 * 根据日期返回对应的日程状态（用于日历格子颜色）
 * @param {string} date 日期字符串 YYYY-MM-DD
 */
const getDateStatus = (date) => {
  // 1. 查找租赁期内的订单（排除已取消）
  const rental = scheduleList.value.find(o =>
    o.startDate && o.endDate && o.status !== 'CANCELLED' && date >= o.startDate && date <= o.endDate
  )
  if (rental) {
    return {
      color: STATUS_COLOR_MAP[rental.status] || '#999',
      text: STATUS_SHORT_TEXT[rental.status] || '租'
    }
  }

  // 2. 查找发货准备期（发货前 sendEstimateDays 天，排除已取消）
  const send = scheduleList.value.find(o => {
    if (o.status === 'CANCELLED' || !o.startDate || !o.sendEstimateDays || o.sendEstimateDays <= 0) return false
    const sendStart = new Date(o.startDate)
    sendStart.setDate(sendStart.getDate() - o.sendEstimateDays)
    const sendEnd = new Date(o.startDate)
    sendEnd.setDate(sendEnd.getDate() - 1)
    return date >= toDateString(sendStart) && date <= toDateString(sendEnd)
  })
  if (send) return { color: 'var(--workbench-primary)', text: '发' }

  // 3. 查找退货期（结束后 returnEstimateDays 天，排除已取消）
  const ret = scheduleList.value.find(o => {
    if (o.status === 'CANCELLED' || !o.endDate || !o.returnEstimateDays || o.returnEstimateDays <= 0) return false
    const retStart = new Date(o.endDate)
    retStart.setDate(retStart.getDate() + 1)
    const retEnd = new Date(o.endDate)
    retEnd.setDate(retEnd.getDate() + o.returnEstimateDays)
    return date >= toDateString(retStart) && date <= toDateString(retEnd)
  })
  if (ret) return { color: 'var(--workbench-primary)', text: '退' }

  return null
}

/** 自动计算租赁天数 */
const calculateScheduleDays = () => {
  if (scheduleForm.startDate && scheduleForm.endDate) {
    scheduleForm.rentalDays = daysBetween(scheduleForm.startDate, scheduleForm.endDate)
  }
}

/** 打开添加日程表单 */
const handleAddSchedule = async () => {
  if (isSyncReadOnly(currentEquipment.value)) { ElMessage.warning(syncReadOnlyMessage()); return }
  const ready = await loadDepositPlatformForSchedule()
  if (ready === null) {
    ElMessage.warning('当前账号无免押平台查看权限，无法创建排期订单')
    return
  }
  if (!ready) return
  Object.assign(scheduleForm, {
    id: null, customerName: '', customerMobile: '',
    startDate: '', endDate: '', rentalDays: 1,
    depositPlatformId: null, depositPlatformName: '', status: 'PENDING', remark: ''
  })
  scheduleDialogTitle.value = '添加订单'
  scheduleFormVisible.value = true
}

/** 提交日程订单 */
const handleScheduleSubmit = async () => {
  if (isSyncReadOnly(currentEquipment.value)) { ElMessage.warning(syncReadOnlyMessage()); return }
  await scheduleFormRef.value.validate()
  scheduleSubmitLoading.value = true
  try {
    const data = {
      equipmentId: currentEquipment.value.id,
      equipmentSn: currentEquipment.value.sn,
      equipmentName: currentEquipment.value.name,
      customerName: scheduleForm.customerName,
      customerMobile: scheduleForm.customerMobile,
      startDate: scheduleForm.startDate,
      endDate: scheduleForm.endDate,
      rentalDays: scheduleForm.rentalDays,
      depositPlatformId: scheduleForm.depositPlatformId,
      depositPlatformName: scheduleForm.depositPlatformName,
      status: scheduleForm.id ? scheduleForm.status : 'PENDING',
      depositStatus: 'PENDING',
      remark: scheduleForm.remark
    }
    if (scheduleForm.id) {
      await updateOrder({ id: scheduleForm.id, ...data })
      ElMessage.success('修改成功')
    } else {
      await addOrder(data)
      ElMessage.success('新增成功')
    }
    scheduleFormVisible.value = false
    await loadScheduleList(currentEquipment.value.id)
  } catch (e) {
    ElMessage.error(e.message || '操作失败')
  } finally {
    scheduleSubmitLoading.value = false
  }
}

/** 订单状态切换 */
const handleOrderStatusChange = async (row, newStatus) => {
  if (isSyncReadOnly(row)) { ElMessage.warning(syncReadOnlyMessage()); return }
  try {
    await updateOrderStatus(row.id, newStatus)
    row.status = newStatus
    ElMessage.success('状态已更新')
  } catch (e) {
    ElMessage.error(e.message || '更新失败')
  }
}

/** 订单号编辑（失焦保存） */
const handleOrderNoChange = async (row) => {
  if (isSyncReadOnly(row)) { ElMessage.warning(syncReadOnlyMessage()); return }
  try {
    await updateOrder({ id: row.id, orderNo: row.orderNo })
    ElMessage.success('订单号已更新')
  } catch (e) {
    ElMessage.error(e.message || '更新失败')
  }
}

// ============================================================
// 初始化
// ============================================================
const applyRouteQuery = () => {
  filterStatus.value = route.query.status ? String(route.query.status) : ''
}

onMounted(() => {
  applyRouteQuery()
  // 免押平台仅供“添加订单”弹窗选择；不要在设备档案页预加载。
  Promise.all([loadCategory(), loadData(), loadHolderUsers()])
})

watch(() => route.query.status, (status) => {
  if (syncingStatusFromUi.value) return
  filterStatus.value = status ? String(status) : ''
  pagination.current = 1
  loadData()
})
</script>

<style scoped>
.equipment-workbench { color: var(--workbench-text); }
.filter-keyword { width: min(100%, 220px); }
.filter-category { width: min(100%, 180px); }
.filter-status { width: min(100%, 150px); }
.filter-dates { width: min(100%, 280px); }
.status-dot { font-weight: 600; font-size: 13px; }

.schedule-info {
  display: flex; flex-wrap: wrap; gap: 12px 24px; color: var(--workbench-text-muted); font-size: 14px; margin-bottom: 4px;
  padding: 10px 14px;
  background: var(--workbench-surface-raised);
  border: 1px solid var(--workbench-divider);
  border-radius: 8px;
}
.schedule-toolbar { margin-bottom: 12px; display: flex; gap: 10px; }
.calendar-wrap { margin-bottom: 16px; }
.calendar-cell { height: 100%; display: flex; flex-direction: column; align-items: center; }
.day-num { font-size: 11px; color: var(--workbench-text); }
.rental-tag {
  width: 90%; margin-top: 2px; font-size: 10px;
  color: var(--workbench-on-primary); text-align: center; border-radius: 3px; padding: 1px 0;
}
.status-dropdown { cursor: pointer; display: flex; align-items: center; gap: 4px; font-weight: 600; }
.status-dropdown:hover { opacity: 0.8; }
.schedule-table :deep(.el-dropdown) { display: flex; align-items: center; justify-content: center; height: 100%; }
.schedule-pagination { display: flex; justify-content: flex-end; margin-top: 12px; }
.action-cell { display: flex; align-items: center; justify-content: center; gap: 4px; flex-wrap: wrap; }
.record-heading { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; }
.record-heading > div { display: flex; min-width: 0; flex-direction: column; }
.record-heading strong { overflow-wrap: anywhere; }
.mono { color: var(--workbench-text-muted); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; overflow-wrap: anywhere; }
.schedule-mobile-list { display: grid; gap: 10px; }
.schedule-mobile-list__empty { padding: 30px 16px; color: var(--workbench-text-muted); text-align: center; }
.schedule-mobile-card { padding: 14px; border: 1px solid var(--workbench-divider); border-radius: var(--workbench-inner-radius); background: var(--workbench-surface-raised); box-shadow: 0 6px 16px color-mix(in srgb, var(--workbench-text) 5%, transparent); }
.schedule-mobile-card__header { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; }
.schedule-mobile-card__identity { min-width: 0; flex: 1; }
.schedule-mobile-card__label, .schedule-mobile-card__facts dt { display: block; margin-bottom: 4px; color: var(--workbench-text-muted); font-size: 11px; font-weight: 650; }
.schedule-mobile-card__identity :deep(.el-input__wrapper) { min-height: 32px; }
.schedule-mobile-card__status { display: inline-flex; flex: none; align-items: center; gap: 3px; min-height: 32px; padding: 5px 8px; border: 1px solid currentColor; border-radius: var(--workbench-chip-radius); background: transparent; font: inherit; font-size: 12px; font-weight: 680; white-space: nowrap; }
.schedule-mobile-card__facts { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 12px; margin: 12px 0 0; }
.schedule-mobile-card__facts > div { min-width: 0; padding: 9px 0; border-top: 1px solid color-mix(in srgb, var(--workbench-divider) 72%, transparent); }
.schedule-mobile-card__facts dd { min-width: 0; margin: 0; color: var(--workbench-text); font-size: 13px; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
.sale-confirm-summary { display: grid; gap: 6px; margin-bottom: 16px; padding: 14px; border: 1px solid var(--workbench-divider); border-radius: var(--workbench-inner-radius); background: var(--workbench-surface-raised); }
.sale-cost-preview { margin: 4px 0 0; color: var(--workbench-text-muted); font-size: 13px; font-variant-numeric: tabular-nums; }
.sold-toolbar { display: flex; gap: 10px; margin-bottom: 14px; }
.sold-toolbar .el-input { max-width: 340px; }
.sold-mobile-list { display: grid; gap: 10px; }
.sold-mobile-card { min-width: 0; padding: 14px; border: 1px solid var(--workbench-divider); border-radius: var(--workbench-inner-radius); background: var(--workbench-surface-raised); }
.sold-mobile-card > header { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; }
.sold-mobile-card > header strong { min-width: 0; overflow-wrap: anywhere; }
.sold-mobile-card > p { margin: 6px 0; color: var(--workbench-text-muted); font-size: 12px; overflow-wrap: anywhere; }
.sold-mobile-card dl { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 12px; margin: 8px 0 12px; }
.sold-mobile-card dl > div { min-width: 0; padding: 8px 0; border-top: 1px solid var(--workbench-divider); }
.sold-mobile-card dt { margin-bottom: 4px; color: var(--workbench-text-muted); font-size: 11px; font-weight: 650; }
.sold-mobile-card dd { margin: 0; color: var(--workbench-text); font-size: 13px; overflow-wrap: anywhere; }
.sold-mobile-card__note { grid-column: 1 / -1; }
.sold-mobile-empty { padding: 28px 12px; color: var(--workbench-text-muted); text-align: center; }

@media (max-width: 767px) {
  .schedule-toolbar { flex-wrap: nowrap; }
  .schedule-toolbar :deep(.el-button) { flex: 1 1 0; min-height: 44px; padding-inline: 10px; }
  .schedule-mobile-card__facts { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .sold-toolbar .el-input { max-width: none; min-width: 0; }
  .sold-toolbar .el-button { min-height: 40px; }
  .sold-mobile-card dl { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}

</style>
