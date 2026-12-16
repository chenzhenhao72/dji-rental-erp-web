<template>
  <PageFrame class="profile-page">
    <PageHeader title="个人中心" description="维护个人资料和登录密码。" mobile-compact />

    <el-skeleton v-if="loading" :rows="8" animated class="profile-skeleton" />

    <el-result
      v-else-if="loadError"
      icon="error"
      title="个人资料加载失败"
      sub-title="请检查网络后重新加载"
    >
      <template #extra>
        <el-button type="primary" @click="loadProfile">重新加载</el-button>
      </template>
    </el-result>

    <div v-else class="profile-layout">
      <aside class="profile-summary" aria-label="账号摘要">
        <div class="avatar-block">
          <button
            type="button"
            class="avatar-button"
            :disabled="avatarUploading"
            aria-label="上传新头像"
            @click="avatarInput?.click()"
          >
            <el-avatar :size="96" :src="profile.avatar">
              {{ avatarFallback }}
            </el-avatar>
            <span class="avatar-action">
              <el-icon v-if="!avatarUploading"><Camera /></el-icon>
              <el-icon v-else class="is-loading"><Loading /></el-icon>
              {{ avatarUploading ? '上传中' : '更换头像' }}
            </span>
          </button>
          <input
            ref="avatarInput"
            class="visually-hidden"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            @change="handleAvatarChange"
          />
          <el-progress
            v-if="avatarUploading"
            class="avatar-progress"
            :percentage="avatarProgress"
            :show-text="false"
          />
          <p class="avatar-help">JPG、PNG 或 WebP，最大 2MB</p>
        </div>

        <div class="identity-block">
          <strong>{{ profile.name || profile.username }}</strong>
          <span>@{{ profile.username }}</span>
        </div>

        <dl class="account-meta">
          <div>
            <dt>账号角色</dt>
            <dd class="role-list">
              <el-tag v-for="role in roleNames" :key="role" size="small" effect="plain">{{ role }}</el-tag>
            </dd>
          </div>
          <div>
            <dt>注册时间</dt>
            <dd>{{ formatDateTime(profile.createTime) }}</dd>
          </div>
        </dl>
      </aside>

      <section class="profile-content" aria-label="个人中心设置">
        <el-tabs v-model="activeTab">
          <el-tab-pane label="基本资料" name="basic">
            <div class="section-heading">
              <h4>基本资料</h4>
              <p>用户名和角色由管理员统一维护。</p>
            </div>
            <el-form
              ref="profileFormRef"
              :model="profileForm"
              :rules="profileRules"
              label-position="top"
              class="profile-form"
            >
              <div class="form-grid">
                <el-form-item label="用户名">
                  <el-input :model-value="profile.username" disabled />
                </el-form-item>
                <el-form-item label="姓名" prop="name">
                  <el-input v-model="profileForm.name" maxlength="50" show-word-limit placeholder="请输入姓名" />
                </el-form-item>
                <el-form-item label="性别" prop="sex">
                  <el-radio-group v-model="profileForm.sex">
                    <el-radio :label="1">男</el-radio>
                    <el-radio :label="2">女</el-radio>
                  </el-radio-group>
                </el-form-item>
                <el-form-item label="手机号" prop="mobile">
                  <el-input v-model="profileForm.mobile" maxlength="11" placeholder="请输入手机号" />
                </el-form-item>
                <el-form-item label="邮箱" prop="email" class="form-span-full">
                  <el-input v-model="profileForm.email" maxlength="100" placeholder="请输入邮箱" />
                </el-form-item>
              </div>
              <div class="form-actions">
                <el-button :disabled="profileSaving" @click="resetProfileForm">恢复</el-button>
                <el-button type="primary" :loading="profileSaving" @click="saveProfile">保存资料</el-button>
              </div>
            </el-form>
          </el-tab-pane>

          <el-tab-pane label="修改密码" name="password">
            <div class="section-heading">
              <h4>修改密码</h4>
              <p>修改成功后当前账号会退出，请使用新密码重新登录。</p>
            </div>
            <el-alert
              title="密码至少 8 位，并包含大小写字母、数字和特殊字符。"
              type="info"
              :closable="false"
              show-icon
            />
            <el-form
              ref="passwordFormRef"
              :model="passwordForm"
              :rules="passwordRules"
              label-position="top"
              class="password-form"
            >
              <el-form-item label="当前密码" prop="oldPassword">
                <el-input v-model="passwordForm.oldPassword" type="password" show-password autocomplete="current-password" />
              </el-form-item>
              <el-form-item label="新密码" prop="newPassword">
                <el-input v-model="passwordForm.newPassword" type="password" show-password autocomplete="new-password" />
              </el-form-item>
              <el-form-item label="确认新密码" prop="confirmPassword">
                <el-input v-model="passwordForm.confirmPassword" type="password" show-password autocomplete="new-password" />
              </el-form-item>
              <div class="form-actions">
                <el-button :disabled="passwordSaving" @click="resetPasswordForm">清空</el-button>
                <el-button type="primary" :loading="passwordSaving" @click="savePassword">修改密码</el-button>
              </div>
            </el-form>
          </el-tab-pane>
        </el-tabs>
      </section>
    </div>
  </PageFrame>
