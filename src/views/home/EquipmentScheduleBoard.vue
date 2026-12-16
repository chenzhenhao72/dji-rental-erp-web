<template>
  <PageFrame class="core-operation-page schedule-board">
    <PageHeader title="排机看板" description="档期排机、近期待租定价，以及自激活日起的历史占用与闲置表现。">
      <template #actions>
        <ActionGroup>
          <el-badge :value="schedule.summary?.optimizationCount || 0" :hidden="!(schedule.summary?.optimizationCount > 0)">
            <el-button type="warning" plain @click="optimizationVisible = true">排机优化</el-button>
          </el-badge>
          <el-button class="guide-btn" plain type="primary" @click="guideVisible = true">怎么用</el-button>
          <el-button @click="refresh" :loading="loading">
            <el-icon><Refresh /></el-icon>刷新
          </el-button>
        </ActionGroup>
      </template>
    </PageHeader>

    <DataSurface class="schedule-route-surface" body-mode="inset" mobile-inset label="设备排期与经营分析">

    <el-tabs v-model="activeTab" class="board-tabs" @tab-change="onTabChange">
      <el-tab-pane label="档期总览" name="schedule" />
      <el-tab-pane label="空置与定价" name="vacancy" />
      <el-tab-pane label="历史表现" name="history" />
    </el-tabs>

    <FilterBar
      class="toolbar"
      :class="{ 'is-schedule-filter': activeTab === 'schedule' }"
      mobile-density="compact"
      :show-apply="false"
      :show-reset="false"
      data-filter-variant="workflow"
    >
      <el-select v-model="categoryId" placeholder="全部机型" clearable filterable class="tool-select" @change="refresh">
        <el-option v-for="c in categories" :key="c.id" :label="c.name" :value="c.id" />
      </el-select>
      <template v-if="activeTab === 'schedule'">
        <el-radio-group v-model="horizon" size="default" @change="onHorizonChange">
          <el-radio-button :value="14">14 天</el-radio-button>
          <el-radio-button :value="30">30 天</el-radio-button>
        </el-radio-group>
        <el-select v-model="scheduleSort" class="tool-sort" aria-label="设备排序">
          <el-option label="租出天数优先" value="rental" />
          <el-option label="最近发货优先" value="dispatch" />
          <el-option label="设备编号顺序" value="equipment" />
        </el-select>
        <el-checkbox v-model="onlyOptimizations" class="optimization-only">仅看待优化</el-checkbox>
        <el-input
          v-model="keyword"
          placeholder="SN / 名称"
          clearable
          class="tool-search"
          @keyup.enter="loadSchedule"
          @clear="loadSchedule"
        />
        <el-button type="primary" class="schedule-query-action" @click="loadSchedule">查询</el-button>
        <el-button
          class="schedule-reset-action"
          data-schedule-filter-reset
          aria-label="重置排机筛选"
          title="重置排机筛选"
          @click="resetScheduleFilters"
        >
          <el-icon class="schedule-reset-icon" aria-hidden="true"><RefreshLeft /></el-icon>
          <span class="schedule-reset-label">重置</span>
        </el-button>
      </template>
      <template v-else-if="activeTab === 'vacancy'">
        <el-radio-group v-model="vacancyHorizon" size="default" @change="loadVacancy">
          <el-radio-button :value="14">近 14 天</el-radio-button>
          <el-radio-button :value="30">近 30 天</el-radio-button>
        </el-radio-group>
      </template>
      <template v-else>
        <el-input
          v-model="keyword"
          placeholder="SN / 名称"
          clearable
          class="tool-search"
          @keyup.enter="loadHistory"
          @clear="loadHistory"
        />
        <el-button type="primary" class="schedule-query-action" @click="loadHistory">查询</el-button>
        <el-button
          class="schedule-reset-action"
          data-schedule-filter-reset
          aria-label="重置排机筛选"
          title="重置排机筛选"
          @click="resetScheduleFilters"
        >
          <el-icon class="schedule-reset-icon" aria-hidden="true"><RefreshLeft /></el-icon>
          <span class="schedule-reset-label">重置</span>
        </el-button>
      </template>
    </FilterBar>

    <!-- 档期总览 -->
    <div v-show="activeTab === 'schedule'" v-loading="loading" class="panel">
      <el-alert
        v-if="schedule.summary?.optimizationStale"
        title="最近一次排机优化检测失败，当前建议保留为上次成功结果，请人工刷新后再调整。"
        type="warning"
        :closable="false"
        show-icon
        class="optimization-stale-alert"
      />
      <div class="status-bar schedule-status-bar" v-if="schedule.summary">
        <div class="status-item">
          <em>{{ schedule.summary.equipmentCount }}</em>
          <span>设备</span>
        </div>
        <div class="status-item">
          <em>{{ schedule.summary.occupancyRate }}%</em>
          <span>占用率</span>
        </div>
        <div class="status-item ok">
          <em>{{ windowIdleCount }}</em>
          <span>本期空闲设备</span>
        </div>
        <div class="status-item" :class="{ danger: schedule.summary.conflictRows > 0 }">
          <em>{{ schedule.summary.conflictRows }}</em>
          <span>冲突设备</span>
        </div>
        <div class="status-item" :class="{ warning: schedule.summary.optimizationCount > 0 }">
          <em>{{ schedule.summary.optimizationCount || 0 }}</em>
          <span>待优化</span>
        </div>
        <div class="legend">
          <span v-for="item in legendItems" :key="item.key" class="lg">
            <i class="swatch" :class="item.key" />{{ item.label }}
          </span>
        </div>
      </div>

      <div v-if="!schedule.rows?.length" class="empty-wrap">
        <el-empty description="暂无设备数据" :image-size="72" />
      </div>

      <el-empty v-else-if="onlyOptimizations && !groupedRows.length" description="当前筛选下暂无待优化设备" :image-size="72" />

      <div v-else-if="isMobile" class="mobile-schedule-overview" data-mobile-schedule-overview>
        <section
          v-for="segment in mobileDateSegments"
          :key="segment.key"
          class="mobile-schedule-segment"
          data-mobile-schedule-segment
          :style="{ '--segment-days': segment.dates.length }"
        >
          <div class="mobile-schedule-range">
            <strong>{{ segment.label }}</strong>
            <span>共 {{ segment.dates.length }} 天</span>
          </div>
          <div class="mobile-schedule-head" data-mobile-schedule-head>
            <div class="mobile-schedule-day-grid" aria-hidden="true">
              <div
                v-for="date in segment.dates"
                :key="date"
                class="mobile-schedule-day"
                :class="{ weekend: isWeekend(date), today: date === todayStr }"
                data-mobile-schedule-day
                :data-date="date"
              >
                <span>{{ weekdayLabel(date) }}</span>
                <b>{{ dayNum(date) }}</b>
              </div>
            </div>
          </div>
          <div class="mobile-schedule-devices" data-mobile-schedule-devices>
            <template v-for="group in groupedRows" :key="`${segment.key}-${group.key}`">
              <div class="mobile-schedule-group">
                <span class="group-mark" aria-hidden="true" />
                <span class="group-name">{{ group.name }}</span>
                <span class="group-count">{{ group.equipmentCount }} 台 · {{ group.suggestionCount }} 条建议</span>
                <button v-if="group.idleCount" type="button" class="idle-toggle" :aria-expanded="!collapsedIdle[group.key]" @click="toggleIdle(group.key)">
                  本期空闲 {{ group.idleCount }} 台 · {{ collapsedIdle[group.key] ? '展开' : '收起' }}
                </button>
              </div>
              <article
                v-for="row in group.rows"
                :key="`${segment.key}-${row.equipmentId}`"
                class="mobile-schedule-device"
                :class="{ conflict: mobileSegmentStats(row, segment.dates).hasConflict, 'optimization-direct': row.optimizationType === 'DIRECT_SHIP', 'optimization-conflict': row.optimizationType === 'CONFLICT_RESOLUTION', 'optimization-consolidation': row.optimizationType === 'CONSOLIDATION', 'window-idle': isWindowIdle(row) }"
                data-mobile-schedule-device
              >
                <header class="mobile-schedule-device-head">
                  <div class="mobile-schedule-device-copy">
                    <div class="mobile-schedule-equipment-name" data-mobile-equipment-name>{{ row.name || '—' }}</div>
                    <div class="sn">{{ row.sn || '—' }}</div>
                  </div>
                  <div class="meta">
                    <span class="badge rental" title="当前查看周期的实际租赁天数，不含物流">租 {{ actualRentalDays(row) }} 天</span>
                    <span v-if="mobileSegmentStats(row, segment.dates).occupiedDays > 0" class="badge occ">
                      本段占 {{ mobileSegmentStats(row, segment.dates).occupiedDays }} 天
                    </span>
                    <span v-else-if="mobileSegmentStats(row, segment.dates).blockedState" class="badge">
                      {{ stateLabel(mobileSegmentStats(row, segment.dates).blockedState) }}
                    </span>
                    <span v-else-if="mobileSegmentStats(row, segment.dates).hasUnknown" class="badge">待确认</span>
                    <span v-else class="badge free">{{ isWindowIdle(row) ? '本期空闲' : '本段空闲' }}</span>
                    <span v-if="mobileSegmentStats(row, segment.dates).hasConflict" class="badge danger">冲突</span>
                    <span v-else-if="row.optimizationType === 'DIRECT_SHIP'" class="badge optimization-warning">可直发</span>
                    <span v-if="row.optimizationType === 'CONFLICT_RESOLUTION'" class="badge danger">待换机</span>
                    <span v-if="row.optimizationType === 'CONSOLIDATION'" class="badge optimization-consolidation">可集中</span>
                    <span v-if="row.allFutureIdle === true" class="badge free">未来无单</span>
                  </div>
                </header>
                <div class="mobile-schedule-state-grid">
                  <button
                    v-for="date in segment.dates"
                    :key="`${row.equipmentId}-${date}`"
                    type="button"
                    class="mobile-schedule-cell"
                    :class="[
                      'st-' + mobileCell(row, date).state.toLowerCase(),
                      barEdgeClass(row.days || [], mobileCell(row, date)),
                      {
                        weekend: isWeekend(date),
                        today: date === todayStr,
                        'has-detail': hasDetail(mobileCell(row, date))
                      }
                    ]"
                    data-mobile-schedule-cell
                    :data-state="mobileCell(row, date).state"
                    :aria-label="`${row.name || row.sn} ${date} ${stateLabel(mobileCell(row, date).state)}`"
                    :title="cellTip(mobileCell(row, date))"
                    :disabled="!hasDetail(mobileCell(row, date))"
                    @click="openCellDetail(mobileCell(row, date), row)"
                  ><span aria-hidden="true">{{ cellStateMark(mobileCell(row, date).state) }}</span></button>
                </div>
              </article>
            </template>
          </div>
        </section>
      </div>

      <div v-else class="gantt" data-schedule-desktop :style="{ '--days': schedule.dates.length }">
        <div class="gantt-head gantt-head-sticky" data-schedule-head>
          <div class="gantt-info head-label">名称 / SN</div>
          <div class="gantt-head-days" aria-hidden="true">
            <div class="gantt-days" :style="{ transform: `translateX(${-scheduleScrollLeft}px)` }">
              <div
                v-for="d in schedule.dates"
                :key="d"
                class="day-head"
                :class="{ weekend: isWeekend(d), today: d === todayStr }"
              >
                <span class="dh-week">{{ weekdayLabel(d) }}</span>
                <span class="dh-num">{{ dayNum(d) }}</span>
              </div>
            </div>
          </div>
        </div>
        <div ref="ganttScrollRef" class="gantt-scroll" data-schedule-scroll aria-label="设备档期横向滚动区" @scroll.passive="syncScheduleHeader">
          <div class="gantt-inner">
            <!-- 分组行 -->
            <template v-for="group in groupedRows" :key="group.key">
              <div class="gantt-group">
                <span class="group-mark" aria-hidden="true" />
                <span class="group-name">{{ group.name }}</span>
                <span class="group-count">{{ group.equipmentCount }} 台 · {{ group.suggestionCount }} 条建议</span>
                <button v-if="group.idleCount" type="button" class="idle-toggle" :aria-expanded="!collapsedIdle[group.key]" @click="toggleIdle(group.key)">
                  本期空闲 {{ group.idleCount }} 台 · {{ collapsedIdle[group.key] ? '展开' : '收起' }}
                </button>
              </div>
              <div
                v-for="row in group.rows"
                :key="row.equipmentId"
                class="gantt-row"
                :class="{ conflict: row.hasConflict, 'optimization-direct': row.optimizationType === 'DIRECT_SHIP', 'optimization-conflict': row.optimizationType === 'CONFLICT_RESOLUTION', 'optimization-consolidation': row.optimizationType === 'CONSOLIDATION', 'window-idle': isWindowIdle(row) }"
              >
                <div class="gantt-info">
                  <div class="eq-name" :title="row.name || ''">{{ row.name || '—' }}</div>
                  <div class="sn">{{ row.sn }}</div>
                  <div class="meta">
                    <span class="badge rental" title="当前查看周期的实际租赁天数，不含物流">租 {{ actualRentalDays(row) }} 天</span>
                    <span v-if="row.occupiedDays > 0" class="badge occ">占 {{ row.occupiedDays }} 天</span>
                    <span v-else-if="rowBlockState(row)" class="badge blocked">{{ stateLabel(rowBlockState(row)) }}</span>
                    <span v-else class="badge free">本期空闲</span>
                    <span v-if="row.hasConflict" class="badge danger">冲突</span>
                    <span v-else-if="row.optimizationType === 'DIRECT_SHIP'" class="badge optimization-warning">可直发</span>
                    <span v-if="row.optimizationType === 'CONFLICT_RESOLUTION'" class="badge danger">待换机</span>
                    <span v-if="row.optimizationType === 'CONSOLIDATION'" class="badge optimization-consolidation">可集中</span>
                    <span v-if="row.allFutureIdle === true" class="badge free">未来无单</span>
                  </div>
                </div>
                <div class="gantt-days">
                  <el-tooltip
                    v-for="cell in row.days"
                    :key="cell.date"
                    :disabled="cell.state === 'VACANT'"
                    placement="top"
                    :show-after="120"
                  >
                    <template #content>
                      <div class="schedule-order-tooltip">
                        <div>{{ cellTipBase(cell) }}</div>
                        <template v-if="scheduleOrderDetail(cell).orderNo">
                          <div>运营：{{ formatPlatformMerchant(scheduleOrderDetail(cell).platformName, scheduleOrderDetail(cell).platformMerchantName) }}</div>
                          <div>免押：{{ formatPlatformMerchant(scheduleOrderDetail(cell).depositPlatformName, scheduleOrderDetail(cell).depositPlatformMerchantName, '现金') }}</div>
                        </template>
                      </div>
                    </template>
                    <button
                      type="button"
                      class="day-cell"
                      :class="[
                        'st-' + cell.state.toLowerCase(),
                        barEdgeClass(row.days, cell),
                        {
                          weekend: isWeekend(cell.date),
                          today: cell.date === todayStr,
                          clickable: hasDetail(cell)
                        }
                      ]"
                      :aria-label="`${row.name || row.sn} ${cell.date} ${stateLabel(cell.state)}`"
                      :disabled="!hasDetail(cell)"
                      @click="openCellDetail(cell, row)"
                    ><span aria-hidden="true">{{ cellStateMark(cell.state) }}</span></button>
                  </el-tooltip>
                </div>
              </div>
            </template>
          </div>
        </div>
      </div>
    </div>

    <!-- 空置与定价 -->
    <div v-show="activeTab === 'vacancy'" v-loading="loading" class="panel">
      <div class="status-bar" v-if="vacancy.summary">
        <div class="status-item">
          <em>{{ vacancy.summary.horizonDays }}天</em>
          <span>窗口</span>
        </div>
        <div class="status-item">
          <em>{{ vacancy.summary.equipmentCount }}</em>
          <span>设备</span>
        </div>
        <div class="status-item">
          <em>{{ vacancy.summary.suggestionCount }}</em>
          <span>建议</span>
        </div>
        <div class="rule-tip">
          一年回本：采购÷150租出日 + 运费 + 闲鱼/牛牛费率；空档最多降10%，不砸价
        </div>
      </div>

      <div class="section-block">
        <el-collapse v-model="suggestCollapse" class="suggest-collapse">
          <el-collapse-item name="suggest">
            <template #title>
              <div class="collapse-title">
                <span>定价建议</span>
                <el-tag size="small" type="info" effect="plain" round>
                  {{ vacancy.suggestions?.length || 0 }}
                </el-tag>
              </div>
            </template>
            <div v-if="!vacancy.suggestions?.length" class="empty-wrap soft">
              <el-empty description="当前窗口暂无建议" :image-size="56" />
            </div>
            <div v-else class="suggest-grid">
              <div
                v-for="(s, idx) in vacancy.suggestions"
                :key="s.categoryId || idx"
                class="suggest-card"
                :class="'type-' + (s.type || 'hold').toLowerCase()"
              >
                <div class="suggest-top">
                  <span class="suggest-cat">{{ s.categoryName }} · {{ s.equipmentCount || 0 }} 台</span>
                  <span class="suggest-adj" :class="adjustClass(s.adjustPct)">
                    {{ formatAdjust(s.adjustPct) }}
                  </span>
                </div>
                <div class="suggest-tags">
                  <el-tag
                    v-for="tag in suggestTags(s)"
                    :key="tag"
                    size="small"
                    :type="suggestTagTypeByLabel(tag)"
                    effect="plain"
                  >{{ tag }}</el-tag>
                </div>
                <div class="suggest-price" v-if="s.priceVisible && s.suggestDaily != null">
                  <span class="plabel">建议日租</span>
                  <span class="now">¥{{ money(s.suggestDaily) }}</span>
                  <span class="base">¥{{ money(s.baseDaily) }}</span>
                </div>
                <div class="tier-prices" v-if="s.priceVisible && s.tierPrices?.length">
                  <div
                    v-for="t in s.tierPrices"
                    :key="t.days"
                    class="tier-item"
                    :class="{ missing: !t.configured }"
                  >
                    <div class="tier-days">{{ t.label }}</div>
                    <template v-if="t.configured">
                      <div class="tier-now">¥{{ money(t.suggestTotal) }}</div>
                      <div class="tier-base">挂牌 ¥{{ money(t.baseTotal) }}</div>
                      <div class="tier-adj" :class="adjustClass(t.adjustPct)">{{ formatAdjust(t.adjustPct) }}</div>
                      <div class="tier-warn" v-if="t.belowCostHint">偏低</div>
                    </template>
                    <div v-else class="tier-missing">未配置</div>
                  </div>
                </div>
                <div class="suggest-cost" v-if="s.priceVisible && s.costFloor != null">
                  一年回本线 ¥{{ money(s.costFloor) }}/天
                  <template v-if="s.paybackYears != null"> · 约 {{ s.paybackYears }} 年回本</template>
                </div>
                <div class="suggest-price-hint" v-else-if="s.priceMissing">
                  机型未配置基准价，仅方向建议
                </div>
                <div class="suggest-price-hint" v-else-if="vacancy.summary && vacancy.summary.priceVisible === false">
                  无报价权限，仅显示调价方向
                </div>
                <ul class="suggest-reasons" v-if="s.reasons?.length">
                  <li v-for="(r, ri) in s.reasons" :key="ri">{{ r }}</li>
                </ul>
                <div class="suggest-msg" v-else>{{ s.message }}</div>
              </div>
            </div>
          </el-collapse-item>
        </el-collapse>
      </div>

      <div class="section-block">
        <div class="section-title">机型空置</div>
        <el-table :data="vacancy.categories || []" border stripe size="small" empty-text="暂无数据" style="width: 100%">
          <el-table-column prop="categoryName" label="机型" min-width="140" show-overflow-tooltip />
          <el-table-column prop="equipmentCount" label="台数" min-width="72" align="center" />
          <el-table-column label="空置率" min-width="88" align="center">
            <template #default="{ row }">
              <span :class="vacantRateClass(row.vacantRate)">{{ row.vacantRate }}%</span>
            </template>
          </el-table-column>
          <el-table-column prop="vacantDays" label="空闲格" min-width="88" align="center" />
          <el-table-column prop="occupiedDays" label="占用格" min-width="88" align="center" />
          <el-table-column prop="maxVacantStreak" label="最长空窗" min-width="96" align="center" />
          <el-table-column prop="maxCurrentStreak" label="当前连续空" min-width="110" align="center" />
        </el-table>
      </div>

      <div class="section-block">
        <div class="section-title">设备空置明细</div>
        <div v-if="!groupedVacancy.length" class="empty-wrap soft">
          <el-empty description="暂无数据" :image-size="56" />
        </div>
        <div v-else class="vac-groups">
          <div v-for="group in groupedVacancy" :key="group.key" class="vac-block">
            <div class="cat-group-bar">
              <span class="group-mark" aria-hidden="true" />
              <span class="group-name">{{ group.name }}</span>
              <span class="group-count">{{ group.rows.length }} 台</span>
            </div>
            <el-table
              :data="group.rows"
              border
              stripe
              size="small"
              empty-text="暂无数据"
              class="detail-eq-table"
              style="width: 100%"
            >
              <el-table-column label="设备" min-width="168">
                <template #default="{ row }">
                  <div class="eq-cell">
                    <div class="eq-name" :title="row.name || ''">{{ row.name || '—' }}</div>
                    <div class="sn" :title="row.sn || ''">{{ row.sn || '—' }}</div>
                  </div>
                </template>
              </el-table-column>
              <el-table-column prop="status" label="状态" min-width="88" align="center">
                <template #default="{ row }">
                  <el-tag size="small" :type="eqStatusType(row.status)">{{ eqStatusText(row.status) }}</el-tag>
                </template>
              </el-table-column>
              <el-table-column label="空置率" min-width="88" align="center">
                <template #default="{ row }">
                  <span :class="vacantRateClass(row.vacantRate)">{{ row.vacantRate }}%</span>
                </template>
              </el-table-column>
              <el-table-column prop="currentVacantStreak" label="连续空置" min-width="96" align="center" />
              <el-table-column prop="maxVacantStreak" label="最长空窗" min-width="96" align="center" />
              <el-table-column label="下一空档" min-width="180">
                <template #default="{ row }">
                  <span v-if="row.nextVacantStart">{{ row.nextVacantStart }} · {{ row.nextVacantLength }}天</span>
                  <span v-else class="muted">—</span>
                </template>
              </el-table-column>
            </el-table>
          </div>
        </div>
      </div>
    </div>

    <!-- 历史表现 -->
    <div v-show="activeTab === 'history'" v-loading="loading" class="panel">
      <div class="status-bar" v-if="history.summary">
        <div class="status-item">
          <em>{{ history.summary.equipmentCount }}</em>
          <span>设备</span>
        </div>
        <div class="status-item ok">
          <em>{{ history.summary.avgOccupyRate }}%</em>
          <span>平均占用率</span>
        </div>
        <div class="status-item" :class="{ danger: Number(history.summary.avgIdleRate) >= 60 }">
          <em>{{ history.summary.avgIdleRate }}%</em>
          <span>平均闲置率</span>
        </div>
        <div class="rule-tip">起算：激活日 → 购买日 → 创建日 · 占用含发货/租期/退货（重叠日只计一次）</div>
      </div>

      <div class="section-block">
        <div class="section-title">机型历史表现</div>
        <p class="section-note">顾客按机型下单、机型内随机发机，建议按分类汇总，不按单台 SN。</p>
        <el-table
          :data="history.categories || []"
          border
          stripe
          size="small"
          empty-text="暂无数据"
          class="hist-cat-table detail-eq-table"
          style="width: 100%"
        >
          <el-table-column prop="categoryName" label="机型" min-width="140" show-overflow-tooltip />
          <el-table-column prop="equipmentCount" label="台数" min-width="72" align="center" />
          <el-table-column prop="orderCount" label="订单数" min-width="88" align="center" />
          <el-table-column label="占用率" min-width="88" align="center">
            <template #default="{ row }">
              <span :class="occupyRateClass(row.occupyRate)">{{ row.occupyRate }}%</span>
            </template>
          </el-table-column>
          <el-table-column label="闲置率" min-width="88" align="center">
            <template #default="{ row }">
              <span :class="vacantRateClass(row.idleRate)">{{ row.idleRate }}%</span>
            </template>
          </el-table-column>
          <el-table-column prop="occupiedDays" label="占用天合计" min-width="110" align="center" />
          <el-table-column prop="idleDays" label="闲置天合计" min-width="110" align="center" />
          <el-table-column label="建议" min-width="220">
            <template #default="{ row }">
              <el-tag size="small" :type="historyTagType(row.suggestionLevel)" effect="plain">
                {{ row.suggestion }}
              </el-tag>
            </template>
          </el-table-column>
        </el-table>
      </div>

      <div class="section-block">
        <div class="section-title">设备明细</div>
        <div v-if="!groupedHistory.length" class="empty-wrap soft">
          <el-empty description="暂无数据" :image-size="56" />
        </div>
        <div v-else class="hist-groups">
          <div v-for="group in groupedHistory" :key="group.key" class="hist-group">
            <div class="hist-group-head">
              <span class="group-mark" aria-hidden="true" />
              <span class="group-name">{{ group.name }}</span>
              <span class="group-count">{{ group.rows.length }} 台</span>
              <span class="group-stat">占用 {{ group.avgOccupyRate }}% · 闲置 {{ group.avgIdleRate }}%</span>
              <el-tag
                v-if="group.suggestion"
                size="small"
                :type="historyTagType(group.suggestionLevel)"
                effect="plain"
                class="group-sug"
              >{{ group.suggestion }}</el-tag>
            </div>
            <el-table
              :data="group.rows"
              border
              stripe
              size="small"
              empty-text="暂无数据"
              class="detail-eq-table"
              style="width: 100%"
            >
              <el-table-column label="设备" min-width="168">
                <template #default="{ row }">
                  <div class="eq-cell">
                    <div class="eq-name" :title="row.name || ''">{{ row.name || '—' }}</div>
                    <div class="sn" :title="row.sn || ''">{{ row.sn || '—' }}</div>
                  </div>
                </template>
              </el-table-column>
              <el-table-column label="起算日" min-width="112" align="center">
                <template #default="{ row }">
                  <span>{{ row.statStart || '—' }}</span>
                </template>
              </el-table-column>
              <el-table-column prop="totalDays" label="统计天" min-width="88" align="center" />
              <el-table-column prop="occupiedDays" label="占用天" min-width="88" align="center" />
              <el-table-column prop="idleDays" label="闲置天" min-width="88" align="center" />
              <el-table-column label="占用率" min-width="88" align="center">
                <template #default="{ row }">
                  <span :class="occupyRateClass(row.occupyRate)">{{ row.occupyRate }}%</span>
                </template>
              </el-table-column>
              <el-table-column label="闲置率" min-width="88" align="center">
                <template #default="{ row }">
                  <span :class="vacantRateClass(row.idleRate)">{{ row.idleRate }}%</span>
                </template>
              </el-table-column>
              <el-table-column prop="orderCount" label="订单" min-width="72" align="center" />
            </el-table>
          </div>
        </div>
      </div>
    </div>

    </DataSurface>

    <!-- 点击档期色块后的订单详情。字段由后端按订单可见范围下发，看不到的字段说明无权限 -->
    <el-dialog
      v-model="detailVisible"
      title="档期订单详情"
      width="460px"
      append-to-body
      class="cell-detail-dialog workbench-sheet workbench-sheet--compact"
      @closed="handleDetailClosed"
    >
      <div v-if="detailCell" class="cell-detail">
        <div class="cd-head">
          <div class="cd-title">{{ detailRow?.name || '—' }}</div>
          <div class="cd-sub">{{ detailRow?.sn || '—' }} · {{ detailCell.date }}</div>
          <div class="cd-tags">
            <StatusBadge
              :label="detailCell.state === 'DIRECT_SHIP_PLANNED' ? '已安排直发、尚未执行' : stateLabel(detailCell.state)"
              :tone="stateTone(detailCell.state)"
              :color="detailCell.state === 'DIRECT_SHIP_PLANNED' ? 'var(--schedule-direct-ship)' : ''"
            />
            <el-tag v-if="detailCell.status" size="small" type="info" effect="plain" round>
              订单：{{ orderStatusText(detailCell.status) }}
            </el-tag>
            <el-tag v-if="detailCell.conflict" size="small" type="danger" effect="dark" round>
              档期冲突
            </el-tag>
          </div>
        </div>

        <div class="cd-list">
          <div class="cd-line">
            <span class="cd-k">订单号</span>
            <span class="cd-v cd-copy" @click="copyText(detailCell.orderNo)">
              {{ detailCell.orderNo || '—' }}
            </span>
          </div>
          <div class="cd-line">
            <span class="cd-k">客户</span>
            <span class="cd-v">
              {{ detailCell.customerName || '—' }}
              <span v-if="detailCell.customerMobile" class="cd-muted">· {{ detailCell.customerMobile }}</span>
            </span>
          </div>
          <div class="cd-line">
            <span class="cd-k">收货地址</span>
            <span class="cd-v cd-address">{{ detailCell.customerAddress || '未填写' }}</span>
          </div>
          <div class="cd-line">
            <span class="cd-k">运营平台</span>
            <span class="cd-v">{{ formatPlatformMerchant(detailCell.platformName, detailCell.platformMerchantName) }}</span>
          </div>
          <div class="cd-line">
            <span class="cd-k">租期</span>
            <span class="cd-v">
              {{ detailCell.startDate || '—' }} ~ {{ detailCell.endDate || '—' }}
              <span v-if="detailCell.rentalDays" class="cd-muted">（共 {{ detailCell.rentalDays }} 天）</span>
            </span>
          </div>
          <div class="cd-line">
            <span class="cd-k">租金</span>
            <span class="cd-v">
              <span class="cd-money">{{ detailMoney(detailCell.totalRentalFee) }}</span>
              <span class="cd-muted">利润</span>
              <span class="cd-profit">{{ detailMoney(detailCell.orderProfit) }}</span>
            </span>
          </div>
          <div class="cd-line">
            <span class="cd-k">免押平台</span>
            <span class="cd-v">{{ formatPlatformMerchant(detailCell.depositPlatformName, detailCell.depositPlatformMerchantName, '现金') }}</span>
          </div>
          <div class="cd-line">
            <span class="cd-k">免押状态</span>
            <span class="cd-v">
              <template v-if="detailCell.niuniuDepositNo">
                <span class="cd-copy" @click="copyText(detailCell.niuniuDepositNo)">
                  {{ detailCell.niuniuDepositNo }}
                </span>
                <el-tag size="small" :type="detailCell.depositStatus === 'PAID' ? 'success' : 'info'" effect="plain">
                  {{ depositStatusText(detailCell.depositStatus) }}
                </el-tag>
                <el-button
                  type="primary" link size="small"
                  v-permission="'niuniu:detail'"
                  @click="openNiuniuDetail(detailCell.niuniuDepositNo)"
                >免押详情</el-button>
              </template>
              <!-- 现金/闲鱼押金不涉及牛牛，不该显示「未生成」误导人 -->
              <span v-else-if="!needNiuniu(detailCell)" class="cd-muted">
                {{ depositTypeText(detailCell.depositType) }}
              </span>
              <span v-else class="cd-muted">
                未生成
              </span>
            </span>
          </div>
          <div class="cd-line">
            <span class="cd-k">发货</span>
            <span class="cd-v">
              <template v-if="detailCell.trackingNoSend">
                <span class="cd-copy" @click="copyText(detailCell.trackingNoSend)">
                  {{ detailCell.trackingNoSend }}
                </span>
                <el-button
                  v-if="!isJdTracking(detailCell.trackingNoSend)"
                  type="primary" link size="small"
                  @click="openTrack(detailCell, 'send')"
                >跟踪</el-button>
                <template v-else>
                  <el-button
                    type="success" link size="small"
                    @click="openJdTrack(detailCell.trackingNoSend, detailCell.orderId)"
                  >京东</el-button>
                  <el-button
                    v-permission="'rental-order:update'"
                    :type="isJdImported(detailCell.trackingNoSend) ? 'success' : 'warning'"
                    link size="small"
                    @click="openJdImport(detailCell.trackingNoSend, detailCell.orderId)"
                  >录入</el-button>
                </template>
              </template>
              <span v-else class="cd-muted">未发货</span>
              <span v-if="detailCell.logisticsCompanyName" class="cd-muted">
                · {{ detailCell.logisticsCompanyName }}
              </span>
            </span>
          </div>
          <div class="cd-line">
            <span class="cd-k">退货</span>
            <span class="cd-v">
              <template v-if="detailCell.trackingNoReturn">
                <span class="cd-copy" @click="copyText(detailCell.trackingNoReturn)">
                  {{ detailCell.trackingNoReturn }}
                </span>
                <el-button
                  v-if="!isJdTracking(detailCell.trackingNoReturn)"
                  type="primary" link size="small"
                  @click="openTrack(detailCell, 'return')"
                >跟踪</el-button>
                <template v-else>
                  <el-button
                    type="success" link size="small"
                    @click="openJdTrack(detailCell.trackingNoReturn, detailCell.orderId)"
                  >京东</el-button>
                  <el-button
                    v-permission="'rental-order:update'"
                    :type="isJdImported(detailCell.trackingNoReturn) ? 'success' : 'warning'"
                    link size="small"
                    @click="openJdImport(detailCell.trackingNoReturn, detailCell.orderId)"
                  >录入</el-button>
                </template>
              </template>
              <span v-else class="cd-muted">未退货</span>
            </span>
          </div>
          <div v-if="detailCell.promoterName" class="cd-line">
            <span class="cd-k">推广</span>
            <span class="cd-v">
              {{ detailCell.promoterName }}
            </span>
          </div>
          <div v-if="detailCell.remark" class="cd-line">
            <span class="cd-k">备注</span>
            <span class="cd-v cd-remark">{{ detailCell.remark }}</span>
          </div>
        </div>
      </div>
      <template #footer>
        <el-button @click="detailVisible = false">关闭</el-button>
        <el-button
          v-if="detailRow?.equipmentId"
          v-permission="'equipment:query'"
          @click="openLabel"
        >设备标签</el-button>
        <el-button v-if="detailCell?.orderId" type="primary" @click="goOrder(detailCell)">
          去订单列表
        </el-button>
      </template>
    </el-dialog>

    <NiuniuDepositDetailDialog ref="niuniuDetailRef" />
    <EquipmentLabelDialog ref="labelRef" />
    <TrackDialog ref="trackRef" v-model="trackVisible" />
    <JdTrackDialog ref="jdTrackRef" v-model="jdTrackVisible" @imported="refreshImportedState" />
    <ScheduleOptimizationDrawer v-model="optimizationVisible" @changed="handleOptimizationChanged" />

    <el-dialog v-model="guideVisible" title="排机看板怎么用" width="560px" append-to-body class="workbench-sheet workbench-sheet--standard">
      <div class="guide">
        <h4>这页解决什么问题？</h4>
        <p>以前只能进「设备档案」一台一台看日期。这里把所有设备摊成一张时间表，方便排机、找空档、发现冲突。</p>

        <h4>档期总览怎么看</h4>
        <ul>
          <li><b>每一行</b> = 一台设备（按机型分组）；默认按本期实际租出天数降序，物流占用另计。本期空闲排末尾，可按组收起；「未来无单」表示全部未来档期均无订单。</li>
          <li><b>每一列</b> = 一天；表头是「星期 + 日期」，蓝圈是今天</li>
          <li><b>浅灰</b> = 可租空闲；<b>蓝</b> = 客户租期内；<b>紫</b> = 发货准备期；<b>橙</b> = 退货在途期</li>
          <li><b>灰条</b> = 维修中；<b>红斜纹</b> = 同一天被两单占了（要立刻处理）</li>
          <li>鼠标悬停色块，可看订单号和客户</li>
          <li><b>点击色块</b>，可看这一单的完整信息：订单状态、租期租金、押金与牛牛免押号、寄件/退货单号等，单号点一下即可复制</li>
        </ul>

        <h4>占用怎么算？</h4>
        <p>和接单冲突规则一致：发货准备天数 + 租赁起止日 + 退货天数，整段都不能再排别的单。已完成订单只占退货期。</p>

        <h4>空置与定价</h4>
        <ul>
          <li>每个机型一条建议，按<strong>一年回本</strong>核算，不是死板砍 30%</li>
          <li><b>回本线</b>：采购价 ÷ 年约 150 个租出日 + 运费摊销，再倒挤闲鱼约 1.6% + 牛牛免押约 1.6%</li>
          <li><b>促销上限</b>：再空也最多相对挂牌降约 10%，且不得低于一年回本线</li>
          <li><b>套餐价</b>：以你们配置的 3/7/14/30 天挂牌为市价锚，供需只做约 ±8% 微调；长租更贴挂牌，不会用「日回本×天数」暴涨</li>
        </ul>
        <p class="guide-note">建议价仅供运营参考。设备档案请填采购价；运费取近期订单均值，缺省按 ¥28/单估算。</p>

        <h4>历史表现</h4>
        <ul>
          <li>起算日：激活日 → 购买日 → 创建时间，统计到今天</li>
          <li><b>占用</b> = 发货时效 + 租期 + 退货时效；多单重叠同一天只计 1 次</li>
          <li><b>闲置</b> = 起算日至今总天数 − 占用天（真正空档）</li>
          <li><b>建议按机型</b>：顾客选的是分类、机型内随机发机，所以促销/提价建议看分类汇总，不看单台 SN</li>
        </ul>
      </div>
      <template #footer>
        <el-button type="primary" @click="guideVisible = false">知道了</el-button>
      </template>
    </el-dialog>
  </PageFrame>
