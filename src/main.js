import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { createPersistedState } from 'pinia-persistedstate-plugin'
import ElementPlus from 'element-plus'
import zhCn from 'element-plus/dist/locale/zh-cn.mjs'
import 'element-plus/dist/index.css'
import 'element-plus/theme-chalk/dark/css-vars.css'
import './assets/common.css'
import './assets/dark.css'
import './styles/index.css'
import * as ElementPlusIconsVue from '@element-plus/icons-vue'
import permission from './directives/permission'
import App from './App.vue'
import router from './router'
import { installMobileTableCards } from './utils/mobileTableCards'

const app = createApp(App)
app.directive('permission', permission)

for (const [key, component] of Object.entries(ElementPlusIconsVue)) {
  app.component(key, component)
}

const pinia = createPinia()
pinia.use(createPersistedState())
app.use(pinia)
app.use(router)
app.use(ElementPlus, { locale: zhCn })

app.mount('#app')
installMobileTableCards()