</template>

<script setup>
import { computed, nextTick, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { Camera, Loading } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import { getProfile, updateProfile, uploadProfileAvatar, updateProfilePassword } from '@/api/user'
import { useUserStore } from '@/store/user'
import PageFrame from '@/components/ui/PageFrame.vue'
import PageHeader from '@/components/ui/PageHeader.vue'

const router = useRouter()
const userStore = useUserStore()
const loading = ref(true)
const loadError = ref(false)
const activeTab = ref('basic')
const profileSaving = ref(false)
const passwordSaving = ref(false)
const avatarUploading = ref(false)
const avatarProgress = ref(0)
const avatarInput = ref()
const profileFormRef = ref()
const passwordFormRef = ref()

const profile = reactive({
  id: null,
  username: '',
  name: '',
  sex: 1,
  mobile: '',
  email: '',
  avatar: '',
  roleNames: [],
  createTime: ''
})

const profileForm = reactive({ name: '', sex: 1, mobile: '', email: '' })
const passwordForm = reactive({ oldPassword: '', newPassword: '', confirmPassword: '' })

const avatarFallback = computed(() => (profile.name || profile.username || 'U').charAt(0))
const roleNames = computed(() => profile.roleNames?.length ? profile.roleNames : ['未分配角色'])

const validateMobile = (_rule, value, callback) => {
  if (!value || /^1[3-9]\d{9}$/.test(value)) return callback()
  callback(new Error('请输入有效的11位手机号'))
}

const validateEmail = (_rule, value, callback) => {
  if (!value || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return callback()
  callback(new Error('请输入有效的邮箱地址'))
}

const passwordStrong = (_rule, value, callback) => {
  if (!value) return callback(new Error('请输入新密码'))
  if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>/?]).{8,}$/.test(value)) {
    return callback(new Error('需包含大小写字母、数字和特殊字符'))
  }
  if (value === passwordForm.oldPassword) return callback(new Error('新密码不能与当前密码相同'))
  callback()
}

const confirmPassword = (_rule, value, callback) => {
  if (!value) return callback(new Error('请再次输入新密码'))
  if (value !== passwordForm.newPassword) return callback(new Error('两次输入的新密码不一致'))
  callback()
}

const profileRules = {
  name: [
    { required: true, message: '请输入姓名', trigger: 'blur' },
    { max: 50, message: '姓名长度不能超过50个字符', trigger: 'blur' }
  ],
  sex: [{ required: true, message: '请选择性别', trigger: 'change' }],
  mobile: [{ validator: validateMobile, trigger: 'blur' }],
  email: [{ validator: validateEmail, trigger: 'blur' }]
}

const passwordRules = {
  oldPassword: [{ required: true, message: '请输入当前密码', trigger: 'blur' }],
  newPassword: [{ validator: passwordStrong, trigger: 'blur' }],
  confirmPassword: [{ validator: confirmPassword, trigger: 'blur' }]
}

const applyProfile = (data = {}) => {
  Object.assign(profile, {
    ...data,
    mobile: data.mobile || '',
    email: data.email || '',
    avatar: data.avatar || '',
    roleNames: data.roleNames || []
  })
  Object.assign(profileForm, {
    name: profile.name || '',
    sex: profile.sex || 1,
    mobile: profile.mobile || '',
    email: profile.email || ''
  })
  userStore.mergeUserInfo(data)
}

const loadProfile = async () => {
  loading.value = true
  loadError.value = false
  try {
    const res = await getProfile()
    applyProfile(res.data)
  } catch (error) {
    loadError.value = true
  } finally {
    loading.value = false
  }
}

const resetProfileForm = () => {
  Object.assign(profileForm, {
    name: profile.name || '',
    sex: profile.sex || 1,
    mobile: profile.mobile || '',
    email: profile.email || ''
  })
  nextTick(() => profileFormRef.value?.clearValidate())
}

const saveProfile = async () => {
  if (profileSaving.value) return
  const valid = await profileFormRef.value.validate().catch(() => false)
  if (!valid) return
  profileSaving.value = true
  try {
    const res = await updateProfile({
      name: profileForm.name.trim(),
      sex: profileForm.sex,
      mobile: profileForm.mobile.trim(),
      email: profileForm.email.trim()
    })
    applyProfile(res.data)
    ElMessage.success('个人资料已保存')
  } finally {
    profileSaving.value = false
  }
}

const handleAvatarChange = async (event) => {
  const input = event.target
  const file = input.files?.[0]
  input.value = ''
  if (!file || avatarUploading.value) return
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    ElMessage.error('头像仅支持 JPG、PNG 或 WebP 格式')
    return
  }
  if (file.size > 2 * 1024 * 1024) {
    ElMessage.error('头像大小不能超过2MB')
    return
  }
  avatarUploading.value = true
  avatarProgress.value = 0
  try {
    const res = await uploadProfileAvatar(file, (progressEvent) => {
      if (progressEvent.total) {
        avatarProgress.value = Math.min(99, Math.round(progressEvent.loaded * 100 / progressEvent.total))
      }
    })
    avatarProgress.value = 100
    applyProfile(res.data)
    ElMessage.success('头像已更新')
  } finally {
    avatarUploading.value = false
    avatarProgress.value = 0
  }
}

