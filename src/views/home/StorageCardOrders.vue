<template>
  <PageFrame class="storage-card-page">
    <PageHeader title="存储卡" description="独立销售台账；创建人用于后续提成归属，收入按运营店铺归集。" mobile-compact>
      <template #actions>
        <ActionGroup>
          <el-button :loading="loading" @click="loadOrders"><el-icon><Refresh /></el-icon>刷新</el-button>
          <el-button type="primary" v-permission="'storage-card:create'" @click="openCreate">
            <el-icon><Plus /></el-icon>新增销售
          </el-button>
        </ActionGroup>
      </template>
    </PageHeader>

    <section v-if="canFinance && summary" class="sc-summary" aria-label="存储卡台账汇总">
      <article class="sc-summary__hero"><span>台账销售额</span><strong>¥{{ money(summary.salesAmount) }}</strong><small>已确认退款 ¥{{ money(summary.confirmedRefundAmount) }}</small></article>
      <article class="sc-summary__profit"><span>已核算利润</span><strong class="is-profit">¥{{ money(summary.confirmedProfitAmount) }}</strong><small>扣除商品成本、运费及平台费</small></article>
    </section>

    <FilterBar
      v-model:mobile-expanded="filtersExpanded"
      class="sc-filter"
      mobile-density="compact"
      :active-filter-count="activeFilterCount"
      apply-label="查询"
      :loading="loading"
      @apply="search"
      @reset="resetFilters"
    >
      <template #primary>
        <div class="sc-filter-primary">
          <el-input v-model="filters.keyword" clearable placeholder="系统单号、外部单号、客户" class="filter-keyword" @keyup.enter="search" />
        </div>
      </template>
      <template #advanced>
        <div class="sc-filter-secondary" data-sc-secondary-filters>
          <div data-filter-span="half">
            <el-date-picker
              v-model="filters.dateRange"
              type="daterange"
              range-separator="至"
              start-placeholder="开始日期"
              end-placeholder="结束日期"
              value-format="YYYY-MM-DD"
              class="filter-dates"
              @change="onDateRangeChange"
            />
          </div>
          <div data-filter-span="half">
            <el-select v-model="filters.platformMerchantId" clearable placeholder="全部运营店铺" class="filter-select">
              <el-option v-for="shop in options.shops" :key="shop.id" :label="`${shop.platformName} / ${shop.name}`" :value="String(shop.id)" />
            </el-select>
          </div>
          <div data-filter-span="half">
            <el-select v-model="filters.fulfillmentMethod" clearable placeholder="履约方式" class="filter-select">
              <el-option label="邮寄" value="EXPRESS" /><el-option label="自提" value="SELF_PICKUP" />
            </el-select>
          </div>
          <div data-filter-span="half">
            <el-select v-model="filters.hasTrackingNo" clearable placeholder="运单状态" class="filter-select">
              <el-option label="已登记运单" :value="true" /><el-option label="未登记运单" :value="false" />
            </el-select>
          </div>
          <template v-if="canFinance">
            <div data-filter-span="half">
              <el-input v-model="filters.creatorUserId" clearable placeholder="创建人 ID" class="filter-select" />
            </div>
            <div data-filter-span="half" class="sc-filter-checkbox">
              <el-checkbox v-model="filters.includeDeleted">包含已删除</el-checkbox>
            </div>
          </template>
        </div>
      </template>
    </FilterBar>

    <DataSurface title="销售台账" label="存储卡订单销售台账" body-mode="inset">
      <TableSkeleton :loading="loading" :rows="6">
        <div v-if="isMobile" class="sc-mobile-list">
          <article v-for="row in rows" :key="row.id" class="sc-order-card" :class="{ 'is-deleted': row.deleteStatus }">
            <header class="sc-order-card__head">
              <div><strong>{{ row.orderNo }}</strong><small>{{ row.businessDate }} · {{ row.externalOrderNo || '未填外部单号' }}</small></div>
              <el-tag v-if="row.deleteStatus" type="danger" effect="light">已删除</el-tag>
              <el-tag v-else :type="row.accountingStatus === 'REVIEW_REQUIRED' ? 'warning' : 'info'" effect="light">{{ accountingLabel(row.accountingStatus) }}</el-tag>
            </header>
            <div class="sc-order-card__items">
              <div v-for="item in row.items || []" :key="item.id"><strong>{{ item.productName }} {{ item.specification || '' }}</strong><span>×{{ item.quantity }} · ¥{{ money(item.salesAmount) }}</span></div>
            </div>
            <dl class="sc-order-card__facts">
              <div><dt>销售实收</dt><dd>¥{{ money(row.salesAmount) }}</dd></div>
              <div><dt>运营店铺</dt><dd>{{ row.platformMerchantName || '店铺未记录' }}</dd></div>
              <div><dt>创建人</dt><dd>{{ row.creatorName || '当时未记录' }}</dd></div>
              <div><dt>物流</dt><dd>{{ row.fulfillmentMethod === 'SELF_PICKUP' ? '自提' : `${row.logisticsCompanyName || '物流未记录'} · 运费 ¥${money(row.shippingCost)}` }}</dd></div>
              <div v-if="row.trackingNo"><dt>运单号</dt><dd class="breakable"><StorageCardWaybill :number="row.trackingNo" /></dd></div>
              <template v-if="canFinance"><div><dt>商品成本</dt><dd>{{ financeFor(row).goodsCostAmount == null ? '待核算' : `¥${money(financeFor(row).goodsCostAmount)}` }}</dd></div><div><dt>台账利润</dt><dd :class="currentStorageCardProfit(financeFor(row)) === null ? '' : 'is-profit'">{{ currentStorageCardProfit(financeFor(row)) === null ? '待确认核算' : `¥${money(currentStorageCardProfit(financeFor(row)))}` }}</dd></div></template>
            </dl>
            <div v-if="insuredReturnFor(row)" class="sc-order-card__return-waybill">
              <span>退货运单</span><strong><StorageCardWaybill :number="insuredReturnFor(row).returnTrackingNo" label="退货运单号" /></strong>
            </div>
            <div v-if="row.afterSales?.length" class="sc-order-card__notice">售后事项 {{ row.afterSales.length }} 项 · {{ afterSaleLabel(row.afterSales[0].verificationStatus) }}</div>
            <div class="sc-order-card__actions">
              <el-button @click="openDetail(row)">查看</el-button>
              <el-button v-if="!row.deleteStatus" v-permission="'storage-card:update'" @click="openEdit(row)">编辑</el-button>
              <el-button v-if="!row.deleteStatus" v-permission="'storage-card:after-sale'" type="warning" plain @click="openInsuredReturn(row)">{{ insuredReturnFor(row) ? '改退货单号' : '登记退货' }}</el-button>
              <el-button v-if="!row.deleteStatus" v-permission="'storage-card:after-sale'" @click="openAfterSale(row)">登记售后</el-button>
              <el-button v-if="canFinanceUpdate && !row.deleteStatus" @click="openFinance(row)">核算</el-button>
              <el-button v-if="canDelete && row.deleteStatus" type="success" plain @click="restore(row)">恢复</el-button>
              <el-button v-if="canDelete && !row.deleteStatus" type="danger" plain @click="remove(row)">删除</el-button>
            </div>
          </article>
          <el-empty v-if="!rows.length" description="暂无存储卡销售记录" />
        </div>

        <el-table v-else :data="rows" border stripe row-key="id" class="sc-table">
          <el-table-column label="日期" prop="businessDate" width="115" class-name="sc-date-col" />
          <el-table-column label="闲鱼订单号" min-width="180">
            <template #default="{ row }">
              <div v-if="row.externalOrderNo" class="sc-copy-order" title="点击复制闲鱼订单号" @click="copyText(row.externalOrderNo)">
                <span class="sc-external-order">{{ row.externalOrderNo }}</span>
                <el-icon class="sc-copy-icon"><CopyDocument /></el-icon>
              </div>
              <span v-else class="sc-no-external">—</span>
            </template>
          </el-table-column>
          <el-table-column label="商品 / 数量" min-width="180">
            <template #default="{ row }"><div v-for="item in row.items || []" :key="item.id" class="sc-item-line">{{ item.productName }} {{ item.specification || '' }} ×{{ item.quantity }}</div></template>
          </el-table-column>
          <el-table-column label="收货信息" min-width="240">
            <template #default="{ row }">
              <div v-if="formatRecipient(row)" class="sc-recipient-box">
                <div class="sc-recipient-header">
                  <strong v-if="row.customerName" class="sc-recipient-name">{{ row.customerName }}</strong>
                  <span v-if="row.customerMobile" class="sc-recipient-phone">{{ row.customerMobile }}</span>
                  <el-button link type="primary" size="small" class="sc-copy-recipient-btn" @click.stop="copyRecipient(row)">复制</el-button>
                </div>
                <div v-if="row.customerAddress" class="sc-recipient-address" :title="row.customerAddress">{{ row.customerAddress }}</div>
              </div>
              <span v-else class="sc-no-recipient">{{ row.fulfillmentMethod === 'SELF_PICKUP' ? '自提 · 无需寄送' : '未填收货信息' }}</span>
            </template>
          </el-table-column>
          <el-table-column label="金额" width="105" align="right"><template #default="{ row }">¥{{ money(row.salesAmount) }}</template></el-table-column>
          <el-table-column label="运营店铺" min-width="140"><template #default="{ row }">{{ row.platformMerchantName || '店铺未记录' }}</template></el-table-column>
          <el-table-column label="创建人" min-width="100"><template #default="{ row }">{{ row.creatorName || '当时未记录' }}</template></el-table-column>
          <el-table-column label="运单 / 物流" min-width="155">
            <template #default="{ row }">
              <span v-if="row.trackingNo"><StorageCardWaybill :number="row.trackingNo" /><small v-if="row.logisticsCompanyName" class="sc-subline">{{ row.logisticsCompanyName }}</small></span>
              <span v-else class="sc-no-tracking">未登记运单</span>
              <small v-if="insuredReturnFor(row)" class="sc-return-waybill">退货：<StorageCardWaybill :number="insuredReturnFor(row).returnTrackingNo" label="退货运单号" /></small>
            </template>
          </el-table-column>
          <el-table-column v-if="canFinance" label="成本 / 利润" min-width="155" align="right">
            <template #default="{ row }">
              <div>{{ financeFor(row).goodsCostAmount == null ? '成本待补' : `成本 ¥${money(financeFor(row).goodsCostAmount)}` }}</div>
              <small class="sc-subline" :class="currentStorageCardProfit(financeFor(row)) === null ? '' : 'is-profit'">{{ currentStorageCardProfit(financeFor(row)) === null ? '利润待确认核算' : `利润 ¥${money(currentStorageCardProfit(financeFor(row)))}` }}</small>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="290" fixed="right">
            <template #default="{ row }">
              <div class="sc-table-actions">
                <el-button link type="primary" @click="openDetail(row)">查看</el-button>
                <el-button v-if="!row.deleteStatus && row.fulfillmentMethod === 'EXPRESS'" link :type="row.trackingNo ? 'default' : 'primary'" v-permission="'storage-card:update'" @click="openShipDialog(row)">{{ row.trackingNo ? '改运单' : '发货' }}</el-button>
                <el-button v-if="!row.deleteStatus" link v-permission="'storage-card:update'" @click="openEdit(row)">编辑</el-button>
                <el-button v-if="!row.deleteStatus" link type="warning" v-permission="'storage-card:after-sale'" @click="openInsuredReturn(row)">{{ insuredReturnFor(row) ? '改退货单号' : '登记退货' }}</el-button>
                <el-button v-if="canDelete && row.deleteStatus" link type="success" @click="restore(row)">恢复</el-button>
                <el-button v-if="canDelete && !row.deleteStatus" link type="danger" @click="remove(row)">删除</el-button>
              </div>
            </template>
          </el-table-column>
        </el-table>
      </TableSkeleton>
    </DataSurface>

    <PaginationBar
      v-if="pagination.total > 0"
      v-model:current-page="pagination.current"
      v-model:page-size="pagination.size"
      :total="pagination.total"
      :page-sizes="[20, 50, 100]"
      @current-change=loadOrders
      @size-change=loadOrders
    />

    <el-dialog v-model="formVisible" :title="editing ? '编辑存储卡订单' : '新增存储卡订单'" width="1000px" top="5vh" class="workbench-sheet workbench-sheet--wide sc-dialog" destroy-on-close :close-on-click-modal="false" @closed="resetForm">
      <el-form label-position="top" class="sc-form">
        <div class="sc-form-grid">
          <el-form-item label="业务日期" required><el-date-picker v-model="form.businessDate" type="date" value-format="YYYY-MM-DD" /></el-form-item>
          <el-form-item label="运营店铺" required><el-select v-model="form.platformMerchantId" filterable placeholder="请选择归属运营店铺"><el-option v-for="shop in options.shops" :key="shop.id" :label="`${shop.platformName} / ${shop.name}`" :value="String(shop.id)" /></el-select></el-form-item>
          <el-form-item label="外部订单号"><el-input v-model="form.externalOrderNo" maxlength="100" placeholder="按店铺去重，可留空" /></el-form-item>
          <el-form-item label="创建人"><el-input :model-value="editing ? editingCreator : (userStore.userInfo?.name || userStore.userInfo?.username || '当前登录员工')" disabled /></el-form-item>
          <el-form-item label="履约方式" required><el-radio-group v-model="form.fulfillmentMethod" @change="changeFulfillment"><el-radio-button value="EXPRESS">邮寄</el-radio-button><el-radio-button value="SELF_PICKUP">自提</el-radio-button></el-radio-group></el-form-item>
          <template v-if="form.fulfillmentMethod === 'EXPRESS'">
            <el-form-item label="物流公司" required><el-select v-model="form.logisticsCompanyId" placeholder="选择物流公司"><el-option v-for="carrier in options.carriers" :key="carrier.id" :label="carrier.name" :value="String(carrier.id)" /></el-select></el-form-item>
            <el-form-item label="运费支出"><el-input-number v-model="form.shippingCost" :min="0" :precision="3" :controls="false" /></el-form-item>
            <el-form-item label="运单号"><div class="sc-waybill-field"><el-input v-model="form.trackingNo" maxlength="100" placeholder="可稍后补录" /><el-button @click="scanVisible = true">扫码</el-button></div></el-form-item>
          </template>
          <el-form-item label="客户 / 收件人"><el-input v-model="form.customerName" maxlength="100" /></el-form-item>
          <el-form-item label="联系电话"><el-input v-model="form.customerMobile" maxlength="32" /></el-form-item>
          <el-form-item label="收货地址" class="sc-form-grid__wide"><el-input v-model="form.customerAddress" type="textarea" :rows="2" maxlength="1000" /></el-form-item>
        </div>
        <section class="sc-item-editor">
          <header class="sc-item-editor__header">
            <div>
              <strong>商品明细</strong>
              <small>支持下拉选择预设商品自动填入，也可直接手工录入；金额为本单实际销售收入。</small>
            </div>
            <el-button type="primary" plain size="small" @click="addLine"><el-icon><Plus /></el-icon>添加商品行</el-button>
          </header>
          <div class="sc-item-cards">
            <div v-for="(item, index) in form.items" :key="item.localKey" class="sc-item-row-card">
              <div class="sc-item-col sc-item-col--preset" v-if="options.products && options.products.length">
                <span class="sc-item-col__label">预设商品</span>
                <el-select
                  v-model="item.selectedProductId"
                  clearable
                  filterable
                  placeholder="选择预设(可选)"
                  @change="val => onSelectPresetProduct(val, item)"
                >
                  <el-option
                    v-for="p in options.products"
                    :key="p.id"
                    :label="`${p.productName} (${p.specification}) ¥${money(p.suggestedPrice)}`"
                    :value="p.id"
                  />
                </el-select>
              </div>
              <div class="sc-item-col sc-item-col--name">
                <span class="sc-item-col__label">商品名称</span>
                <el-input v-model="item.productName" placeholder="商品名称" maxlength="200" />
              </div>
              <div class="sc-item-col sc-item-col--spec">
                <span class="sc-item-col__label">规格型号</span>
                <el-input v-model="item.specification" placeholder="规格，如128GB" maxlength="100" />
              </div>
              <div class="sc-item-col sc-item-col--qty">
                <span class="sc-item-col__label">数量</span>
                <el-input-number v-model="item.quantity" :min="1" :precision="0" :controls="false" />
              </div>
              <div class="sc-item-col sc-item-col--price">
                <span class="sc-item-col__label">销售实收(¥)</span>
                <el-input-number v-model="item.salesAmount" :min="0" :precision="3" :controls="false" />
              </div>
              <div class="sc-item-col sc-item-col--action">
                <span class="sc-item-col__label">&nbsp;</span>
                <el-button type="danger" plain @click="handleRemoveOrClearLine(index)">{{ form.items.length < 2 ? '清空' : '移除' }}</el-button>
              </div>
            </div>
          </div>
          <footer>本单销售实收 <strong>¥{{ money(formSalesTotal) }}</strong> · 配件、押金、其他商品收入另行记录</footer>
        </section>
        <el-form-item label="备注"><el-input v-model="form.remark" type="textarea" :rows="2" maxlength="2000" /></el-form-item>
        <el-alert v-if="formError" :title="formError" type="error" show-icon :closable="false" />
      </el-form>
      <template #footer><el-button @click="formVisible = false">取消</el-button><el-button type="primary" :loading="saving" @click="saveOrder">{{ editing ? '保存修改' : '创建台账' }}</el-button></template>
    </el-dialog>


    <!-- 快捷发货弹窗 -->
    <el-dialog v-model="shipVisible" title="登记发货运单" width="min(480px, 94vw)" class="workbench-sheet workbench-sheet--standard" destroy-on-close :close-on-click-modal="false">
      <el-form label-position="top" class="sc-form">
        <div style="margin-bottom:12px;padding:10px 12px;background:#f5f7fa;border-radius:8px;font-size:13px;">
          <strong>{{ shipForm.orderNo }}</strong>
          <span v-if="shipForm.customerName" style="margin-left:12px;color:#718096;">{{ shipForm.customerName }}</span>
        </div>
        <el-form-item label="物流公司" required>
          <el-select v-model="shipForm.logisticsCompanyId" placeholder="选择物流公司">
            <el-option v-for="carrier in options.carriers" :key="carrier.id" :label="carrier.name" :value="String(carrier.id)" />
          </el-select>
        </el-form-item>
        <el-form-item label="运单号" required>
          <div class="sc-waybill-field">
            <el-input v-model="shipForm.trackingNo" maxlength="100" placeholder="输入或扫码填入运单号" />
            <el-button @click="shipScanVisible = true">扫码</el-button>
          </div>
        </el-form-item>
        <el-alert v-if="shipError" :title="shipError" type="error" show-icon :closable="false" />
      </el-form>
      <template #footer>
        <el-button @click="shipVisible = false">取消</el-button>
        <el-button type="primary" :loading="shipSaving" :disabled="!shipForm.trackingNo || !shipForm.logisticsCompanyId" @click="saveShipTracking">确认发货登记</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="shipScanVisible" title="扫码获取运单号" width="min(400px, 94vw)" class="workbench-sheet workbench-sheet--standard" destroy-on-close>
      <ScanQrDialog @decoded="onShipTrackingDecoded" />
    </el-dialog>

    <el-dialog v-model="afterSaleVisible" title="登记售后事项" width="min(620px, 94vw)" class="workbench-sheet workbench-sheet--standard" destroy-on-close>
      <el-form label-position="top" class="sc-form">
        <el-form-item label="关联商品"><el-select v-model="afterSaleForm.itemId" clearable placeholder="整单售后"><el-option v-for="item in selectedOrder?.items || []" :key="item.id" :label="`${item.productName} ${item.specification || ''} ×${item.quantity}`" :value="String(item.id)" /></el-select></el-form-item>
        <el-form-item label="事项类型" required><el-select v-model="afterSaleForm.issueType"><el-option label="退货" value="RETURN" /><el-option label="退款" value="REFUND" /><el-option label="召回" value="RECALL" /><el-option label="其他" value="OTHER" /></el-select></el-form-item>
        <el-form-item label="问题说明"><el-input v-model="afterSaleForm.issueDescription" type="textarea" :rows="3" maxlength="2000" /></el-form-item>
        <el-form-item label="退货运单号"><el-input v-model="afterSaleForm.returnTrackingNo" maxlength="100" /></el-form-item>
        <el-alert title="这里只登记事项；退款和成本金额由管理员核验后才进入利润计算。" type="info" :closable="false" />
      </el-form>
      <template #footer><el-button @click="afterSaleVisible = false">取消</el-button><el-button type="primary" :loading="saving" @click="saveAfterSale">提交事项</el-button></template>
    </el-dialog>

    <el-dialog v-model="insuredReturnVisible" :title="insuredReturnEditing ? '修改退货单号' : '登记整单退货'" width="min(520px, 94vw)" class="workbench-sheet workbench-sheet--standard" destroy-on-close :close-on-click-modal="false">
      <el-form label-position="top" class="sc-form">
        <el-alert type="warning" :closable="false" show-icon>
          <template #title>按整单退货记入台账，不会向闲鱼发起退款。</template>
          <div>退回运费由保险承担，只计原寄出运费 ¥{{ money(selectedOrder?.shippingCost || 0) }}。</div>
        </el-alert>
        <el-form-item label="闲鱼订单号"><el-input :model-value="selectedOrder?.externalOrderNo || '未记录'" disabled /></el-form-item>
        <el-form-item label="退货运单号" required><el-input v-model="insuredReturnForm.returnTrackingNo" maxlength="100" placeholder="填写退货寄回的运单号" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="insuredReturnVisible = false">取消</el-button>
        <el-button type="primary" :loading="insuredReturnSaving" :disabled="!insuredReturnForm.returnTrackingNo.trim()" @click="saveInsuredReturn">确认退货登记</el-button>
      </template>
    </el-dialog>

    <el-drawer v-model="detailVisible" title="存储卡订单详情" :size="isMobile ? '100%' : 'min(680px, 92vw)'" destroy-on-close @closed="clearDetail">
      <template v-if="detail">
        <section class="sc-detail-hero"><div><small>系统单号</small><strong>{{ detail.orderNo }}</strong></div><el-tag>{{ detail.businessDate }}</el-tag></section>
        <dl class="sc-detail-grid">
          <div><dt>外部订单号</dt><dd>{{ detail.externalOrderNo || '未记录' }}</dd></div><div><dt>销售实收</dt><dd>¥{{ money(detail.salesAmount) }}</dd></div>
          <div><dt>运营店铺</dt><dd>{{ detail.platformMerchantName || '店铺未记录' }}<small>{{ detail.platformName || '' }}</small></dd></div><div><dt>创建人</dt><dd>{{ detail.creatorName || '当时未记录' }}</dd></div>
          <div><dt>客户 / 收件人</dt><dd>{{ detail.customerName || '未记录' }} · {{ detail.customerMobile || '未留电话' }}</dd></div><div><dt>履约</dt><dd>{{ detail.fulfillmentMethod === 'SELF_PICKUP' ? '自提' : `${detail.logisticsCompanyName || '物流未记录'}，运费 ¥${money(detail.shippingCost)}` }}</dd></div>
          <div v-if="detail.trackingNo" class="sc-detail-grid__wide"><dt>运单号</dt><dd class="breakable"><StorageCardWaybill :number="detail.trackingNo" /></dd></div><div v-if="detail.customerAddress" class="sc-detail-grid__wide"><dt>收货地址</dt><dd class="breakable">{{ detail.customerAddress }}</dd></div>
        </dl>
        <section class="sc-detail-section"><h3>商品明细</h3><div v-for="item in detail.items || []" :key="item.id" class="sc-detail-item"><span>{{ item.productName }} · {{ item.specification || '未填写规格' }} × {{ item.quantity }}</span><strong>¥{{ money(item.salesAmount) }}</strong></div></section>
        <section class="sc-detail-section"><header><h3>售后事项</h3><div><el-button v-if="!detail.deleteStatus" v-permission="'storage-card:after-sale'" @click="openInsuredReturn(detail)">{{ insuredReturnFor(detail) ? '改退货单号' : '登记退货' }}</el-button><el-button v-if="!detail.deleteStatus" v-permission="'storage-card:after-sale'" @click="openAfterSale(detail)">登记售后</el-button></div></header><el-empty v-if="!detail.afterSales?.length" description="暂无售后登记" :image-size="54" /><article v-for="item in detail.afterSales || []" :key="item.id" class="sc-case"><div><strong>{{ issueLabel(item.issueType) }}</strong><el-tag size="small" :type="item.verificationStatus === 'CONFIRMED' ? 'success' : 'warning'">{{ item.issueType === 'INSURED_RETURN' ? (item.verificationStatus === 'VOIDED' ? '已撤销' : '已登记') : afterSaleLabel(item.verificationStatus) }}</el-tag></div><p>{{ item.issueDescription || '未填写说明' }}</p><small v-if="item.returnTrackingNo">退货运单：<StorageCardWaybill :number="item.returnTrackingNo" label="退货运单号" /></small><div class="sc-case__actions"><el-button v-if="item.verificationStatus === 'PENDING' && !detail.deleteStatus" v-permission="'storage-card:after-sale'" @click="editAfterSale(item)">修改事项</el-button><el-button v-if="canFinanceUpdate && item.verificationStatus !== 'VOIDED'" @click="openVerify(item)">{{ item.issueType === 'INSURED_RETURN' ? '撤销退货登记' : '核验金额' }}</el-button></div></article></section>
        <section v-if="canFinance" class="sc-detail-section sc-finance-summary"><header><h3>管理员核算</h3><el-button type="primary" plain @click="openFinance(detail)">查看核算记录</el-button></header><p v-if="detailFinanceBusy">正在读取管理员核算数据…</p><template v-else-if="detailFinance"><div><span>状态</span><strong>{{ accountingLabel(detailFinance.accountingStatus) }}</strong></div><div><span>商品成本</span><strong>{{ detailFinance.goodsCostAmount == null ? '待补' : `¥${money(detailFinance.goodsCostAmount)}` }}</strong></div><div><span>平台手续费</span><strong>{{ detailFinance.platformFeeAmount == null ? '待补费率' : `¥${money(detailFinance.platformFeeAmount)}` }}</strong></div><div><span>当前台账利润</span><strong class="is-profit">{{ currentStorageCardProfit(detailFinance) == null ? '待重新核算' : `¥${money(currentStorageCardProfit(detailFinance))}` }}</strong></div></template></section>
        <section v-if="detail.remark" class="sc-detail-section"><h3>备注</h3><p>{{ detail.remark || '无' }}</p></section>
      </template>
      <el-skeleton v-else-if="detailBusy" :rows="8" animated />
    </el-drawer>

    <el-drawer v-model="financeVisible" title="管理员财务核算" :size="isMobile ? '100%' : 'min(720px, 94vw)'" destroy-on-close>
      <template v-if="finance">
        <el-alert title="财务字段仅管理员接口返回；已核算利润与当前依据不一致时不会显示为有效利润。" type="warning" :closable="false" />
        <section class="sc-finance-top"><div><span>销售实收</span><strong>¥{{ money(finance.salesAmount) }}</strong></div><div><span>费率快照</span><strong>{{ finance.platformFeeRate == null ? '缺失' : `${(Number(finance.platformFeeRate) * 100).toFixed(3)}%` }}</strong></div><div><span>手续费</span><strong>{{ finance.platformFeeAmount == null ? '待核算' : `¥${money(finance.platformFeeAmount)}` }}</strong></div><div><span>利润</span><strong class="is-profit">{{ currentStorageCardProfit(finance) == null ? '待确认核算' : `¥${money(currentStorageCardProfit(finance))}` }}</strong></div></section>
        <section class="sc-detail-section"><h3>商品成本</h3><div v-for="item in finance.itemCosts || []" :key="item.itemId" class="sc-cost-line"><div><strong>{{ item.productName }} {{ item.specification || '' }} ×{{ item.quantity }}</strong><small>合计成本 {{ item.costAmount == null ? '未核算' : `¥${money(item.costAmount)}` }}</small></div><el-input-number v-model="item.unitCost" :disabled="!canFinanceUpdate" :min="0" :precision="3" :step="1" controls-position="right" /><el-input v-model="item.costNote" :disabled="!canFinanceUpdate" placeholder="成本依据 / 零成本说明" maxlength="500" /></div></section>
        <section class="sc-detail-section"><h3>核算说明</h3><el-input v-model="financeReason" :disabled="!canFinanceUpdate" type="textarea" :rows="2" maxlength="1000" placeholder="说明本次成本依据或修正原因" /><el-checkbox v-model="confirmCurrentFeeRate" :disabled="!canFinanceUpdate || finance.platformFeeRate != null">当前费率缺失时，确认按现有店铺费率补齐</el-checkbox><el-button v-if="canFinanceUpdate" type="primary" :loading="saving" @click="confirmFinance">保存并核算</el-button></section>
        <section class="sc-detail-section"><h3>核算历史</h3><article v-for="audit in finance.auditHistory || []" :key="audit.id" class="sc-audit-row"><div><strong>{{ audit.action }}</strong><small>{{ audit.operatorName || '操作人未记录' }} · {{ audit.createdAt }}</small></div><p>{{ audit.reason }}</p></article><el-empty v-if="!finance.auditHistory?.length" description="暂无核算历史" :image-size="54" /></section>
      </template>
      <el-skeleton v-else-if="financeBusy" :rows="8" animated />
    </el-drawer>

    <el-dialog v-model="verifyVisible" :title="verifyTarget?.issueType === 'INSURED_RETURN' ? '撤销整单退货登记' : '核验售后金额'" width="min(560px, 94vw)" class="workbench-sheet workbench-sheet--standard" destroy-on-close>
      <el-form label-position="top" class="sc-form">
        <el-form-item label="核验结果"><el-select v-model="verifyForm.verificationStatus"><el-option label="确认金额" value="CONFIRMED" /><el-option label="作废本次核验" value="VOIDED" /></el-select></el-form-item>
        <template v-if="verifyForm.verificationStatus === 'CONFIRMED'">
          <el-form-item label="实际退款"><el-input-number v-model="verifyForm.refundAmount" :min="0" :precision="3" /></el-form-item>
          <el-form-item label="手续费退回"><el-input-number v-model="verifyForm.platformFeeRefundAmount" :min="0" :precision="3" /></el-form-item>
          <el-form-item label="退回商品成本"><el-input-number v-model="verifyForm.returnedGoodsCostAmount" :min="0" :precision="3" /></el-form-item>
          <el-form-item label="额外售后支出"><el-input-number v-model="verifyForm.extraCostAmount" :min="0" :precision="3" /></el-form-item>
        </template>
        <el-form-item label="核验依据" required><el-input v-model="verifyForm.reason" type="textarea" :rows="3" maxlength="1000" /></el-form-item>
      </el-form>
      <template #footer><el-button @click="verifyVisible = false">取消</el-button><el-button type="primary" :loading="saving" @click="verifyAfterSale">确认核验</el-button></template>
    </el-dialog>

    <ScanQrDialog v-model="scanVisible" mode="capture" capture-kind="tracking" @decoded="onTrackingDecoded" />
  </PageFrame>
