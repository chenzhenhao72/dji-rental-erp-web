<template>
  <el-dialog v-model="visible" :title="title" width="750px" class="workbench-sheet order-form-sheet workbench-sheet--wide" destroy-on-close
    :before-close="handleBeforeClose" :close-on-click-modal="!submitting"
    :close-on-press-escape="!submitting" :show-close="!submitting"
    @open="handleOpen" @closed="handleClosed">
    <el-form ref="formRef" :model="form" :rules="rules" :disabled="submitting" label-width="110px">
      <el-row :gutter="20">
        <el-col :span="12">
          <el-form-item label="订单号" class="order-form-order-number-field">
            <el-input v-model="form.orderNo" placeholder="不填则自动生成" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="设备分类" class="order-form-equipment-category-field">
            <EquipmentCategoryPicker
              :show-equipment="false"
              :model-value="form.equipmentId"
              :category-id="equipmentCategoryId"
              :equipment="equipmentList"
              :availability-map="availabilityMap"
              :status-map="equipmentStatusMap"
              :availability-checked="availabilityChecked"
              :disabled="!availabilityChecked"
              :edit-id="editId"
              @update:category-id="onEquipmentCategoryChange"
              @update:model-value="onEquipmentChange"
            />
          </el-form-item>
        </el-col>
      </el-row>
      <el-row :gutter="20">
        <el-col :span="12">
          <el-form-item label="用户昵称" class="order-form-user-nickname-field">
            <el-input v-model="form.userNickname" placeholder="各订单来源的用户昵称" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="设备" prop="equipmentId" class="order-form-equipment-device-field">
            <EquipmentCategoryPicker
              :show-category="false"
              :model-value="form.equipmentId"
              :category-id="equipmentCategoryId"
              :equipment="equipmentList"
              :availability-map="availabilityMap"
              :status-map="equipmentStatusMap"
              :availability-checked="availabilityChecked"
              :disabled="!availabilityChecked"
              :edit-id="editId"
              :recommendation-candidates="equipmentRecommendation.candidates"
              :recommendation-unavailable="equipmentRecommendation.unavailable"
              :recommendation-loading="equipmentRecommendationLoading"
              :recommendation-message="equipmentRecommendation.message"
              :start-date="form.startDate"
              :end-date="form.endDate"
              @update:category-id="onEquipmentCategoryChange"
              @update:model-value="onEquipmentChange"
              @adopt-recommendation="adoptEquipmentRecommendation"
            />
          </el-form-item>
        </el-col>
      </el-row>
      <JointPlacementPlan v-if="!editId" :preview="placementPreview" :draft="placementDraft()"
        :staged="!!stagedPlacement" :disabled="submitting || placementLoading" :equipment="equipmentList"
        @adopt="stagePlacement" @discard="discardPlacement" />
      <el-row :gutter="20">
        <el-col :span="12">
          <el-form-item label="客户姓名" prop="customerName">
            <el-input v-model="form.customerName" placeholder="请输入客户姓名" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="牛牛免押号" @input.capture="onNiuniuNativeInput">
            <el-select
              v-model="form.niuniuSnapshotKey"
              filterable
              remote
              reserve-keyword
              clearable
              :remote-method="searchNiuniuOrders"
              :loading="niuniuOptionsLoading"
              :disabled="!formReady || submitting"
              placeholder="输入免押号 / 姓名 / 手机号 / 备注"
              no-data-text="未找到可关联的牛牛订单"
              popper-class="niuniu-order-picker"
              style="width: 100%;"
              @change="onNiuniuOptionChange"
            >
              <el-option
                v-for="option in niuniuOptions"
                :key="niuniuSelectionValue(option)"
                :label="niuniuOptionLabel(option)"
                :value="niuniuSelectionValue(option)"
              >
                <div class="niuniu-option">
                  <div class="niuniu-option-rent">{{ option.customerName || '未实名' }} · {{ option.customerMobileMasked || '-' }}</div>
                  <div class="niuniu-option-rent">免押开始：{{ option.guaranteeStartTime || '-' }} · 租期：{{ niuniuRentPeriod(option) }}</div>
                  <div class="niuniu-option-meta">
                    <span>金额：{{ niuniuRentMoney(option.totalRentPrice) }}</span>
                    <span>设备：{{ option.deviceRemark || '-' }}</span>
                  </div>
                </div>
              </el-option>
            </el-select>
            <div v-if="form.niuniuDepositNo" class="price-hint">{{ form.niuniuDepositNo }}</div>
            <div v-if="Number(selectedNiuniuOption?.externalStatus) === 0" class="niuniu-inactive-warning">
              当前关联的牛牛订单未生效，保存不会自动解除；请手动清空或重新选择。
            </div>
          </el-form-item>
        </el-col>
      </el-row>
      <el-row :gutter="20">
        <el-col :span="12">
          <el-form-item label="客户电话" prop="customerMobile">
            <el-input v-model="form.customerMobile" placeholder="请输入客户电话" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="客户身份证">
            <el-input v-model="form.customerIdCard" placeholder="请输入身份证" />
          </el-form-item>
        </el-col>
      </el-row>
      <el-form-item label="收货地址" class="order-address-field">
        <el-input
          v-model="form.customerAddress"
          type="textarea"
          :rows="2"
          maxlength="300"
          show-word-limit
          placeholder="请输入收货地址"
        />
      </el-form-item>
      <el-row :gutter="20">
        <el-col :span="12">
          <el-form-item label="开始日期" prop="startDate">
            <el-date-picker v-model="form.startDate" type="date" placeholder="选择日期" style="width: 100%;" value-format="YYYY-MM-DD" @change="calcDays" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="结束日期" prop="endDate">
            <el-date-picker v-model="form.endDate" type="date" placeholder="选择日期" style="width: 100%;" value-format="YYYY-MM-DD" @change="calcDays" />
          </el-form-item>
        </el-col>
      </el-row>
      <el-row :gutter="20">
        <el-col :span="12">
          <el-form-item label="租赁天数">
            <el-input v-model.number="form.rentalDays" type="number" placeholder="请输入租赁天数" @change="onRentalDaysChange" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="寄件成本">
            <el-input v-model.number="form.sendCost" type="number" placeholder="请输入寄件成本" />
          </el-form-item>
        </el-col>
      </el-row>

      <!-- 单独占一行：计价说明有四五十个字，挤在 1/3 宽的列里会折成五六行，
           把整个表单撑出一大块空白。放开成整行后按钮和说明跟在输入框右边 -->
      <el-form-item label="租赁总金额">
        <div class="fee-row">
          <el-input
            v-model.number="form.totalRentalFee"
            type="number"
            placeholder="选择设备与日期后自动计价"
            class="fee-input"
            @input="onFeeManualEdit"
          />
          <div v-if="priceHint" class="price-hint fee-hint">
            <el-button
              v-if="feeManuallyEdited || equipmentChangedNeedsReprice"
              link
              type="primary"
              size="small"
              :class="{ 'reprice-attention': equipmentChangedNeedsReprice }"
              :title="equipmentChangedNeedsReprice ? equipmentChangeNotice : '手动重新计价'"
              @click="recalcRentalFee(true)"
            >
              重新计价
            </el-button>
            <span class="reprice-hint-text">{{ priceHint }}</span>
          </div>
        </div>
      </el-form-item>

      <el-form-item v-if="formReady && visible" v-permission="'xianyu:seller:list'" label="随心换权益">
        <BenefitSelection ref="benefitPicker" :current="originalOrder" :rental-order-id="props.editId" :main-order-no="form.orderNo" :buyer-nick="form.userNickname" />
      </el-form-item>

      <!-- 随机配件：可不选、可多选。配件费单独计，不并入上面的租金，
           否则改一下天数触发重新计价就会把配件的钱冲掉 -->
      <el-form-item label="随机配件">
        <div class="acc-block">
          <div v-if="!accessoryLines.length" class="acc-empty">未选配件</div>
          <div v-for="(line, i) in accessoryLines" :key="i" class="acc-line">
            <el-select
              v-model="line.accessoryId"
              placeholder="选择配件"
              filterable
              class="acc-select"
              @change="onAccessoryChange(i)"
            >
              <el-option
                v-for="opt in accessoryOptions"
                :key="opt.id"
                :label="opt.name"
                :value="opt.id"
                :disabled="isAccessoryTaken(opt.id, i) || remainOf(opt.id) <= 0"
              >
                <span>{{ opt.name }}</span>
                <span class="acc-opt-meta">¥{{ opt.unitPrice }} · 可用 {{ remainOf(opt.id) }}</span>
              </el-option>
            </el-select>
            <el-input-number
              v-model="line.qty"
              :min="1"
              :max="Math.max(remainOf(line.accessoryId), 1)"
              :step="1"
              size="default"
              class="acc-qty"
            />
            <span class="acc-amount">¥{{ lineAmount(line) }}</span>
            <el-button link type="danger" @click="accessoryLines.splice(i, 1)">移除</el-button>
          </div>
          <div class="acc-foot">
            <el-button data-accessory-add-action class="acc-add-button" :disabled="!canAddAccessory" @click="addAccessoryLine">
              <el-icon><Plus /></el-icon><span>添加配件</span>
            </el-button>
            <span v-if="!form.equipmentId" class="acc-tip">请先选择设备，配件按机型过滤</span>
            <span v-else-if="!accessoryOptions.length" class="acc-tip">该机型暂无可用配件</span>
            <span v-if="accessoryFee > 0" class="acc-total">配件合计 ¥{{ accessoryFee }}</span>
          </div>
        </div>
      </el-form-item>
      <el-row :gutter="20">
        <el-col :span="12">
          <el-form-item label="运营平台" prop="platformMerchantId">
            <el-select v-model="form.platformMerchantId" placeholder="请选择商户" filterable class="merchant-select-control" popper-class="merchant-select-popper" style="width: 100%;" @change="onPlatformChange">
              <el-option-group v-for="p in platformList" :key="String(p.id)" :label="p.name">
                <el-option v-for="m in p.merchants || []" :key="String(m.id)" :label="m.name" :value="String(m.id)">
                  <span class="merchant-option-content"><span class="merchant-option-name">{{ m.name }}</span><span class="merchant-option-rate">{{ merchantRate(m.feeRate) }} + ¥{{ fixedFeeText(p.fixedFee) }}/单</span></span>
                </el-option>
              </el-option-group>
            </el-select>
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="平台费率">
            <el-input :model-value="platformFeeRateDisplay" disabled placeholder="选平台后自动显示" />
          </el-form-item>
        </el-col>
      </el-row>
      <el-row :gutter="20">
        <el-col :span="8">
          <el-form-item label="押金金额">
            <el-input v-model.number="form.depositAmount" type="number" placeholder="请输入押金金额" />
          </el-form-item>
        </el-col>
        <el-col :span="8">
          <el-form-item label="押金状态">
            <el-select v-model="form.depositStatus" style="width: 100%;">
              <el-option label="待付" value="PENDING" />
              <el-option label="已付" value="PAID" />
              <el-option label="已退" value="RETURNED" />
              <el-option label="扣除" value="DEDUCTED" />
            </el-select>
          </el-form-item>
        </el-col>
      </el-row>
      <el-row :gutter="20">
        <el-col :span="12">
          <el-form-item label="押金平台" prop="depositPlatformMerchantId">
            <el-select v-model="form.depositPlatformMerchantId" placeholder="请选择免押商户" filterable class="merchant-select-control" popper-class="merchant-select-popper" style="width: 100%;" @change="onDepositPlatformChange">
              <el-option-group v-for="p in depositPlatformList" :key="String(p.id)" :label="p.name">
                <el-option v-for="m in p.merchants || []" :key="String(m.id)" :label="m.name" :value="String(m.id)">
                  <span class="merchant-option-content"><span class="merchant-option-name">{{ m.name }}</span><span class="merchant-option-rate">{{ merchantRate(m.feeRate) }}</span></span>
                </el-option>
              </el-option-group>
            </el-select>
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="免押费率">
            <el-input :model-value="depositFeeRateDisplay" disabled placeholder="选择免押平台后自动显示" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="每单固定费用">
            <el-input :model-value="depositFixedFeeDisplay" disabled placeholder="选择免押平台后自动显示" />
            <div class="field-help">{{ depositFixedFeeHint }}</div>
          </el-form-item>
        </el-col>
      </el-row>
      <el-row :gutter="20">
        <el-col :span="12">
          <el-form-item label="快递公司">
            <el-select v-model="form.logisticsCompanyId" placeholder="选择快递公司" style="width: 100%;" @change="onLogisticsChange">
              <el-option v-for="l in logisticsList" :key="String(l.id)" :label="l.name" :value="String(l.id)" />
            </el-select>
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="履约方式" class="fulfillment-method-field">
            <el-radio-group v-model="form.pickupMethod" :disabled="pickupMethodReadonly" @change="onPickupMethodChange">
              <el-radio value="EXPRESS">邮寄</el-radio>
              <el-radio value="SELF">自提</el-radio>
            </el-radio-group>
            <div v-if="pickupMethodReadonly" class="price-hint">订单已发货，履约方式不可修改</div>
          </el-form-item>
        </el-col>
      </el-row>


      <el-row :gutter="20">
        <el-col :span="12">
          <el-form-item label="发货快递单号">
            <el-input v-model="form.trackingNoSend" placeholder="请输入发货快递单号" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="发货时效(天)" prop="sendEstimateDays">
            <el-input-number v-model="form.sendEstimateDays" :min="0" :precision="0" :value-on-clear="form.pickupMethod === 'SELF' ? 1 : 2" placeholder="留空按履约方式默认" style="width: 100%;" @change="checkAvailability" />
          </el-form-item>
        </el-col>
      </el-row>
      <el-row :gutter="20">
        <el-col :span="12">
          <el-form-item label="退货快递单号">
            <el-input v-model="form.trackingNoReturn" placeholder="请输入快递单号" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="退货时效(天)" prop="returnEstimateDays">
            <el-input-number v-model="form.returnEstimateDays" :min="0" :precision="0" :value-on-clear="form.pickupMethod === 'SELF' ? 1 : 2" placeholder="留空按履约方式默认" style="width: 100%;" @change="checkAvailability" />
          </el-form-item>
        </el-col>
      </el-row>
      <el-alert
        v-if="form.status === 'PENDING'"
        class="pending-schedule-intent-alert"
        type="info"
        :closable="false"
        show-icon
        title="当前设备为意向选择，订单确认时将按最新档期重新校验"
      />
      <el-row :gutter="20">
        <el-col :span="12">
          <el-form-item v-if="props.editId" label="订单状态">
            <el-select v-model="form.status" style="width: 100%;">
              <el-option v-for="s in availableStatusOptions" :key="s.value" :label="s.label" :value="s.value" />
            </el-select>
          </el-form-item>
        </el-col>

      </el-row>
      <el-form-item label="发货凭证">
        <el-upload
          :file-list="sendVoucherList"
          :auto-upload="false"
          :on-change="(f, fs) => handleFileChange(fs, 'send')"
          :on-remove="(f, fs) => handleRemove(f, fs, 'send')"
          :on-preview="handlePreview"
          multiple
          accept="image/*,video/*"
          list-type="picture-card"
        >
          <el-icon><Plus /></el-icon>
        </el-upload>
      </el-form-item>
      <el-form-item label="收货凭证">
        <el-upload
          :file-list="receiveVoucherList"
          :auto-upload="false"
          :on-change="(f, fs) => handleFileChange(fs, 'receive')"
          :on-remove="(f, fs) => handleRemove(f, fs, 'receive')"
          :on-preview="handlePreview"
          multiple
          accept="image/*,video/*"
          list-type="picture-card"
        >
          <el-icon><Plus /></el-icon>
        </el-upload>
      </el-form-item>
      <el-form-item label="额外信息">
        <el-upload
          :file-list="extraFilesList"
          :auto-upload="false"
          :on-change="(f, fs) => extraFilesList = fs"
          :on-remove="(f, fs) => handleRemove(f, fs, 'extra')"
          :on-preview="handlePreview"
          multiple
          accept="image/*,video/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx"
          :on-exceed="() => ElMessage.warning('额外信息最多9个文件')"
          :limit="9"
        >
          <el-button size="small"><el-icon><Plus /></el-icon> 选择文件</el-button>
          <template #tip>
            <div style="font-size: 11px; color: #999;">最多9个文件，支持图片、视频、PDF、Word、Excel、PPT</div>
          </template>
        </el-upload>
      </el-form-item>
      <el-row :gutter="20">
        <el-col :span="12">
          <el-form-item label="推广员">
            <el-select v-model="form.promoterId" placeholder="选择推广员" filterable clearable style="width: 100%;" @change="onPromoterChange">
              <el-option v-for="p in promoterList" :key="String(p.id)" :label="p.name + ' (' + (p.commissionRate != null ? (Number(p.commissionRate)*100).toFixed(1) + '%' : '') + ')'" :value="String(p.id)" />
            </el-select>
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="推广费率">
            <el-input :model-value="form.promoterCommissionRate != null ? (form.promoterCommissionRate * 100).toFixed(1) + '%' : ''" disabled />
          </el-form-item>
        </el-col>
      </el-row>
      <el-form-item label="备注">
        <el-input v-model="form.remark" type="textarea" :rows="2" placeholder="请输入备注" />
      </el-form-item>
    </el-form>
    <template #footer>
      <span class="dialog-footer-left">
        <el-button type="" @click="openCostBinding" :disabled="!props.editId">成本绑定</el-button>
        <div v-if="submitting" style="display:flex;align-items:center;gap:10px;">
          <el-progress
            :percentage="progress"
            :indeterminate="uploadIndeterminate"
            :duration="2"
            :show-text="!uploadIndeterminate"
            :stroke-width="6"
            style="width:160px;"
          />
          <span style="font-size:12px;color:#333;white-space:nowrap;min-width:4em;text-align:right;font-weight:500">{{ uploadSpeed || '0.0 MB/s' }}</span>
        </div>
      </span>
      <br>
      <span class="dialog-footer-right">
        <el-button type="" @click="visible = false" :disabled="submitting">取消</el-button>
        <el-button type="primary" :loading="submitting" :disabled="submitting" @click="handleSubmit">确定</el-button>
      </span>
    </template>
  </el-dialog>

  <!-- 成本绑定对话框 -->
  <el-dialog v-model="costBindingVisible" title="成本绑定" width="500px" class="workbench-sheet cost-binding-sheet workbench-sheet--standard" destroy-on-close>
    <div>
      <p class="binding-note">收入、软件服务费和押金服务费按商户档案中的归属用户结算。</p>
      <el-form label-width="130px">
        <el-form-item class="cost-binding-field merchant-binding-field">
          <template #label><span class="cost-binding-label">运营商户</span></template>
          <el-select v-model="bindForm.platformMerchantId" placeholder="收入 / 软件服务费商户" filterable class="merchant-select-control" popper-class="merchant-select-popper" style="width:100%;">
            <el-option-group v-for="p in platformList" :key="String(p.id)" :label="p.name">
              <el-option v-for="m in p.merchants || []" :key="String(m.id)" :label="m.name" :value="String(m.id)">
                <span class="merchant-option-content"><span class="merchant-option-name">{{ m.name }}</span><span class="merchant-option-rate">{{ merchantRate(m.feeRate) }}</span></span>
              </el-option>
            </el-option-group>
          </el-select>
        </el-form-item>
        <el-form-item class="cost-binding-field">
          <template #label><span class="cost-binding-label">快递支出绑定</span></template>
          <div style="display: flex; gap: 8px; width: 100%;">
            <el-select v-model="bindForm.expressUserId" placeholder="选择用户" filterable style="flex:1;">
              <el-option v-for="u in userList" :key="u.id" :label="u.name || u.username" :value="String(u.id)" />
            </el-select>
            <el-button @click="bindForm.expressUserId = creatorId" size="small">恢复默认</el-button>
          </div>
        </el-form-item>
        <el-form-item class="cost-binding-field merchant-binding-field">
          <template #label><span class="cost-binding-label">免押商户</span></template>
          <el-select v-model="bindForm.depositPlatformMerchantId" placeholder="押金服务费商户" filterable class="merchant-select-control" popper-class="merchant-select-popper" style="width:100%;">
            <el-option-group v-for="p in depositPlatformList" :key="String(p.id)" :label="p.name">
              <el-option v-for="m in p.merchants || []" :key="String(m.id)" :label="m.name" :value="String(m.id)">
                <span class="merchant-option-content"><span class="merchant-option-name">{{ m.name }}</span><span class="merchant-option-rate">{{ merchantRate(m.feeRate) }}</span></span>
              </el-option>
            </el-option-group>
          </el-select>
        </el-form-item>
        <el-form-item class="cost-binding-field">
          <template #label><span class="cost-binding-label">推广佣金绑定</span></template>
          <div style="display: flex; gap: 8px; width: 100%;">
            <el-select v-model="bindForm.promoterCommissionUserId" placeholder="选择用户" filterable clearable style="flex:1;">
              <el-option v-for="u in userList" :key="u.id" :label="u.name || u.username" :value="String(u.id)" />
            </el-select>
            <el-button @click="bindForm.promoterCommissionUserId = null" size="small">恢复默认</el-button>
          </div>
        </el-form-item>
      </el-form>
    </div>
    <template #footer>
      <el-button @click="costBindingVisible = false">取消</el-button>
      <el-button type="primary" @click="saveCostBinding">确定</el-button>
    </template>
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
</template>