</template>

<script setup>
import { ref, computed, onMounted, nextTick, watch } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { Refresh, RefreshLeft } from '@element-plus/icons-vue'
import { getScheduleOverview, getVacancyInsights, getHistoryPerformance } from '@/api/equipment'
import { normalizeScheduleOverview } from '@/utils/scheduleVisibility'
import { actualRentalDays, buildScheduleGroups, defaultScheduleHorizon, ensureIdleGroupsCollapsed, isWindowIdle, normalizeScheduleSort } from '@/utils/scheduleBoardOrdering'
import { getCategoryList } from '@/api/category'
import { getEquipmentStatusText, getOrderStatusText } from '@/constants/status'
import { checkImported } from '@/api/logisticsTrack'
import { copyToClipboard } from '@/utils/clipboard'
import TrackDialog from './order/TrackDialog.vue'
import JdTrackDialog from './order/JdTrackDialog.vue'
import NiuniuDepositDetailDialog from '@/components/NiuniuDepositDetailDialog.vue'
import EquipmentLabelDialog from '@/components/EquipmentLabelDialog.vue'
import ScheduleOptimizationDrawer from '@/components/ScheduleOptimizationDrawer.vue'
import PageFrame from '@/components/ui/PageFrame.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import FilterBar from '@/components/ui/FilterBar.vue'
import DataSurface from '@/components/ui/DataSurface.vue'
import ActionGroup from '@/components/ui/ActionGroup.vue'
import StatusBadge from '@/components/ui/StatusBadge.vue'
import { formatPlatformMerchant, scheduleStateDescriptors } from '@/config/coreOperations'
import { useBreakpoint } from '@/composables/useBreakpoint'