</template>

<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useUserStore } from '@/store/user'
import { useBreakpoint } from '@/composables/useBreakpoint'
import PageFrame from '@/components/ui/PageFrame.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import ActionGroup from '@/components/ui/ActionGroup.vue'
import FilterBar from '@/components/ui/FilterBar.vue'
import DataSurface from '@/components/ui/DataSurface.vue'
import PaginationBar from '@/components/ui/PaginationBar.vue'
import StorageCardWaybill from '@/components/StorageCardWaybill.vue'
import TableSkeleton from '@/components/TableSkeleton.vue'
import ScanQrDialog from '@/components/ScanQrDialog.vue'
import {
  confirmStorageCardFinance, createStorageCardAfterSale, createStorageCardOrder, deleteStorageCardOrder,
  getStorageCardDetail, getStorageCardFinance, getStorageCardOptions, getStorageCardPage, getStorageCardSummary,
  registerStorageCardInsuredReturn, restoreStorageCardOrder, updateStorageCardAfterSale, updateStorageCardOrder, verifyStorageCardAfterSale
} from '@/api/storageCard'
import { createStorageCardRequestKey, currentStorageCardProfit, formatStorageCardAmount, hasStorageCardAdminPermission, isStorageCardAdmin } from '@/utils/storageCard'
import { copyToClipboard } from '@/utils/clipboard'

