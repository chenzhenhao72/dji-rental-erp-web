<template>
  <main class="login-entry">
    <section class="login-context" aria-label="产品能力">
      <div class="context-mark"><span>DJI</span><small>租赁运营工作台</small></div>
      <div class="context-copy">
        <p class="context-kicker">租赁业务工作台</p>
        <h1>让每一台设备的<br>流转清晰可控</h1>
        <p>覆盖订单、设备、运营与结算的租赁业务工作台。</p>
      </div>
      <ul>
        <li><span>01</span><div><strong>设备全周期</strong><small>库存、在租、归还状态同步</small></div></li>
        <li><span>02</span><div><strong>订单协同</strong><small>从确认到交付的统一处理</small></div></li>
        <li><span>03</span><div><strong>经营核算</strong><small>收入、成本与利润随时可查</small></div></li>
      </ul>
      <p class="context-footer">DJI 租赁 ERP · 运营系统</p>
    </section>

    <section class="login-workspace">
      <div class="mobile-brand"><span>DJI</span><div><strong>租赁 ERP</strong><small>运营工作台</small></div></div>
      <div class="login-panel" @keydown.enter.prevent="handleLogin">
        <header>
          <p>安全登录</p>
          <h2>登录工作台</h2>
          <span>使用你的运营账号继续</span>
        </header>
        <el-form ref="formRef" :model="form" :rules="rules" :show-message="false" size="large" label-position="top" @submit.prevent="handleLogin">
          <el-form-item prop="username" label="用户名">
            <el-input v-model="form.username" placeholder="请输入用户名" prefix-icon="User" autocomplete="username" :aria-invalid="!!fieldErrors.username" aria-describedby="username-error" @input="fieldErrors.username = ''" />
            <p v-if="fieldErrors.username" id="username-error" class="validation-error" role="alert">{{ fieldErrors.username }}</p>
          </el-form-item>
          <el-form-item prop="password" label="密码">
            <el-input v-model="form.password" type="password" placeholder="请输入密码" prefix-icon="Lock" autocomplete="current-password" show-password :aria-invalid="!!fieldErrors.password" aria-describedby="password-error" @input="fieldErrors.password = ''" />
            <p v-if="fieldErrors.password" id="password-error" class="validation-error" role="alert">{{ fieldErrors.password }}</p>
          </el-form-item>
          <el-form-item v-if="captchaEnabled" prop="captchaCode" label="验证码">
            <div class="captcha-row">
              <el-input v-model="form.captchaCode" placeholder="验证码" maxlength="4" inputmode="text" autocomplete="off" :aria-invalid="!!fieldErrors.captchaCode" aria-describedby="captcha-error" @input="fieldErrors.captchaCode = ''" />
              <button class="captcha-refresh" type="button" data-captcha-refresh aria-label="刷新图形验证码" title="点击刷新验证码" @click="fetchCaptcha">
                <img class="captcha-image" :src="captchaImage" alt="图形验证码，点击刷新" />
              </button>
            </div>
            <p v-if="fieldErrors.captchaCode" id="captcha-error" class="validation-error" role="alert">{{ fieldErrors.captchaCode }}</p>
          </el-form-item>
          <el-form-item class="submit-item">
            <el-button native-type="submit" type="primary" class="login-submit" data-login-submit :loading="loading" :disabled="loading" @click="handleLogin">
              {{ loading ? '正在验证' : '进入工作台' }}
            </el-button>
          </el-form-item>
        </el-form>
        <p class="login-footnote"><span aria-hidden="true"></span> 账号权限由系统管理员统一配置</p>
      </div>
    </section>
    <footer class="login-footer" aria-label="网站备案信息">
      <span>Rental ERP</span>
    </footer>
  </main>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { getCaptcha, getLoginConfig, login } from '@/api/auth'
import { useUserStore } from '@/store/user'

const router = useRouter()
const userStore = useUserStore()
const formRef = ref()
const loading = ref(false)
const validating = ref(false)
const captchaEnabled = ref(true)
const captchaId = ref('')
const captchaImage = ref('')
const form = reactive({ username: '', password: '', captchaCode: '' })
const fieldErrors = reactive({ username: '', password: '', captchaCode: '' })
const rules = computed(() => ({
  username: [{ required: true, message: '请输入用户名', trigger: 'blur' }],
  password: [{ required: true, message: '请输入密码', trigger: 'blur' }],
  ...(captchaEnabled.value ? { captchaCode: [{ required: true, message: '请输入验证码', trigger: 'blur' }] } : {})
}))