const router = useRouter()
const { isMobile } = useBreakpoint()
const trackVisible = ref(false)
const jdTrackVisible = ref(false)
const trackRef = ref()
const jdTrackRef = ref()
const niuniuDetailRef = ref()
const labelRef = ref()

const openLabel = () => {
  const row = detailRow.value
  if (!row?.equipmentId) return
  labelRef.value?.open({ equipmentId: row.equipmentId, name: row.name, sn: row.sn })
}
const importedNos = ref([])
const activeTab = ref('schedule')
const loading = ref(false)
const guideVisible = ref(false)
const optimizationVisible = ref(false)
const detailVisible = ref(false)
const detailCell = ref(null)
const detailRow = ref(null)
const suggestCollapse = ref([]) // 默认收起
const categories = ref([])
const categoryId = ref(null)
const keyword = ref('')
const horizon = ref(defaultScheduleHorizon(isMobile.value))
const vacancyHorizon = ref(14)

function formatLocalDate(d = new Date()) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

const todayStr = ref(formatLocalDate())
const schedule = ref({ dates: [], rows: [], summary: null, orderDetails: {} })
const ganttScrollRef = ref()
const scheduleScrollLeft = ref(0)
const vacancy = ref({ categories: [], equipment: [], suggestions: [], summary: null })
const history = ref({ equipment: [], categories: [], summary: null })
const weekdayNames = ['日', '一', '二', '三', '四', '五', '六']