const resetPasswordForm = () => {
  Object.assign(passwordForm, { oldPassword: '', newPassword: '', confirmPassword: '' })
  nextTick(() => passwordFormRef.value?.clearValidate())
}

const savePassword = async () => {
  if (passwordSaving.value) return
  const valid = await passwordFormRef.value.validate().catch(() => false)
  if (!valid) return
  passwordSaving.value = true
  try {
    await updateProfilePassword({
      oldPassword: passwordForm.oldPassword,
      newPassword: passwordForm.newPassword
    })
    userStore.logout()
    ElMessage.success('密码已修改，请使用新密码重新登录')
    await router.replace('/login')
  } finally {
    passwordSaving.value = false
  }
}

const formatDateTime = (value) => {
  if (!value) return '暂无记录'
  return String(value).replace('T', ' ').slice(0, 16)
}

onMounted(loadProfile)
</script>

<style scoped>
.profile-page {
  min-height: 620px;
}

.profile-header p {
  margin-top: 5px;
  color: var(--text-2);
  font-size: 13px;
}

.profile-skeleton {
  padding: 24px 0;
}

.profile-layout {
  display: grid;
  grid-template-columns: minmax(240px, 280px) minmax(0, 1fr);
  gap: 28px;
  align-items: start;
}

.profile-summary {
  padding: 28px 24px;
  background: var(--bg-hover);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
}

.avatar-block {
  display: flex;
  flex-direction: column;
  align-items: center;
}

.avatar-button {
  position: relative;
  display: block;
  border: 0;
  padding: 0;
  border-radius: 50%;
  background: transparent;
  cursor: pointer;
}

.avatar-button:focus-visible {
  outline: 3px solid rgba(37, 99, 235, 0.28);
  outline-offset: 4px;
}

.avatar-button:disabled {
  cursor: wait;
}

.avatar-button :deep(.el-avatar) {
  background: var(--primary);
  color: #fff;
  font-size: 30px;
  font-weight: 700;
  border: 3px solid var(--bg-card);
  box-shadow: 0 0 0 1px var(--border);
}

.avatar-action {
  position: absolute;
  inset: auto 4px 4px 4px;
  min-height: 28px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  border-radius: 14px;
  background: rgba(15, 23, 42, 0.84);
  color: #fff;
  font-size: 11px;
  line-height: 1;
}

.avatar-progress {
  width: 96px;
  margin-top: 10px;
}

.avatar-help {
  margin-top: 12px;
  color: var(--text-2);
  font-size: 12px;
  text-align: center;
}

.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

.identity-block {
  margin-top: 20px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 5px;
}

.identity-block strong {
  color: var(--text-1);
  font-size: 18px;
  font-weight: 700;
}

.identity-block span {
  color: var(--text-2);
  font-size: 13px;
}

.account-meta {
  margin-top: 24px;
  padding-top: 20px;
  border-top: 1px solid var(--border);
  display: grid;
  gap: 18px;
}

.account-meta dt {
  margin-bottom: 7px;
  color: var(--text-2);
  font-size: 12px;
}

.account-meta dd {
  color: var(--text-1);
  font-size: 13px;
}

.role-list {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.profile-content {
  min-width: 0;
}

.section-heading {
  margin: 4px 0 22px;
}

.section-heading h4 {
  color: var(--text-1);
  font-size: 16px;
  font-weight: 700;
}

.section-heading p {
  margin-top: 6px;
  color: var(--text-2);
  line-height: 1.6;
}

.profile-form,
.password-form {
  max-width: 720px;
}

.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  column-gap: 20px;
}

.form-span-full {
  grid-column: 1 / -1;
}

.password-form {
  margin-top: 22px;
  max-width: 520px;
}

.form-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  padding-top: 18px;
  border-top: 1px solid var(--border);
}

@media (max-width: 860px) {
  .profile-layout {
    grid-template-columns: 1fr;
    gap: 22px;
  }

  .profile-summary {
    display: grid;
    grid-template-columns: auto 1fr;
    column-gap: 22px;
    align-items: center;
  }

  .identity-block {
    margin-top: 0;
    align-items: flex-start;
  }

  .account-meta {
    grid-column: 1 / -1;
  }
}

@media (max-width: 560px) {
  .profile-page {
    padding: 18px;
  }

  .profile-summary {
    display: flex;
    flex-direction: column;
  }

  .identity-block {
    margin-top: 18px;
    align-items: center;
  }

  .account-meta {
    width: 100%;
  }

  .form-grid {
    grid-template-columns: 1fr;
  }

  .form-span-full {
    grid-column: auto;
  }

  .form-actions {
    flex-direction: column-reverse;
  }

  .form-actions :deep(.el-button) {
    width: 100%;
    margin-left: 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .avatar-action,
  .avatar-button {
    transition: none;
  }
}
</style>