const fetchCaptcha = async () => {
  if (!captchaEnabled.value) return
  try {
    const response = await getCaptcha()
    captchaId.value = response.data.captchaId || ''
    captchaImage.value = response.data.captchaImage || ''
    form.captchaCode = ''
  } catch (_) { /* 登录仍可按服务端策略继续 */ }
}

const loadCaptchaConfig = async () => {
  try {
    const response = await getLoginConfig()
    captchaEnabled.value = !!response.data?.captchaEnabled
    if (captchaEnabled.value) await fetchCaptcha()
    else { captchaId.value = ''; captchaImage.value = ''; form.captchaCode = '' }
  } catch (_) {
    await fetchCaptcha()
  }
}

const handleLogin = async () => {
  if (loading.value || validating.value) return
  validating.value = true
  try {
    fieldErrors.username = form.username.trim() ? '' : '请输入用户名'
    fieldErrors.password = form.password ? '' : '请输入密码'
    fieldErrors.captchaCode = !captchaEnabled.value || form.captchaCode.trim() ? '' : '请输入验证码'
    const requiredPresent = form.username.trim() && form.password && (!captchaEnabled.value || form.captchaCode.trim())
    if (!requiredPresent) return
    const valid = await formRef.value.validate().catch(() => false)
    if (!valid) return
    loading.value = true
    const payload = { username: form.username, password: form.password }
    if (captchaEnabled.value) Object.assign(payload, { captchaId: captchaId.value, captchaCode: form.captchaCode })
    const response = await login(payload)
    userStore.setUserInfo(response.data)
    ElMessage.success('登录成功')
    router.push('/')
  } catch (_) {
    await fetchCaptcha()
  } finally {
    loading.value = false
    validating.value = false
  }
}

onMounted(loadCaptchaConfig)
</script>