const legendItems = scheduleStateDescriptors.map(state => ({ key: state.className, label: state.label }))
const clickableScheduleStates = new Set(scheduleStateDescriptors.filter(state => state.clickable).map(state => state.id))
const cellStateMark = state => ({ RENT: '租', SEND: '发', RETURN: '退', DIRECT_SHIP_PLANNED: '直', MAINTENANCE: '维', BROKEN: '故', OVERLAP: '冲', UNKNOWN: '—' })[state] || ''
const stateTone = state => ['OVERLAP', 'BROKEN'].includes(state) ? 'danger' : ['SEND', 'RETURN', 'MAINTENANCE'].includes(state) ? 'warning' : ['RENT', 'DIRECT_SHIP_PLANNED'].includes(state) ? 'success' : 'neutral'
const rowBlockState = row => row?.days?.find(day => ['MAINTENANCE', 'BROKEN'].includes(day.state))?.state || ''

const groupByCategory = (list) => {
  const map = new Map()
  for (const row of list || []) {
    const key = row.categoryId || row.categoryName || 'other'
    if (!map.has(key)) {
      map.set(key, { key: String(key), name: row.categoryName || '未分类', rows: [] })
    }
    map.get(key).rows.push(row)
  }
  return Array.from(map.values())
}

const onlyOptimizations = ref(false)
const collapsedIdle = ref({})
const readSortPreference = () => {
  try { return normalizeScheduleSort(localStorage.getItem('schedule-board-sort')) } catch { return 'rental' }
}
const scheduleSort = ref(readSortPreference())
watch(scheduleSort, value => {
  try { localStorage.setItem('schedule-board-sort', normalizeScheduleSort(value)) } catch { /* storage may be restricted */ }
})
const groupedRows = computed(() => buildScheduleGroups(schedule.value.rows, {
  sort: scheduleSort.value, onlyOptimizations: onlyOptimizations.value, collapsedIdle: collapsedIdle.value
}))
const windowIdleCount = computed(() => schedule.value.rows.filter(isWindowIdle).length)
const toggleIdle = key => { collapsedIdle.value = { ...collapsedIdle.value, [key]: !collapsedIdle.value[key] } }


const MOBILE_SEGMENT_DAYS = 15
const formatMonthDay = (date) => {
  const [, month, day] = String(date || '').split('-')
  return month && day ? `${Number(month)}/${Number(day)}` : '—'
}
const mobileDateSegments = computed(() => {
  const scheduleDates = schedule.value.dates || []
  if (!scheduleDates.length) return []
  const segmentSize = scheduleDates.length <= MOBILE_SEGMENT_DAYS
    ? scheduleDates.length
    : MOBILE_SEGMENT_DAYS
  const segments = []
  for (let start = 0; start < scheduleDates.length; start += segmentSize) {
    const segmentDates = scheduleDates.slice(start, start + segmentSize)
    const endDate = segmentDates[segmentDates.length - 1]
    segments.push({
      key: `${segmentDates[0]}-${endDate}`,
      dates: segmentDates,
      label: `${formatMonthDay(segmentDates[0])}–${formatMonthDay(endDate)}`
    })
  }
  return segments
})

const mobileCell = (row, date) => row.days?.find(cell => cell.date === date) || {
  date,
  state: 'UNKNOWN',
  orderId: null,
  orderNo: null,
  customerName: null,
  conflict: false
}

const MOBILE_OCCUPIED_STATES = new Set(['SEND', 'RENT', 'RETURN', 'DIRECT_SHIP_PLANNED', 'OVERLAP'])
const MOBILE_BLOCKED_STATES = new Set(['MAINTENANCE', 'BROKEN'])
const mobileSegmentStats = (row, dates) => {
  const cells = dates.map(date => mobileCell(row, date))
  const occupiedDays = cells.filter(cell => MOBILE_OCCUPIED_STATES.has(cell.state)).length
  const blockedState = cells.find(cell => MOBILE_BLOCKED_STATES.has(cell.state))?.state || ''
  return {
    occupiedDays,
    blockedState,
    hasUnknown: cells.some(cell => cell.state === 'UNKNOWN'),
    hasConflict: cells.some(cell => cell.conflict || cell.state === 'OVERLAP')
  }
}

const syncScheduleHeader = event => {
  scheduleScrollLeft.value = event.currentTarget.scrollLeft
}

watch(isMobile, async mobile => {
  if (mobile) return
  await nextTick()
  const scroller = ganttScrollRef.value
  if (!scroller) return
  const maxScrollLeft = Math.max(0, scroller.scrollWidth - scroller.clientWidth)
  const restoredScrollLeft = Math.min(scheduleScrollLeft.value, maxScrollLeft)
  scroller.scrollLeft = restoredScrollLeft
  scheduleScrollLeft.value = scroller.scrollLeft
})

const groupedVacancy = computed(() => groupByCategory(vacancy.value.equipment))