const userStore = useUserStore()
const { isMobile } = useBreakpoint()
const canFinance = computed(() => isStorageCardAdmin(userStore.userInfo, userStore.permissions))
const canFinanceUpdate = computed(() => hasStorageCardAdminPermission(userStore.userInfo, userStore.permissions, 'storage-card:finance-update'))
const canDelete = computed(() => hasStorageCardAdminPermission(userStore.userInfo, userStore.permissions, 'storage-card:delete'))
const options = reactive({ shops: [], carriers: [], products: [], defaultCarrierId: null, defaultExpressShippingCost: '3.000' })
const filtersExpanded = ref(false)
const activeFilterCount = computed(() => {
  let count = 0
  if (filters.startDate || filters.endDate) count++
  if (filters.platformMerchantId) count++
  if (filters.fulfillmentMethod) count++
  if (filters.hasTrackingNo !== '' && filters.hasTrackingNo !== null) count++
  if (canFinance.value && filters.creatorUserId) count++
  if (canFinance.value && filters.accountingStatus) count++
  if (canFinance.value && filters.includeDeleted) count++
  return count
})
const rows = ref([]), summary = ref(null), pageFinance = ref([]), loading = ref(false), saving = ref(false)
const pagination = reactive({ current: 1, size: 20, total: 0 })
const filters = reactive({ keyword: '', dateRange: [], startDate: '', endDate: '', platformMerchantId: '', fulfillmentMethod: '', hasTrackingNo: '', creatorUserId: '', accountingStatus: '', includeDeleted: false })