<script setup>
import BenefitSelection from '@/components/benefit/BenefitSelection.vue'
import { ref, shallowRef, reactive, computed, watch, nextTick, onMounted, onUnmounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus } from '@element-plus/icons-vue'
import EquipmentCategoryPicker from '@/components/EquipmentCategoryPicker.vue'
import { getOrder, addOrder, updateOrder, updateOrderStatus, updateOrderCostBinding, getNiuniuOrderOptions } from '@/api/order'
import { getEquipmentAvailability, getEquipmentRecommendation } from '@/api/equipment'
import JointPlacementPlan from '@/components/JointPlacementPlan.vue'
import { previewPlacementPlan, createOrderWithPlacementPlan } from '@/api/jointPlacement'
import { buildPlacementDraft, stableSignature, createSubmissionIdentity } from '@/utils/jointPlacement'
import {
  buildEquipmentRecommendationSelection,
  recommendationConfirmationText,
  recommendationNeedsDirectShip,
  shouldRefreshEquipmentRecommendationAfterSaveError
} from '@/utils/equipmentRecommendation'
import { calcPrice } from '@/api/category'
import { uploadFile, deleteOssFile } from '@/api/oss'
import { getUserSimpleList } from '@/api/user'
import { getAllPromoters } from '@/api/promoter'
import { normalizeEstimateDays } from '@/utils/estimateDays'
import { compressForUpload } from '@/utils/mediaCompress'
import { getAccessoryOptions } from '@/api/accessory'
import { useUserStore } from '@/store/user'
import { canEditOrder, editableOrderStatuses, completedCancellationMessage } from '@/utils/orderEditPolicy'
import { ORDER_STATUSES } from '@/constants/status'
import { normalizeRentalPrice } from '@/composables/useRentalPrice'

const userStore = useUserStore()

const props = defineProps({
  modelValue: Boolean,
  editId: { type: [String, Number], default: null },
  equipmentList: { type: Array, default: () => [] },
  logisticsList: { type: Array, default: () => [] },
  platformList: { type: Array, default: () => [] },
  depositPlatformList: { type: Array, default: () => [] }
})
const emit = defineEmits(['update:modelValue', 'saved', 'refresh'])

const visible = computed({
  get: () => props.modelValue,
  set: v => emit('update:modelValue', v)
})

