import { createRouter, createWebHistory } from 'vue-router'
import { useUserStore } from '@/store/user'
import { routePermMap, matchRoutePerm } from '@/constants/permissions'
import {
  getRootQueryRedirect,
  publicPathPrefixes,
  publicPaths,
  routeDefinitions
} from './routeMetadata.js'

const asRouteRecord = ({ path, name, component }) => ({ path, name, component })
const publicRoutes = routeDefinitions.filter(route => route.public).map(asRouteRecord)
const protectedRoutes = routeDefinitions.filter(route => !route.public && route.name !== 'NotFound').map(asRouteRecord)
const notFoundRoute = routeDefinitions.find(route => route.name === 'NotFound')

const routes = [
  ...publicRoutes,
  {
    path: '/',
    component: () => import('@/views/home/Home.vue'),
    children: [
      { path: '', redirect: '/console' },
      ...protectedRoutes
    ]
  },
  asRouteRecord(notFoundRoute)
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

/**
 * 是否为免登录页面。
 * <p>请求拦截器也要用：客户在这些页面上遇到 401/403 时，绝不能把人踢到后台登录页。</p>
 */
export function isPublicPath(path) {
  if (!path) return false
  return publicPaths.includes(path) || publicPathPrefixes.some(prefix => path.startsWith(prefix))
}

export { getRootQueryRedirect }

const collectMenuPaths = (menus = []) => {
  const paths = []
  const visit = (items) => {
    for (const item of Array.isArray(items) ? items : []) {
      if (item?.path) paths.push(item.path)
      if (Array.isArray(item?.children)) visit(item.children)
    }
  }
  visit(menus)
  return paths
}

/**
 * 计算登录后的首个可访问页面。
 *
 * 登录响应中的 menus 已经由服务端按角色裁剪，优先使用它可以避免
 * 权限刚调整后缓存短暂不同步时把用户送到 /404。权限列表仍作为第二
 * 重校验来源，保留原有无权限用户落到 /404 的行为。
 */
export const firstPermittedPath = (userStore) => {
  const menuCandidates = collectMenuPaths(userStore.menus)
    .filter(path => Object.prototype.hasOwnProperty.call(routePermMap, path))
  const permissionCandidates = Object.keys(routePermMap)
  const candidates = [...new Set([...menuCandidates, ...permissionCandidates])]
  const permitted = candidates.find(path => matchRoutePerm(routePermMap[path], userStore.hasPermission))
  // 菜单由登录接口按角色裁剪。当权限接口短暂失败而菜单仍可用时，
  // 以菜单中的首个真实路由作为落点，避免登录后被错误送入 404。
  const hasPermissionSnapshot = Array.isArray(userStore.permissions) && userStore.permissions.length > 0
  return permitted || (!hasPermissionSnapshot && menuCandidates.length > 0 ? menuCandidates[0] : '/404')
}

const isMenuRoute = (userStore, path) => collectMenuPaths(userStore.menus).includes(path)

/**
 * 权限刷新可能因 401 触发请求层登出。此时必须结束当前守卫，
 * 不能再把已清空的菜单/权限计算为 404，否则会覆盖登录跳转。
 */
export const sessionRedirectAfterPermissionRefresh = (userStore, path) => {
  if (userStore.userInfo?.id || path === '/login') return null
  return '/login'
}

router.beforeEach(async (to, from, next) => {
  const rootQueryRedirect = getRootQueryRedirect(to.path, to.query)
  if (rootQueryRedirect) return next(rootQueryRedirect)

  const userStore = useUserStore()
  if (to.path === '/login' && userStore.userInfo?.id) {
    await userStore.refreshPermissions()
    const expiredSessionRedirect = sessionRedirectAfterPermissionRefresh(userStore, to.path)
    if (expiredSessionRedirect) return next(expiredSessionRedirect)
    if (!userStore.userInfo?.id) return next()
    return next(firstPermittedPath(userStore))
  } else if (isPublicPath(to.path)) {
    return next()
  } else if (!userStore.userInfo?.id) {
    return next('/login')
  } else {
    await userStore.refreshPermissions()
    const expiredSessionRedirect = sessionRedirectAfterPermissionRefresh(userStore, to.path)
    if (expiredSessionRedirect) return next(expiredSessionRedirect)
    if (to.path === '/') {
      return next(firstPermittedPath(userStore))
    }
    const required = routePermMap[to.path]
    const permissionSnapshotEmpty = !Array.isArray(userStore.permissions) || userStore.permissions.length === 0
    if (required && !matchRoutePerm(required, userStore.hasPermission) && !(permissionSnapshotEmpty && isMenuRoute(userStore, to.path))) {
      const fallback = firstPermittedPath(userStore)
      return next(fallback === to.path ? '/404' : fallback)
    }
    return next()
  }
})

export default router