const copyText = text => {
  if (!text) return
  copyToClipboard(text)
}
const formatRecipient = row => {
  return [row.customerName, row.customerMobile, row.customerAddress].map(v => String(v || '').trim()).filter(Boolean).join(' ')
}
const copyRecipient = row => {
  const text = formatRecipient(row)
  if (!text) {
    ElMessage.info('暂无收货信息')
    return
  }
  copyToClipboard(text)
}

function onDateRangeChange(val) {
  if (val && val.length === 2) {
    filters.startDate = val[0]
    filters.endDate = val[1]
  } else {
    filters.startDate = ''
    filters.endDate = ''
  }
}
const editingCreator = ref('')
const formVisible = ref(false), editing = ref(false), formError = ref(''), scanVisible = ref(false)
const detailVisible = ref(false), detailBusy = ref(false), detail = ref(null), selectedOrder = ref(null), detailFinance = ref(null), detailFinanceBusy = ref(false)
const afterSaleVisible = ref(false), afterSaleEditing = ref(false), afterSaleCaseId = ref(null), afterSaleVersion = ref(null)
const insuredReturnVisible = ref(false), insuredReturnEditing = ref(false), insuredReturnSaving = ref(false)
const insuredReturnForm = reactive({ orderVersion: null, returnTrackingNo: '' })
const financeVisible = ref(false), financeBusy = ref(false), finance = ref(null), financeOrderId = ref(null), financeReason = ref(''), confirmCurrentFeeRate = ref(false)
const verifyVisible = ref(false), verifyCaseId = ref(null), verifyForm = reactive({ orderVersion: null, version: null, verificationStatus: 'CONFIRMED', refundAmount: 0, platformFeeRefundAmount: 0, returnedGoodsCostAmount: 0, extraCostAmount: 0, reason: '' })
const verifyTarget = computed(() => (detail.value?.afterSales || []).find(item => String(item.id) === String(verifyCaseId.value)))
const shipVisible = ref(false), shipSaving = ref(false), shipError = ref(''), shipScanVisible = ref(false)
const shipForm = reactive({ id: '', version: null, orderNo: '', customerName: '', logisticsCompanyId: '', trackingNo: '' })
let localLineId = 0
let identityGeneration = 0