const title = computed(() => props.editId ? '编辑订单' : '新增订单')
const formRef = ref()
const benefitPicker = ref(null)
const submitting = ref(false)
const originalOrder = ref(null)
const originalDepositPlatformId = ref(null)
const availableStatusOptions = computed(() => ORDER_STATUSES.filter(s => editableOrderStatuses(originalOrder.value).includes(s.value)))
const refreshRejectedEdit = async () => {
  if (!props.editId) return
  emit('refresh')
  try {
    const response = await getOrder(props.editId)
    originalOrder.value = response.data
    if (!canEditOrder(response.data)) {
      costBindingVisible.value = false
      visible.value = false
    }
    return response.data
  } catch { /* Keep the form values when a refresh is temporarily unavailable. */ }
}
const progress = ref(0)
const uploadSpeed = ref('')
const relayCount = ref(0)
const uploadIndeterminate = computed(() => relayCount.value > 0)
const sendVoucherList = ref([])
const receiveVoucherList = ref([])
const extraFilesList = ref([])
let openRequestSeq = 0
let niuniuSearchTimer = null
let niuniuSearchSeq = 0

const niuniuOptions = ref([])
const selectedNiuniuOption = ref(null)
const niuniuOptionsLoading = ref(false)
// 编辑时只有用户真正选择或清空后才提交关联字段；仅输入搜索不会被解释为解除。
const niuniuLinkTouched = ref(false)

const niuniuRentDate = (value) => {
  if (!value) return '-'
  return String(value).slice(0, 10)
}

const niuniuRentPeriod = (option) => {
  const start = niuniuRentDate(option?.rentStartTime)
  const end = niuniuRentDate(option?.rentEndTime)
  return `${start}～${end}`
}

const niuniuRentMoney = (value) => {
  if (value == null || value === '') return '-'
  const amount = Number(value)
  return Number.isFinite(amount) ? `¥${amount.toFixed(2)}` : '-'
}

const niuniuOptionLabel = (option) =>
  `${option?.externalOrderNo || '-'} ｜ ${option?.customerName || '未实名'} ｜ ${option?.customerMobileMasked || '-'} ｜ 租期：${niuniuRentPeriod(option)} ｜ 备注：${option?.deviceRemark || '-'}`

// 同一免押号可能存在于不同账号；下拉值必须以快照+账号为身份，不能再用裸免押号。
const niuniuSelectionValue = (option) => `${option?.id ?? ''}:${option?.niuniuAccountId ?? option?.accountId ?? ''}`

const setNiuniuOptions = (rows) => {
  const values = Array.isArray(rows) ? rows : []
  const selected = selectedNiuniuOption.value
  if (selected?.externalOrderNo && !values.some(item => niuniuSelectionValue(item) === niuniuSelectionValue(selected))) {
    niuniuOptions.value = [selected, ...values]
  } else {
    niuniuOptions.value = values
  }
}

const cancelNiuniuSearch = () => {
  if (niuniuSearchTimer) clearTimeout(niuniuSearchTimer)
  niuniuSearchTimer = null
  niuniuSearchSeq++
  niuniuOptionsLoading.value = false
}

const searchNiuniuOrders = (query) => {
  if (!formReady.value) return
  cancelNiuniuSearch()
  const keyword = String(query || '').trim()
  if (!keyword) {
    setNiuniuOptions([])
    return
  }
  const seq = niuniuSearchSeq
  niuniuSearchTimer = setTimeout(async () => {
    niuniuOptionsLoading.value = true
    try {
      const res = await getNiuniuOrderOptions({
        keyword,
        rentalOrderId: props.editId || undefined
      })
      if (seq !== niuniuSearchSeq) return
      setNiuniuOptions(res?.data || [])
    } catch {
      if (seq === niuniuSearchSeq) setNiuniuOptions([])
    } finally {
      if (seq === niuniuSearchSeq) niuniuOptionsLoading.value = false
    }
  }, 300)
}

// Element Plus 远程 Select 在部分 Chromium/自动填充场景只更新了内部
// input，却没有调用 remote-method。监听冒泡的原生 input 作为兜底；正常
// remote-method 同时触发时，searchNiuniuOrders 会取消上一计时器并去重。
const onNiuniuNativeInput = (event) => {
  const query = typeof event === 'string' ? event : event?.target?.value
  if (query != null) searchNiuniuOrders(query)
}

const fillAddressFromNiuniu = (option) => {
  const receiverAddress = String(option?.receiverAddress || '').trim()
  if (!String(form.value.customerAddress || '').trim() && receiverAddress) {
    form.value.customerAddress = receiverAddress
  }
}

const onNiuniuOptionChange = (selectionKey) => {
  if (!formReady.value) return
  niuniuLinkTouched.value = true
  // 用户选择/清空优先于仍在途的初始化或搜索响应。
  cancelNiuniuSearch()
  if (!selectionKey) {
    // 空字符串是明确解除；null/字段缺失在后端保留给其它部分更新调用表示“不变”。
    form.value.niuniuDepositNo = ''
    form.value.niuniuSnapshotId = null
    form.value.niuniuAccountId = null
    selectedNiuniuOption.value = null
    niuniuOptions.value = []
    return
  }
  selectedNiuniuOption.value = niuniuOptions.value.find(item => niuniuSelectionValue(item) === selectionKey) || null
  form.value.niuniuDepositNo = selectedNiuniuOption.value?.externalOrderNo || ''
  form.value.niuniuSnapshotId = selectedNiuniuOption.value?.id ?? null
  form.value.niuniuAccountId = selectedNiuniuOption.value?.niuniuAccountId ?? selectedNiuniuOption.value?.accountId ?? null
  fillAddressFromNiuniu(selectedNiuniuOption.value)
}

const loadCurrentNiuniuOption = async (externalOrderNo, rentalOrderId, isCurrentOpen) => {
  if (!externalOrderNo) return
  const seq = ++niuniuSearchSeq
  niuniuOptionsLoading.value = true
  let option = null
  try {
    const res = await getNiuniuOrderOptions({ externalOrderNo, rentalOrderId })
    if (seq !== niuniuSearchSeq || !isCurrentOpen()) return
    option = (res?.data || [])[0] || null
  } catch {
    if (seq !== niuniuSearchSeq || !isCurrentOpen()) return
    option = null
  } finally {
    if (seq === niuniuSearchSeq) niuniuOptionsLoading.value = false
  }
  if (seq !== niuniuSearchSeq || !isCurrentOpen()) return
  // 旧数据尚未同步快照时仍不把免押号作为可见标签展示。
  selectedNiuniuOption.value = option || {
    externalOrderNo,
    rentStartTime: null,
    rentEndTime: null,
    totalRentPrice: null,
    deviceRemark: null,
    externalStatus: null
  }
  niuniuOptions.value = [selectedNiuniuOption.value]
  form.value.niuniuDepositNo = externalOrderNo
  form.value.niuniuSnapshotId = option?.id ?? null
  form.value.niuniuAccountId = option?.niuniuAccountId ?? option?.accountId ?? null
  form.value.niuniuSnapshotKey = niuniuSelectionValue(selectedNiuniuOption.value)
  fillAddressFromNiuniu(option)
}

const handleBeforeClose = (done) => {
  if (submitting.value) {
    ElMessage.warning('订单正在保存，请等待完成后再关闭')
    return
  }
  done()
}

const handleClosed = () => {
  formReady.value = false
  openRequestSeq++
  availabilityReqSeq.value++
  cancelNiuniuSearch()
  niuniuOptions.value = []
  selectedNiuniuOption.value = null
  if (!submitting.value) {
    costBindingVisible.value = false
    closePreview()
    resetForm()
  }
}

// 成本绑定
const costBindingVisible = ref(false)
const userList = ref([])
const promoterList = ref([])
const creatorId = ref(null)
const creatorName = ref('')
const bindForm = reactive({
  platformMerchantId: null,
  depositPlatformMerchantId: null,
  expressUserId: null,
  promoterCommissionUserId: null
})
const costBindingInitialized = ref(false)

const loadUserList = async () => {
  try {
    const res = await getUserSimpleList('active')
    userList.value = res?.data ?? []
  } catch {
    userList.value = []
  }
}

const loadPromoterList = async () => {
  try {
    const res = await getAllPromoters()
    promoterList.value = res?.data ?? []
  } catch {
    promoterList.value = []
  }
}

const resolveDefaultCostUserId = () => {
  // 兼容已有 chen 部署；新环境使用初始化后的 admin 管理员作为成本归属兜底。
  for (const username of ['chen', 'admin']) {
    const user = userList.value.find(x => String(x.username || '').trim().toLowerCase() === username)
    if (user?.id != null) return String(user.id)
  }
  const administrator = userList.value.find(x => String(x.name || '').trim() === '系统管理员')
  return administrator?.id != null ? String(administrator.id) : null
}

/** 成本绑定默认：系统默认成本归属用户；推广佣金默认空 */
const defaultCostUserId = () => resolveDefaultCostUserId()

const openCostBinding = async () => {
  await loadUserList()
  const costUid = defaultCostUserId()
  creatorId.value = costUid
  const costUser = userList.value.find(x => String(x.id) === costUid)
  creatorName.value = costUser ? (costUser.name || costUser.username || '管理员') : ''
  bindForm.platformMerchantId = form.value.platformMerchantId || defaultPlatformMerchant()?.id?.toString() || null
  bindForm.depositPlatformMerchantId = form.value.depositPlatformMerchantId || defaultDepositMerchant()?.id?.toString() || null
  bindForm.expressUserId = costBindingInitialized.value ? form.value.expressUserId : (form.value.expressUserId ?? costUid)
  // 推广佣金默认空，不回落到创建人
  bindForm.promoterCommissionUserId = form.value.promoterCommissionUserId ?? null
  costBindingVisible.value = true
}

const saveCostBinding = async () => {
  if (!creatorId.value) {
    ElMessage.error('未找到有效的默认成本归属用户，无法保存成本绑定')
    return
  }
  const requiredBindings = [bindForm.platformMerchantId, bindForm.depositPlatformMerchantId, bindForm.expressUserId]
  if (requiredBindings.some(id => id == null || String(id).trim() === '')) {
    ElMessage.warning('普通成本归属不能为空')
    return
  }
  form.value.platformMerchantId = bindForm.platformMerchantId
  form.value.depositPlatformMerchantId = bindForm.depositPlatformMerchantId
  onPlatformChange(bindForm.platformMerchantId)
  onDepositPlatformChange(bindForm.depositPlatformMerchantId)
  form.value.expressUserId = bindForm.expressUserId
  form.value.promoterCommissionUserId = bindForm.promoterCommissionUserId
  if (props.editId) {
    try {
      await updateOrderCostBinding(props.editId, {
        platformMerchantId: form.value.platformMerchantId,
        depositPlatformMerchantId: form.value.depositPlatformMerchantId,
        expressUserId: form.value.expressUserId,
        promoterCommissionUserId: form.value.promoterCommissionUserId,
        clearPromoterCommissionUserId: form.value.promoterCommissionUserId == null,
      })
      costBindingInitialized.value = true
    } catch (e) {
      ElMessage.error(e?.data?.msg || e?.message || '保存失败')
      await refreshRejectedEdit()
      return
    }
  }
  costBindingVisible.value = false
  ElMessage.success('成本绑定已保存')
}

const availabilityMap = ref({})
const equipmentCategoryId = ref(null)
const availabilityChecked = ref(false)
const equipmentStatusMap = ref({})
const availabilityReqSeq = ref(0)
const equipmentRecommendation = ref({ candidates: [], unavailable: [], bestEquipmentId: null, message: '' })
const equipmentRecommendationLoading = ref(false)
const equipmentRecommendationReqSeq = ref(0)
const selectedEquipmentRecommendation = ref(null)
const applyingEquipmentRecommendation = ref(false)
const recommendationDraft = () => ({
  categoryId: equipmentCategoryId.value,
  startDate: form.value.startDate,
  endDate: form.value.endDate,
  sendEstimateDays: normalizeEstimateDays(form.value.sendEstimateDays),
  returnEstimateDays: normalizeEstimateDays(form.value.returnEstimateDays),
  excludeOrderId: props.editId || undefined,
  temporaryOccupancies: []
})

