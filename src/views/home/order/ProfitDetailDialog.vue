<template>
  <el-dialog
    v-model="visible"
    title="利润计算明细"
    width="min(650px, calc(100vw - 32px))"
    class="profit-detail-dialog workbench-sheet workbench-sheet--wide"
    align-center
    append-to-body
    destroy-on-close
  >
    <div v-if="loading" class="profit-detail-loading" data-profit-detail-loading aria-label="利润明细加载中">
      <el-skeleton :rows="6" animated />
    </div>

    <div v-else-if="error" class="profit-detail-error" data-profit-detail-error>
      <el-alert :title="error" type="error" :closable="false" show-icon />
      <el-button type="primary" plain @click="emit('retry')">重新加载</el-button>
    </div>

    <template v-else>
      <el-descriptions :column="1" border>
        <!-- C 是订单实收（租金 + 配件），A / D / F 都以它为基数；
             有配件时把构成拆出来，否则运营看到 ¥160 会去和订单里的租金 ¥140 对不上 -->
        <el-descriptions-item label="C 总租金">
          ¥{{ detail.C ?? '-' }}
          <span v-if="Number(detail.accessoryFee) > 0" class="profit-detail-note">
            （租金 ¥{{ detail.rentOnly }} + 配件 ¥{{ Number(detail.accessoryFee).toFixed(3) }}）
          </span>
          <span v-if="detail.incomeUserName" class="profit-detail-note">归属：{{ detail.incomeUserName }}</span>
        </el-descriptions-item>
        <el-descriptions-item label="B 快递成本">
          <span v-if="Number(detail.B) > 0">¥{{ detail.B }}</span>
          <span v-else>¥0</span>
          <span v-if="detail.expressUserName" class="profit-detail-note">归属：{{ detail.expressUserName }}</span>
        </el-descriptions-item>
        <el-descriptions-item label="A 押金服务费">
          <span v-if="Number(detail.A) > 0">{{ detail.A_desc }} = ¥{{ detail.A }}</span>
          <span v-else>¥0</span>
          <div v-if="Number(detail.depositRateCost) > 0 || Number(detail.depositFixedFee) > 0">
            按费率计费：¥{{ detail.depositRateCost }}；每单固定免押费用：¥{{ detail.depositFixedFee }}
          </div>
          <span v-if="detail.depositFeeUserName" class="profit-detail-note">归属：{{ detail.depositFeeUserName }}</span>
        </el-descriptions-item>
        <el-descriptions-item label="D 平台软件服务费">
          <span v-if="Number(detail.D) > 0">{{ detail.D_desc }} = ¥{{ detail.D }}</span>
          <span v-else>¥0</span>
          <span v-if="detail.softwareFeeUserName" class="profit-detail-note">归属：{{ detail.softwareFeeUserName }}</span>
        </el-descriptions-item>
        <el-descriptions-item v-if="Number(detail.promoterCommission) > 0" label="F 推广佣金">
          <span>{{ detail.E_desc }} = ¥{{ detail.promoterCommission }}</span>
          <span v-if="detail.promoterCommissionUserName" class="profit-detail-note">归属：{{ detail.promoterCommissionUserName }}</span>
        </el-descriptions-item>
        <el-descriptions-item v-if="detail.benefitRecordId" label="G 随心换权益净收入"><BenefitBadge :row="detail" /><div>收入 ¥{{ Number(detail.benefitIncome || 0).toFixed(3) }} − 平台手续费 ¥{{ Number(detail.benefitPlatformFee || 0).toFixed(3) }}；仅扣来源店铺平台费</div></el-descriptions-item>
        <el-descriptions-item label="E 利润">
          <span :class="detail.E >= 0 ? 'profit-pos' : 'profit-neg'" class="profit-detail-result">
            ¥{{ detail.E ?? '-' }}
          </span>
        </el-descriptions-item>
      </el-descriptions>
      <div class="profit-detail-formula">
        <p>公式说明：</p>
        <p>• A 押金服务费 = C × 押金费率 + 每单固定免押费用</p>
        <p>• D 软件服务费（根据运营平台手续费率）：D = C × 手续费率</p>
        <p v-if="Number(detail.promoterCommission) > 0">• F 推广佣金 = C × 佣金比例</p>
        <p>• 利润 E = C - B - A - D <span v-if="Number(detail.promoterCommission) > 0">- F</span><span v-if="detail.benefitRecordId"> + G（权益收入 − 权益平台费）</span></p>
      </div>
    </template>
  </el-dialog>
</template>

<script setup>
import BenefitBadge from '@/components/benefit/BenefitBadge.vue'
import { computed } from 'vue'

const props = defineProps({
  modelValue: Boolean,
  detail: { type: Object, default: () => ({}) },
  loading: { type: Boolean, default: false },
  error: { type: String, default: '' }
})
const emit = defineEmits(['update:modelValue', 'retry'])
const visible = computed({
  get: () => props.modelValue,
  set: value => emit('update:modelValue', value)
})
</script>

<style scoped>
.profit-detail-loading { min-height: 280px; padding-top: 4px; }
.profit-detail-error { display: grid; gap: 16px; justify-items: start; }
.profit-detail-note { margin-left: 6px; color: var(--workbench-text-muted); font-size: 12px; }
.profit-detail-result { font-weight: 700; }
.profit-detail-formula { margin-top: 12px; color: var(--workbench-text-muted); font-size: 12px; line-height: 1.8; }
.profit-detail-formula p { margin: 0; }

@media (max-width: 767px) {
  .profit-detail-note { display: block; margin: 4px 0 0; }
}
</style>