const localDate = () => { const now = new Date(); return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}` }
const newLine = (item = {}) => ({
  localKey: `line-${++localLineId}`,
  id: item.id == null ? null : String(item.id),
  selectedProductId: '',
  productName: item.productName || '',
  specification: item.specification || '',
  quantity: Number(item.quantity || 1),
  salesAmount: Number(item.salesAmount || 0)
})
function onSelectPresetProduct(productId, item) {
  if (!productId) return
  const p = (options.products || []).find(prod => String(prod.id) === String(productId))
  if (p) {
    item.productName = p.productName
    item.specification = p.specification
    if (p.suggestedPrice != null && Number(p.suggestedPrice) > 0) {
      item.salesAmount = Number(p.suggestedPrice) * (Number(item.quantity) || 1)
    }
  }
}
const getDefaultShopId = () => {
  const list = options.shops || []
  return list.length === 1 ? String(list[0].id) : ''
}
const freshForm = () => ({
  id: null,
  version: null,
  requestKey: null,
  businessDate: localDate(),
  platformMerchantId: getDefaultShopId(),
  externalOrderNo: '',
  customerName: '',
  customerMobile: '',
  customerAddress: '',
  fulfillmentMethod: 'EXPRESS',
  logisticsCompanyId: options.defaultCarrierId == null ? '' : String(options.defaultCarrierId),
  trackingNo: '',
  shippingCost: Number(options.defaultExpressShippingCost || 3),
  remark: '',
  items: [newLine()]
})
const form = reactive(freshForm())
const afterSaleForm = reactive({ issueType: 'OTHER', itemId: '', issueDescription: '', returnTrackingNo: '' })
const formSalesTotal = computed(() => form.items.reduce((sum, item) => sum + Number(item.salesAmount || 0), 0))
const money = value => formatStorageCardAmount(value)
const accountingLabel = value => ({ PENDING: '待核算', CONFIRMED: '已核算', REVIEW_REQUIRED: '待复核' }[value] || value || '待核算')
const afterSaleLabel = value => ({ PENDING: '待管理员核验', CONFIRMED: '已核验', VOIDED: '已作废' }[value] || '状态未记录')
const issueLabel = value => ({ RETURN: '退货', INSURED_RETURN: '退货险整单退货', REFUND: '退款', RECALL: '召回', OTHER: '其他' }[value] || '售后事项')
const insuredReturnFor = row => (row?.afterSales || []).find(item => item.issueType === 'INSURED_RETURN' && item.verificationStatus !== 'VOIDED')
const financeFor = row => pageFinance.value.find(item => String(item.orderId) === String(row.id)) || {}

async function loadOptions() {
  const response = await getStorageCardOptions()
  Object.assign(options, response.data || {})
  if (!editing.value && !form.platformMerchantId) {
    form.platformMerchantId = getDefaultShopId()
  }
}
async function loadOrders() {
  const requestGeneration = identityGeneration
  loading.value = true
  try {
    const params = { current: pagination.current, size: pagination.size }
    if (filters.keyword.trim()) params.keyword = filters.keyword.trim()
    if (filters.startDate) params.startDate = filters.startDate
    if (filters.endDate) params.endDate = filters.endDate
    if (filters.platformMerchantId) params.platformMerchantId = filters.platformMerchantId
    if (filters.fulfillmentMethod) params.fulfillmentMethod = filters.fulfillmentMethod
    if (filters.hasTrackingNo !== '') params.hasTrackingNo = filters.hasTrackingNo
    if (canFinance.value && filters.creatorUserId.trim()) params.creatorUserId = filters.creatorUserId.trim()
    if (canFinance.value && filters.accountingStatus) params.accountingStatus = filters.accountingStatus
    if (canFinance.value && filters.includeDeleted) params.includeDeleted = true
    const response = await getStorageCardPage(params)
    if (requestGeneration !== identityGeneration) return
    rows.value = response.data?.records || []
    pagination.total = Number(response.data?.total || 0)
    pageFinance.value = []
    summary.value = null
    if (canFinance.value) {
      try {
        const ids = rows.value.map(row => String(row.id)).filter(Boolean)
        const params = { startDate: filters.startDate || undefined, endDate: filters.endDate || undefined,
          platformMerchantId: filters.platformMerchantId || undefined, creatorUserId: filters.creatorUserId || undefined,
          orderIds: ids.join(',') || undefined }
        const financeResponse = await getStorageCardSummary(params)
        if (requestGeneration !== identityGeneration || !canFinance.value) return
        summary.value = financeResponse.data || null
        pageFinance.value = financeResponse.data?.pageFinance || []
      } catch (error) {
        summary.value = null
        pageFinance.value = []
        console.warn('存储卡管理员汇总读取失败', error)
      }
    }
  } catch (error) { ElMessage.error(error?.message || '存储卡台账读取失败') }
  finally { loading.value = false }
}
function search() { pagination.current = 1; loadOrders() }
function resetFilters() { Object.assign(filters, { keyword: '', dateRange: [], startDate: '', endDate: '', platformMerchantId: '', fulfillmentMethod: '', hasTrackingNo: '', creatorUserId: '', accountingStatus: '', includeDeleted: false }); search() }
function resetForm() { Object.assign(form, freshForm()); editing.value = false; formError.value = '' }
function openCreate() {
  Object.assign(form, freshForm())
  if (!form.platformMerchantId) {
    form.platformMerchantId = getDefaultShopId()
  }
  form.requestKey = createStorageCardRequestKey()
  editing.value = false
  formVisible.value = true
}
function openEdit(row) {
  editingCreator.value = row.creatorName || '当时未记录'
  Object.assign(form, { id: String(row.id), version: row.version, requestKey: null, businessDate: row.businessDate,
    platformMerchantId: String(row.platformMerchantId || ''), externalOrderNo: row.externalOrderNo || '', customerName: row.customerName || '',
    customerMobile: row.customerMobile || '', customerAddress: row.customerAddress || '', fulfillmentMethod: row.fulfillmentMethod || 'EXPRESS',
    logisticsCompanyId: row.logisticsCompanyId == null ? '' : String(row.logisticsCompanyId), trackingNo: row.trackingNo || '',
    shippingCost: Number(row.shippingCost || 0), remark: row.remark || '', items: (row.items || []).map(newLine) })
  if (!form.items.length) form.items = [newLine()]
  editing.value = true; formError.value = ''; formVisible.value = true
}
function addLine() { form.items.push(newLine()) }
function handleRemoveOrClearLine(index) {
  if (form.items.length <= 1) {
    Object.assign(form.items[0], {
      selectedProductId: '',
      productName: '',
      specification: '',
      quantity: 1,
      salesAmount: 0
    })
  } else {
    form.items.splice(index, 1)
  }
}
function removeLine(index) { handleRemoveOrClearLine(index) }
function changeFulfillment(method) { if (method === 'SELF_PICKUP') { form.shippingCost = 0; form.logisticsCompanyId = ''; form.trackingNo = '' } else { form.shippingCost = Number(options.defaultExpressShippingCost || 3); form.logisticsCompanyId = options.defaultCarrierId == null ? '' : String(options.defaultCarrierId) } }
function onTrackingDecoded(value) { if (String(value || '').trim()) { form.trackingNo = String(value).trim(); scanVisible.value = false; ElMessage.success('运单号已回填，请核对后保存') } }
async function saveOrder() {
  if (!form.businessDate || !form.platformMerchantId) { formError.value = '请先填写业务日期并选择运营店铺'; return }
  if (form.fulfillmentMethod === 'EXPRESS' && !form.logisticsCompanyId) { formError.value = '邮寄订单请选择物流公司'; return }
  if (!form.items.length || form.items.some(item => !item.productName.trim() || item.quantity < 1 || item.salesAmount < 0)) { formError.value = '请完整填写商品名称、数量与销售金额'; return }
  if (formSalesTotal.value <= 0) { formError.value = '商品销售金额合计必须大于0'; return }
  saving.value = true; formError.value = ''
  const payload = { businessDate: form.businessDate, platformMerchantId: form.platformMerchantId,
    externalOrderNo: form.externalOrderNo, customerName: form.customerName, customerMobile: form.customerMobile,
    customerAddress: form.customerAddress, fulfillmentMethod: form.fulfillmentMethod,
    logisticsCompanyId: form.fulfillmentMethod === 'EXPRESS' ? form.logisticsCompanyId : null,
    trackingNo: form.fulfillmentMethod === 'EXPRESS' ? form.trackingNo : '', shippingCost: form.fulfillmentMethod === 'EXPRESS' ? Number(form.shippingCost || 0) : 0,
    remark: form.remark, items: form.items.map(item => ({ ...(item.id ? { id: item.id } : {}), ...(item.selectedProductId ? { productId: item.selectedProductId } : {}), productName: item.productName.trim(), specification: item.specification,
      quantity: Number(item.quantity), salesAmount: Number(item.salesAmount || 0).toFixed(3) })) }
  if (editing.value) payload.version = form.version
  else payload.requestKey = form.requestKey
  try {
    if (editing.value) await updateStorageCardOrder(form.id, payload)
    else await createStorageCardOrder(payload)
    ElMessage.success(editing.value ? '存储卡订单已更新' : '存储卡销售台账已创建')
    formVisible.value = false; await loadOrders()
  } catch (error) { formError.value = error?.message || '保存失败，请刷新后重试' }
  finally { saving.value = false }
}
async function openDetail(row) {
  selectedOrder.value = row; detail.value = null; detailFinance.value = null; detailVisible.value = true; detailBusy.value = true; detailFinanceBusy.value = canFinance.value
  try {
    const response = await getStorageCardDetail(row.id); if (!detailVisible.value || String(selectedOrder.value?.id) !== String(row.id)) return; detail.value = response.data
    if (canFinance.value && !detail.value.deleteStatus) {
      getStorageCardFinance(row.id).then(result => { if (canFinance.value && detailVisible.value && String(detail.value?.id) === String(row.id)) detailFinance.value = result.data }).catch(() => {}).finally(() => { detailFinanceBusy.value = false })
    } else detailFinanceBusy.value = false
  } catch (error) { detailVisible.value = false; ElMessage.error(error?.message || '订单详情读取失败') }
  finally { detailBusy.value = false }
}
function clearDetail() { detail.value = null; detailFinance.value = null; selectedOrder.value = null }
function openAfterSale(row) { selectedOrder.value = row; Object.assign(afterSaleForm, { issueType: 'OTHER', itemId: '', issueDescription: '', returnTrackingNo: '' }); afterSaleEditing.value = false; afterSaleVisible.value = true }
function openInsuredReturn(row) {
  selectedOrder.value = row
  const existing = insuredReturnFor(row)
  insuredReturnEditing.value = Boolean(existing)
  Object.assign(insuredReturnForm, { orderVersion: row.version, returnTrackingNo: existing?.returnTrackingNo || '' })
  insuredReturnVisible.value = true
}
async function saveInsuredReturn() {
  if (!selectedOrder.value?.id || !insuredReturnForm.returnTrackingNo.trim()) { ElMessage.warning('请填写退货运单号'); return }
  insuredReturnSaving.value = true
  try {
    await registerStorageCardInsuredReturn(selectedOrder.value.id, {
      orderVersion: insuredReturnForm.orderVersion,
      returnTrackingNo: insuredReturnForm.returnTrackingNo.trim()
    })
    insuredReturnVisible.value = false
    ElMessage.success(insuredReturnEditing.value ? '退货运单号已更新' : '整单退货已登记，台账仅计原寄出运费')
    await loadOrders()
    if (detailVisible.value && detail.value?.id === selectedOrder.value.id) await openDetail({ id: selectedOrder.value.id })
  } catch (error) { ElMessage.error(error?.message || '退货登记失败，请刷新后重试') }
  finally { insuredReturnSaving.value = false }
}
function editAfterSale(item) { selectedOrder.value = detail.value; afterSaleCaseId.value = String(item.id); afterSaleVersion.value = item.version; Object.assign(afterSaleForm, { issueType: item.issueType || 'OTHER', itemId: item.itemId == null ? '' : String(item.itemId), issueDescription: item.issueDescription || '', returnTrackingNo: item.returnTrackingNo || '' }); afterSaleEditing.value = true; afterSaleVisible.value = true }
async function saveAfterSale() {
  if (!selectedOrder.value?.id) return
  saving.value = true
  const payload = { ...afterSaleForm, itemId: afterSaleForm.itemId || null, ...(afterSaleEditing.value ? { version: afterSaleVersion.value } : {}) }
  try { if (afterSaleEditing.value) await updateStorageCardAfterSale(selectedOrder.value.id, afterSaleCaseId.value, payload); else await createStorageCardAfterSale(selectedOrder.value.id, payload); afterSaleVisible.value = false; ElMessage.success('售后事项已登记'); await loadOrders(); if (detailVisible.value) await openDetail(selectedOrder.value) }
  catch (error) { ElMessage.error(error?.message || '售后事项保存失败') }
  finally { saving.value = false }
}
async function openFinance(row) {
  financeOrderId.value = String(row.id); finance.value = null; financeReason.value = ''; confirmCurrentFeeRate.value = false; financeVisible.value = true; financeBusy.value = true
  try { const response = await getStorageCardFinance(row.id); if (canFinance.value && financeVisible.value && String(financeOrderId.value) === String(row.id)) finance.value = response.data }
  catch (error) { financeVisible.value = false; ElMessage.error(error?.message || '管理员核算信息读取失败') }
  finally { detailFinanceBusy.value = false }
}
async function confirmFinance() {
  if (!finance.value || !financeReason.value.trim()) { ElMessage.warning('请填写核算说明'); return }
  saving.value = true
  try {
    const payload = { version: finance.value.version, financialBasisVersion: finance.value.financialBasisVersion,
      confirmCurrentFeeRate: confirmCurrentFeeRate.value, reason: financeReason.value.trim(),
      itemCosts: (finance.value.itemCosts || []).map(item => ({ itemId: String(item.itemId), unitCost: item.unitCost == null ? null : Number(item.unitCost).toFixed(3), costNote: item.costNote || '' })) }
    const response = await confirmStorageCardFinance(financeOrderId.value, payload)
    finance.value = response.data; ElMessage.success('成本核算已保存'); await loadOrders()
  } catch (error) { ElMessage.error(error?.message || '核算保存失败，请刷新后重试') }
  finally { saving.value = false }
}
function openVerify(item) { verifyCaseId.value = String(item.id); Object.assign(verifyForm, { orderVersion: detail.value?.version, version: item.version, verificationStatus: item.issueType === 'INSURED_RETURN' ? 'VOIDED' : 'CONFIRMED', refundAmount: Number(item.refundAmount || 0), platformFeeRefundAmount: Number(item.platformFeeRefundAmount || 0), returnedGoodsCostAmount: Number(item.returnedGoodsCostAmount || 0), extraCostAmount: Number(item.extraCostAmount || 0), reason: '' }); verifyVisible.value = true }
async function verifyAfterSale() {
  if (!verifyForm.reason.trim()) { ElMessage.warning('请填写核验依据'); return }
  saving.value = true
  try { const payload = { ...verifyForm, refundAmount: Number(verifyForm.refundAmount || 0).toFixed(3), platformFeeRefundAmount: Number(verifyForm.platformFeeRefundAmount || 0).toFixed(3), returnedGoodsCostAmount: Number(verifyForm.returnedGoodsCostAmount || 0).toFixed(3), extraCostAmount: Number(verifyForm.extraCostAmount || 0).toFixed(3) }; const response = await verifyStorageCardAfterSale(detail.value.id, verifyCaseId.value, payload); detailFinance.value = response.data; verifyVisible.value = false; ElMessage.success('售后金额已核验并重算'); await loadOrders(); await openDetail({ id: detail.value.id }) }
  catch (error) { ElMessage.error(error?.message || '售后核验失败，请刷新后重试') }
  finally { saving.value = false }
}
async function remove(row) { try { await ElMessageBox.confirm(`确定逻辑删除存储卡订单 ${row.orderNo}？历史核算记录仍保留。`, '确认删除', { type: 'warning' }); await deleteStorageCardOrder(row.id); ElMessage.success('订单已逻辑删除'); await loadOrders() } catch (error) { if (error !== 'cancel' && error !== 'close') ElMessage.error(error?.message || '删除失败') } }
async function restore(row) { try { await ElMessageBox.confirm(`恢复订单 ${row.orderNo}？`, '确认恢复', { type: 'warning' }); await restoreStorageCardOrder(row.id); ElMessage.success('订单已恢复'); await loadOrders() } catch (error) { if (error !== 'cancel' && error !== 'close') ElMessage.error(error?.message || '恢复失败') } }
watch(() => ({ id: userStore.userInfo?.id ?? userStore.userInfo?.username ?? null, permissions: [...(userStore.permissions || [])].sort() }), async () => {
  identityGeneration += 1
  rows.value = []; summary.value = null; pageFinance.value = []; detail.value = null; detailFinance.value = null
  finance.value = null; selectedOrder.value = null; detailVisible.value = false; financeVisible.value = false
  pagination.total = 0
  if (userStore.userInfo) { try { await loadOptions(); await loadOrders() } catch (error) { ElMessage.error(error?.message || '存储卡数据刷新失败') } }
}, { deep: true })
function openShipDialog(row) {
  Object.assign(shipForm, {
    id: String(row.id),
    version: row.version,
    orderNo: row.orderNo || '',
    customerName: row.customerName || '',
    logisticsCompanyId: row.logisticsCompanyId == null ? (options.defaultCarrierId == null ? '' : String(options.defaultCarrierId)) : String(row.logisticsCompanyId),
    trackingNo: row.trackingNo || ''
  })
  shipError.value = ''
  shipVisible.value = true
}
function onShipTrackingDecoded(value) {
  if (String(value || '').trim()) { shipForm.trackingNo = String(value).trim(); shipScanVisible.value = false; ElMessage.success('运单号已回填，请核对后确认') }
}
async function saveShipTracking() {
  if (!shipForm.trackingNo.trim()) { shipError.value = '请填写运单号'; return }
  if (!shipForm.logisticsCompanyId) { shipError.value = '请选择物流公司'; return }
  shipSaving.value = true; shipError.value = ''
  try {
    const row = rows.value.find(r => String(r.id) === shipForm.id)
    if (!row) { shipError.value = '订单不存在，请刷新后重试'; return }
    const payload = {
      version: shipForm.version,
      businessDate: row.businessDate, platformMerchantId: String(row.platformMerchantId || ''),
      externalOrderNo: row.externalOrderNo || '', customerName: row.customerName || '',
      customerMobile: row.customerMobile || '', customerAddress: row.customerAddress || '',
      fulfillmentMethod: row.fulfillmentMethod || 'EXPRESS',
      logisticsCompanyId: shipForm.logisticsCompanyId,
      trackingNo: shipForm.trackingNo.trim(),
      shippingCost: Number(row.shippingCost || 0),
      remark: row.remark || '',
      items: (row.items || []).map(item => ({ ...(item.id ? { id: item.id } : {}), productName: item.productName, specification: item.specification || '', quantity: Number(item.quantity), salesAmount: Number(item.salesAmount || 0).toFixed(3) }))
    }
    await updateStorageCardOrder(shipForm.id, payload)
    ElMessage.success('发货运单已登记')
    shipVisible.value = false
    await loadOrders()
  } catch (error) { shipError.value = error?.message || '保存失败，请刷新后重试' }
  finally { shipSaving.value = false }
}
onMounted(async () => { try { await loadOptions(); await loadOrders() } catch (error) { ElMessage.error(error?.message || '存储卡基础选项加载失败') } })
</script>

<style scoped>
.storage-card-page { min-width: 0; }
.sc-summary { display: grid; grid-template-columns: repeat(2, minmax(220px, 1fr)); gap: 14px; }
.sc-summary article { display: grid; align-content: center; gap: 7px; min-width: 0; padding: 16px 18px; border: 1px solid var(--workbench-border, #e2e8f0); border-radius: 14px; background: var(--workbench-surface, #fff); }
.sc-summary span,.sc-summary small { color: var(--workbench-text-muted, #718096); font-size: 12px; }
.sc-summary strong { color: var(--workbench-text, #1f2937); font-size: 20px; font-variant-numeric: tabular-nums; }
.sc-summary__hero { background: linear-gradient(135deg, #eff6ff, #fff 78%) !important; }
.sc-summary__profit { background: linear-gradient(135deg, #f0fdf4, #fff 78%) !important; }
.is-profit { color: #18885b !important; }.is-review { color: #bd7610 !important; }
.sc-filter :deep(.workbench-filter-bar__primary),.sc-filter :deep(.workbench-filter-bar__advanced) { min-width: 0; }
.sc-table :deep(.cell) { overflow-wrap: anywhere; }.sc-subline { display: block; margin-top: 4px; color: var(--workbench-text-muted, #778399); font-size: 11px; overflow-wrap: anywhere; }.sc-item-line + .sc-item-line { margin-top: 5px; }
.sc-table-actions { display: flex; flex-wrap: nowrap; align-items: center; gap: 6px; white-space: nowrap; }
.sc-table-actions :deep(.el-button) { margin: 0 !important; padding: 2px 4px !important; font-size: 13px; }
.sc-mobile-list { display: grid; gap: 12px; min-width: 0; }
.sc-order-card { min-width: 0; padding: 15px; border: 1px solid var(--workbench-border, #dbe3ed); border-radius: 16px; background: var(--workbench-surface, #fff); }.sc-order-card.is-deleted { opacity: .76; border-color: #e7a0a0; }
.sc-order-card__head { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; }.sc-order-card__head > div { min-width: 0; }.sc-order-card__head strong,.sc-order-card__head small { display: block; overflow-wrap: anywhere; }.sc-order-card__head small { margin-top: 5px; color: var(--workbench-text-muted, #718096); font-size: 12px; }
.sc-order-card__items { display: grid; gap: 7px; margin: 13px 0; padding: 12px 0; border-block: 1px solid var(--workbench-border, #e5eaf0); }.sc-order-card__items div { display: flex; justify-content: space-between; gap: 12px; }.sc-order-card__items strong { overflow-wrap: anywhere; }.sc-order-card__items span { flex: none; color: var(--workbench-text-muted, #718096); }
.sc-order-card__facts { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: 11px 16px; margin: 0; }.sc-order-card__facts div { min-width: 0; }.sc-order-card__facts dt,.sc-detail-grid dt { color: var(--workbench-text-muted, #718096); font-size: 11px; }.sc-order-card__facts dd,.sc-detail-grid dd { margin: 4px 0 0; color: var(--workbench-text, #293348); overflow-wrap: anywhere; }.sc-order-card__notice { margin-top: 12px; padding: 9px 11px; border-radius: 9px; background: #fff7e8; color: #94620c; font-size: 12px; }
.sc-order-card__return-waybill { display: flex; align-items: baseline; gap: 8px; margin-top: 12px; padding: 9px 11px; border-radius: 9px; background: #fff8eb; color: #94620c; font-size: 12px; }
.sc-order-card__return-waybill strong { min-width: 0; overflow-wrap: anywhere; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-weight: 600; }
.sc-order-card__actions { display: flex; flex-wrap: wrap; gap: 7px; margin-top: 14px; }.sc-order-card__actions :deep(.el-button) { min-height: 44px; margin: 0; }
.sc-form-grid { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: 0 18px; }.sc-form-grid :deep(.el-form-item),.sc-form-grid :deep(.el-select),.sc-form-grid :deep(.el-date-editor),.sc-form-grid :deep(.el-input-number) { width: 100%; }.sc-form-grid__wide { grid-column: 1 / -1; }.sc-waybill-field { display: flex; width: 100%; gap: 8px; }.sc-waybill-field .el-input { min-width: 0; }
:deep(.sc-dialog .el-dialog__body) { padding: 20px 24px; max-height: calc(88vh - 120px); overflow-y: auto; }
.sc-item-editor { margin: 8px 0 18px; padding: 16px; border: 1px solid var(--workbench-border, #e0e7ef); border-radius: 12px; background: #fafbfc; }
.sc-item-editor header, .sc-item-editor footer { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.sc-item-editor header strong, .sc-item-editor header small { display: block; }
.sc-item-editor header small { margin-top: 4px; color: var(--workbench-text-muted, #718096); font-size: 12px; }
.sc-filter { min-width: 0; }
.sc-filter-primary, .sc-filter-secondary { display: contents; }
.filter-keyword { width: min(100%, 260px); }
.filter-dates { width: min(100%, 250px) !important; }
.filter-select { width: min(100%, 150px) !important; }
.sc-filter-checkbox { display: flex; align-items: center; height: 32px; }
.sc-item-cards { display: grid; gap: 10px; margin-top: 14px; }
.sc-item-row-card {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 10px;
  padding: 12px;
  border: 1px solid var(--workbench-border, #e2e8f0);
  border-radius: 10px;
  background: #ffffff;
}
.sc-item-col { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.sc-item-col__label { font-size: 11px; color: var(--workbench-text-muted, #718096); font-weight: 500; }
.sc-item-col--preset { flex: 1.4 1 180px; }
.sc-item-col--name { flex: 1.3 1 160px; }
.sc-item-col--spec { flex: 1 1 130px; }
.sc-item-col--qty { flex: 0 0 100px; }
.sc-item-col--price { flex: 0 0 120px; }
.sc-item-col--action { flex: 0 0 64px; }
.sc-item-col :deep(.el-input-number), .sc-item-col :deep(.el-select), .sc-item-col :deep(.el-input) { width: 100%; }
.sc-item-editor footer { justify-content: flex-end; margin-top: 14px; color: var(--workbench-text-muted, #718096); font-size: 13px; }
.sc-item-editor footer strong { color: #1b2b49; }
.sc-detail-hero { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding-bottom: 16px; border-bottom: 1px solid var(--workbench-border, #e3e9f0); }.sc-detail-hero small,.sc-detail-hero strong { display: block; overflow-wrap: anywhere; }.sc-detail-hero small { color: var(--workbench-text-muted, #718096); }.sc-detail-hero strong { margin-top: 5px; font-size: 18px; }.sc-detail-grid { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: 16px; padding: 18px 0; margin: 0; }.sc-detail-grid > div { min-width: 0; }.sc-detail-grid dd small { display: block; margin-top: 3px; color: var(--workbench-text-muted, #718096); }.sc-detail-grid__wide { grid-column: 1 / -1; }.breakable { overflow-wrap: anywhere; }
.sc-detail-section { margin-top: 20px; padding-top: 16px; border-top: 1px solid var(--workbench-border, #e3e9f0); }.sc-detail-section h3,.sc-detail-section header h3 { margin: 0; font-size: 15px; }.sc-detail-section header { display: flex; align-items: center; justify-content: space-between; gap: 12px; }.sc-detail-item { display: flex; justify-content: space-between; gap: 12px; padding: 12px 0; border-bottom: 1px solid var(--workbench-border, #edf0f4); }.sc-detail-item span { overflow-wrap: anywhere; }.sc-case { margin-top: 12px; padding: 12px; border: 1px solid var(--workbench-border, #e4e9f0); border-radius: 10px; }.sc-case > div:first-child { display: flex; align-items: center; gap: 8px; }.sc-case p { margin: 8px 0; white-space: pre-wrap; overflow-wrap: anywhere; }.sc-case__actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 8px; }.sc-finance-summary > div { display: flex; justify-content: space-between; gap: 12px; padding: 7px 0; }.sc-finance-summary > p { color: var(--workbench-text-muted, #718096); }
.sc-finance-top { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: 10px; margin-top: 16px; }.sc-finance-top > div { display: grid; gap: 5px; padding: 12px; border-radius: 10px; background: #f7f9fc; }.sc-finance-top span { color: var(--workbench-text-muted, #718096); font-size: 12px; }.sc-finance-top strong { overflow-wrap: anywhere; }.sc-cost-line { display: grid; grid-template-columns: minmax(150px,1fr) 155px minmax(180px,1fr); gap: 10px; align-items: center; padding: 12px 0; border-bottom: 1px solid var(--workbench-border, #edf0f4); }.sc-cost-line > div:first-child strong,.sc-cost-line > div:first-child small { display: block; overflow-wrap: anywhere; }.sc-cost-line small { margin-top: 4px; color: var(--workbench-text-muted, #718096); }.sc-audit-row { padding: 12px 0; border-bottom: 1px solid var(--workbench-border, #edf0f4); }.sc-audit-row strong,.sc-audit-row small { display: block; }.sc-audit-row small { margin-top: 4px; color: var(--workbench-text-muted, #718096); }.sc-audit-row p { margin: 7px 0 0; overflow-wrap: anywhere; }
.sc-pagination { display: flex; justify-content: flex-end; }
.sc-no-tracking { color: var(--workbench-text-muted, #9aa5b4); font-size: 12px; }
.sc-tracking-no { overflow-wrap: anywhere; }
.sc-return-waybill { display: block; margin-top: 5px; color: #a76b12; font-size: 11px; overflow-wrap: anywhere; }
.sc-date-col { white-space: nowrap !important; }
.sc-external-order { font-family: monospace; font-size: 13px; font-weight: 500; }
.sc-copy-order { display: inline-flex; align-items: center; gap: 5px; cursor: pointer; padding: 2px 4px; border-radius: 4px; transition: background-color 0.15s, color 0.15s; }
.sc-copy-order:hover { background-color: var(--workbench-hover, #edf2f7); color: var(--workbench-primary, #316cff); }
.sc-copy-icon { font-size: 13px; color: var(--workbench-text-muted, #718096); }
.sc-copy-order:hover .sc-copy-icon { color: var(--workbench-primary, #316cff); }
.sc-recipient-box { display: flex; flex-direction: column; gap: 3px; line-height: 1.4; }
.sc-recipient-header { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.sc-recipient-name { font-size: 13px; color: var(--workbench-text, #1f2937); }
.sc-recipient-phone { font-size: 12px; color: var(--workbench-text-muted, #718096); font-variant-numeric: tabular-nums; }
.sc-copy-recipient-btn { padding: 0 !important; font-size: 12px !important; min-height: auto !important; height: auto !important; }
.sc-recipient-address { font-size: 12px; color: var(--workbench-text-muted, #4b5563); overflow-wrap: anywhere; }
.sc-no-recipient, .sc-no-external { color: var(--workbench-text-muted, #9aa5b4); font-size: 12px; }
@media(max-width:767px) {
  .sc-summary { grid-template-columns: repeat(2,minmax(0,1fr)); gap: 8px; }.sc-summary__hero { grid-column: 1 / -1; }.sc-summary article { padding: 13px; }.sc-summary strong { font-size: 17px; }
  .sc-form-grid { grid-template-columns: minmax(0,1fr); }.sc-form-grid__wide { grid-column: auto; }.sc-item-editor { padding: 11px; }.sc-item-editor__line { grid-template-columns: minmax(0,1fr) minmax(0,1fr); }.sc-item-editor__line :deep(.el-input-number) { width: 100%; }.sc-item-editor__line :deep(.el-button) { min-height: 44px; }
  .sc-detail-grid { gap: 13px 10px; }.sc-cost-line { grid-template-columns: minmax(0,1fr) minmax(0,1fr); }.sc-cost-line > :last-child { grid-column: 1 / -1; }.sc-waybill-field :deep(.el-button),.sc-item-editor header :deep(.el-button),.sc-detail-section :deep(.el-button) { min-height: 44px; }
  .sc-pagination { justify-content: center; overflow-x: auto; }.sc-pagination :deep(.el-pagination) { max-width: 100%; }
}
</style>