/** 历史设备明细按机型分组；组头建议取自分类汇总 */
const groupedHistory = computed(() => {
  const catMap = new Map()
  for (const c of history.value.categories || []) {
    catMap.set(String(c.categoryId), c)
  }
  const map = new Map()
  for (const row of history.value.equipment || []) {
    const key = row.categoryId || row.categoryName || 'other'
    if (!map.has(key)) {
      map.set(key, { key: String(key), name: row.categoryName || '未分类', rows: [] })
    }
    map.get(key).rows.push(row)
  }
  return Array.from(map.values()).map(group => {
    const n = group.rows.length || 1
    const sumOccupy = group.rows.reduce((s, r) => s + (Number(r.occupyRate) || 0), 0)
    const sumIdle = group.rows.reduce((s, r) => s + (Number(r.idleRate) || 0), 0)
    const cat = catMap.get(String(group.key))
    return {
      ...group,
      avgOccupyRate: (sumOccupy / n).toFixed(1),
      avgIdleRate: (sumIdle / n).toFixed(1),
      suggestion: cat?.suggestion || '',
      suggestionLevel: cat?.suggestionLevel || 'info'
    }
  }).sort((a, b) => Number(b.avgIdleRate) - Number(a.avgIdleRate))
})

function addDays(base, n) {
  const d = new Date(base + 'T00:00:00')
  d.setDate(d.getDate() + n)
  return formatLocalDate(d)
}

function isWeekend(dateStr) {
  const w = new Date(dateStr + 'T00:00:00').getDay()
  return w === 0 || w === 6
}

function weekdayLabel(dateStr) {
  return weekdayNames[new Date(dateStr + 'T00:00:00').getDay()]
}

function dayNum(dateStr) {
  return String(Number(dateStr.slice(8, 10)))
}

function money(v) {
  if (v == null) return '0.00'
  return Number(v).toFixed(2)
}
function marginPct(v) {
  if (v == null) return '-'
  return Math.round(Number(v) * 100) + '%'
}

const scheduleOrderDetail = (cell) => schedule.value.orderDetails?.[cell?.orderId] || {}

function cellTipBase(cell) {
  const parts = [stateLabel(cell.state)]
  if (cell.orderNo) parts.push(cell.orderNo)
  if (cell.customerName) parts.push(cell.customerName)
  if (cell.conflict) parts.push('⚠ 档期冲突')
  return parts.join(' · ')
}

function cellTip(cell) {
  const parts = [cellTipBase(cell)]
  const detail = scheduleOrderDetail(cell)
  if (detail.orderNo) {
    parts.push(`运营：${formatPlatformMerchant(detail.platformName, detail.platformMerchantName)}`)
    parts.push(`免押：${formatPlatformMerchant(detail.depositPlatformName, detail.depositPlatformMerchantName, '现金')}`)
  }
  return parts.join(' · ')
}

/** 仅业务契约声明可点击、且后端确实下发订单号的日格才弹详情。 */
function hasDetail(cell) {
  return clickableScheduleStates.has(cell?.state) && !!cell?.orderNo
}

function openCellDetail(cell, row) {
  if (!hasDetail(cell)) return
  // 日格只带 orderId，明细统一放在 schedule.orderDetails 里（同一张订单跨多天不重复下发）
  const detail = schedule.value.orderDetails?.[cell.orderId] || {}
  detailCell.value = { ...detail, date: cell.date, state: cell.state, conflict: cell.conflict }
  detailRow.value = row
  detailVisible.value = true
  importedNos.value = []
  refreshImportedState()
}

function stateTagType(state) {
  return ({
    RENT: 'primary',
    SEND: 'warning',
    RETURN: 'warning',
    DIRECT_SHIP_PLANNED: 'primary',
    MAINTENANCE: 'info',
    BROKEN: 'danger',
    OVERLAP: 'danger'
  })[state] || 'info'
}

const orderStatusText = (status) => getOrderStatusText(status)

const DEPOSIT_STATUS_TEXT = {
  PENDING: '待生效',
  PAID: '已生效',
  RETURNED: '已退押',
  DEDUCTED: '已扣款'
}
function depositStatusText(status) {
  if (!status) return '—'
  return DEPOSIT_STATUS_TEXT[status] || status
}

/** 判定由后端下发，前端不重复实现业务规则；老数据没有该字段时按有无免押号兜底 */
function needNiuniu(cell) {
  if (!cell) return false
  if (cell.niuniuRequired != null) return !!cell.niuniuRequired
  return !!cell.niuniuDepositNo
}

function depositTypeText(type) {
  if (!type) return '—'
  return ({ CASH: '现金', NIUNIU: '牛牛免押', FREE: '免押' })[type] || type
}

/** 详情弹窗用：空值显示占位符，带 ¥ 前缀，与既有 money()（纯数字、空值补 0.00）区分 */
function detailMoney(value) {
  if (value == null || value === '') return '—'
  const n = Number(value)
  return Number.isFinite(n) ? `¥${n.toFixed(2)}` : '—'
}

/** HTTP 环境下 navigator.clipboard 不可用，统一走带 execCommand 兜底的公共方法 */
const copyText = (text) => copyToClipboard(text)

const openNiuniuDetail = (depositNo) => niuniuDetailRef.value?.open(depositNo)

/** 与订单列表同一套判断：京东单号走京东查询弹窗，其余走通用快递跟踪 */
function isJdTracking(no) {
  if (!no) return false
  const upper = String(no).toUpperCase()
  return upper.startsWith('JD') || upper.startsWith('JDX') || /^\d{12,20}$/.test(no)
}

async function openTrack(cell, type) {
  const trackingNo = type === 'return' ? cell.trackingNoReturn : cell.trackingNoSend
  if (!trackingNo) return
  const phoneLast4 = cell.customerMobile ? String(cell.customerMobile).slice(-4) : null
  trackVisible.value = true
  await nextTick()
  trackRef.value?.load(trackingNo, phoneLast4)
}

async function openJdTrack(trackingNo, orderId = null, options = {}) {
  if (!trackingNo) return
  jdTrackVisible.value = true
  await nextTick()
  jdTrackRef.value?.load(trackingNo, orderId, options)
}

/** 直接进「粘贴录入」页签，与订单列表的「录入」按钮一致 */
function openJdImport(trackingNo, orderId) {
  openJdTrack(trackingNo, orderId, { tab: 'paste' })
}

const isJdImported = (no) => !!no && importedNos.value.includes(no)
let importedStateRequestSeq = 0

/** 只查当前这一单的两个京东单号，判断轨迹是否已录入（按钮绿/黄） */
async function refreshImportedState() {
  const cell = detailCell.value
  if (!cell) return
  const requestSeq = ++importedStateRequestSeq
  const nos = [cell.trackingNoSend, cell.trackingNoReturn].filter(no => isJdTracking(no))
  importedNos.value = []
  if (!nos.length) return
  try {
    const res = await checkImported(nos)
    if (requestSeq !== importedStateRequestSeq || cell !== detailCell.value || !detailVisible.value) return
    importedNos.value = Array.isArray(res.data) ? res.data : []
  } catch {
    if (requestSeq !== importedStateRequestSeq || cell !== detailCell.value) return
    importedNos.value = []
  }
}

function handleDetailClosed() {
  importedStateRequestSeq++
  importedNos.value = []
  detailCell.value = null
  detailRow.value = null
}

/** 带订单号跳转订单列表，方便直接查这一单 */
function goOrder(cell) {
  if (!cell?.orderNo) return
  detailVisible.value = false
  router.push({ path: '/order/list', query: { keyword: cell.orderNo } })
}

function stateLabel(state) {
  if (state === 'UNKNOWN') return '暂无数据'
  return scheduleStateDescriptors.find(item => item.id === state)?.label || state
}

/** 连续同色块首尾圆角，看起来像一段档期条 */
function barEdgeClass(days, cell) {
  if (cell.state === 'VACANT') return ''
  const idx = days.findIndex(d => d.date === cell.date)
  if (idx < 0) return ''
  const prev = days[idx - 1]
  const next = days[idx + 1]
  const start = !prev || prev.state !== cell.state
  const end = !next || next.state !== cell.state
  if (start && end) return 'bar-alone'
  if (start) return 'bar-start'
  if (end) return 'bar-end'
  return 'bar-mid'
}

function suggestTagTypeByLabel(label) {
  if (!label) return 'info'
  if (label.includes('促销') || label.includes('降价') || label.includes('出清') || label.includes('空置')) return 'warning'
  if (label.includes('提价') || label.includes('溢价') || label.includes('紧俏')) return 'success'
  if (label.includes('维持') || label.includes('未配置')) return 'info'
  return 'info'
}
function suggestTags(s) {
  if (s?.tags?.length) return s.tags
  const fallback = s?.action || s?.title
  return fallback ? [fallback] : []
}
function formatAdjust(pct) {
  const n = Number(pct) || 0
  if (n === 0) return '持平'
  return (n > 0 ? '+' : '') + n + '%'
}
function adjustClass(pct) {
  const n = Number(pct) || 0
  if (n <= -3) return 'adj-down'
  if (n >= 3) return 'adj-up'
  return 'adj-flat'
}

function vacantRateClass(rate) {
  const n = Number(rate) || 0
  if (n >= 60) return 'rate-high'
  if (n >= 35) return 'rate-mid'
  return 'rate-low'
}

function occupyRateClass(rate) {
  const n = Number(rate) || 0
  if (n >= 70) return 'rate-low'
  if (n >= 40) return 'rate-mid'
  return 'rate-high'
}

function historyTagType(level) {
  if (level === 'warning') return 'warning'
  if (level === 'success') return 'success'
  if (level === 'missing') return 'danger'
  if (level === 'info' || level === 'normal') return 'info'
  return 'info'
}

function eqStatusText(s) {
  return getEquipmentStatusText(s)
}

function eqStatusType(s) {
  if (s === 'AVAILABLE') return 'success'
  if (s === 'RENTED') return 'warning'
  if (s === 'MAINTENANCE') return 'danger'
  return 'info'
}

let scheduleLoadGen = 0
let vacancyLoadGen = 0
let historyLoadGen = 0
let loadingRequestSeq = 0

const emptySchedule = () => ({ dates: [], rows: [], summary: null, orderDetails: {} })
const emptyVacancy = () => ({ categories: [], equipment: [], suggestions: [], summary: null })
const emptyHistory = () => ({ equipment: [], categories: [], summary: null })

async function loadCategories() {
  try {
    const res = await getCategoryList()
    categories.value = Array.isArray(res.data) ? res.data : []
  } catch {
    categories.value = []
  }
}

async function loadSchedule() {
  const gen = ++scheduleLoadGen
  const loadingSeq = ++loadingRequestSeq
  const requestedToday = formatLocalDate()
  todayStr.value = requestedToday
  const params = {
    startDate: requestedToday,
    endDate: addDays(requestedToday, horizon.value - 1),
    categoryId: categoryId.value || undefined,
    keyword: keyword.value || undefined
  }
  loading.value = true
  try {
    const res = await getScheduleOverview(params)
    if (gen !== scheduleLoadGen) return
    const data = res.data && typeof res.data === 'object' ? res.data : emptySchedule()
    schedule.value = normalizeScheduleOverview({ ...emptySchedule(), ...data })
    collapsedIdle.value = ensureIdleGroupsCollapsed(schedule.value.rows, collapsedIdle.value)
    await nextTick()
    if (gen !== scheduleLoadGen) return
    scheduleScrollLeft.value = 0
    ganttScrollRef.value?.scrollTo({ left: 0 })
  } catch (e) {
    if (gen !== scheduleLoadGen) return
    schedule.value = emptySchedule()
    ElMessage.error(e?.message || '加载档期失败')
  } finally {
    if (loadingSeq === loadingRequestSeq) loading.value = false
  }
}