<style scoped>
.login-entry { position: fixed; inset: 0; width: 100vw; height: 100dvh; min-height: 0; display: grid; grid-template-columns: minmax(390px, 42%) minmax(0, 58%); grid-template-rows: minmax(0, 1fr) auto; overflow: hidden; background: var(--workbench-canvas); color: var(--workbench-text); }
.login-context { position: relative; min-height: 0; display: flex; flex-direction: column; padding: clamp(34px, 4.4vw, 72px); overflow: hidden; border-right: 1px solid var(--workbench-divider); background: var(--workbench-surface-soft); color: var(--workbench-text); }
.context-mark { display: flex; align-items: center; gap: 13px; }
.context-mark > span { display: grid; width: 48px; height: 38px; place-items: center; border-radius: 13px; background: var(--workbench-primary); color: #fff; box-shadow: 0 9px 22px color-mix(in srgb, var(--workbench-primary) 28%, transparent), inset 0 1px 0 rgba(255,255,255,.3); font-size: 12px; font-weight: 800; letter-spacing: .04em; }
.context-mark small { color: var(--workbench-text-muted); font-size: 11px; font-weight: 650; }
.context-copy { margin: auto 0 50px; }
.context-kicker { margin: 0 0 18px; color: var(--workbench-primary); font-size: 12px; font-weight: 700; }
.context-copy h1 { margin: 0; max-width: 540px; color: var(--workbench-text); font-size: clamp(34px, 4.2vw, 58px); line-height: 1.1; letter-spacing: -.05em; }
.context-copy > p:last-child { max-width: 450px; margin: 24px 0 0; color: var(--workbench-text-muted); font-size: 14px; line-height: 1.75; }
.login-context ul { position: relative; z-index: 1; display: grid; gap: 9px; margin: 0; padding: 0; list-style: none; }
.login-context li { display: grid; grid-template-columns: 30px 1fr; gap: 12px; padding: 14px 16px; border: 1px solid color-mix(in srgb, var(--workbench-divider) 66%, transparent); border-radius: var(--workbench-inner-radius); background: color-mix(in srgb, var(--workbench-surface) 76%, transparent); box-shadow: inset 0 1px 0 color-mix(in srgb, #fff 72%, transparent); }
.login-context li > span { color: var(--workbench-primary); font-size: 10px; font-weight: 750; }
.login-context li div { display: flex; flex-direction: column; gap: 4px; }
.login-context li strong { font-size: 13px; }
.login-context li small { color: var(--workbench-text-muted); font-size: 11px; }
.context-footer { margin: 34px 0 0; color: var(--workbench-text-muted); font-size: 9px; font-weight: 620; }
.login-workspace { min-width: 0; min-height: 0; display: grid; place-items: safe center; padding: clamp(28px, 7vw, 96px); overflow-y: auto; background: var(--workbench-canvas); }
.login-footer { grid-column: 1 / -1; display: flex; justify-content: center; align-items: center; padding: 0 16px calc(8px + env(safe-area-inset-bottom, 0px)); background: var(--workbench-canvas); color: var(--workbench-text-muted); font-size: 12px; }
.login-footer a { display: inline-flex; min-height: 44px; align-items: center; color: inherit; line-height: 1.5; text-decoration: none; }
.login-footer a:hover { color: var(--workbench-primary); text-decoration: underline; }
.login-footer a:focus-visible { outline: 2px solid var(--workbench-primary); outline-offset: 3px; border-radius: 4px; }
.login-panel { width: min(100%, 438px); padding: 38px; border: 1px solid var(--workbench-divider); border-radius: var(--workbench-panel-radius); background: var(--workbench-surface); box-shadow: var(--workbench-shadow); }
.login-panel header { margin-bottom: 30px; }
.login-panel header p { margin: 0 0 8px; color: var(--workbench-primary); font-size: 12px; font-weight: 700; }
.login-panel header h2 { margin: 0; font-size: 30px; letter-spacing: -.04em; }
.login-panel header span { display: block; margin-top: 8px; color: var(--workbench-text-muted); font-size: 13px; }
:deep(.el-form-item__label) { padding-bottom: 7px; color: var(--workbench-text); font-size: 12px; font-weight: 680; }
:deep(.el-form-item) { margin-bottom: 21px; }
:deep(.el-input__wrapper) { min-height: 48px; padding: 2px 14px; background: var(--workbench-surface-raised) !important; }
.validation-error { width: 100%; margin: 5px 0 0; color: var(--workbench-danger); font-size: 11px; line-height: 1.35; }
.captcha-row { width: 100%; display: grid; grid-template-columns: minmax(0, 1fr) 126px; gap: 10px; }
.captcha-refresh { height: 48px; padding: 3px; overflow: hidden; border: 1px solid var(--workbench-divider); border-radius: var(--workbench-control-radius); background: var(--workbench-surface-raised); cursor: pointer; transition: border-color var(--workbench-motion-fast), transform var(--workbench-motion-fast), box-shadow var(--workbench-motion-fast); }
.captcha-refresh:hover, .captcha-refresh:focus-visible { border-color: var(--workbench-primary); box-shadow: 0 0 0 3px color-mix(in srgb, var(--workbench-primary) 12%, transparent); }
.captcha-refresh:active { transform: scale(.96); }
.captcha-refresh img { width: 100%; height: 100%; display: block; object-fit: contain; border-radius: 8px; }
.submit-item { margin: 6px 0 0 !important; }
.login-submit { width: 100%; min-height: 50px; font-weight: 720; }
.login-footnote { display: flex; align-items: center; justify-content: center; gap: 8px; margin: 19px 0 0; color: var(--workbench-text-muted); font-size: 11px; }
.login-footnote span { width: 7px; height: 7px; border-radius: 50%; background: var(--workbench-success); box-shadow: 0 0 0 4px color-mix(in srgb, var(--workbench-success) 11%, transparent); }
.mobile-brand { display: none; }
html.dark .login-context li { box-shadow: inset 0 1px 0 rgba(255,255,255,.05); }
@media (max-width: 767px) {
  .login-entry { position: relative; inset: auto; width: 100%; height: auto; min-height: 100dvh; display: flex; flex-direction: column; overflow-y: auto; }
  .login-context { display: none; }
  .login-workspace { flex: 1; min-height: 0; display: flex; flex-direction: column; justify-content: flex-start; padding: 20px 14px 28px; overflow-y: visible; }
  .mobile-brand { width: min(100%, 438px); display: flex; align-items: center; gap: 11px; margin: 0 auto 18px; }
  .mobile-brand > span { display: grid; width: 44px; height: 38px; place-items: center; border-radius: 13px; background: var(--workbench-primary); color: #fff; box-shadow: 0 8px 18px color-mix(in srgb, var(--workbench-primary) 24%, transparent); font-size: 11px; font-weight: 800; }
  .mobile-brand div { display: flex; flex-direction: column; gap: 2px; }
  .mobile-brand strong { font-size: 15px; }
  .mobile-brand small { color: var(--workbench-text-muted); font-size: 10px; font-weight: 620; }
  .login-panel { padding: 28px 22px; box-shadow: var(--workbench-shadow-soft); }
  .login-panel header { margin-bottom: 24px; }
  .login-panel header h2 { font-size: 26px; }
  :deep(.el-form-item) { margin-bottom: 17px; }
  .captcha-row { grid-template-columns: minmax(0, 1fr) 112px; }
}
</style>