const clearEquipmentRecommendation = () => {
  equipmentRecommendationReqSeq.value++
  equipmentRecommendation.value = { candidates: [], unavailable: [], bestEquipmentId: null, message: '' }
  equipmentRecommendationLoading.value = false
  selectedEquipmentRecommendation.value = null
}

const loadEquipmentRecommendation = async () => {
  clearEquipmentRecommendation()
  const seq = equipmentRecommendationReqSeq.value
  if (!equipmentCategoryId.value || !form.value.startDate || !form.value.endDate) {
    equipmentRecommendation.value = { candidates: [], unavailable: [], bestEquipmentId: null, message: '' }
    equipmentRecommendationLoading.value = false
    return
  }
  equipmentRecommendationLoading.value = true
  try {
    const res = await getEquipmentRecommendation(recommendationDraft())
    if (seq !== equipmentRecommendationReqSeq.value) return
    equipmentRecommendation.value = res.data || { candidates: [], unavailable: [], bestEquipmentId: null, message: '' }
  } catch (error) {
    if (seq !== equipmentRecommendationReqSeq.value) return
    equipmentRecommendation.value = {
      candidates: [], unavailable: [], bestEquipmentId: null,
      message: error?.data?.msg || error?.message || '设备推荐计算失败'
    }
  } finally {
    if (seq === equipmentRecommendationReqSeq.value) equipmentRecommendationLoading.value = false
  }
}

const checkAvailability = async (options = {}) => {
  const seq = ++availabilityReqSeq.value
  // 日期或时效变化会使旧推荐失效；先递增推荐请求版本，任何慢响应都不得回写。
  clearEquipmentRecommendation()
  if (!form.value.startDate || !form.value.endDate) {
    availabilityChecked.value = false
    availabilityMap.value = {}
    equipmentStatusMap.value = {}
    return false
  }
  const sendDays = normalizeEstimateDays(form.value.sendEstimateDays)
  const returnDays = normalizeEstimateDays(form.value.returnEstimateDays)
  const start = new Date(form.value.startDate)
  const end = new Date(form.value.endDate)
  const extStart = new Date(start.getTime() - sendDays * 86400000)
  const extEnd = new Date(end.getTime() + returnDays * 86400000)
  const fmt = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')
  try {
    const params = { startDate: fmt(extStart), endDate: fmt(extEnd) }
    if (props.editId) params.excludeOrderId = props.editId
    const res = await getEquipmentAvailability(params)
    if (seq !== availabilityReqSeq.value) return
    const map = {}
    const statusMap = {}
    ;(res.data || []).forEach(e => {
      map[e.id] = e.available
      statusMap[e.id] = e.status
    })
    availabilityMap.value = map
    equipmentStatusMap.value = statusMap
    availabilityChecked.value = true
    await loadEquipmentRecommendation()
    if (seq !== availabilityReqSeq.value) return false
    return options.skipAutoPick ? false : await maybeAutoPickEquipment()
  } catch {
    if (seq !== availabilityReqSeq.value) return
    availabilityChecked.value = false
    availabilityMap.value = {}
    equipmentStatusMap.value = {}
    return false
  }
}

const normalizeEquipmentText = (value) => String(value || '').toLowerCase()
  .replace(/大疆|dji/g, '')
  .replace(/御(\d+)/g, 'mavic$1')
  .replace(/灵眸/g, '')
  .replace(/\s+/g, '')

const getModelKeys = (value) => {
  const text = normalizeEquipmentText(value)
  const keys = new Set()
  const addMatches = (regex, prefix) => {
    for (const match of text.matchAll(regex)) keys.add(`${prefix}${match[1] || ''}`)
  }
  addMatches(/pocket(\d+)/g, 'pocket')
  addMatches(/action(\d+)/g, 'action')
  addMatches(/mini(\d+)/g, 'mini')
  addMatches(/air(\d+)/g, 'air')
  addMatches(/mavic(\d+)/g, 'mavic')
  addMatches(/avata(\d*)/g, 'avata')
  addMatches(/mic(\d+)/g, 'mic')
  return keys
}

const getEquipmentVariant = (value) => {
  const text = normalizeEquipmentText(value)
  if (/pro|全能|creator/.test(text)) return 'pro'
  if (/标准|畅拍/.test(text)) return 'standard'
  return null
}