async function loadVacancy() {
  const gen = ++vacancyLoadGen
  const loadingSeq = ++loadingRequestSeq
  const params = {
    horizonDays: vacancyHorizon.value,
    categoryId: categoryId.value || undefined
  }
  loading.value = true
  try {
    const res = await getVacancyInsights(params)
    if (gen !== vacancyLoadGen) return
    const data = res.data && typeof res.data === 'object' ? res.data : emptyVacancy()
    vacancy.value = {
      ...emptyVacancy(),
      ...data,
      categories: Array.isArray(data.categories) ? data.categories : [],
      equipment: Array.isArray(data.equipment) ? data.equipment : [],
      suggestions: Array.isArray(data.suggestions) ? data.suggestions : []
    }
  } catch (e) {
    if (gen !== vacancyLoadGen) return
    vacancy.value = emptyVacancy()
    ElMessage.error(e?.message || '加载空置建议失败')
  } finally {
    if (loadingSeq === loadingRequestSeq) loading.value = false
  }
}

async function loadHistory() {
  const gen = ++historyLoadGen
  const loadingSeq = ++loadingRequestSeq
  const params = {
    categoryId: categoryId.value || undefined,
    keyword: keyword.value || undefined
  }
  loading.value = true
  try {
    const res = await getHistoryPerformance(params)
    if (gen !== historyLoadGen) return
    const data = res.data && typeof res.data === 'object' ? res.data : emptyHistory()
    history.value = {
      ...emptyHistory(),
      ...data,
      equipment: Array.isArray(data.equipment) ? data.equipment : [],
      categories: Array.isArray(data.categories) ? data.categories : []
    }
  } catch (e) {
    if (gen !== historyLoadGen) return
    history.value = emptyHistory()
    ElMessage.error(e?.message || '加载历史表现失败')
  } finally {
    if (loadingSeq === loadingRequestSeq) loading.value = false
  }
}

function onHorizonChange() {
  loadSchedule()
}

function onTabChange(name) {
  if (name === 'schedule') loadSchedule()
  else if (name === 'vacancy') loadVacancy()
  else loadHistory()
}

function refresh() {
  if (activeTab.value === 'schedule') loadSchedule()
  else if (activeTab.value === 'vacancy') loadVacancy()
  else loadHistory()
}

function handleOptimizationChanged() {
  window.dispatchEvent(new CustomEvent('schedule-optimization-refresh'))
  loadSchedule()
}

function resetScheduleFilters() {
  categoryId.value = null
  keyword.value = ''
  onlyOptimizations.value = false
  collapsedIdle.value = ensureIdleGroupsCollapsed(schedule.value.rows)
  if (activeTab.value === 'schedule') horizon.value = defaultScheduleHorizon(isMobile.value)
  refresh()
}

onMounted(async () => {
  await loadCategories()
  refresh()
})
</script>

