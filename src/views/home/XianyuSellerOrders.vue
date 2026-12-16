<template>
  <PageFrame class="core-operation-page xianyu-seller-workbench">
    <PageHeader title="卖家订单" description="按闲鱼账号同步订单快照；勾选后人工确认转入租赁订单。" mobile-compact />
    <!-- 闲鱼账号管理（支持多个账号/店铺独立同步） -->
    <el-card class="account-card">
      <div class="account-header">
        <div>
          <div class="account-title">闲鱼账号管理</div>
          <div class="account-subtitle">每个账号独立维护 Cookie；定时任务只同步来源订单快照。</div>
        </div>
        <div class="account-header-actions">
          <el-button
            v-permission="'xianyu:seller:sync'"
            size="small"
            :loading="syncingEnabledAccounts"
            :disabled="enabledAccountCount === 0"
            @click="handleSyncEnabledAccounts"
          >同步全部启用账号（{{ enabledAccountCount }}）</el-button>
          <el-button v-permission="'xianyu:seller:cookie'" type="primary" size="small" @click="openAccountCreate">新增账号</el-button>
        </div>
      </div>
      <div v-if="isMobile" class="seller-account-mobile-list" v-loading="accountLoading">
        <article v-for="row in accounts" :key="row.id" class="seller-account-mobile-card" data-seller-account-mobile-card data-mobile-record-card>
          <header>
            <div class="merchant-identity">
              <el-avatar :size="30" :src="shopAvatarSrc(row)" class="merchant-avatar" @error="markShopAvatarFailed(row)">{{ merchantInitial(row) }}</el-avatar>
              <strong>{{ row.platformMerchantName || row.name }}</strong>
            </div>
            <el-tag :type="row.cookieConfigured ? 'success' : 'danger'" size="small">{{ row.cookieConfigured ? 'Cookie 已配置' : 'Cookie 未配置' }}</el-tag>
          </header>
          <dl data-mobile-card-facts>
            <div data-mobile-card-field><dt>账号启用</dt><dd><el-switch v-permission="'xianyu:seller:cookie'" :model-value="row.enabled" @change="(v) => toggleAccountEnabled(row, v)" /></dd></div>
            <div data-mobile-card-field><dt>定时同步</dt><dd><el-switch v-permission="'xianyu:seller:cookie'" :model-value="row.syncEnabled" @change="(v) => toggleAccountSyncEnabled(row, v)" /></dd></div>
            <div data-mobile-card-field data-mobile-span="full"><dt>最近同步</dt><dd>{{ row.lastSyncTime ? formatSyncTime(row.lastSyncTime) : '尚未同步' }}<small :class="healthClass(row.id)">{{ healthText(row.id) }}</small></dd></div>
            <div data-mobile-card-field><dt>Cookie 状态</dt><dd><el-tag :type="sessionStatusType(row.sessionStatus)" size="small">{{ sessionStatusLabel(row.sessionStatus) }}</el-tag></dd></div>
            <div data-mobile-card-field data-mobile-span="full"><dt>同步结果</dt><dd>{{ row.lastSyncMessage ? formatSyncMessage(row.lastSyncMessage) : '-' }}</dd></div>
          </dl>
          <div class="seller-account-mobile-card__actions" data-mobile-record-actions>
            <el-button v-permission="'xianyu:seller:sync'" :loading="isAccountChecking(row.id)" :disabled="!row.enabled" @click="handleCheckAccount(row)">检测 Cookie</el-button>
            <el-button v-permission="'xianyu:seller:sync'" type="success" :loading="isAccountSyncing(row.id)" :disabled="!row.enabled" @click="handleSyncAccount(row)">同步</el-button>
            <el-button v-permission="'xianyu:seller:cookie'" type="primary" @click="openAccountEdit(row)">修改绑定</el-button>
            <el-button v-permission="'xianyu:seller:cookie'" type="warning" @click="openAccountCookie(row)">更新 Cookie</el-button>
            <el-button v-permission="'xianyu:seller:cookie'" type="primary" link @click="openBenefitProducts(row)">权益商品</el-button>
              <el-button v-permission="'xianyu:seller:cookie'" type="danger" @click="handleDeleteAccount(row)">删除账号</el-button>
          </div>
        </article>
      </div>
      <el-table v-else :data="accounts" border stripe size="small" v-loading="accountLoading">
        <el-table-column label="运营商户" min-width="190" show-overflow-tooltip>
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
        <el-table-column label="Cookie" width="100">
          <template #default="{ row }">
            <el-tag :type="row.cookieConfigured ? 'success' : 'danger'" size="small">
              {{ row.cookieConfigured ? '已配置' : '未配置' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="Cookie 状态" width="110">
          <template #default="{ row }">
            <el-tag :type="sessionStatusType(row.sessionStatus)" size="small">{{ sessionStatusLabel(row.sessionStatus) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="启用" width="90">
          <template #default="{ row }">
            <el-switch v-permission="'xianyu:seller:cookie'" :model-value="row.enabled" @change="(v) => toggleAccountEnabled(row, v)" />
          </template>
        </el-table-column>
        <el-table-column label="定时同步" width="100">
          <template #default="{ row }">
            <el-switch v-permission="'xianyu:seller:cookie'" :model-value="row.syncEnabled" @change="(v) => toggleAccountSyncEnabled(row, v)" />
          </template>
        </el-table-column>
        <el-table-column label="最近同步" min-width="280">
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
        <el-table-column label="账号操作" width="410" fixed="right" align="center">
          <template #default="{ row }">
            <div class="account-actions">
              <el-button v-permission="'xianyu:seller:sync'" link :loading="isAccountChecking(row.id)" :disabled="!row.enabled" @click="handleCheckAccount(row)">检测 Cookie</el-button>
              <el-button v-permission="'xianyu:seller:sync'" type="success" link :loading="isAccountSyncing(row.id)" :disabled="!row.enabled" @click="handleSyncAccount(row)">同步</el-button>
              <el-button v-permission="'xianyu:seller:cookie'" type="primary" link @click="openAccountEdit(row)">修改绑定</el-button>
              <el-button v-permission="'xianyu:seller:cookie'" type="warning" link @click="openAccountCookie(row)">更新 Cookie</el-button>
              <el-button v-permission="'xianyu:seller:cookie'" type="primary" link @click="openBenefitProducts(row)">权益商品</el-button>
              <el-button v-permission="'xianyu:seller:cookie'" type="danger" link @click="handleDeleteAccount(row)">删除账号</el-button>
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
            <div class="overview-help">定时同步只负责拉取来源快照；转入租赁订单必须人工勾选并确认。</div>
          </div>
          <div class="overview-metric">
            <span class="overview-label">启用账号</span>
            <strong>{{ enabledAccountCount }} / {{ accounts.length }}</strong>
            <span class="overview-note">批量同步范围</span>
          </div>
          <div class="overview-metric">
            <span class="overview-label">Cookie 已配置</span>
            <strong>{{ cookieConfiguredAccountCount }} / {{ accounts.length }}</strong>
            <span class="overview-note">每个账号独立维护</span>
          </div>
          <div class="overview-metric">
            <span class="overview-label">自动同步账号</span>
            <strong>{{ scheduledAccountCount }} 个</strong>
            <span class="overview-note">每 10 分钟拉取一次</span>
          </div>
          <div class="overview-metric">
            <span class="overview-label">调度健康</span>
            <strong :class="schedulerSummary.delayed ? 'health-error' : ''">{{ schedulerSummary.label }}</strong>
            <span class="overview-note">{{ schedulerSummary.note }}</span>
          </div>
        </div>

        <div class="status-action" data-mobile-inline-actions>
          <el-tooltip content="实时查看符合租赁关键字且未关闭/取消的闲鱼订单，不写入本地订单列表" placement="top">
            <el-button v-permission="'xianyu:seller:orderList'" data-mobile-inline-action data-mobile-action-tone="neutral" @click="liveDialog = true">实时查看闲鱼订单</el-button>
          </el-tooltip>
        </div>
      </div>
    </el-card>

    <!-- 本地快照列表 -->
    <DataSurface class="seller-order-ledger" body-mode="inset" mobile-inset title="卖家订单台账" label="卖家订单台账">
      <el-form :model="queryForm" inline class="seller-filter-form">
        <FilterBar
          v-model:mobile-expanded="sellerFiltersExpanded"
          mobile-density="compact"
          :active-filter-count="sellerActiveFilterCount"
          :loading="loading"
          apply-label="查询"
          @apply="handleSearch"
          @reset="handleReset"
        >
          <template #primary>
            <el-form-item label="订单号">
              <el-input v-model="queryForm.orderId" placeholder="闲鱼订单号" clearable style="width:200px" @keyup.enter="handleSearch" />
            </el-form-item>
          </template>
          <template #advanced>
            <el-form-item data-filter-span="half" label="状态">
              <el-input v-model="queryForm.orderStatus" placeholder="如：已发货" clearable style="width:140px" @keyup.enter="handleSearch" />
            </el-form-item>
            <el-form-item data-filter-span="half" label="业务分类"><el-select v-model="queryForm.businessType" placeholder="租赁与权益" clearable @change="handleSearch"><el-option label="租赁订单" value="RENTAL" /><el-option label="随心换权益" value="BENEFIT" /></el-select></el-form-item>
            <el-form-item data-filter-span="half" label="所属账号">
              <el-select v-model="queryForm.accountId" placeholder="全部账号" clearable style="width:160px" @change="handleSearch">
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
          v-permission="'xianyu:seller:sync'"
          type="success"
          :disabled="!selectedRows.length || !!syncingRental"
          :loading="syncingRental === 'selected'"
          @click="handleSyncSelectedToRental"
        >
          预览选中订单（{{ selectedRows.length }}）
        </el-button>
        <span class="sync-rental-tip">仅勾选的订单会进入字段预览；确认后才创建待确认租赁订单。</span>
      </div>

      <TableSkeleton :loading="loading" :rows="8">
        <!-- ══════ 手机端：卡片式 ══════
             这张表 8 列、横向千余像素，手机上只能左右拖。
             勾选要保留：上面「同步选中到租赁订单」依赖它 -->
        <el-alert v-if="benefitStats" type="info" :closable="false" :title="`权益待关联 ${benefitStats.unboundCount} 笔 / ¥${Number(benefitStats.unboundAmount || 0).toFixed(2)}；待核验 ${benefitStats.pendingCount} 笔；历史转租赁冲突 ${benefitStats.conflictCount} 笔。未关联权益不计租赁收益。`" />
        <div v-if="isMobile" class="mobile-cards">
          <el-empty v-if="!orders.length" description="暂无卖家订单" />
          <div v-for="row in orders" :key="row.orderId" class="mo-card" data-seller-order-mobile-card data-mobile-record-card>
            <div class="mo-head">
              <el-checkbox
                :model-value="isChecked(row)"
                :disabled="!isSelectable(row)"
                @change="toggleCheck(row, $event)"
              />
              <el-tag :type="statusTag(row.orderStatus)" size="small">{{ row.orderStatus || '-' }}</el-tag>
              <span class="mo-order-no">{{ row.orderId }}</span>
              <el-tag v-if="row.businessType === 'BENEFIT'">权益</el-tag>
            </div>

            <div class="mo-section" data-mobile-card-facts>
              <div class="mo-line" data-mobile-card-field><span class="mo-k">买家</span><span class="mo-v">{{ row.buyerNick || '-' }}</span></div>
              <div class="mo-line" data-mobile-card-field><span class="mo-k">所属账号</span><span class="mo-v">{{ row.accountName || '-' }}</span></div>
              <div class="mo-line" data-mobile-card-field><span class="mo-k">租金</span><span class="mo-v strong">{{ rentalDisplay(row) }}</span></div>
              <div class="mo-line" data-mobile-card-field><span class="mo-k">运费</span><span class="mo-v">{{ shippingDisplay(row) }}</span></div>
              <div class="mo-line" data-mobile-card-field><span class="mo-k">实付</span><span class="mo-v">{{ money(row.amount) }}</span></div>
            </div>

            <div class="mo-section" data-mobile-card-facts>
              <div class="mo-line" data-mobile-card-field data-mobile-span="full">
                <span class="mo-k">租期</span>
                <span class="mo-v">
                  <template v-if="row.rentalStartDate && row.rentalEndDate">
                    {{ row.rentalStartDate }} ~ {{ row.rentalEndDate }}
                    <small v-if="row.rentalDays">（{{ row.rentalDays }}天）</small>
                  </template>
                  <span v-else class="muted">{{ row.businessType === 'BENEFIT' ? '权益商品不占用设备' : '租期未获取' }}</span>
                </span>
              </div>
              <div class="mo-line" data-mobile-card-field>
                <span class="mo-k">关联</span>
                <span class="mo-v">
                  <el-tag v-if="row.businessType === 'BENEFIT'" :type="row.benefitRentalOrderId ? 'success' : 'info'" size="small">{{ benefitRelation(row) }}</el-tag>
              <el-tag v-else-if="row.rentalOrderId" type="success" size="small">已关联</el-tag>
                  <span v-else class="muted">未关联</span>
                </span>
              </div>
            </div>

            <div v-if="row.businessType === 'BENEFIT'" class="mo-line">{{ benefitRelation(row) }} <el-button v-if="row.benefitRecordId" link @click="openBenefit(row)">核验记录</el-button></div>
            <div class="mo-actions" data-mobile-record-actions>
              <el-button
                size="small" type="primary" plain
                v-permission="'xianyu:seller:orderDetail'"
                @click="openDetail(row.orderId, row)"
              >详情</el-button>
            </div>
          </div>
        </div>

        <el-table
          v-else
          ref="orderTableRef"
          :data="orders"
          border
          stripe
          style="width:100%"
          @selection-change="handleSelectionChange"
        >
          <el-table-column type="selection" width="45" :selectable="isSelectable" />
          <el-table-column prop="orderId" label="闲鱼订单号" width="200" show-overflow-tooltip />
          <el-table-column prop="orderStatus" label="状态" width="110">
            <template #default="{ row }">
              <el-tag :type="statusTag(row.orderStatus)" size="small">{{ row.orderStatus || '-' }}</el-tag>
            </template>
          </el-table-column>
<!--          <el-table-column prop="title" label="商品标题" min-width="160" show-overflow-tooltip />-->
          <el-table-column prop="accountName" label="所属账号" min-width="110" show-overflow-tooltip />
          <el-table-column label="业务分类 / 权益关联" min-width="220"><template #default="{ row }"><template v-if="row.businessType === 'BENEFIT'"><el-tag>随心换权益</el-tag> {{ benefitRelation(row) }} <el-button v-if="row.benefitRecordId" link @click="openBenefit(row)">核验记录</el-button></template><span v-else>租赁</span></template></el-table-column>
          <el-table-column prop="buyerNick" label="买家" min-width="140" show-overflow-tooltip />
          <el-table-column label="租期" min-width="260">
            <template #default="{ row }">
              <span v-if="row.rentalStartDate && row.rentalEndDate">
                {{ formatRentalPeriod(row.rentalStartDate, row.rentalEndDate, row.rentalDays) }}
              </span>
              <span v-else class="muted">{{ row.businessType === 'BENEFIT' ? '权益商品不占用设备' : '租期未获取' }}</span>
            </template>
          </el-table-column>
          <el-table-column label="租金 / 运费" min-width="170">
            <template #default="{ row }">
              <div>{{ rentalDisplay(row) }}</div>
              <small class="muted">运费 {{ shippingDisplay(row) }} · 实付 {{ money(row.amount) }}</small>
              <small v-if="row.amountBreakdownStatus === 'UNRESOLVED'" class="amount-review">待核对</small>
            </template>
          </el-table-column>
<!--          <el-table-column prop="quantity" label="数量" width="70" />-->
          <el-table-column prop="rentalOrderId" label="关联租赁单" min-width="130">
            <template #default="{ row }">
              <el-tag v-if="row.businessType === 'BENEFIT'" :type="row.benefitRentalOrderId ? 'success' : 'info'" size="small">{{ benefitRelation(row) }}</el-tag>
              <el-tag v-else-if="row.rentalOrderId" type="success" size="small">已关联</el-tag>
              <span v-else class="muted">未关联</span>
            </template>
          </el-table-column>
<!--          <el-table-column label="最近同步" width="160">-->
<!--            <template #default="{ row }">{{ row.lastSyncTime || '-' }}</template>-->
<!--          </el-table-column>-->
          <el-table-column label="操作" width="90" fixed="right">
            <template #default="{ row }">
              <el-button v-permission="'xianyu:seller:orderDetail'" link type="primary" @click="openDetail(row.orderId, row)">详情</el-button>
            </template>
          </el-table-column>
        </el-table>

      </TableSkeleton>
    </DataSurface>
    <PaginationBar
      v-model:current-page="currentPage"
      :page-size="pageSize"
      :total="total"
      :page-sizes="[20, 50, 100]"
      desktop-layout="total, sizes, prev, pager, next"
      background
      @current-change="fetchList"
      @size-change="handleSizeChange"
    />

    <el-dialog class="workbench-sheet workbench-sheet--compact" v-model="benefitProductsOpen" title="配置随心换权益商品" width="min(540px, calc(100vw - 24px))">
      <p>账号：{{ benefitAccount?.name }}。填写独立商品 ID 或完整闲鱼商品链接，每行一个；只识别该账号下这些商品，金额不参与分类。</p>
      <el-input v-model="benefitProductsText" type="textarea" :rows="5" placeholder="每行一个商品 ID 或商品链接" />
      <p class="muted">保存后请同步该账号。历史误转租赁的权益单保留并标记冲突，不自动删除。</p>
      <template #footer><el-button :disabled="benefitSaving" @click="benefitProductsOpen=false">取消</el-button><el-button type="primary" :loading="benefitSaving" @click="saveBenefitProducts">保存商品配置</el-button></template>
    </el-dialog>
    <BenefitDetail v-model="benefitOpen" :id="benefitId" @changed="refreshBenefits" />
    <!-- 新增账号弹窗 -->
    <el-dialog class="workbench-sheet workbench-sheet--compact" v-model="accountCreateDialog" title="新增闲鱼账号" width="420px">
      <el-form label-width="80px">
        <el-form-item label="运营商户">
          <el-select v-model="newAccountMerchantId" placeholder="请选择运营商户" filterable style="width:100%">
            <el-option-group v-for="group in merchantOptionGroups" :key="group.platformId" :label="group.platformName">
              <el-option v-for="item in group.items" :key="item.platformMerchantId" :label="item.platformMerchantName" :value="String(item.platformMerchantId)" :disabled="item.occupied" />
            </el-option-group>
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="accountCreateDialog = false">取消</el-button>
        <el-button type="primary" :loading="creatingAccount" @click="handleCreateAccount">创建</el-button>
      </template>
    </el-dialog>

    <!-- 编辑账号弹窗 -->
    <el-dialog class="workbench-sheet workbench-sheet--compact" v-model="accountEditDialog" title="编辑闲鱼账号" width="420px">
      <el-form label-width="80px">
        <el-form-item label="运营商户">
          <el-select v-model="editAccountMerchantId" placeholder="请选择运营商户" filterable style="width:100%">
            <el-option-group v-for="group in merchantOptionGroups" :key="group.platformId" :label="group.platformName">
              <el-option v-for="item in group.items" :key="item.platformMerchantId" :label="item.platformMerchantName" :value="String(item.platformMerchantId)" :disabled="item.occupied" />
            </el-option-group>
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="accountEditDialog = false">取消</el-button>
        <el-button type="primary" :loading="savingAccountName" @click="handleSaveAccountName">保存</el-button>
      </template>
    </el-dialog>

    <!-- 账号 Cookie 更新弹窗 -->
    <el-dialog class="workbench-sheet workbench-sheet--wide" v-model="accountCookieDialog" :title="`更新 Cookie（${accountCookieTarget?.name || ''}）`" width="640px">
      <el-alert
        type="warning"
        :closable="false"
        title="请用该闲鱼账号登录 seller.goofish.com 后从浏览器 DevTools → Network → 请求头 Cookie 复制完整值，粘贴到下方"
        class="cookie-tip"
      />
      <el-input
        v-model="accountCookieText"
        type="textarea"
        :rows="6"
        placeholder="cna=...; cookie2=...; _m_h5_tk=..."
      />
      <template #footer>
        <el-button @click="accountCookieDialog = false">取消</el-button>
        <el-button type="primary" :loading="savingAccountCookie" @click="handleSaveAccountCookie">保存</el-button>
      </template>
    </el-dialog>

    <!-- 直连拉单弹窗（仅点击单笔同步时写入本地快照） -->
    <el-dialog class="workbench-sheet workbench-sheet--wide" v-model="liveDialog" title="实时查看闲鱼订单" width="min(900px, 96vw)" @closed="handleLiveClosed">
      <el-form :model="liveForm" inline>
        <el-form-item label="卖家账号" required>
          <el-select v-model="liveForm.accountId" placeholder="请选择启用账号" style="width:180px">
            <el-option v-for="a in accounts.filter(item => item.enabled)" :key="a.id" :label="a.name" :value="a.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="查询类型">
          <el-select v-model="liveForm.queryCode" style="width:140px">
            <el-option label="全部" value="ALL" />
            <el-option label="待发货" value="NOT_SHIP" />
          </el-select>
        </el-form-item>
        <el-form-item label="页码">
          <el-input-number v-model="liveForm.pageNumber" :min="1" />
        </el-form-item>
        <el-form-item label="每页">
          <el-input-number v-model="liveForm.rowsPerPage" :min="1" :max="100" />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" :loading="liveLoading" @click="fetchLive">查询</el-button>
        </el-form-item>
      </el-form>
      <p class="live-dialog-tip">查询仅查看闲鱼实时数据；点击单笔“同步”后才写入卖家订单台账，不会创建租赁订单。</p>
      <div v-if="liveSummary" class="live-summary">
        闲鱼原始共 <b>{{ liveSummary.totalCount }}</b> 单，本页命中 {{ liveSummary.pageSize }} 单，
        已过滤 {{ liveSummary.filteredCount }} 单，
        还有下一页：{{ liveSummary.nextPage ? '是' : '否' }}
      </div>
      <el-table v-if="liveItems.length" :data="liveItems" border stripe size="small" max-height="360">
        <el-table-column prop="orderId" label="订单号" width="185" show-overflow-tooltip />
        <el-table-column prop="orderStatus" label="状态" width="110" />
        <el-table-column prop="title" label="商品标题" min-width="220" show-overflow-tooltip />
        <el-table-column label="业务分类 / 权益关联" min-width="220"><template #default="{ row }"><template v-if="row.businessType === 'BENEFIT'"><el-tag>随心换权益</el-tag> {{ benefitRelation(row) }} <el-button v-if="row.benefitRecordId" link @click="openBenefit(row)">核验记录</el-button></template><span v-else>租赁</span></template></el-table-column>
          <el-table-column prop="buyerNick" label="买家" width="110" />
        <el-table-column label="租金 / 运费" width="155">
          <template #default="{ row }"><div>{{ rentalDisplay(row) }}</div><small class="muted">运费 {{ shippingDisplay(row) }} · 实付 {{ money(row.amount) }}</small></template>
        </el-table-column>
        <el-table-column label="操作" width="136">
          <template #default="{ row }">
            <el-button v-permission="'xianyu:seller:orderDetail'" link type="primary" @click="openDetail(row.orderId, row)">详情</el-button>
            <el-button v-permission="'xianyu:seller:sync'" link type="success" :loading="isLiveOrderSyncing(row)" @click="handleLiveOrderSync(row)">同步</el-button>
          </template>
        </el-table-column>
      </el-table>
      <el-empty v-else-if="liveQueried" description="该查询无订单" />
    </el-dialog>

    <!-- 订单详情抽屉 -->
    <el-drawer v-model="detailDrawer" title="卖家订单详情（直连闲鱼卖家中心）" size="min(520px, 92vw)" @closed="handleDetailClosed">
      <div v-if="detailLoading" class="drawer-loading">加载中...</div>
      <div v-else-if="detail">
        <el-descriptions :column="1" border size="small">
          <el-descriptions-item label="订单号">{{ detail.orderId || '-' }}</el-descriptions-item>
          <el-descriptions-item label="商品标题">{{ detail.goodsTitle || '-' }}</el-descriptions-item>
          <el-descriptions-item label="买家">{{ detail.buyerNick || '-' }}</el-descriptions-item>
          <el-descriptions-item label="收件人">
            {{ detail.receiverName || '-' }}
            <el-tag v-if="detail.receiverInfoMasked" type="warning" size="small" style="margin-left:6px">脱敏</el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="收件手机">{{ detail.receiverMobile || '-' }}</el-descriptions-item>
          <el-descriptions-item label="收货地址">{{ detail.receiverAddress || '-' }}</el-descriptions-item>
          <el-descriptions-item label="租期">{{ detail.rentalPeriod || '-' }}</el-descriptions-item>
          <el-descriptions-item label="实付总额">{{ money(detail.amount) }}</el-descriptions-item>
          <el-descriptions-item label="租金">{{ rentalDisplay(detail) }}</el-descriptions-item>
          <el-descriptions-item label="运费">{{ shippingDisplay(detail) }}</el-descriptions-item>
          <el-descriptions-item v-if="detail.amountBreakdownStatus === 'UNRESOLVED'" label="金额状态"><el-tag type="warning" size="small">待核对</el-tag> {{ detail.amountBreakdownMessage || '' }}</el-descriptions-item>
          <el-descriptions-item label="数量">{{ detail.quantity ?? '-' }}</el-descriptions-item>
          <el-descriptions-item label="状态">{{ detail.orderStatus || '-' }}</el-descriptions-item>
          <el-descriptions-item label="创建时间">{{ detail.createdAt || '-' }}</el-descriptions-item>
          <el-descriptions-item label="付款时间">{{ detail.paidAt || '-' }}</el-descriptions-item>
          <el-descriptions-item label="发货时间">{{ detail.consignAt || '-' }}</el-descriptions-item>
          <el-descriptions-item label="完成时间">{{ detail.completedAt || '-' }}</el-descriptions-item>
          <el-descriptions-item label="关联租赁单">
            <el-tag v-if="detail.rentalOrderId" type="success" size="small">已关联</el-tag>
            <span v-else class="muted">未关联</span>
          </el-descriptions-item>
        </el-descriptions>

        <el-collapse class="raw-collapse">
          <el-collapse-item title="原始响应（rawPayload）">
            <pre class="raw-json">{{ rawJson }}</pre>
          </el-collapse-item>
        </el-collapse>
      </div>
      <el-empty v-else description="未获取到详情" />
    </el-drawer>
    <SourceOrderImportDialog v-model="sourceImportVisible" :preview="sourceImportPreview" primary-source-type="SELLER" :loading="sourceImportLoading" @confirm="handleConfirmSourceImport" />
  </PageFrame>
</template>

<script setup>
import { configureBenefitProducts, benefitSummary } from '@/api/benefit'
import BenefitDetail from '@/components/benefit/BenefitDetail.vue'
import { ref, reactive, computed, onMounted, watch } from 'vue'
import { useBreakpoint } from '@/composables/useBreakpoint'
import { ElMessage, ElMessageBox } from 'element-plus'
import TableSkeleton from '@/components/TableSkeleton.vue'
import PageFrame from '@/components/ui/PageFrame.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import PaginationBar from '@/components/ui/PaginationBar.vue'
import FilterBar from '@/components/ui/FilterBar.vue'
import DataSurface from '@/components/ui/DataSurface.vue'
import SourceOrderImportDialog from '@/components/SourceOrderImportDialog.vue'
import { previewSourceOrderImport, confirmSourceOrderImport } from '@/api/sourceOrderImport'
import {
  getSellerOrders,
  getSoldOrderList,
  getSoldOrderDetail,
  syncSoldOrder
} from '@/api/xianyuSeller'
import {
  listSellerAccounts,
  createSellerAccount,
  updateSellerAccount,
  updateSellerAccountCookie,
  deleteSellerAccount,
  syncEnabledSellerAccounts,
  syncSellerAccount,
  checkSellerAccountSession,
  listSellerMerchantOptions,
  listSellerSyncHealth
} from '@/api/xianyuSellerAccount'

// 闲鱼账号管理（多账号同步）
const benefitProductsOpen=ref(false),benefitProductsText=ref(''),benefitAccount=ref(null),benefitSaving=ref(false),benefitOpen=ref(false),benefitId=ref(null),benefitStats=ref(null)
const openBenefitProducts=row=>{benefitAccount.value=row;benefitProductsText.value=(row.benefitItemIds||[]).join('\n');benefitProductsOpen.value=true}
const saveBenefitProducts=async()=>{if(benefitSaving.value)return;benefitSaving.value=true;try{await configureBenefitProducts(benefitAccount.value.id,benefitProductsText.value.split(/\r?\n/).map(v=>v.trim()).filter(Boolean));benefitProductsOpen.value=false;ElMessage.success('权益商品已保存，请同步该账号');await fetchAccounts();await fetchList()}catch{}finally{benefitSaving.value=false}}
const refreshBenefits=async()=>{await fetchList();try{benefitStats.value=(await benefitSummary()).data}catch{benefitStats.value=null}}
const openBenefit=row=>{benefitId.value=row.benefitRecordId;benefitOpen.value=true}
onMounted(async()=>{try{benefitStats.value=(await benefitSummary()).data}catch{}})
const accounts = ref([])
const schedulerHealth = ref({})
const accountLoading = ref(false)
const accountCreateDialog = ref(false)
const newAccountMerchantId = ref('')
const creatingAccount = ref(false)
const accountEditDialog = ref(false)
const accountEditTarget = ref(null)
const editAccountMerchantId = ref('')
const savingAccountName = ref(false)
const merchantOptions = ref([])
const accountCookieDialog = ref(false)
const accountCookieTarget = ref(null)
const accountCookieText = ref('')
const savingAccountCookie = ref(false)
const syncingEnabledAccounts = ref(false)
const syncingAccountIds = ref(new Set())
const checkingAccountIds = ref(new Set())
const failedShopAvatarUrls = ref(new Set())
let accountRequestSeq = 0
const enabledAccountCount = computed(() => accounts.value.filter(account => account.enabled).length)
const cookieConfiguredAccountCount = computed(() => accounts.value.filter(account => account.cookieConfigured).length)
const scheduledAccountCount = computed(() => accounts.value.filter(account => account.enabled && account.syncEnabled).length)
const healthFor = id => schedulerHealth.value[String(id)]
const healthText = id => { const health = healthFor(id); if (!health) return '自动同步状态读取中'; if (!health.globalEnabled) return '自动同步总开关已关闭'; if (!health.accountEnabled || !health.accountSyncEnabled) return '该账号未加入自动同步'; if (health.delayed) return `自动同步延迟：${health.errorSummary || '超过两倍周期未成功'}`; return `自动同步每 ${health.cadenceMinutes} 分钟；下次 ${formatSyncTime(health.nextExpectedTime) || '待首轮执行'}` }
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

const formatSyncMessage = (message) => {
  const text = String(message || '')
  const values = Object.fromEntries(
    Array.from(text.matchAll(/(upserted|updated|skipped|filtered)=(\d+)/g), match => [match[1], match[2]])
  )
  if (Object.keys(values).length) {
    return `新增 ${values.upserted || 0}，更新 ${values.updated || 0}，跳过 ${values.skipped || 0}，过滤 ${values.filtered || 0}`
  }
  return text
}

const sessionStatusLabel = status => ({ VALID: '正常', EXPIRED: '已过期', ERROR: '检测异常', UNKNOWN: '待检测' }[status] || '待检测')
const sessionStatusType = status => ({ VALID: 'success', EXPIRED: 'danger', ERROR: 'warning', UNKNOWN: 'info' }[status] || 'info')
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
const isAccountSyncing = id => syncingAccountIds.value.has(id)
const isAccountChecking = id => checkingAccountIds.value.has(id)
const refreshSellerAlertBadge = () => window.dispatchEvent(new Event('seller-account-alert-refresh'))

const fetchAccounts = async () => {
  const requestSeq = ++accountRequestSeq
  accountLoading.value = true
  try {
    const [res, healthRes] = await Promise.all([listSellerAccounts(), listSellerSyncHealth()])
    if (requestSeq !== accountRequestSeq) return
    accounts.value = Array.isArray(res.data) ? res.data : []
    schedulerHealth.value = Object.fromEntries((healthRes.data || []).filter(item => item.accountId != null).map(item => [String(item.accountId), item]))
  } catch {
    if (requestSeq !== accountRequestSeq) return
    accounts.value = []
  } finally {
    if (requestSeq === accountRequestSeq) accountLoading.value = false
  }
}

const loadMerchantOptions = async (accountId) => {
  const res = await listSellerMerchantOptions(accountId)
  merchantOptions.value = Array.isArray(res.data) ? res.data : []
}

const openAccountCreate = async () => {
  newAccountMerchantId.value = ''
  await loadMerchantOptions()
  accountCreateDialog.value = true
}

const handleCreateAccount = async () => {
  if (!newAccountMerchantId.value) {
    ElMessage.warning('请选择运营商户')
    return
  }
  creatingAccount.value = true
  try {
    await createSellerAccount({ platformMerchantId: newAccountMerchantId.value, enabled: true, syncEnabled: false, autoSyncRentalEnabled: false })
    ElMessage.success('账号已创建，请点击"更新Cookie"完成配置')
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
  editAccountMerchantId.value = row.platformMerchantId != null ? String(row.platformMerchantId) : ''
  await loadMerchantOptions(row.id)
  accountEditDialog.value = true
}

const handleSaveAccountName = async () => {
  if (!editAccountMerchantId.value) {
    ElMessage.warning('请选择运营商户')
    return
  }
  savingAccountName.value = true
  try {
    await updateSellerAccount(accountEditTarget.value.id, { platformMerchantId: editAccountMerchantId.value })
    ElMessage.success('运营商户绑定已更新')
    accountEditDialog.value = false
    await fetchAccounts()
    fetchList()
  } catch {
    // 拦截器已提示
  } finally {
    savingAccountName.value = false
  }
}

const toggleAccountEnabled = async (row, value) => {
  try {
    await updateSellerAccount(row.id, { platformMerchantId: row.platformMerchantId, enabled: value })
    row.enabled = value
    reconcileLiveAccountSelection()
    refreshSellerAlertBadge()
    ElMessage.success(value ? '已启用' : '已停用')
  } catch {
    // 拦截器已提示
  }
}

const toggleAccountSyncEnabled = async (row, value) => {
  try {
    await updateSellerAccount(row.id, { platformMerchantId: row.platformMerchantId, syncEnabled: value })
    row.syncEnabled = value
    ElMessage.success(value ? '已加入定时同步' : '已移出定时同步')
  } catch {
    // 拦截器已提示
  }
}

const openAccountCookie = (row) => {
  accountCookieTarget.value = row
  accountCookieText.value = ''
  accountCookieDialog.value = true
}

const handleSaveAccountCookie = async () => {
  const cookie = accountCookieText.value.trim()
  if (!cookie) {
    ElMessage.warning('Cookie 不能为空')
    return
  }
  savingAccountCookie.value = true
  try {
    await updateSellerAccountCookie(accountCookieTarget.value.id, cookie)
    ElMessage.success('Cookie 已更新')
    accountCookieDialog.value = false
    accountCookieText.value = ''
    fetchAccounts()
    refreshSellerAlertBadge()
  } catch {
    // 拦截器已提示
  } finally {
    savingAccountCookie.value = false
  }
}

const handleSyncEnabledAccounts = async () => {
  syncingEnabledAccounts.value = true
  try {
    const res = await syncEnabledSellerAccounts()
    const r = res.data || {}
    if ((r.total ?? 0) === 0) {
      ElMessage.warning('没有已启用的账号')
    } else if ((r.failed ?? 0) > 0) {
      ElMessage.warning(
        `批量同步完成：成功 ${r.success ?? 0}/${r.total ?? 0} 个账号，失败 ${r.failed ?? 0} 个；新增 ${r.upserted ?? 0}，更新 ${r.updated ?? 0}`
      )
    } else {
      ElMessage.success(
        `批量同步完成：${r.success ?? 0} 个启用账号全部成功；新增 ${r.upserted ?? 0}，更新 ${r.updated ?? 0}，跳过 ${r.skipped ?? 0}`
      )
    }
    await fetchAccounts()
    fetchList()
    refreshSellerAlertBadge()
  } catch {
    // 拦截器已提示
  } finally {
    syncingEnabledAccounts.value = false
  }
}

const handleSyncAccount = async (row) => {
  if (!row?.id || isAccountSyncing(row.id)) return
  syncingAccountIds.value = new Set([...syncingAccountIds.value, row.id])
  try {
    const res = await syncSellerAccount(row.id)
    const result = res.data || {}
    if (result.success) {
      ElMessage.success(`账号同步完成：新增 ${result.upserted ?? 0}，更新 ${result.updated ?? 0}，本地补关联 ${result.linked ?? 0}`)
    } else {
      ElMessage.warning(result.message || `账号同步完成但存在异常；本地补关联 ${result.linked ?? 0}`)
    }
    await fetchAccounts()
    await fetchList()
    refreshSellerAlertBadge()
  } catch {
    // 拦截器已提示
  } finally {
    const next = new Set(syncingAccountIds.value)
    next.delete(row.id)
    syncingAccountIds.value = next
  }
}

const handleCheckAccount = async (row) => {
  if (!row?.id || isAccountChecking(row.id)) return
  checkingAccountIds.value = new Set([...checkingAccountIds.value, row.id])
  try {
    const res = await checkSellerAccountSession(row.id)
    const result = res.data || {}
    if (result.sessionStatus === 'VALID') {
      ElMessage.success(`Cookie 有效${result.displayName ? `：${result.displayName}` : ''}`)
    } else if (result.sessionStatus === 'EXPIRED') {
      ElMessage.error('Cookie 已失效，请更新 Cookie')
    } else {
      ElMessage.warning(result.message || 'Cookie 检测异常，请稍后重试')
    }
    await fetchAccounts()
    refreshSellerAlertBadge()
  } finally {
    const next = new Set(checkingAccountIds.value)
    next.delete(row.id)
    checkingAccountIds.value = next
  }
}

const handleDeleteAccount = async (row) => {
  try {
    await ElMessageBox.confirm(`确定删除账号「${row.name}」吗？删除后该账号将不再参与同步（历史订单快照仍会保留）。`, '删除账号', {
      type: 'warning', confirmButtonText: '删除', cancelButtonText: '取消'
    })
  } catch {
    return
  }
  try {
    await deleteSellerAccount(row.id)
    accounts.value = accounts.value.filter(account => account.id !== row.id)
    reconcileLiveAccountSelection()
    ElMessage.success('已删除')
    fetchAccounts()
  } catch {
    // 拦截器已提示
  }
}

// 本地快照列表
const loading = ref(false)
const orders = ref([])
const total = ref(0)
const currentPage = ref(1)
const pageSize = ref(20)
const queryForm = reactive({ orderId: '', orderStatus: '', accountId: undefined, linkStatus: undefined, businessType: undefined })

// 同步到租赁订单
const { isMobile } = useBreakpoint()
const sellerFiltersExpanded = ref(false)
const sellerActiveFilterCount = computed(() => [queryForm.orderStatus, queryForm.accountId, queryForm.linkStatus, queryForm.businessType].filter(value => value !== '' && value != null).length)

const orderTableRef = ref(null)
const selectedRows = ref([])
const syncingRental = ref('') // '' | 'selected' | 'all'
let listRequestSeq = 0
let rentalSyncSeq = 0

const benefitRelation = row => row.rentalOrderId ? '历史误转租赁，需人工核对' : row.benefitReviewStatus === 'PENDING' ? '待核验' : row.benefitRentalOrderId ? '已关联权益' : '待关联'
const isSelectable = (row) => row.businessType !== 'BENEFIT' && !row.rentalOrderId

const handleSelectionChange = (rows) => {
  selectedRows.value = rows
}

// ── 手机卡片的勾选 ──
// 直接读写同一个 selectedRows，「同步选中到租赁订单」不用管自己在哪个视图下。
// 表格那边由 el-table 自己维护选中态，两种视图不会同时存在，不存在同步问题
const isChecked = (row) =>
  selectedRows.value.some(item => item.orderId === row.orderId)

const toggleCheck = (row, checked) => {
  if (checked) {
    if (!isChecked(row)) selectedRows.value = [...selectedRows.value, row]
  } else {
    selectedRows.value = selectedRows.value.filter(item => item.orderId !== row.orderId)
  }
}

// 直连拉单
const liveDialog = ref(false)
const liveLoading = ref(false)
const liveQueried = ref(false)
const liveItems = ref([])
const liveSummary = ref(null)
const liveForm = reactive({ accountId: undefined, queryCode: 'ALL', pageNumber: 1, rowsPerPage: 20 })
const liveSyncingKeys = ref(new Set())
let liveRequestSeq = 0

// 详情
const detailDrawer = ref(false)
const detailLoading = ref(false)
const detail = ref(null)
let detailRequestSeq = 0

const rawJson = computed(() => {
  if (!detail.value || !detail.value.rawPayload) return ''
  try {
    return JSON.stringify(detail.value.rawPayload, null, 2)
  } catch {
    return String(detail.value.rawPayload)
  }
})

const clearSelectedOrders = () => {
  orderTableRef.value?.clearSelection()
  selectedRows.value = []
}

watch(isMobile, () => {
  clearSelectedOrders()
})

const fetchList = async () => {
  const requestSeq = ++listRequestSeq
  const params = {
    current: currentPage.value,
    size: pageSize.value,
    orderId: queryForm.orderId || undefined,
    orderStatus: queryForm.orderStatus || undefined,
    accountId: queryForm.accountId || undefined,
    linkStatus: queryForm.linkStatus || undefined,
    businessType: queryForm.businessType || undefined
  }
  clearSelectedOrders()
  loading.value = true
  try {
    const res = await getSellerOrders(params)
    if (requestSeq !== listRequestSeq) return
    const page = res.data || {}
    orders.value = Array.isArray(page.records) ? page.records : []
    total.value = Number(page.total) || 0
  } catch {
    if (requestSeq !== listRequestSeq) return
    orders.value = []
    total.value = 0
  } finally {
    if (requestSeq === listRequestSeq) loading.value = false
  }
}

const handleSearch = () => {
  currentPage.value = 1
  fetchList()
}

const handleReset = () => {
  queryForm.orderId = ''
  queryForm.orderStatus = ''
  queryForm.accountId = undefined
  queryForm.linkStatus = undefined
  queryForm.businessType = undefined
  handleSearch()
}

const handleSizeChange = (size) => {
  pageSize.value = size
  currentPage.value = 1
  fetchList()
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
  const requestSeq = ++rentalSyncSeq
  syncingRental.value = 'selected'
  try {
    const items = selectedRows.value.map(row => ({ sourceType: 'SELLER', snapshotId: String(row.id) }))
    const res = await previewSourceOrderImport({ items })
    if (requestSeq !== rentalSyncSeq) return
    sourceImportPreview.value = res.data || {}
    sourceImportVisible.value = true
  } catch {
    // 拦截器已提示
  } finally {
    if (requestSeq === rentalSyncSeq) syncingRental.value = ''
  }
}

const handleConfirmSourceImport = async (items) => {
  sourceImportLoading.value = true
  try {
    const key = `source-import-${Date.now()}-${Math.random().toString(36).slice(2)}`
    const res = await confirmSourceOrderImport({ idempotencyKey: key, items })
    reportSourceImportResult(res.data || {})
    sourceImportVisible.value = false
    clearSelectedOrders()
    fetchList()
  } catch {
    // 拦截器已提示
  } finally {
    sourceImportLoading.value = false
  }
}

const fetchLive = async () => {
  const liveAccount = accounts.value.find(account => account.id === liveForm.accountId && account.enabled)
  if (!liveAccount) {
    liveForm.accountId = undefined
    ElMessage.warning('请先选择闲鱼卖家账号')
    return
  }
  const requestSeq = ++liveRequestSeq
  const params = {
    pageNumber: liveForm.pageNumber,
    queryCode: liveForm.queryCode,
    rowsPerPage: liveForm.rowsPerPage,
    accountId: liveForm.accountId
  }
  liveLoading.value = true
  liveQueried.value = true
  liveItems.value = []
  liveSummary.value = null
  try {
    const res = await getSoldOrderList(params)
    if (requestSeq !== liveRequestSeq || !liveDialog.value) return
    const data = res.data || {}
    const module = data.module || {}
    const items = module.items || []
    liveItems.value = items.map(it => {
      const amounts = priceBreakdown(it.priceVO)
      return {
      accountId: params.accountId,
      orderId: it.commonData?.orderId,
      orderStatus: it.commonData?.orderStatus,
      title: it.itemVO?.title,
      buyerNick: it.buyerInfoVO?.userNick,
      amount: amounts.amount,
      rentalAmount: amounts.rentalAmount,
      shippingFee: amounts.shippingFee,
      amountBreakdownStatus: amounts.amountBreakdownStatus,
      amountBreakdownMessage: amounts.amountBreakdownMessage,
      receiverName: it.buyerInfoVO?.name,
      receiverMobile: it.buyerInfoVO?.phone,
      receiverAddress: it.buyerInfoVO?.address,
      receiverInfoMasked: String(it.buyerInfoVO?.isPrivacy).toLowerCase() === 'true'
      }
    })
    liveSummary.value = {
      totalCount: module.totalCount ?? 0,
      pageSize: module.matchedCount ?? items.length,
      filteredCount: module.filteredCount ?? 0,
      nextPage: !!module.nextPage && module.nextPage !== 'false'
    }
  } catch {
    // 拦截器已提示
  } finally {
    if (requestSeq === liveRequestSeq) liveLoading.value = false
  }
}

const liveOrderSyncKey = row => `${row?.accountId || ''}:${row?.orderId || ''}`
const isLiveOrderSyncing = row => liveSyncingKeys.value.has(liveOrderSyncKey(row))

const handleLiveOrderSync = async (row) => {
  const accountId = row?.accountId || liveForm.accountId
  const orderId = String(row?.orderId || '').trim()
  if (!accountId || !orderId) {
    ElMessage.warning('缺少卖家账号或闲鱼订单号')
    return
  }
  const key = `${accountId}:${orderId}`
  if (liveSyncingKeys.value.has(key)) return
  liveSyncingKeys.value = new Set([...liveSyncingKeys.value, key])
  try {
    const res = await syncSoldOrder(accountId, orderId)
    const result = res.data || {}
    const labels = { CREATED: '已同步至卖家订单台账', UPDATED: '卖家订单台账已更新', UNCHANGED: '卖家订单台账已是最新' }
    const message = labels[result.outcome] || '订单同步完成'
    if (result.degraded) ElMessage.warning(result.message || `${message}，租期详情待补齐`)
    else ElMessage.success(message)
    // 保持实时弹窗查询条件与页码，只刷新本地台账，供后续人工预览确认。
    fetchList()
  } catch {
    // 拦截器已提示
  } finally {
    const next = new Set(liveSyncingKeys.value)
    next.delete(key)
    liveSyncingKeys.value = next
  }
}

const handleLiveClosed = () => {
  liveRequestSeq++
  liveLoading.value = false
  liveQueried.value = false
  liveItems.value = []
  liveSummary.value = null
  liveSyncingKeys.value = new Set()
}

const reconcileLiveAccountSelection = () => {
  if (!liveForm.accountId) return
  const stillAvailable = accounts.value.some(account => account.id === liveForm.accountId && account.enabled)
  if (stillAvailable) return
  liveRequestSeq++
  liveLoading.value = false
  liveItems.value = []
  liveSummary.value = null
  liveForm.accountId = undefined
}

watch(accounts, reconcileLiveAccountSelection, { deep: true })

const firstAmount = (priceVO) => priceVO?.totalPrice || priceVO?.confirmFee || priceVO?.auctionPrice || null
const money = value => {
  const amount = Number(value)
  return value == null || value === '' || !Number.isFinite(amount) ? '-' : `¥${amount.toFixed(2)}`
}
const priceBreakdown = priceVO => {
  const amount = firstAmount(priceVO)
  const paid = Number(amount)
  const shipping = Number(priceVO?.postFee)
  if (amount != null && priceVO?.postFee != null && priceVO.postFee !== ''
      && Number.isFinite(paid) && Number.isFinite(shipping) && shipping >= 0 && shipping <= paid) {
    return { amount, rentalAmount: (paid - shipping).toFixed(2), shippingFee: shipping.toFixed(2), amountBreakdownStatus: 'VERIFIED', amountBreakdownMessage: '闲鱼列表 postFee' }
  }
  return { amount, rentalAmount: null, shippingFee: null, amountBreakdownStatus: 'UNRESOLVED', amountBreakdownMessage: amount == null ? '闲鱼未返回实付总额' : '闲鱼未返回可验证运费' }
}
const rentalDisplay = row => row?.rentalAmount != null ? money(row.rentalAmount) : row?.amountBreakdownStatus === 'UNRESOLVED' ? '待核对' : '历史未拆分'
const shippingDisplay = row => row?.shippingFee != null ? money(row.shippingFee) : row?.amountBreakdownStatus === 'UNRESOLVED' ? '待核对' : '-'

const formatRentalPeriod = (startDate, endDate, days) => {
  const range = `${startDate} 至 ${endDate}`
  return days ? `${range}（${days}天）` : range
}

const rentalPeriodFromDetail = (data) => {
  const bills = data?.module?.orderInfoVO?.priceInfo?.billList || []
  return bills.find(item => /租期\s*\d+\s*天/.test(item?.title || ''))?.title || ''
}

// 把已有的行数据（本地已同步快照，或"直连拉单"列表行）映射成详情抽屉的字段结构，
// 作为详情接口返回不全时的兜底展示，避免"状态/完成时间/租期"空白。
const mapRowToDetail = (row) => {
  if (!row) return null
  return {
    orderId: row.orderId,
    goodsTitle: row.title,
    buyerNick: row.buyerNick,
    orderStatus: row.orderStatus,
    rentalPeriod: row.rentalStartDate && row.rentalEndDate
      ? formatRentalPeriod(row.rentalStartDate, row.rentalEndDate, row.rentalDays)
      : '',
    amount: row.amount,
    rentalAmount: row.rentalAmount,
    shippingFee: row.shippingFee,
    amountBreakdownStatus: row.amountBreakdownStatus,
    amountBreakdownMessage: row.amountBreakdownMessage,
    quantity: row.quantity,
    createdAt: row.orderCreateTime,
    paidAt: row.orderPaidTime,
    consignAt: row.orderConsignTime,
    completedAt: row.orderFinishTime,
    rentalOrderId: row.rentalOrderId,
    receiverName: row.receiverName,
    receiverMobile: row.receiverMobile,
    receiverAddress: row.receiverAddress,
    receiverInfoMasked: row.receiverInfoMasked,
    rawPayload: null
  }
}

const openDetail = async (orderId, localRow = null) => {
  if (!orderId) return
  const requestSeq = ++detailRequestSeq
  detailDrawer.value = true
  detailLoading.value = true
  // 先用本地已有数据兜底展示，详情接口返回后再用更新鲜的字段覆盖
  detail.value = mapRowToDetail(localRow)
  try {
    const accountId = localRow?.accountId || liveForm.accountId
    if (!accountId) throw new Error('缺少闲鱼卖家账号，请先选择账号')
    const res = await getSoldOrderDetail(orderId, accountId)
    const data = res.data || {}
    const module = data.module || {}
    const common = module.merchantCommonData || {}
    const fallback = detail.value || {}
    if (requestSeq !== detailRequestSeq || !detailDrawer.value) return
    const directAmounts = priceBreakdown(module.merchantPriceVO)
    // 后端已对详情账单中的明确运费项完成校验；优先使用该统一口径，避免前端自行猜测。
    const hasServerBreakdown = Boolean(data.amountBreakdownStatus)
    const preferDirectBreakdown = !hasServerBreakdown && (directAmounts.amountBreakdownStatus === 'VERIFIED' || !fallback.amountBreakdownStatus)
    const resolvedAmounts = hasServerBreakdown
      ? {
          amount: data.paidAmount ?? directAmounts.amount ?? fallback.amount,
          rentalAmount: data.rentalAmount,
          shippingFee: data.shippingFee,
          amountBreakdownStatus: data.amountBreakdownStatus,
          amountBreakdownMessage: data.amountBreakdownMessage
        }
      : (preferDirectBreakdown ? directAmounts : fallback)
    detail.value = {
      orderId,
      goodsTitle: module.merchantItemVO?.title || fallback.goodsTitle,
      buyerNick: module.merchantBuyerVO?.userNick || fallback.buyerNick,
      orderStatus: common.orderStatus || fallback.orderStatus,
      rentalPeriod: rentalPeriodFromDetail(data) || fallback.rentalPeriod,
      amount: resolvedAmounts.amount ?? fallback.amount,
      rentalAmount: resolvedAmounts.rentalAmount,
      shippingFee: resolvedAmounts.shippingFee,
      amountBreakdownStatus: resolvedAmounts.amountBreakdownStatus,
      amountBreakdownMessage: resolvedAmounts.amountBreakdownMessage,
      quantity: module.merchantPriceVO?.buyNum ?? fallback.quantity,
      createdAt: common.createTime || fallback.createdAt,
      paidAt: common.paySuccessTime || fallback.paidAt,
      consignAt: common.consignTime || fallback.consignAt,
      completedAt: common.finishTime || fallback.completedAt,
      rentalOrderId: fallback.rentalOrderId,
      // 闲鱼卖家中心"详情"接口不返回收货信息，仅列表接口有，这里始终用列表同步时落库的值兜底
      receiverName: fallback.receiverName,
      receiverMobile: fallback.receiverMobile,
      receiverAddress: fallback.receiverAddress,
      receiverInfoMasked: fallback.receiverInfoMasked,
      rawPayload: data.raw || module
    }
  } catch {
    // 拦截器已提示；保留兜底数据展示，不清空
  } finally {
    if (requestSeq === detailRequestSeq) detailLoading.value = false
  }
}

const handleDetailClosed = () => {
  detailRequestSeq++
  detailLoading.value = false
  detail.value = null
}

const statusTag = (s) => {
  if (!s) return 'info'
  if (s.includes('已完成') || s.includes('已付款')) return 'success'
  if (s.includes('已发货')) return 'primary'
  if (s.includes('待发货')) return 'warning'
  return 'info'
}

onMounted(() => {
  fetchList()
  fetchAccounts()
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
.seller-account-mobile-list { display: grid; gap: 12px; }
.seller-account-mobile-card { padding: 14px; border: 1px solid var(--workbench-divider); border-radius: var(--workbench-inner-radius); background-color: var(--workbench-surface); background-image: none; box-shadow: 0 6px 16px color-mix(in srgb, var(--workbench-text) 5%, transparent); }
.seller-account-mobile-card header { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.seller-account-mobile-card dl { margin: 10px 0 0; }
.seller-account-mobile-card dl > div { display: grid; grid-template-columns: 116px minmax(0, 1fr); align-items: center; gap: 10px; padding: 9px 0; border-top: 1px solid color-mix(in srgb, var(--workbench-divider) 62%, transparent); }
.seller-account-mobile-card dt { color: var(--workbench-text-muted); font-size: 11px; }
.seller-account-mobile-card dd { min-width: 0; margin: 0; color: var(--workbench-text); font-size: 12px; overflow-wrap: anywhere; }
.seller-account-mobile-card__actions { margin-top: 12px; }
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
.sync-overview { display: flex; align-items: center; gap: 36px; min-width: 0; }
.overview-intro { max-width: 280px; }
.overview-title { color: var(--text-1); font-size: 15px; font-weight: 600; }
.overview-help { margin-top: 4px; color: var(--text-2); font-size: 12px; line-height: 1.5; }
.overview-metric { display: flex; flex-direction: column; min-width: 110px; }
.overview-label { color: var(--text-2); font-size: 12px; }
.overview-metric strong { margin-top: 3px; color: var(--text-1); font-size: 16px; line-height: 1.3; }
.overview-note { margin-top: 2px; color: var(--text-2); font-size: 12px; }
.status-action { flex: 0 0 auto; }
.seller-order-ledger :deep(.workbench-data-surface__header::after) { display: none; }
.seller-filter-form { margin: 0 0 12px; }
.sync-rental-bar { display: flex; align-items: center; gap: 12px; margin-bottom: 12px; flex-wrap: wrap; }
.sync-rental-tip { color: var(--text-2); font-size: 12px; }
.muted { color: var(--text-3); }
.cookie-tip { margin-bottom: 12px; }
.live-summary { margin-bottom: 12px; color: var(--text-2); }
.live-dialog-tip { margin: -2px 0 12px; color: var(--text-2); font-size: 12px; line-height: 1.5; }
.drawer-loading { padding: 40px; text-align: center; color: var(--text-2); }
.raw-collapse { margin-top: 16px; }
.raw-json {
  max-height: 360px;
  overflow: auto;
  font-size: 12px;
  color: var(--text-1);
  background: var(--bg-hover);
  border: 1px solid var(--border);
  padding: 10px;
  border-radius: 4px;
}

@media (max-width: 720px) {
  .account-header { align-items: flex-start; flex-direction: column; gap: 12px; }
  .account-header-actions { width: 100%; flex-wrap: wrap; }
  .account-header-actions .el-button { flex: 1; }
  .sync-rental-bar .el-button { flex: 1 1 160px; margin-left: 0; }
  .sync-rental-tip { flex-basis: 100%; }
}

@media (max-width: 1100px) {
  .status-row { align-items: flex-start; flex-direction: column; }
  .sync-overview { width: 100%; flex-wrap: wrap; gap: 20px 32px; }
  .overview-intro { flex: 1 0 100%; max-width: none; }
  .status-action { align-self: flex-end; }
}

/* ══════ 手机端卡片 ══════ */
.mobile-cards {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.mo-card {
  border: 1px solid var(--workbench-divider);
  border-radius: var(--workbench-inner-radius);
  padding: 14px;
  background-color: var(--workbench-surface);
  background-image: none;
  box-shadow: 0 6px 16px color-mix(in srgb, var(--workbench-text) 5%, transparent);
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
  /* 闲鱼订单号很长，允许断行，别把卡片撑出屏幕 */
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
  flex: 0 0 60px;
  color: var(--text-3);
}
.mo-v {
  flex: 1;
  min-width: 0;
  color: var(--text-1);
  word-break: break-all;
}
.mo-v.strong { font-weight: 600; }
.mo-actions {
  margin-top: 12px;
  padding-top: 10px;
  border-top: 1px solid var(--border);
  display: flex;
  gap: 8px;
}
.mo-actions :deep(.el-button) { flex: 1; margin: 0; min-height: 44px; }
</style>

<style scoped>
.amount-review{display:inline-block;margin-left:6px;color:var(--el-color-warning)}
</style>