/** 未绑设备时，仅在型号、版本和唯一最高分都明确时选择可用设备。 */
const maybeAutoPickEquipment = () => {
  const cur = form.value.equipmentId
  if (cur != null && String(cur) !== '' && String(cur) !== '0') return false
  const hint = `${form.value.equipmentName || ''} ${form.value.remark || ''}`.toLowerCase()
  if (!hint.trim()) return false
  const hay = normalizeEquipmentText(hint)
  const wantedModels = getModelKeys(hay)
  const wantedVariant = getEquipmentVariant(hay)
  if (wantedModels.size !== 1 || !wantedVariant) return false
  const wantedModel = [...wantedModels][0]
  const candidates = []
  for (const e of props.equipmentList || []) {
    if (equipmentCategoryId.value != null && String(e.categoryId) !== String(equipmentCategoryId.value)) continue
    if (equipmentStatusMap.value[e.id] === 'MAINTENANCE'
      || equipmentStatusMap.value[e.id] === 'DISABLED'
      || equipmentStatusMap.value[e.id] === 'BROKEN'
      || equipmentStatusMap.value[e.id] === 'SOLD'
      || ['MAINTENANCE', 'BROKEN', 'DISABLED', 'SOLD'].includes(e.status)) continue
    if (availabilityMap.value[e.id] !== true) continue
    const labels = [e.name, e.categoryName].filter(Boolean)
    const name = normalizeEquipmentText(labels.join(' '))
    const candidateModels = getModelKeys(name)
    if (!candidateModels.has(wantedModel)) continue
    if (getEquipmentVariant(name) !== wantedVariant) continue
    let score = 30
    for (const part of name.split(/[\s/#|_-]+/)) {
      if (part.length >= 2 && hay.includes(part)) score += part.length
    }
    candidates.push({ equipment: e, score })
  }
  if (!candidates.length) return false
  const bestScore = Math.max(...candidates.map(item => item.score))
  const bestCandidates = candidates.filter(item => item.score === bestScore)
  if (bestCandidates.length !== 1) return false
  const best = bestCandidates[0].equipment
  equipmentCategoryId.value = best.categoryId != null ? String(best.categoryId) : null
  form.value.equipmentId = String(best.id)
  selectedEquipmentRecommendation.value = null
  return onEquipmentChange(best.id)
}

const form = ref({
  id: null, orderNo: '', equipmentId: null, equipmentSn: '', equipmentName: '',
  userNickname: '',
  customerName: '', customerMobile: '', customerIdCard: '', customerAddress: '',
  startDate: '', endDate: '', rentalDays: 1, sendCost: 0, totalRentalFee: 0,
  depositAmount: 0, depositStatus: 'PENDING',
  niuniuDepositNo: '', niuniuSnapshotId: null, niuniuAccountId: null, niuniuSnapshotKey: '', logisticsCompanyId: null, logisticsCompanyName: '',
  trackingNoSend: '', trackingNoReturn: '',
  pickupMethod: 'EXPRESS', sendEstimateDays: 2, returnEstimateDays: 2,
  status: 'PENDING', remark: '',
  platformId: null, platformName: '', platformMerchantId: null, platformMerchantName: '', platformFeeRate: null,
  depositPlatformId: null, depositPlatformName: '', depositPlatformMerchantId: null, depositPlatformMerchantName: '', depositFeeRate: null, depositFixedFee: null,
  incomeUserId: null, expressUserId: null,
  softwareFeeUserId: null, depositFeeUserId: null,
  promoterId: null, promoterName: '', promoterMarkupRate: null, promoterCommissionRate: null
})
const nonNegativeIntegerRule = (label) => ({
  validator: (_rule, value, callback) => {
    const days = normalizeEstimateDays(value)
    if (Number.isInteger(days) && days >= 0) callback()
    else callback(new Error(`${label}必须为非负整数`))
  },
  trigger: ['blur', 'change']
})
const validEndDateRule = {
  validator: (_rule, value, callback) => {
    if (!value || !form.value.startDate) return callback()
    if (new Date(value) < new Date(form.value.startDate)) return callback(new Error('结束日期不能早于开始日期'))
    callback()
  },
  trigger: ['change', 'blur']
}
const rules = {
  equipmentId: [{ required: true, message: '请选择设备', trigger: 'change' }],
  customerName: [{ required: true, message: '请输入客户姓名', trigger: 'blur' }],
  customerMobile: [{ required: true, message: '请输入客户电话', trigger: 'blur' }],
  platformMerchantId: [{ required: true, message: '请选择运营商户', trigger: 'change' }],
  depositPlatformMerchantId: [{ required: true, message: '请选择免押商户', trigger: 'change' }],
  startDate: [{ required: true, message: '请选择开始日期', trigger: 'change' }],
  endDate: [{ required: true, message: '请选择结束日期', trigger: 'change' }, validEndDateRule],
  sendEstimateDays: [nonNegativeIntegerRule('发货时效')],
  returnEstimateDays: [nonNegativeIntegerRule('退货时效')]
}

const pickupMethodReadonly = computed(() => {
  const status = originalOrder.value?.status
  return !!status && !['PENDING', 'CONFIRMED'].includes(status)
})

const onPickupMethodChange = async () => {
  const defaultDays = form.value.pickupMethod === 'SELF' ? 1 : 2
  form.value.sendEstimateDays = defaultDays
  form.value.returnEstimateDays = defaultDays
  await checkAvailability()
}

const flattenMerchants = (tree) => (tree || []).flatMap(platform =>
  (platform.merchants || []).map(merchant => ({ ...merchant, parent: platform })))
const platformMerchants = computed(() => flattenMerchants(props.platformList))
const depositMerchants = computed(() => flattenMerchants(props.depositPlatformList))
const selectedDepositPlatform = computed(() =>
  props.depositPlatformList.find(platform => String(platform.id) === String(form.value.depositPlatformId)) || null
)
const depositPlatformWasChanged = computed(() => !!originalOrder.value
  && String(form.value.depositPlatformId ?? '') !== String(originalDepositPlatformId.value ?? ''))
const depositFixedFeeDisplay = computed(() => {
  const snapshot = originalOrder.value && !depositPlatformWasChanged.value
    ? form.value.depositFixedFee
    : selectedDepositPlatform.value?.fixedFee
  return `¥${Number(snapshot ?? 0).toFixed(3)}`
})
const depositFixedFeeHint = computed(() => originalOrder.value && !depositPlatformWasChanged.value
  ? '订单保存时的费用快照；平台调价不影响本单'
  : '按所选平台当前配置计入本张订单一次')
const defaultPlatformMerchant = () => platformMerchants.value.find(x => x.isDefault)
const defaultDepositMerchant = () => depositMerchants.value.find(x => x.isDefault)
const findPreferredPlatform = () => defaultPlatformMerchant()
const merchantRate = (rate) => `${(Number(rate || 0) * 100).toFixed(2)}%`
const fixedFeeText = (fee) => Number(fee || 0).toFixed(3)

// 新增时默认取默认平台
const def = findPreferredPlatform()
if (def) {
  form.value.platformMerchantId = String(def.id)
  form.value.platformId = String(def.parent.id)
  form.value.platformName = def.parent.name
  form.value.platformMerchantName = def.name
  form.value.platformFeeRate = Number(def.feeRate)
}

const calcDays = () => {
  if (form.value.startDate && form.value.endDate) {
    const start = new Date(form.value.startDate)
    const end = new Date(form.value.endDate)
    const days = Math.ceil((end - start) / (1000 * 60 * 60 * 24)) + 1
    form.value.rentalDays = days > 0 ? days : 1
  }
  checkAvailability()
  // 日期变化会改天数，强制重新计价，避免「天数已变、租金未变」
  feeManuallyEdited.value = false
  recalcRentalFee(true)
}

const feeManuallyEdited = ref(false)
const priceHint = ref('')
const priceLoading = ref(false)
const priceReqSeq = ref(0)
const formReady = ref(false)
const originalEquipmentId = ref(null)
const equipmentChangedNeedsReprice = ref(false)
const equipmentChangeNotice = ref('')

const onFeeManualEdit = () => {
  feeManuallyEdited.value = true
}

const onRentalDaysChange = () => {
  feeManuallyEdited.value = false
  recalcRentalFee(true)
}

const applyMarkup = (baseTotal, markupRate) => {
  const rate = Number(markupRate) || 0
  if (rate <= 0) return Number(baseTotal) || 0
  return +(Number(baseTotal) * (1 + rate)).toFixed(2)
}

const recalcRentalFee = async (force = false) => {
  if (!formReady.value) return
  if (!force && feeManuallyEdited.value) return

  const days = Number(form.value.rentalDays) || 0
  const equipment = props.equipmentList.find(x => String(x.id) === String(form.value.equipmentId))
  const categoryId = equipment?.categoryId
  if (!days || !form.value.equipmentId) {
    priceHint.value = ''
    return
  }
  if (!categoryId) {
    priceHint.value = '该设备缺少分类，无法计价'
    return
  }

  const seq = ++priceReqSeq.value
  priceLoading.value = true
  try {
    const res = await calcPrice(categoryId, days)
    if (seq !== priceReqSeq.value) return
    const price = normalizeRentalPrice(res.data)
    const markupRate = form.value.promoterMarkupRate
    const total = applyMarkup(price.baseTotal || price.total, markupRate)
    const daily = days ? +(total / days).toFixed(2) : 0
    form.value.totalRentalFee = total
    feeManuallyEdited.value = false
    equipmentChangedNeedsReprice.value = false
    equipmentChangeNotice.value = ''
    const markupText = Number(markupRate) > 0
      ? `，含推广涨价 ${(Number(markupRate) * 100).toFixed(0)}%`
      : ''
    priceHint.value = `¥${daily} × ${days}天${markupText}`
  } catch {
    if (seq !== priceReqSeq.value) return
    priceHint.value = '计价失败，请手填'
  } finally {
    if (seq === priceReqSeq.value) priceLoading.value = false
  }
}

const onEquipmentCategoryChange = (categoryId) => {
  equipmentCategoryId.value = categoryId
  selectedEquipmentRecommendation.value = null
  loadEquipmentRecommendation()
}

const chooseEquipmentRecommendation = async candidate => {
  if (!candidate) return
  if (recommendationNeedsDirectShip(candidate)) {
    try {
      await ElMessageBox.confirm(recommendationConfirmationText(candidate), '确认直发交接计划', {
        type: 'warning',
        confirmButtonText: '确认采用并保存计划',
        cancelButtonText: '取消'
      })
    } catch {
      return
    }
  }
  discardPlacement()
  selectedEquipmentRecommendation.value = buildEquipmentRecommendationSelection(candidate)
  applyingEquipmentRecommendation.value = true
  return onEquipmentChange(candidate.equipmentId)
}

const adoptEquipmentRecommendation = candidate => chooseEquipmentRecommendation(candidate)

const onEquipmentChange = (id) => {
  discardPlacement()
  const acceptedRecommendation = applyingEquipmentRecommendation.value
  applyingEquipmentRecommendation.value = false
  if (!acceptedRecommendation) selectedEquipmentRecommendation.value = null
  form.value.equipmentId = id == null || id === '' ? null : String(id)
  const e = props.equipmentList.find(x => String(x.id) === String(form.value.equipmentId))
  if (e) {
    form.value.equipmentSn = e.sn
    form.value.equipmentName = e.name
  } else {
    form.value.equipmentSn = ''
    form.value.equipmentName = ''
  }
  loadAccessoryOptions()

  if (props.editId && formReady.value) {
    if (String(id) !== String(originalEquipmentId.value || '')) {
      equipmentChangedNeedsReprice.value = true
      equipmentChangeNotice.value = '设备已更换，当前沿用原价，请确认是否重新计价'
      priceHint.value = equipmentChangeNotice.value
      feeManuallyEdited.value = true
    }
    // 编辑订单换设备只更新设备与配件选项，保留当前租金，等待用户主动点击重新计价。
    return
  }

  // 新建订单保留原有自动计价。
  feeManuallyEdited.value = false
  return recalcRentalFee(true)
}

// ═══════════ 随机配件 ═══════════
const accessoryOptions = ref([])
const accessoryLines = ref([])

// Preview is immutable, versioned server output. Adoption only changes local form state.
const placementPreview = shallowRef(null)
const stagedPlacement = shallowRef(null)
const placementLoading = ref(false)
let placementReqSeq = 0
let placementTimer = null
const placementIdentity = createSubmissionIdentity()
const placementDraft = () => buildPlacementDraft(form.value, equipmentCategoryId.value, accessoryLines.value)
const placementDraftSignature = computed(() => stableSignature(placementDraft()))
const discardPlacement = () => {
  if (stagedPlacement.value) selectedEquipmentRecommendation.value = null
  stagedPlacement.value = null
}
const invalidatePlacement = () => {
  ++placementReqSeq
  clearTimeout(placementTimer)
  placementPreview.value = null
  placementLoading.value = false
  discardPlacement()
}
const loadPlacementPreview = (immediate = false) => {
  invalidatePlacement()
  if (!props.modelValue) { placementIdentity.reset(); return }
  const draft = placementDraft()
  if (props.editId || !draft.categoryId || !draft.startDate || !draft.endDate
      || !Number.isInteger(draft.sendEstimateDays) || !Number.isInteger(draft.returnEstimateDays)) return
  const signature = placementDraftSignature.value
  const seq = placementReqSeq
  placementTimer = setTimeout(async () => {
    placementLoading.value = true
    try {
      const res = await previewPlacementPlan(draft)
      if (seq !== placementReqSeq || signature !== placementDraftSignature.value || !props.modelValue) return
      placementPreview.value = res.data?.enabled === true ? res.data : null
    } catch {
      // Placement suggestions are optional; ordinary order creation remains available.
      if (seq === placementReqSeq) placementPreview.value = null
    } finally {
      if (seq === placementReqSeq) placementLoading.value = false
    }
  }, immediate ? 0 : 300)
}
watch([placementDraftSignature, () => form.value.sendEstimateDays, () => form.value.returnEstimateDays, () => props.modelValue, () => props.editId], () => loadPlacementPreview(), { flush: 'sync' })
watch(() => form.value.equipmentId, discardPlacement, { flush: 'sync' })
onUnmounted(invalidatePlacement)
const stagePlacement = async () => {
  const preview = placementPreview.value
  if (props.editId || submitting.value || placementLoading.value || preview?.enabled !== true || preview?.applyEnabled !== true || !preview.plan?.version) return
  const plan = preview.plan
  const signature = placementDraftSignature.value
  // Explicit adoption, never background preview, is allowed to select the target.
  await onEquipmentChange(plan.equipmentId)
  if (signature !== placementDraftSignature.value || preview !== placementPreview.value || String(form.value.equipmentId) !== String(plan.equipmentId)) return
  selectedEquipmentRecommendation.value = plan.draftSelection || null
  stagedPlacement.value = { plan, signature }
}


const accessoryFee = computed(() =>
  accessoryLines.value.reduce((sum, l) => sum + Number(lineAmount(l) || 0), 0))

const canAddAccessory = computed(() =>
  !!form.value.equipmentId && accessoryOptions.value.length > accessoryLines.value.length)

const optionOf = (id) => accessoryOptions.value.find(o => String(o.id) === String(id))

const lineAmount = (line) => {
  const opt = optionOf(line.accessoryId)
  if (!opt) return 0
  return +(Number(opt.unitPrice || 0) * Number(line.qty || 0)).toFixed(2)
}

/**
 * 这个配件还能再选几件。
 * <p>后端返回的 availableQty 已经排除了本单（options 传了 excludeOrderId），
 * 所以这里只需再减去当前表单里其他行占的量。</p>
 */
const remainOf = (accessoryId) => {
  const opt = optionOf(accessoryId)
  if (!opt) return 0
  const usedInForm = accessoryLines.value
    .filter(l => String(l.accessoryId) === String(accessoryId))
    .reduce((sum, l) => sum + Number(l.qty || 0), 0)
  const self = accessoryLines.value.find(l => String(l.accessoryId) === String(accessoryId))
  // 已经选中的那一行，它自己占的量不算「别人占的」
  return Math.max(Number(opt.availableQty || 0) - usedInForm + (self ? Number(self.qty || 0) : 0), 0)
}

/** 同一个配件不允许选两行，否则可用量校验容易被绕过 */
const isAccessoryTaken = (id, exceptIndex) =>
  accessoryLines.value.some((l, i) => i !== exceptIndex && String(l.accessoryId) === String(id))

const addAccessoryLine = () => accessoryLines.value.push({ accessoryId: null, qty: 1 })

const onAccessoryChange = (index) => {
  const line = accessoryLines.value[index]
  const max = remainOf(line.accessoryId)
  if (line.qty > max) line.qty = Math.max(max, 1)
}

const loadAccessoryOptions = async () => {
  const equipment = props.equipmentList.find(x => String(x.id) === String(form.value.equipmentId))
  const categoryId = equipment?.categoryId
  if (!categoryId) {
    accessoryOptions.value = []
    return
  }
  try {
    const res = await getAccessoryOptions(categoryId, props.editId || undefined)
    accessoryOptions.value = res.data || []
    // 换设备后原来选的配件可能不适配新机型，静默剔除比留个报错更顺手
    accessoryLines.value = accessoryLines.value.filter(l => optionOf(l.accessoryId))
  } catch {
    accessoryOptions.value = []
  }
}

const onLogisticsChange = (id) => {
  const l = props.logisticsList.find(x => String(x.id) === String(id))
  if (l) form.value.logisticsCompanyName = l.name
}

const onPromoterChange = (id) => {
  if (!id) {
    form.value.promoterName = ''
    form.value.promoterMarkupRate = null
    form.value.promoterCommissionRate = null
    feeManuallyEdited.value = false
    recalcRentalFee(true)
    return
  }
  const p = promoterList.value.find(x => String(x.id) === String(id))
  if (p) {
    form.value.promoterName = p.name
    form.value.promoterMarkupRate = p.markupRate != null ? Number(p.markupRate) : null
    form.value.promoterCommissionRate = p.commissionRate != null ? Number(p.commissionRate) : null
  }
  feeManuallyEdited.value = false
  recalcRentalFee(true)
}

const onPlatformChange = (id) => {
  const merchant = platformMerchants.value.find(x => String(x.id) === String(id))
  if (merchant) {
    form.value.platformId = String(merchant.parent.id)
    form.value.platformName = merchant.parent.name
    form.value.platformMerchantName = merchant.name
    form.value.platformFeeRate = Number(merchant.feeRate)
  } else {
    form.value.platformId = null
    form.value.platformName = ''
    form.value.platformMerchantName = ''
    form.value.platformFeeRate = null
  }
}

const onDepositPlatformChange = (id) => {
  const merchant = depositMerchants.value.find(x => String(x.id) === String(id))
  if (merchant) {
    form.value.depositPlatformId = String(merchant.parent.id)
    form.value.depositPlatformName = merchant.parent.name
    form.value.depositPlatformMerchantName = merchant.name
    form.value.depositFeeRate = Number(merchant.feeRate)
  } else {
    form.value.depositPlatformId = null
    form.value.depositPlatformName = ''
    form.value.depositPlatformMerchantName = ''
    form.value.depositFeeRate = null
  }
}

const platformFeeRateDisplay = computed(() => {
  if (form.value.platformFeeRate != null) {
    return (form.value.platformFeeRate * 100).toFixed(2) + '%'
  }
  return ''
})

const depositFeeRateDisplay = computed(() => {
  if (form.value.depositFeeRate != null) {
    return (form.value.depositFeeRate * 100).toFixed(2) + '%'
  }
  return ''
})

const isUploadedFile = (file) => file.url && !file.raw

const findRealUrl = (file) => file._realUrl || file.originalUrl || file.url

function getOssThumbnailUrl(url) {
  if (!url || url.startsWith('blob:') || url.startsWith('data:')) return null
  return url + (url.includes('?') ? '&' : '?') + 'x-oss-process=video/snapshot,t_0,f_jpg,w_300,h_200'
}

function captureVideoFrame(videoUrl) {
  return new Promise((resolve) => {
    const video = document.createElement('video')
    video.preload = 'metadata'
    video.muted = true
    video.playsInline = true
    video.crossOrigin = 'anonymous'
    const timeout = setTimeout(() => { video.remove(); resolve(null) }, 5000)
    video.onloadedmetadata = () => {
      video.currentTime = Math.min(0.5, video.duration * 0.1)
    }
    video.onseeked = () => {
      clearTimeout(timeout)
      try {
        const canvas = document.createElement('canvas')
        canvas.width = 300
        canvas.height = 200
        const ctx = canvas.getContext('2d')
        ctx.drawImage(video, 0, 0, 300, 200)
        ctx.fillStyle = 'rgba(0,0,0,.55)'
        const tw = ctx.measureText('视频').width
        const tx = (300 - tw) / 2
        ctx.beginPath()
        ctx.roundRect(tx - 6, 176, tw + 12, 20, 10)
        ctx.fill()
        ctx.fillStyle = '#fff'
        ctx.font = '12px sans-serif'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText('视频', 150, 186)
        resolve(canvas.toDataURL('image/jpeg', 0.8))
      } catch { resolve(null) }
      video.remove()
    }
    video.onerror = () => { clearTimeout(timeout); resolve(null); video.remove() }
    video.src = videoUrl
    video.load()
  })
}

const getFileListRef = (type) => {
  if (type === 'send') return sendVoucherList
  if (type === 'receive') return receiveVoucherList
  return extraFilesList
}

const handleFileChange = (files, type) => {
  const result = files.map(f => {
    if (isVideoFile(f)) {
      f._realUrl = f.url
      const thumb = getOssThumbnailUrl(f.url)
      if (thumb) {
        f.url = thumb
      } else if (f.raw) {
        f.url = ''
        captureVideoFrameSafe(f.raw, type)
      }
    }
    return f
  })
  const ref = getFileListRef(type)
  ref.value = result
  return result
}

const captureVideoFrameSafe = (raw, type) => {
  let url
  try {
    url = URL.createObjectURL(raw)
  } catch {
    return
  }
  captureVideoFrame(url).then(dataUrl => {
    URL.revokeObjectURL(url)
    if (dataUrl) {
      const ref = getFileListRef(type)
      const target = ref.value.find(f => f.raw === raw)
      if (target) {
        target.url = dataUrl
        ref.value = [...ref.value]
      }
    }
  }).catch(() => {
    URL.revokeObjectURL(url)
  })
}

const pendingDelete = ref([])

const handleRemove = (file, files, type) => {
  if (isUploadedFile(file)) {
    pendingDelete.value.push(findRealUrl(file))
  }
  if (type === 'send') sendVoucherList.value = files
  else if (type === 'receive') receiveVoucherList.value = files
  else extraFilesList.value = files
}

const isVideoFile = (file) => {
  const name = file.name || file.url || ''
  const ext = name.split('.').pop()?.toLowerCase()
  return ['mp4', 'webm', 'ogg', 'mov', 'avi', 'wmv', 'flv', 'mkv'].includes(ext)
}

const previewUrl = ref('')
const previewFileName = ref('')
const previewVisible = ref(false)
const previewVideoRef = ref(null)

const isPreviewVideo = computed(() => {
  const name = previewFileName.value || ''
  const ext = name.split('.').pop()?.toLowerCase()
  return ['mp4', 'webm', 'ogg', 'mov', 'avi', 'wmv', 'flv', 'mkv'].includes(ext)
})

const handlePreview = (file) => {
  previewUrl.value = findRealUrl(file)
  previewFileName.value = file.name || ''
  previewVisible.value = true
  document.body.style.overflow = 'hidden'
}

function closePreview() {
  if (previewVideoRef.value) {
    previewVideoRef.value.pause()
    previewVideoRef.value.removeAttribute('src')
  }
  previewFileName.value = ''
  previewUrl.value = ''
  previewVisible.value = false
  document.body.style.overflow = ''
}

function onPreviewKeydown(e) {
  if (e.key === 'Escape' && previewVisible.value) {
    closePreview()
  }
}

onMounted(() => document.addEventListener('keydown', onPreviewKeydown))
onUnmounted(() => document.removeEventListener('keydown', onPreviewKeydown))

const parseJson = (str) => {
  if (!str) return []
  try {
    const arr = JSON.parse(str)
    return Array.isArray(arr) ? arr.map((item, idx) => {
      const url = typeof item === 'string' ? item : item.url
      const name = typeof item === 'string'
        ? decodeURIComponent(url.split('/').pop())
        : (item.name || decodeURIComponent(url.split('/').pop()))
      const file = { url, name, uid: url, status: 'success' }
      if (isVideoFile(file)) {
        file._realUrl = url
        file.url = getOssThumbnailUrl(url) || url
      }
      return file
    }) : []
  } catch {
    return []
  }
}

const mergeFileUrls = (fileList) => {
  return fileList.filter(f => isUploadedFile(f)).map(f => ({ url: findRealUrl(f), name: f.name }))
}

const resetForm = () => {
  const costUid = defaultCostUserId()
  form.value = {
    id: null, orderNo: '', equipmentId: null, equipmentSn: '', equipmentName: '',
    userNickname: '',
    customerName: '', customerMobile: '', customerIdCard: '', customerAddress: '',
    startDate: '', endDate: '', rentalDays: 1, sendCost: 0, totalRentalFee: 0,
    depositAmount: 0, depositStatus: 'PENDING',
    niuniuDepositNo: '', niuniuSnapshotId: null, niuniuAccountId: null, niuniuSnapshotKey: '', logisticsCompanyId: null, logisticsCompanyName: '',
    trackingNoSend: '', trackingNoReturn: '',
    pickupMethod: 'EXPRESS', sendEstimateDays: 2, returnEstimateDays: 2, status: 'PENDING', remark: '',
    platformId: null, platformName: '', platformMerchantId: null, platformMerchantName: '', platformFeeRate: null,
    depositPlatformId: null, depositPlatformName: '', depositPlatformMerchantId: null, depositPlatformMerchantName: '', depositFeeRate: null, depositFixedFee: null,
    expressUserId: costUid,
    promoterCommissionUserId: null,
    promoterId: null, promoterName: '', promoterMarkupRate: null, promoterCommissionRate: null
  }
  // 配件不在 form 里（它是独立的行数组），要单独清，否则新建订单会带上上一单的配件
  accessoryLines.value = []
  accessoryOptions.value = []
  feeManuallyEdited.value = false
  priceHint.value = ''
  originalEquipmentId.value = null
  originalDepositPlatformId.value = null
  equipmentCategoryId.value = null
  clearEquipmentRecommendation()
  equipmentChangedNeedsReprice.value = false
  equipmentChangeNotice.value = ''
  costBindingInitialized.value = false
  // 新增时默认取默认平台（鱼小铺 1.6%）
  const def = findPreferredPlatform()
  if (def) {
    form.value.platformMerchantId = String(def.id)
    onPlatformChange(def.id)
  }
  // 新增时默认取默认免押平台
  const defDep = defaultDepositMerchant()
  if (defDep) {
    form.value.depositPlatformMerchantId = String(defDep.id)
    onDepositPlatformChange(defDep.id)
  }
  sendVoucherList.value = []
  receiveVoucherList.value = []
  extraFilesList.value = []
  pendingDelete.value = []
  cancelNiuniuSearch()
  niuniuOptions.value = []
  selectedNiuniuOption.value = null
  niuniuLinkTouched.value = false
}

const handleOpen = async () => {
  const requestSeq = ++openRequestSeq
  const editId = props.editId == null ? null : String(props.editId)
  const isCurrentOpen = () => requestSeq === openRequestSeq
    && props.modelValue
    && (props.editId == null ? null : String(props.editId)) === editId
  formReady.value = false
  originalOrder.value = null
  originalDepositPlatformId.value = null
  availabilityReqSeq.value++
  costBindingInitialized.value = false
  priceHint.value = ''
  await Promise.all([loadPromoterList(), loadUserList()])
  if (!isCurrentOpen()) return
  // 编辑时已加载表单数据后触发可用性检查
  if (editId) {
    feeManuallyEdited.value = true
    try {
      const res = await getOrder(editId)
      if (!isCurrentOpen()) return
      const d = res.data
      originalOrder.value = d
      const initialDepositMerchant = depositMerchants.value.find(item => String(item.id) === String(d.depositPlatformMerchantId))
      originalDepositPlatformId.value = d.depositPlatformId != null
        ? String(d.depositPlatformId)
        : (initialDepositMerchant?.parent?.id != null ? String(initialDepositMerchant.parent.id) : null)
      if (!canEditOrder(d)) {
        ElMessage.warning('已完结订单仅超级管理员可编辑')
        visible.value = false
        emit('refresh')
        return
      }
      Object.assign(form.value, {
        ...d,
        id: String(d.id),
        pickupMethod: d.pickupMethod || 'EXPRESS',
        // 旧订单没有履约方式且时效为空时沿用其历史 1 天口径；保存普通资料不会重排历史订单。
        sendEstimateDays: d.sendEstimateDays != null ? d.sendEstimateDays : 1,
        returnEstimateDays: d.returnEstimateDays != null ? d.returnEstimateDays : 1,
        equipmentId: d.equipmentId != null && String(d.equipmentId) !== '0' ? String(d.equipmentId) : null,
        logisticsCompanyId: d.logisticsCompanyId != null ? String(d.logisticsCompanyId) : null,
        userNickname: d.userNickname ?? d.xianyuBuyerNick ?? '',
        platformId: d.platformId != null ? String(d.platformId) : null,
        platformMerchantId: d.platformMerchantId != null ? String(d.platformMerchantId) : null,
        platformFeeRate: d.platformFeeRate != null ? Number(d.platformFeeRate) : null,
        depositPlatformId: d.depositPlatformId != null ? String(d.depositPlatformId) : null,
        depositPlatformMerchantId: d.depositPlatformMerchantId != null ? String(d.depositPlatformMerchantId) : null,
        depositFeeRate: d.depositFeeRate != null ? Number(d.depositFeeRate) : null,
        depositFixedFee: d.depositFixedFee,
        incomeUserId: d.incomeUserId != null ? String(d.incomeUserId) : null,
        expressUserId: d.expressUserId != null ? String(d.expressUserId) : null,
        softwareFeeUserId: d.softwareFeeUserId != null ? String(d.softwareFeeUserId) : null,
        depositFeeUserId: d.depositFeeUserId != null ? String(d.depositFeeUserId) : null,
        promoterCommissionUserId: d.promoterCommissionUserId != null ? String(d.promoterCommissionUserId) : null,
        promoterId: d.promoterId != null ? String(d.promoterId) : null,
        niuniuDepositNo: '',
        niuniuSnapshotId: null,
        niuniuAccountId: d.niuniuAccountId != null ? String(d.niuniuAccountId) : null,
        niuniuSnapshotKey: '',
      })
      originalEquipmentId.value = form.value.equipmentId
      const selectedEquipment = props.equipmentList.find(item => String(item.id) === String(form.value.equipmentId))
      equipmentCategoryId.value = selectedEquipment?.categoryId != null ? String(selectedEquipment.categoryId) : null
      equipmentChangedNeedsReprice.value = false
      equipmentChangeNotice.value = ''
      niuniuLinkTouched.value = false
      // 先拉可选项再回填已选，否则 remainOf 找不到 option 会把数量夹成 1
      await loadAccessoryOptions()
      if (!isCurrentOpen()) return
      accessoryLines.value = (d.accessories || []).map(a => ({
        accessoryId: a.accessoryId,
        qty: a.qty
      }))
      await loadCurrentNiuniuOption(d.niuniuDepositNo, d.id, isCurrentOpen)
      if (!isCurrentOpen()) return
      if (form.value.platformMerchantId != null) onPlatformChange(form.value.platformMerchantId)
      else {
        const legacy = props.platformList.find(x => String(x.id) === String(d.platformId))
        if ((legacy?.merchants || []).length === 1) {
          form.value.platformMerchantId = String(legacy.merchants[0].id)
          onPlatformChange(form.value.platformMerchantId)
        }
      }
      if (form.value.depositPlatformMerchantId != null) onDepositPlatformChange(form.value.depositPlatformMerchantId)
      else {
        const legacy = props.depositPlatformList.find(x => String(x.id) === String(d.depositPlatformId))
        if ((legacy?.merchants || []).length === 1) {
          form.value.depositPlatformMerchantId = String(legacy.merchants[0].id)
          onDepositPlatformChange(form.value.depositPlatformMerchantId)
        }
      }
      // 旧数据的操作人相关归属仍沿用 chen；推广佣金保持空
      const costUid = defaultCostUserId()
      if (form.value.expressUserId == null) form.value.expressUserId = costUid
      await nextTick()
      if (!isCurrentOpen()) return
      // 推广费率缺失时从推广员列表回填，供重新计价使用
      if (form.value.promoterId != null && form.value.promoterMarkupRate == null) {
        const p = promoterList.value.find(x => String(x.id) === String(form.value.promoterId))
        if (p) {
          form.value.promoterName = p.name || form.value.promoterName
          form.value.promoterMarkupRate = p.markupRate != null ? Number(p.markupRate) : null
          form.value.promoterCommissionRate = p.commissionRate != null ? Number(p.commissionRate) : form.value.promoterCommissionRate
        }
      }
      sendVoucherList.value = parseJson(d.sendVoucher)
      receiveVoucherList.value = parseJson(d.receiveVoucher)
      extraFilesList.value = parseJson(d.extraFiles)
      // 编辑时保留原租金；日期/天数变化仍按原逻辑自动重算，换设备则提示手动确认
      feeManuallyEdited.value = true
      priceHint.value = form.value.totalRentalFee ? '沿用原价' : ''
      // 自动选择设备时允许 onEquipmentChange 同步名称与 SN；编辑订单金额仍由用户确认。
      formReady.value = true
      await checkAvailability()
    } catch {
      if (!isCurrentOpen()) return
      ElMessage.error('加载数据失败')
      formReady.value = true
    }
  } else {
    resetForm()
    formReady.value = true
  }
}

const collectFiles = (list) => ({
  existed: mergeFileUrls(list).map(f => ({ url: f.url, name: f.name })),
  pending: list.filter(f => f.raw)
})

const handleSubmit = async () => {
  if (submitting.value) return
  if (props.editId && !canEditOrder(originalOrder.value)) {
    ElMessage.warning('已完结订单仅超级管理员可编辑，请刷新订单')
    await refreshRejectedEdit()
    return
  }
  submitting.value = true
  if (originalOrder.value?.status === 'COMPLETED' && form.value.status === 'CANCELLED') {
    try {
      await ElMessageBox.confirm(completedCancellationMessage, '取消已完结订单', {
        type: 'warning', confirmButtonText: '确认取消订单', cancelButtonText: '返回编辑'
      })
    } catch {
      submitting.value = false
      return
    }
    try {
      // 取消独立提交，避免普通编辑重算金额或写入未保存的附件/关联改动。
      await updateOrderStatus(props.editId, 'CANCELLED')
      ElMessage.success('订单已取消')
      visible.value = false
      emit('saved')
    } catch {
      const latest = await refreshRejectedEdit()
      // 响应丢失时先对账：已取消即结束，避免下一次点击保存被丢弃的表单改动。
      if (latest?.status === 'CANCELLED') {
        ElMessage.success('已确认订单取消成功')
        visible.value = false
        emit('saved')
      }
    } finally {
      submitting.value = false
    }
    return
  }
  uploadSpeed.value = '0.0 MB/s'
  relayCount.value = 0
  try {
    await formRef.value.validate()
  } catch {
    submitting.value = false
    return
  }
  let benefitSelection
  try { benefitSelection = await benefitPicker.value?.buildSelection() }
  catch (e) { submitting.value = false; if (e instanceof Error) ElMessage.warning(e.message); return }
  if (props.editId && depositPlatformWasChanged.value) {
    try {
      await ElMessageBox.confirm(
        `本次切换将按「${selectedDepositPlatform.value?.name || '新免押平台'}」当前每单固定费用 ¥${fixedFeeText(selectedDepositPlatform.value?.fixedFee)}/单计费；原订单费用快照仅保留在历史记录中。确认更换免押平台？`,
        '确认新的免押固定费用',
        { type: 'warning', confirmButtonText: '确认更换', cancelButtonText: '返回检查' }
      )
    } catch {
      submitting.value = false
      return
    }
  }
  const placementAtSubmit = stagedPlacement.value
  if (placementAtSubmit) {
    if (placementAtSubmit.signature !== placementDraftSignature.value || placementPreview.value?.applyEnabled !== true) {
      discardPlacement()
      submitting.value = false
      ElMessage.warning('排机条件已变化，请重新预览并采用方案')
      return
    }
    try {
      await ElMessageBox.confirm(`本单安排至 ${placementAtSubmit.plan.equipmentName || placementAtSubmit.plan.equipmentId}，并同时调整 ${placementAtSubmit.plan.moves.length} 个已有订单。全部操作一起保存。${placementAtSubmit.plan.directShipmentRequired ? '此方案包含租客直发交接，确认后将保存相关交接安排；请确认已核对交接时间与责任。' : ''}是否继续？`, '确认联合保存', {
        type: 'warning', confirmButtonText: '确认创建并调整', cancelButtonText: '返回检查'
      })
    } catch { submitting.value = false; return }
  }
  progress.value = 0
  try {
    const { existed: existedSend, pending: pendingSend } = collectFiles(sendVoucherList.value)
    const { existed: existedReceive, pending: pendingReceive } = collectFiles(receiveVoucherList.value)
    const { existed: existedExtra, pending: pendingExtra } = collectFiles(extraFilesList.value)
    const allPending = [...pendingSend, ...pendingReceive, ...pendingExtra]
    // 之前是一个文件压缩+上传完再处理下一个，凭证一多（发货+收货+额外信息最多能有
    // 十来个）耗时线性叠加。改成有限并发（同时最多 3 个），互不等待。
    // 用固定下标的 results/filePct 数组而不是 push，是因为并发下完成顺序会乱，
    // 但后面按 pendingSend/pendingReceive/pendingExtra 的长度切片依赖原始顺序。
    const CONCURRENCY = 3
    const results = new Array(allPending.length)
    const filePct = new Array(allPending.length).fill(0)
    const recomputeProgress = () => {
      if (!allPending.length) return
      const avg = filePct.reduce((a, b) => a + b, 0) / allPending.length
      progress.value = Math.min(99, Math.round(avg))
    }
    uploadSpeed.value = allPending.length > 1 ? `处理中（共 ${allPending.length} 个文件）` : '处理中…'

    const processOne = async (i) => {
      const item = allPending[i]
      // 复用上一次已经传好的结果：失败后再点保存不该把几分钟的视频压缩和上传重来一遍，
      // 而且重传还会在 OSS 上留下一份没人引用的孤儿文件
      if (item._uploaded) {
        results[i] = item._uploaded
        filePct[i] = 100
        recomputeProgress()
        return
      }
      // 先压缩再上传：凭证只要看清机况，原图原片会很快吃掉 OSS 空间。
      // 视频压缩走实时重录，耗时约等于视频时长，所以单独给一段进度提示。
      let source
      try {
        source = await compressForUpload(item.raw, {
          onProgress: (pct) => {
            filePct[i] = pct / 2 // 压缩算这个文件自己进度的前一半
            recomputeProgress()
          }
        })
      } catch (compressErr) {
        // 这段不走 request 实例，拦截器没机会弹提示——之前没标记，外层 catch
        // 就把它整个吞掉了，用户只看到进度条停在原地。跟 uploadFile 里网络
        // 失败的错误用同一个标记，外层 catch 统一兜底弹出来。
        const wrapped = new Error(`${item.raw?.name || item.name || '文件'} 压缩失败：${compressErr?.message || '未知原因'}`)
        wrapped.uploadFailure = true
        throw wrapped
      }
      let relayActive = false
      const res = await uploadFile(source, (e) => {
        // 上传接后一半；多个文件并发上传时这个百分比只反映各自的传输进度，
        // 不再展示单个 MB/s 数值——并发场景下那个数字本来就没意义。
        // 中转时这些事件只代表浏览器到后端的 multipart 已发送，不能当作
        // 后端到 OSS 的端到端进度，所以交给不确定进度条处理。
        if (relayActive) return
        if (e.total) filePct[i] = 50 + (e.loaded * 50) / e.total
        recomputeProgress()
      }, (stage) => {
        if (stage === 'server-relay-start') {
          relayActive = true
          relayCount.value += 1
          uploadSpeed.value = '服务端正在写入 OSS…'
        }
        if (stage === 'server-relay-complete') {
          relayActive = false
          relayCount.value = Math.max(0, relayCount.value - 1)
          filePct[i] = 100
          recomputeProgress()
        }
      })
      const entry = {
        url: res.data.url || res.data,
        name: res.data.name || source.name || item.name
      }
      item._uploaded = entry
      results[i] = entry
      filePct[i] = 100
      recomputeProgress()
    }

    let nextIndex = 0
    let firstError = null
    const worker = async () => {
      while (nextIndex < allPending.length && !firstError) {
        const i = nextIndex++
        try {
          await processOne(i)
        } catch (err) {
          // 记下第一个失败就好：其它并发中的文件让它们自然跑完（已经在传的没必要打断），
          // worker 循环靠 firstError 判断不再领取新文件。
          firstError = firstError || err
        }
      }
    }
    await Promise.all(
      Array.from({ length: Math.max(1, Math.min(CONCURRENCY, allPending.length)) }, worker)
    )
    if (firstError) throw firstError
    const uploaded = results
    let sendIdx = 0, receiveIdx = 0, extraIdx = 0
    const newSend = uploaded.slice(sendIdx, sendIdx += pendingSend.length)
    const newReceive = uploaded.slice(sendIdx, sendIdx += pendingReceive.length)
    const newExtra = uploaded.slice(sendIdx)
    const data = {
      ...form.value,
      benefitSelection,
      equipmentRecommendation: selectedEquipmentRecommendation.value,
      sendEstimateDays: normalizeEstimateDays(form.value.sendEstimateDays),
      returnEstimateDays: normalizeEstimateDays(form.value.returnEstimateDays),
      sendVoucher: JSON.stringify([...existedSend, ...newSend]),
      receiveVoucher: JSON.stringify([...existedReceive, ...newReceive]),
      extraFiles: JSON.stringify([...existedExtra, ...newExtra]),
      // 只传 ID 和数量，单价由后端从档案取——前端传价格等于把定价权交给浏览器。
      // 始终传数组（哪怕是空的）：后端约定 null 表示「本次不动配件」，空数组才是「清空」
      accessories: accessoryLines.value
        .filter(l => l.accessoryId && Number(l.qty) > 0)
        .map(l => ({ accessoryId: l.accessoryId, qty: Number(l.qty) })),
    }
    // 地址为可选字段；空值不改变旧订单请求契约，填写后随订单一并持久化。
    if (!String(data.customerAddress || '').trim()) delete data.customerAddress
    if (props.editId && !niuniuLinkTouched.value) {
      // 字段缺失表示保留现有关联；显式空串仅来自用户点击清空。
      delete data.niuniuDepositNo
      delete data.niuniuSnapshotId
      delete data.niuniuAccountId
    }
    // 仅用于选择器的组合身份，兼容旧接口时不作为业务字段提交。
    delete data.niuniuSnapshotKey
    delete data.completedEditAllowed
    // Fixed fee is a server-owned immutable order snapshot. Keep it for preview only.
    delete data.depositFixedFee
    progress.value = 99
    uploadSpeed.value = '正在保存订单资料…'
    if (props.editId) {
      await updateOrder(data)
      ElMessage.success('修改成功')
    } else {
      if (placementAtSubmit) {
        if (stagedPlacement.value !== placementAtSubmit || placementAtSubmit.signature !== placementDraftSignature.value) {
          ElMessage.warning('排机条件已变化，请重新预览并采用方案')
          return
        }
        const draft = placementDraft()
        data.equipmentRecommendation = placementAtSubmit.plan.draftSelection || null
        data.sendEstimateDays = draft.sendEstimateDays
        data.returnEstimateDays = draft.returnEstimateDays
        const payload = { order: data, draft, plan: placementAtSubmit.plan, confirmed: true }
        await createOrderWithPlacementPlan({ ...payload, idempotencyKey: placementIdentity.forPayload(payload) })
      } else {
        await addOrder(data)
      }
      ElMessage.success('新增成功')
    }
    for (const url of pendingDelete.value) {
      deleteOssFile(url).catch(() => {})
    }
    pendingDelete.value = []
    equipmentChangedNeedsReprice.value = false
    equipmentChangeNotice.value = ''
    progress.value = 100
    visible.value = false
    emit('saved')
  } catch (err) {
    await refreshRejectedEdit()
    if (shouldRefreshEquipmentRecommendationAfterSaveError(err)) {
      // 服务端保存前按最新排程复核失败时，旧选择已经失效；清掉后重新展示当前候选。
      clearEquipmentRecommendation()
      await loadEquipmentRecommendation()
    }
    if (placementAtSubmit && err?.placementPlanObsolete === true) {
      // Only a definitive transactional rejection clears the staged plan. Never
      // auto-resubmit; require a fresh preview, adoption, and save confirmation.
      // Ambiguous failures leave both the payload and its retry identity intact.
      loadPlacementPreview(true)
    }
    // addOrder/updateOrder/拿预签名URL 这些走 request 实例的请求，失败已经由
    // 拦截器弹过提示了。只有 uploadFailure 标记的（凭证直传 OSS 那段 + 下面
    // processOne 里的压缩失败，都不走 request 实例、拦截器没机会弹过）需要
    // 在这里自己兜底弹一次，不然用户只会看到进度条停住、按钮不转了，
    // 完全不知道是超时、压缩失败、还是别的什么原因。
    if (err?.uploadFailure) {
      ElMessage.error(err.message)
    }
  } finally {
    submitting.value = false
    relayCount.value = 0
    uploadSpeed.value = ''
  }
}
</script>

<style scoped>


:deep(.el-dialog__footer) {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.dialog-footer-left {
  display: flex;
  gap: 8px;
}
.dialog-footer-right {
  display: flex;
  gap: 8px;
}
.acc-block { width: 100%; }
.acc-empty { font-size: 13px; color: var(--text-3); padding: 2px 0; }
.acc-line {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}
.acc-select { flex: 1; min-width: 0; }
.acc-qty { width: 120px; flex: none; }
.acc-amount {
  width: 64px;
  text-align: right;
  font-variant-numeric: tabular-nums;
  color: var(--text-1);
}
.acc-opt-meta { float: right; color: var(--text-3); font-size: 12px; margin-left: 16px; }
.acc-foot { display: flex; align-items: center; gap: 8px; min-height: 30px; }
/* 添加是附属动作：用紧凑描边而不是大面积主色填充，避免压过设备筛选提示。 */
.acc-add-button {
  height: 30px !important;
  padding: 0 10px !important;
  border: 1px solid var(--workbench-primary) !important;
  border-radius: 8px !important;
  background: transparent !important;
  box-shadow: none !important;
  color: var(--workbench-primary) !important;
  font-size: 12px !important;
  font-weight: 600 !important;
}
.acc-add-button :deep(.el-icon) { margin-right: 4px; font-size: 13px; }
.acc-add-button:not(.is-disabled):hover,
.acc-add-button:not(.is-disabled):focus-visible {
  background: var(--workbench-primary-soft) !important;
  color: var(--workbench-primary) !important;
}
.acc-add-button.is-disabled {
  border-color: var(--workbench-divider) !important;
  background: var(--workbench-surface-soft) !important;
  color: var(--workbench-text-muted) !important;
  opacity: 1 !important;
}
.acc-tip { font-size: 12px; color: var(--text-3); }
.acc-total { margin-left: auto; font-weight: 600; font-variant-numeric: tabular-nums; }
.fee-row {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
}
.fee-input { width: 180px; flex: none; }
/* 说明和按钮都贴在输入框右边，不换行 */
.fee-hint { margin-top: 0; flex: none; white-space: nowrap; }

/* 全局 .el-button 强制 34px 高 + 18px 内边距，link 型还带浅色底，
   在表单里显得比输入框还抢眼。这两处是附属操作，压回文字链的体量 */
.fee-hint :deep(.el-button),
.acc-line :deep(.el-button) {
  height: 24px !important;
  line-height: 24px !important;
  padding: 0 8px !important;
  font-size: 12px !important;
  border-radius: 4px !important;
}

.fee-hint :deep(.reprice-attention) {
  color: #b45309 !important;
  background: #fff7ed !important;
  border: 1px solid #fdba74 !important;
  font-weight: 600;
  animation: reprice-attention-pulse 1.8s ease-in-out infinite;
}

@keyframes reprice-attention-pulse {
  0%, 100% { box-shadow: 0 0 0 0 rgba(245, 158, 11, 0.28); }
  50% { box-shadow: 0 0 0 4px rgba(245, 158, 11, 0.12); }
}

@media (prefers-reduced-motion: reduce) {
  .fee-hint :deep(.reprice-attention) { animation: none; }
}

.price-hint {
  margin-top: 4px;
  font-size: 12px;
  color: #64748b;
  line-height: 1.4;
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
.niuniu-inactive-warning {
  margin-top: 6px;
  color: var(--el-color-danger);
  font-size: 12px;
  line-height: 1.45;
}
</style>

<style>
html body .cost-binding-sheet .binding-note {
  margin: 0 0 18px;
  color: var(--workbench-text-muted);
  font-size: 13px;
  line-height: 1.55;
  text-align: center;
}
/* 两个短商户标签使用与六字成本标签相同的视觉轨道，保持相对居中。 */
html body .cost-binding-sheet .cost-binding-field .el-form-item__label {
  display: flex;
  justify-content: flex-end !important;
}
html body .cost-binding-sheet .cost-binding-label {
  display: inline-flex;
  width: 6em;
  justify-content: center;
  white-space: nowrap;
}
.niuniu-order-picker .el-select-dropdown__item {
  height: auto;
  min-height: 58px;
  padding: 8px 12px;
  line-height: 1.35;
}
.niuniu-order-picker .niuniu-option {
  display: flex;
  flex-direction: column;
  gap: 5px;
  color: var(--el-text-color-primary);
}
.niuniu-order-picker .niuniu-option-rent {
  font-size: 13px;
  font-weight: 600;
}
.niuniu-order-picker .niuniu-option-meta {
  display: flex;
  gap: 16px;
  color: var(--el-text-color-regular);
  font-size: 12px;
}
.niuniu-order-picker .niuniu-option-meta span:last-child {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
html body .merchant-select-popper {
  --merchant-category-bg: var(--workbench-surface-soft);
  border: 1px solid var(--workbench-divider) !important;
  box-shadow: 0 4px 12px rgba(31, 45, 79, 0.10) !important;
}
/* 大厂常用的扁平焦点环：实线边框 + 独立轮廓，不借助模糊投影制造存在感。 */
html body .merchant-select-control .el-select__wrapper.is-focused {
  outline: 2px solid color-mix(in srgb, var(--workbench-primary) 42%, transparent);
  outline-offset: 1px;
  box-shadow: 0 0 0 1px var(--workbench-primary) inset !important;
}
/* 悬停只提示可点击；蓝色留给“已选”，避免和分组标题、选中态混淆。 */
html body .merchant-select-popper .el-select-dropdown__item.is-hovering,
html body .merchant-select-popper .el-select-dropdown__item:hover {
  color: var(--workbench-text);
  background: var(--workbench-surface-soft) !important;
  box-shadow: none !important;
}
.merchant-select-popper .el-select-group__title {
  height: 28px;
  padding: 7px 12px 5px;
  color: var(--workbench-text-muted);
  background: var(--merchant-category-bg);
  font-size: 11px;
  font-weight: 650;
  letter-spacing: 0.04em;
  line-height: 16px;
}
.merchant-select-popper .el-select-dropdown__item {
  position: relative;
  display: flex;
  align-items: center;
  height: 40px;
  padding: 0 36px 0 12px;
  color: var(--workbench-text);
}
.merchant-select-popper .el-select-dropdown__item:hover {
  color: var(--workbench-text);
  background: var(--workbench-primary-soft);
}
html body .merchant-select-popper .el-select-dropdown__item.is-selected {
  color: var(--workbench-primary) !important;
  background: transparent !important;
  isolation: isolate;
  box-shadow: none !important;
  font-weight: 650;
}
/* 选中面与 40px 行高分离：上下各留 3px；短蓝条与圆角面属于同一视觉层。 */
.merchant-select-popper .el-select-dropdown__item.is-selected::before {
  content: '';
  position: absolute;
  inset: 3px 4px;
  z-index: 0;
  border-radius: 8px;
  background-image:
    linear-gradient(var(--workbench-primary), var(--workbench-primary)),
    linear-gradient(
      color-mix(in srgb, var(--workbench-primary-soft) 88%, var(--workbench-surface)),
      color-mix(in srgb, var(--workbench-primary-soft) 88%, var(--workbench-surface))
    );
  background-position: left center, center;
  background-repeat: no-repeat;
  background-size: 3px 18px, 100% 100%;
  pointer-events: none;
}
.merchant-select-popper .el-select-dropdown__item.is-selected::after {
  content: '✓';
  position: absolute;
  z-index: 1;
  display: flex;
  align-items: center;
  right: 13px;
  top: 3px;
  height: 34px;
  color: var(--workbench-primary);
  font-size: 14px;
  font-weight: 700;
  line-height: 1;
}
.merchant-select-popper .merchant-option-content {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  min-width: 0;
}
.merchant-select-popper .merchant-option-name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.merchant-select-popper .merchant-option-rate {
  margin-left: auto;
  color: var(--workbench-text-muted);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.merchant-select-popper .el-select-dropdown__item.is-selected .merchant-option-rate {
  color: var(--workbench-primary);
}
@media (max-width: 767px) {
  .workbench-sheet .el-dialog__body {
    padding: 14px 12px !important;
  }

  .workbench-sheet .el-form-item {
    display: flex !important;
    flex-direction: column !important;
    align-items: stretch !important;
  }

  .workbench-sheet .el-form-item__label-wrap,
  .workbench-sheet .el-form-item__label {
    width: auto !important;
    min-width: 0 !important;
    padding: 0 0 4px !important;
    text-align: left !important;
    justify-content: flex-start !important;
    line-height: 1.5 !important;
  }

  .workbench-sheet .el-form-item__content {
    margin-left: 0 !important;
    width: 100% !important;
  }

  .workbench-sheet .el-row {
    flex-wrap: wrap !important;
  }

  .workbench-sheet .el-col {
    width: 100% !important;
    max-width: 100% !important;
    flex: 0 0 100% !important;
  }

  .workbench-sheet .el-dialog__footer {
    flex-direction: column !important;
    gap: 8px !important;
  }

  .workbench-sheet .dialog-footer-left,
  .workbench-sheet .dialog-footer-right {
    width: 100% !important;
    justify-content: center !important;
  }

  .workbench-sheet .dialog-footer-right .el-button {
    flex: 1 !important;
    justify-content: center !important;
  }

  .workbench-sheet .el-form-item > div[style*="flex"] {
    flex-wrap: wrap !important;
  }

  .workbench-sheet .el-form-item > div[style*="flex"] .el-select {
    min-width: 0 !important;
    flex: 1 1 100% !important;
  }

  .workbench-sheet .el-form-item > div[style*="flex"] .el-button {
    flex-shrink: 0 !important;
  }

  .order-form-sheet .el-upload--picture-card,
  .order-form-sheet .el-upload-list--picture-card .el-upload-list__item {
    width: 72px !important;
    height: 72px !important;
  }
}
</style>