<style scoped>
.tool-sort { width: 158px; }
.optimization-only { margin-right: 0; }
.idle-toggle { margin-left: auto; border: 0; border-radius: 6px; padding: 4px 8px; font: inherit; font-size: 11px; color: var(--workbench-text-muted); background: var(--workbench-canvas); cursor: pointer; white-space: nowrap; }
.idle-toggle:focus-visible { outline: 2px solid var(--workbench-primary); outline-offset: 2px; }
.badge.rental { background: var(--workbench-primary-soft); color: var(--workbench-primary); }
.badge.optimization-consolidation { background: #ede9fe; color: #6d28d9; }
.gantt-row.optimization-consolidation .gantt-info,
.mobile-schedule-device.optimization-consolidation { box-shadow: inset 4px 0 0 #8b5cf6; }
.gantt-row.window-idle .eq-name { color: var(--workbench-text-muted); }

.schedule-board {
  --schedule-direct-ship: #047857;
}

.guide-btn {
  font-weight: 650 !important;
  color: var(--workbench-primary) !important;
  border-color: var(--workbench-primary-border) !important;
  background: var(--workbench-primary-soft) !important;
}
.guide-btn:hover {
  color: var(--workbench-primary-hover) !important;
  border-color: var(--workbench-primary) !important;
  background: var(--workbench-primary-soft-hover) !important;
}

.board-tabs {
  margin-top: 4px;
}
.schedule-route-surface {
  min-width: 0;
  overflow: visible;
}
.schedule-route-surface :deep(.workbench-data-surface__body) {
  min-width: 0;
  overflow: visible;
}
.board-tabs :deep(.el-tabs__header) {
  margin-bottom: 12px;
}

.toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin-bottom: 14px;
}
.tool-select { width: 200px; }
.tool-search { width: 160px; }
.schedule-reset-action {
  height: 40px;
  min-height: 40px;
  margin-left: 0 !important;
  border: 1px solid color-mix(in srgb, var(--workbench-primary) 34%, var(--workbench-divider)) !important;
  border-radius: 12px !important;
  background: color-mix(in srgb, var(--workbench-primary) 8%, var(--workbench-surface)) !important;
  color: var(--workbench-primary) !important;
  box-shadow: none !important;
}
.schedule-reset-action:hover,
.schedule-reset-action:focus-visible {
  border-color: color-mix(in srgb, var(--workbench-primary) 58%, var(--workbench-divider)) !important;
  background: color-mix(in srgb, var(--workbench-primary) 14%, var(--workbench-surface)) !important;
}
.schedule-reset-icon { display: none; font-size: 16px; }
.schedule-reset-icon + .schedule-reset-label { margin-left: 0 !important; }

@media (min-width: 768px) {
  .schedule-query-action,
  .schedule-reset-action {
    width: 64px;
    padding-inline: 0 !important;
  }
}
.status-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 18px;
  padding: 10px 14px;
  margin-bottom: 12px;
  background: var(--workbench-surface-raised);
  border: 1px solid var(--workbench-divider);
  border-radius: 10px;
}
.status-item {
  display: inline-flex;
  align-items: baseline;
  gap: 6px;
}
.status-item em {
  font-style: normal;
  font-size: 18px;
  font-weight: 700;
  color: var(--workbench-text);
  font-variant-numeric: tabular-nums;
}
.status-item span {
  font-size: 12px;
  color: var(--workbench-text-muted);
}
.status-item.ok em { color: var(--workbench-success); }
.status-item.danger em { color: var(--workbench-danger); }
.status-item.warning em { color: var(--workbench-warning); }
.rule-tip {
  margin-left: auto;
  font-size: 12px;
  color: var(--workbench-text-muted);
}
.legend {
  margin-left: auto;
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  font-size: 12px;
  color: var(--workbench-text-muted);
}
.lg {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.swatch {
  width: 12px;
  height: 12px;
  border-radius: 3px;
  display: inline-block;
}
.swatch.vacant { background: var(--workbench-canvas); border: 1px solid var(--workbench-divider); }
.swatch.rent { background: #3b82f6; }
.swatch.send { background: #8b5cf6; }
.swatch.return { background: #f59e0b; }
.swatch.direct-ship-planned { background: var(--schedule-direct-ship); box-shadow: inset 0 0 0 2px rgba(255,255,255,.45); }
.swatch.maintenance,
.swatch.broken { background: #94a3b8; }
.swatch.overlap {
  background: repeating-linear-gradient(-45deg, #ef4444, #ef4444 4px, #fca5a5 4px, #fca5a5 8px);
  position: relative;
}

.gantt {
  --schedule-info-width: 220px;
  --schedule-day-width: 44px;
  border: 1px solid var(--workbench-divider);
  border-radius: 12px;
  overflow: visible;
  background: var(--workbench-surface);
  width: 100%;
  min-width: 0;
}
.gantt-scroll {
  overflow-x: auto;
  overflow-y: hidden;
  overscroll-behavior-x: contain;
  scrollbar-gutter: stable;
  width: 100%;
  max-width: 100%;
}
.gantt-inner {
  width: max-content;
  min-width: 100%;
}

.gantt-row {
  display: grid;
  grid-template-columns: var(--schedule-info-width) max-content;
  align-items: stretch;
}
.gantt-head {
  position: sticky;
  top: var(--schedule-sticky-top, var(--workbench-header-height));
  z-index: 30;
  display: grid;
  grid-template-columns: var(--schedule-info-width) minmax(0, 1fr);
  width: 100%;
  box-sizing: border-box;
  background: var(--workbench-surface-raised);
  border-bottom: 1px solid var(--workbench-divider);
  box-shadow: 0 2px 4px color-mix(in srgb, var(--workbench-text) 8%, transparent);
}
.gantt-head-days {
  min-width: 0;
  overflow: hidden;
}
.gantt-head-days .gantt-days {
  will-change: transform;
}
.head-label {
  font-size: 12px;
  font-weight: 600;
  color: var(--workbench-text-muted);
  padding: 10px 12px;
  display: flex;
  align-items: center;
}

.gantt-info {
  position: sticky;
  left: 0;
  z-index: 2;
  background: var(--workbench-surface);
  border-right: 1px solid var(--workbench-divider);
  padding: 6px 10px;
  min-height: 44px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 3px;
}
.gantt-head .gantt-info {
  z-index: 11;
  background: var(--workbench-surface-raised);
}
.sn {
  font-family: ui-monospace, 'SF Mono', Menlo, monospace;
  font-size: 12px;
  font-weight: 400;
  color: var(--workbench-text-muted);
  letter-spacing: -0.02em;
  line-height: 1.35;
  word-break: break-all;
}
.eq-name {
  font-size: 14px;
  font-weight: 400;
  color: var(--workbench-text);
  line-height: 1.35;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.eq-cell {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.eq-cell .eq-name {
  font-size: 14px;
  font-weight: 400;
  color: var(--workbench-text);
  line-height: 1.35;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.eq-cell .sn {
  font-size: 12px;
  font-weight: 400;
  color: var(--workbench-text-muted);
  line-height: 1.3;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  word-break: normal;
}
.meta {
  display: flex;
  gap: 4px;
  flex-wrap: wrap;
}
.badge {
  font-size: 10px;
  line-height: 1;
  padding: 3px 6px;
  border-radius: 999px;
  font-weight: 600;
}
.badge.occ { background: var(--workbench-primary-soft); color: var(--workbench-primary); }
.badge.free { background: var(--workbench-surface-raised); color: var(--workbench-success); }
.badge.danger { background: var(--workbench-surface-raised); color: var(--workbench-danger); }
.badge.optimization-warning { background: color-mix(in srgb, var(--workbench-warning) 14%, var(--workbench-surface)); color: #b45309; }
.gantt-row.optimization-direct .gantt-info,
.mobile-schedule-device.optimization-direct { box-shadow: inset 4px 0 0 var(--workbench-warning); }
.gantt-row.optimization-conflict .gantt-info,
.mobile-schedule-device.optimization-conflict { box-shadow: inset 4px 0 0 var(--workbench-danger); }

.gantt-days {
  display: grid;
  grid-template-columns: repeat(var(--days), var(--schedule-day-width));
  width: max-content;
  min-width: max-content;
}

.day-head {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  padding: 8px 0;
  border-right: 1px solid transparent;
}
.day-head.weekend { background: color-mix(in srgb, var(--workbench-warning) 8%, transparent); }
.day-head.today .dh-num {
  background: var(--workbench-primary);
  color: var(--workbench-on-primary);
  border-radius: 999px;
  width: 22px;
  height: 22px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.dh-week {
  font-size: 10px;
  color: var(--workbench-text-muted);
  line-height: 1;
}
.dh-num {
  font-size: 13px;
  font-weight: 700;
  color: var(--workbench-text);
  font-variant-numeric: tabular-nums;
  line-height: 1.2;
}

.gantt-group,
.cat-group-bar {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  box-sizing: border-box;
  padding: 8px 14px 8px 12px;
  background: var(--workbench-surface-raised);
  border-top: 1px solid var(--workbench-divider);
  border-bottom: 1px solid var(--workbench-divider);
  position: sticky;
  left: 0;
  z-index: 3;
}
.gantt-group .group-mark,
.cat-group-bar .group-mark {
  width: 3px;
  height: 14px;
  border-radius: 2px;
  background: var(--workbench-text-muted);
  flex-shrink: 0;
}
.gantt-group .group-name,
.cat-group-bar .group-name,
.hist-group-head .group-name {
  font-size: 13px;
  font-weight: 700;
}
.gantt-group .group-count,
.cat-group-bar .group-count {
  font-size: 11px;
  font-weight: 600;
  color: var(--workbench-text-muted);
  background: var(--workbench-canvas);
  border-radius: 999px;
  padding: 2px 8px;
}

.gantt-row {
  border-bottom: 1px solid var(--workbench-divider);
  transition: background 0.15s;
}
.gantt-row:hover,
.gantt-row:hover .gantt-info {
  background: var(--workbench-surface-raised);
}
.gantt-row.conflict .gantt-info {
  box-shadow: inset 3px 0 0 var(--workbench-danger);
}

.day-cell {
  appearance: none;
  display: block;
  width: auto;
  height: 28px;
  margin: 8px 1px;
  padding: 0;
  border-radius: 2px;
  border: 0;
  background: #e8edf3;
  color: transparent;
  font: inherit;
  font-size: 11px;
  font-weight: 750;
  cursor: default;
}
.day-cell:disabled { opacity: 1; }
.day-cell > span { display: none; }
.day-cell.weekend {
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--workbench-warning) 12%, transparent);
}
.day-cell.today {
  outline: 1px solid color-mix(in srgb, var(--workbench-primary) 35%, transparent);
  outline-offset: -1px;
}
.day-cell.clickable {
  cursor: pointer;
}
.day-cell.clickable:hover {
  filter: brightness(1.08);
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--workbench-primary) 28%, transparent);
}

.schedule-order-tooltip {
  display: grid;
  gap: 3px;
  max-width: 320px;
  line-height: 1.45;
  white-space: normal;
}

/* 档期订单详情弹窗 */
.cell-detail .cd-head {
  margin-bottom: 14px;
}
.cell-detail .cd-title {
  font-size: 15px;
  font-weight: 600;
  color: var(--text-1);
}
.cell-detail .cd-sub {
  margin-top: 2px;
  font-size: 12px;
  color: var(--text-3);
}
.cell-detail .cd-tags {
  margin-top: 8px;
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}
/* 一行一条，标签定宽不换行，避免 el-descriptions 竖排把弹窗撑得很长 */
.cell-detail .cd-list {
  border-top: 1px solid var(--border-light);
}
.cell-detail .cd-line {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 0;
  border-bottom: 1px solid var(--border-light);
  font-size: 13px;
  line-height: 20px;
}
.cell-detail .cd-k {
  flex: 0 0 64px;
  color: var(--text-3);
  white-space: nowrap;
}
.cell-detail .cd-v {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  color: var(--text-1);
}
.cell-detail .cd-v .el-button.is-link {
  height: auto;
  padding: 0;
}
.cell-detail .cd-remark {
  white-space: normal;
  word-break: break-all;
}
.cell-detail .cd-address {
  align-self: flex-start;
  display: block;
  white-space: normal;
  overflow-wrap: anywhere;
  word-break: break-word;
}
.cell-detail .cd-copy {
  cursor: pointer;
  border-bottom: 1px dashed var(--border);
}
.cell-detail .cd-copy:hover {
  color: var(--primary);
}
.cell-detail .cd-muted {
  color: var(--text-3);
}
.cell-detail .cd-money {
  color: var(--workbench-danger);
  font-weight: 600;
}
.cell-detail .cd-profit {
  color: var(--workbench-success);
  font-weight: 600;
}

.st-vacant { background: #e8edf3; }
.st-rent { background: #3b82f6; }
.st-send { background: #8b5cf6; }
.st-return { background: #f59e0b; }
.st-maintenance,
.st-broken { background: #94a3b8; }
.st-overlap {
  background: repeating-linear-gradient(-45deg, #ef4444, #ef4444 4px, #fca5a5 4px, #fca5a5 8px);
}
.st-direct_ship_planned {
  background: var(--schedule-direct-ship) !important;
  box-shadow: inset 0 0 0 2px rgba(255,255,255,.34);
}

.day-cell.bar-mid,
.day-cell.bar-start,
.day-cell.bar-end,
.day-cell.bar-alone {
  margin-left: 0;
  margin-right: 0;
}
.day-cell.bar-mid { border-radius: 0; }
.day-cell.bar-start { border-radius: 5px 0 0 5px; margin-left: 1px; }
.day-cell.bar-end { border-radius: 0 5px 5px 0; margin-right: 1px; }
.day-cell.bar-alone { border-radius: 5px; margin-left: 1px; margin-right: 1px; }

.mobile-schedule-overview {
  display: flex;
  flex-direction: column;
  gap: 14px;
  width: 100%;
  min-width: 0;
}
.mobile-schedule-segment {
  width: 100%;
  min-width: 0;
  box-sizing: border-box;
  border: 1px solid var(--workbench-divider);
  border-radius: 12px;
  background: var(--workbench-surface);
}
.mobile-schedule-range {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 10px;
  color: var(--workbench-text);
  background: var(--workbench-surface-raised);
  border-radius: 11px 11px 0 0;
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}
.mobile-schedule-range strong {
  font-size: 12px;
}
.mobile-schedule-range span {
  color: var(--workbench-text-muted);
}
.mobile-schedule-head {
  position: sticky;
  top: var(--schedule-sticky-top, var(--workbench-header-height));
  z-index: 24;
  padding: 0 6px;
  background: var(--workbench-surface-raised);
  border-top: 1px solid var(--workbench-divider);
  border-bottom: 1px solid var(--workbench-divider);
  box-shadow: 0 2px 4px color-mix(in srgb, var(--workbench-text) 8%, transparent);
}
.mobile-schedule-day-grid,
.mobile-schedule-state-grid {
  display: grid;
  grid-template-columns: repeat(var(--segment-days), minmax(0, 1fr));
  width: 100%;
  min-width: 0;
  box-sizing: border-box;
}
.mobile-schedule-day-grid {
  gap: 1px;
}
.mobile-schedule-day {
  display: flex;
  min-width: 0;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  padding: 5px 0;
  overflow: hidden;
  color: var(--workbench-text-muted);
  font-variant-numeric: tabular-nums;
}
.mobile-schedule-day span {
  font-size: 8px;
  line-height: 1;
}
.mobile-schedule-day b {
  font-size: 10px;
  line-height: 1;
  color: var(--workbench-text);
}
.mobile-schedule-day.weekend {
  background: color-mix(in srgb, var(--workbench-warning) 8%, transparent);
}
.mobile-schedule-day.today b {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  border-radius: 999px;
  color: var(--workbench-on-primary);
  background: var(--workbench-primary);
}
.mobile-schedule-devices,
.mobile-schedule-group,
.mobile-schedule-device,
.mobile-schedule-device-copy {
  min-width: 0;
}
.mobile-schedule-group {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 7px 10px;
  color: var(--workbench-text);
  background: var(--workbench-surface-raised);
  border-bottom: 1px solid var(--workbench-divider);
}
.mobile-schedule-group .group-mark {
  width: 3px;
  height: 13px;
  flex: none;
  border-radius: 2px;
  background: var(--workbench-text-muted);
}
.mobile-schedule-group .group-name {
  font-size: 11px;
  font-weight: 700;
}
.mobile-schedule-group .group-count {
  padding: 1px 6px;
  border-radius: 999px;
  color: var(--workbench-text-muted);
  background: var(--workbench-canvas);
  font-size: 9px;
  font-weight: 600;
}
.mobile-schedule-device {
  border-bottom: 1px solid var(--workbench-divider);
}
.mobile-schedule-device:last-child {
  border-bottom: 0;
}
.mobile-schedule-device.conflict {
  box-shadow: inset 3px 0 0 var(--workbench-danger);
}
.mobile-schedule-device-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 10px 7px;
}
.mobile-schedule-device-copy {
  flex: 1;
}
.mobile-schedule-equipment-name {
  color: var(--workbench-text);
  font-size: 12px;
  font-weight: 650;
  line-height: 1.4;
  white-space: normal;
  overflow-wrap: anywhere;
}
.mobile-schedule-device-head .sn {
  margin-top: 2px;
  font-size: 10px;
}
.mobile-schedule-device-head .meta {
  flex: none;
  align-items: flex-start;
  justify-content: flex-end;
  max-width: 42%;
}
.mobile-schedule-state-grid {
  gap: 2px;
  padding: 0 6px 8px;
}
.mobile-schedule-cell {
  appearance: none;
  width: 100%;
  min-width: 0;
  height: 30px;
  box-sizing: border-box;
  margin: 0;
  padding: 0;
  overflow: hidden;
  border: 1px solid var(--workbench-divider);
  border-radius: 3px;
  color: var(--workbench-text-muted);
  background: var(--workbench-canvas);
  font: inherit;
  font-size: 9px;
  font-weight: 750;
  cursor: default;
}
.mobile-schedule-cell:disabled { opacity: 1; }
.mobile-schedule-cell.st-vacant { background: #e8edf3; }
.mobile-schedule-cell.st-rent { border-color: #3b82f6; background: #3b82f6; color: var(--workbench-on-primary); }
.mobile-schedule-cell.st-send { border-color: #8b5cf6; background: #8b5cf6; color: var(--workbench-on-primary); }
.mobile-schedule-cell.st-return { border-color: #f59e0b; background: #f59e0b; color: var(--workbench-on-primary); }
.mobile-schedule-cell.st-direct_ship_planned {
  border-color: var(--schedule-direct-ship);
  background: var(--schedule-direct-ship);
  color: var(--workbench-on-primary);
  box-shadow: inset 0 0 0 2px rgba(255,255,255,.54);
}
.mobile-schedule-cell.st-maintenance,
.mobile-schedule-cell.st-broken { border-color: #94a3b8; background: #94a3b8; color: var(--workbench-on-primary); }
.mobile-schedule-cell.st-overlap {
  border-color: #ef4444;
  background: repeating-linear-gradient(-45deg, #ef4444, #ef4444 4px, #fca5a5 4px, #fca5a5 8px);
  color: var(--workbench-on-primary);
}
.mobile-schedule-cell.weekend {
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--workbench-warning) 12%, transparent);
}
.mobile-schedule-cell.today {
  outline: 1px solid color-mix(in srgb, var(--workbench-primary) 35%, transparent);
  outline-offset: -1px;
}
.mobile-schedule-cell.has-detail {
  box-shadow: inset 0 -2px 0 color-mix(in srgb, currentColor 28%, transparent);
}
.mobile-schedule-cell.bar-mid { border-radius: 0; }
.mobile-schedule-cell.bar-start { border-radius: 4px 0 0 4px; }
.mobile-schedule-cell.bar-end { border-radius: 0 4px 4px 0; }
.mobile-schedule-cell.bar-alone { border-radius: 4px; }
.st-unknown {
  color: var(--workbench-text-muted);
  background: var(--workbench-surface-raised);
  border-style: dashed;
}

.empty-wrap { padding: 40px 0; }
.empty-wrap.soft { padding: 16px 0 24px; }

.section-block { margin-top: 20px; }
.section-title {
  font-size: 13px;
  font-weight: 700;
  color: var(--workbench-text);
  margin-bottom: 10px;
  letter-spacing: 0.02em;
}
.section-note {
  margin: -4px 0 12px;
  font-size: 12px;
  color: var(--workbench-text-muted);
  line-height: 1.5;
}
.hist-cat-table {
  margin-bottom: 4px;
  width: 100%;
}
.panel :deep(.el-table__header .cell) {
  white-space: nowrap;
}

.vac-groups,
.hist-groups {
  display: flex;
  flex-direction: column;
  gap: 14px;
  align-items: stretch;
  width: 100%;
}
.vac-block {
  border: 1px solid var(--workbench-divider);
  border-radius: 8px;
  background: var(--workbench-surface);
  width: 100%;
}
.hist-group {
  border: 1px solid var(--workbench-divider);
  border-radius: 8px;
  background: var(--workbench-surface);
  width: 100%;
}
.vac-block .cat-group-bar {
  position: static;
  border-radius: 8px 8px 0 0;
}
.hist-group-head {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 14px 8px 12px;
  background: var(--workbench-surface-raised);
  border-bottom: 1px solid var(--workbench-divider);
  border-radius: 8px 8px 0 0;
}
.hist-group-head .group-mark {
  width: 3px;
  height: 14px;
  border-radius: 2px;
  background: var(--workbench-text-muted);
  flex-shrink: 0;
}
.gantt-group .group-name,
.cat-group-bar .group-name,
.hist-group-head .group-name {
  color: var(--workbench-text);
}
.hist-group-head .group-count {
  font-size: 11px;
  font-weight: 600;
  color: var(--workbench-text-muted);
  background: var(--workbench-divider);
  border-radius: 999px;
  padding: 2px 8px;
}
.hist-group-head .group-stat {
  margin-left: auto;
  font-size: 12px;
  color: var(--workbench-text-muted);
  font-variant-numeric: tabular-nums;
}
.hist-group-head .group-sug {
  flex-shrink: 0;
}

.detail-eq-table {
  --el-table-border-color: var(--workbench-divider);
}
.detail-eq-table :deep(.el-table__header .cell) {
  white-space: nowrap;
  line-height: 1.4;
  padding: 0 8px;
}
.detail-eq-table :deep(.eq-name),
.gantt-info .eq-name {
  font-size: 14px;
  font-weight: 400;
  color: var(--workbench-text);
}
.detail-eq-table :deep(.eq-cell .sn),
.gantt-info .sn {
  font-size: 12px;
  font-weight: 400;
  color: var(--workbench-text-muted);
}
.vac-block :deep(.detail-eq-table),
.hist-group :deep(.detail-eq-table) {
  width: 100% !important;
}
.vac-block :deep(.detail-eq-table.el-table--border),
.hist-group :deep(.detail-eq-table.el-table--border) {
  border-left: none;
  border-right: none;
  border-bottom: none;
  border-radius: 0 0 8px 8px;
}
.detail-eq-table :deep(.el-table__inner-wrapper::before) {
  display: none;
}
.vac-block :deep(.detail-eq-table .el-table__header-wrapper),
.vac-block :deep(.detail-eq-table .el-table__body-wrapper),
.hist-group :deep(.detail-eq-table .el-table__header-wrapper),
.hist-group :deep(.detail-eq-table .el-table__body-wrapper) {
  width: 100% !important;
}
.vac-block :deep(.detail-eq-table .el-table__cell),
.hist-group :deep(.detail-eq-table .el-table__cell) {
  box-sizing: border-box;
}

.suggest-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 10px;
  padding-top: 4px;
}
.suggest-collapse {
  border: none;
  --el-collapse-header-height: 44px;
}
.suggest-collapse :deep(.el-collapse-item__header) {
  font-size: 13px;
  font-weight: 700;
  color: var(--workbench-text);
  background: var(--workbench-surface-raised);
  border: 1px solid var(--workbench-divider);
  border-radius: 10px;
  padding: 0 14px;
  height: 44px;
  line-height: 44px;
}
.suggest-collapse :deep(.el-collapse-item__header.is-active) {
  border-radius: 10px 10px 0 0;
  border-bottom-color: transparent;
}
.suggest-collapse :deep(.el-collapse-item__wrap) {
  border: 1px solid var(--workbench-divider);
  border-top: none;
  border-radius: 0 0 10px 10px;
  background: var(--workbench-surface);
}
.suggest-collapse :deep(.el-collapse-item__content) {
  padding: 12px 14px 14px;
}
.suggest-collapse :deep(.el-collapse-item__arrow) {
  margin: 0 0 0 8px;
  color: var(--workbench-text-muted);
}
.collapse-title {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
.suggest-card {
  padding: 12px 14px;
  border: 1px solid var(--workbench-divider);
  border-radius: 10px;
  background: var(--workbench-surface);
}
.suggest-card.type-last_minute,
.suggest-card.type-discount,
.suggest-card.type-soft_discount {
  border-left: 4px solid var(--workbench-warning);
  background: var(--workbench-surface-raised);
}
.suggest-card.type-weekend_premium,
.suggest-card.type-premium,
.suggest-card.type-soft_premium {
  border-left: 4px solid var(--workbench-success);
  background: var(--workbench-surface-raised);
}
.suggest-card.type-long_vacant {
  border-left: 4px solid var(--workbench-danger);
  background: var(--workbench-surface-raised);
}
.suggest-card.type-hold {
  border-left: 4px solid var(--workbench-divider);
  background: var(--workbench-surface-raised);
}
.suggest-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 8px;
}
.suggest-cat {
  font-size: 13px;
  font-weight: 700;
  color: var(--workbench-text);
}
.suggest-adj {
  font-size: 14px;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
}
.suggest-adj.adj-down { color: var(--workbench-warning); }
.suggest-adj.adj-up { color: var(--workbench-success); }
.suggest-adj.adj-flat { color: var(--workbench-text-muted); }
.suggest-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 8px;
}
.suggest-msg {
  font-size: 12px;
  color: var(--workbench-text-muted);
  line-height: 1.55;
}
.suggest-reasons {
  margin: 8px 0 0;
  padding-left: 16px;
  font-size: 12px;
  color: var(--workbench-text-muted);
  line-height: 1.55;
}
.suggest-reasons li + li {
  margin-top: 2px;
}
.suggest-price-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-top: 10px;
}
.suggest-price {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 4px;
}
.suggest-price .plabel {
  font-size: 11px;
  color: var(--workbench-text-muted);
  min-width: 48px;
}
.suggest-price .now {
  font-size: 16px;
  font-weight: 800;
  color: var(--workbench-text);
  font-variant-numeric: tabular-nums;
}
.suggest-price .base {
  font-size: 12px;
  color: var(--workbench-text-muted);
  text-decoration: line-through;
}
.suggest-price .pref {
  font-size: 12px;
  color: var(--workbench-text);
  margin-left: auto;
}
.suggest-price-hint {
  margin-top: 6px;
  font-size: 12px;
  color: var(--workbench-text-muted);
}
.suggest-cost {
  margin-top: 4px;
  font-size: 12px;
  color: var(--workbench-text-muted);
}
.tier-prices {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 6px;
  margin-top: 10px;
}
.tier-item {
  border: 1px solid var(--workbench-divider);
  border-radius: 8px;
  padding: 6px 6px 7px;
  background: var(--workbench-surface);
  text-align: center;
}
.tier-item.missing {
  opacity: 0.55;
}
.tier-days {
  font-size: 11px;
  color: var(--workbench-text-muted);
  font-weight: 600;
}
.tier-now {
  margin-top: 2px;
  font-size: 14px;
  font-weight: 800;
  color: var(--workbench-text);
  font-variant-numeric: tabular-nums;
}
.tier-base {
  font-size: 10px;
  color: var(--workbench-text-muted);
  text-decoration: line-through;
}
.tier-adj {
  margin-top: 2px;
  font-size: 11px;
  font-weight: 700;
}
.tier-warn {
  margin-top: 2px;
  font-size: 10px;
  color: var(--workbench-warning);
  font-weight: 600;
}
.tier-missing {
  margin-top: 8px;
  font-size: 11px;
  color: var(--workbench-text-muted);
}

.rate-high { color: var(--workbench-danger); font-weight: 700; }
.rate-mid { color: var(--workbench-warning); font-weight: 600; }
.rate-low { color: var(--workbench-success); }
.muted { color: var(--workbench-text-muted); }

.guide h4 {
  margin: 14px 0 6px;
  font-size: 14px;
  color: var(--workbench-text);
}
.guide h4:first-child { margin-top: 0; }
.guide p, .guide li {
  font-size: 13px;
  color: var(--workbench-text);
  line-height: 1.65;
}
.guide ul {
  margin: 0;
  padding-left: 18px;
}
.guide-note {
  margin-top: 12px;
  padding: 8px 10px;
  background: var(--workbench-surface-raised);
  border-radius: 8px;
  color: var(--workbench-text-muted) !important;
}

@media (max-width: 767px) {
  .schedule-board { --schedule-sticky-top: 62px; }
  .toolbar :deep(.workbench-filter-bar__primary) {
    display: grid !important;
    grid-template-columns: minmax(0, 1fr) auto auto !important;
    align-items: center;
    gap: 8px !important;
  }
  .toolbar :deep(.tool-select) {
    grid-column: 1;
    grid-row: 1;
    width: 100% !important;
  }
  .toolbar :deep(.el-radio-group) {
    grid-column: 2 / 4;
    grid-row: 1;
    flex-wrap: nowrap;
  }
  .toolbar :deep(.el-radio-button__inner) {
    display: inline-flex;
    min-height: 44px;
    height: 44px;
    align-items: center;
    padding-inline: 10px;
  }
  .toolbar :deep(.el-radio-button:first-child .el-radio-button__inner) { border-radius: 10px 0 0 10px !important; }
  .toolbar :deep(.el-radio-button:last-child .el-radio-button__inner) { border-radius: 0 10px 10px 0 !important; }
  .toolbar :deep(.tool-search) {
    grid-column: 1;
    grid-row: 2;
    width: 100% !important;
  }
  .toolbar :deep(.schedule-query-action) {
    grid-column: 2;
    grid-row: 2;
    min-width: 72px;
    margin: 0;
  }
  .toolbar :deep(.schedule-reset-action) {
    grid-column: 3;
    grid-row: 2;
    height: 44px;
    min-height: 44px;
    min-width: 60px;
    border-radius: 10px !important;
    border-color: color-mix(in srgb, var(--workbench-primary) 34%, var(--workbench-divider)) !important;
    background: color-mix(in srgb, var(--workbench-primary) 8%, var(--workbench-surface)) !important;
    color: var(--workbench-primary) !important;
  }
  .tool-select,
  .tool-search { width: 100%; }
  .schedule-status-bar {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 7px;
    padding: 8px;
  }
  .schedule-status-bar .status-item {
    min-width: 0;
    flex-direction: column;
    align-items: center;
    gap: 2px;
    text-align: center;
  }
  .schedule-status-bar .status-item em {
    font-size: clamp(14px, 4.4vw, 17px);
    line-height: 1.1;
  }
  .schedule-status-bar .status-item span {
    max-width: 100%;
    overflow: hidden;
    font-size: 9px;
    line-height: 1.2;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .schedule-status-bar .legend {
    display: grid;
    grid-column: 1 / -1;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 6px 8px;
    width: 100%;
    margin: 0;
    padding-top: 7px;
    border-top: 1px solid var(--workbench-divider);
  }
  .schedule-status-bar .lg {
    min-width: 0;
    gap: 3px;
    font-size: 9px;
    white-space: nowrap;
  }
  .schedule-status-bar .swatch {
    width: 9px;
    height: 9px;
    flex: none;
  }
  .legend { margin-left: 0; width: 100%; }
  .rule-tip { margin-left: 0; }
}

@media (max-width: 339px) {
  .toolbar :deep(.schedule-reset-action) {
    width: 44px;
    min-width: 44px;
    padding-inline: 0 !important;
  }
  .toolbar :deep(.schedule-reset-icon) { display: inline-flex; }
  .toolbar :deep(.schedule-reset-label) { display: none; }
}
</style>
