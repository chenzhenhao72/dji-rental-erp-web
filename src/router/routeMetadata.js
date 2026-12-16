/**
 * Side-effect-free route facts shared by the router and parity contracts.
 * Dynamic imports stay lazy; importing this table does not mount a component.
 */
const mobileLayoutByPath = Object.freeze({
  '/console': 'workflow',
  '/equipment/schedule': 'workflow',
  '/ops-plan': 'workflow',
  '/niuniu/dashboard': 'workflow',
  '/niuniu/accounts': 'workflow',
  '/niuniu/qrcode': 'form',
  '/profit-share/calculate': 'form',
  '/profile': 'form',
  '/authority/list': 'table',
  '/monitor': 'table',
  '/bi': 'table'
})

/**
 * 登录后页面的工作台骨架契约。未列出的业务台账统一归为 list；专用页面只复用
 * PageFrame/PageHeader，内部仍保留各自的看板、树表、分析或表单交互。
 */
const pageTypeByPath = Object.freeze({
  '/console': 'dashboard',
  '/equipment/schedule': 'schedule',
  '/ops-plan': 'workflow',
  '/niuniu/dashboard': 'workflow',
  '/niuniu/accounts': 'workflow',
  '/niuniu/qrcode': 'form',
  '/profit-share/calculate': 'form',
  '/profile': 'form',
  '/authority/list': 'tree-table',
  '/monitor': 'monitor-table',
  '/bi': 'analysis'
})

const paginatedPaths = new Set([
  '/user/list', '/category/list', '/equipment/list', '/logistics/list', '/logistics/bills', '/order/list', '/storage-card/orders', '/storage-card/products',
  '/cash-flow/list', '/logistics-track/list', '/niuniu/orders', '/profit-share/list',
  '/audit-log', '/xianyu/order/list', '/xianyu/seller/orders', '/role/list', '/promoter/list'
])

/**
 * 登录后页面的手机筛选形态。普通台账统一走 standard；分析、工作流和计算表单
 * 只共享视觉节奏，不改变各自的查询或提交语义。
 */
const mobileFilterLayoutByPath = Object.freeze({
  '/user/list': 'standard',
  '/role/list': 'standard',
  '/category/list': 'standard',
  '/equipment/list': 'standard',
  '/accessory/list': 'standard',
  '/logistics/list': 'standard',
  '/logistics/bills': 'standard',
  '/order/list': 'standard',
  '/storage-card/orders': 'standard',
  '/storage-card/products': 'standard',
  '/cash-flow/list': 'standard',
  '/logistics-track/list': 'standard',
  '/niuniu/orders': 'standard',
  '/profit-share/list': 'standard',
  '/audit-log': 'standard',
  '/xianyu/order/list': 'standard',
  '/xianyu/seller/orders': 'standard',
  '/promoter/list': 'standard',
  '/equipment/schedule': 'workflow',
  '/ops-plan': 'workflow',
  '/bi': 'analytics',
  '/profit-share/calculate': 'compute'
})

const route = (path, name, view, component, metadata = {}) => ({
  path,
  name,
  view,
  component,
  mobileLayout: metadata.mobileLayout || (metadata.public ? undefined : mobileLayoutByPath[path] || 'cards'),
  mobileFilterLayout: metadata.mobileFilterLayout || (metadata.public ? undefined : mobileFilterLayoutByPath[path] || 'none'),
  pageType: metadata.pageType || (metadata.public ? undefined : pageTypeByPath[path] || 'list'),
  paginated: metadata.paginated ?? (!metadata.public && paginatedPaths.has(path)),
  ...metadata
})

export const routeDefinitions = Object.freeze([
  route('/login', 'Login', 'login/Login.vue', () => import('../views/login/Login.vue'), { public: true, title: '登录' }),
  route('/xianyu/check', 'XianyuCheck', 'home/XianyuCheck.vue', () => import('../views/home/XianyuCheck.vue'), { public: true, title: '闲鱼租赁查询' }),
  route('/xianyu/order/confirm', 'XianyuOrderConfirm', 'home/XianyuOrderConfirm.vue', () => import('../views/home/XianyuOrderConfirm.vue'), { public: true, title: '闲鱼订单确认' }),
  route('/xianyu/order/detail', 'XianyuOrderDetail', 'home/XianyuOrderDetail.vue', () => import('../views/home/XianyuOrderDetail.vue'), { public: true, title: '闲鱼订单详情' }),
  route('/wechat/check', 'WechatCheck', 'home/WechatCheck.vue', () => import('../views/home/WechatCheck.vue'), { public: true, title: '微信租赁查询' }),
  route('/wechat/order/confirm', 'WechatOrderConfirm', 'home/WechatOrderConfirm.vue', () => import('../views/home/WechatOrderConfirm.vue'), { public: true, title: '微信订单确认' }),
  route('/wechat/order/detail', 'WechatOrderDetail', 'home/WechatOrderDetail.vue', () => import('../views/home/WechatOrderDetail.vue'), { public: true, title: '微信订单详情' }),
  route('/promoter/orders', 'PromoterOrderQuery', 'home/PromoterOrderQuery.vue', () => import('../views/home/PromoterOrderQuery.vue'), { public: true, title: '推广员订单查询' }),
  route('/eq/:token', 'EquipmentScan', 'home/EquipmentScan.vue', () => import('../views/home/EquipmentScan.vue'), { public: true, title: '设备信息' }),
  route('/scan-workbench', 'ScanWorkbench', 'home/ScanWorkbench.vue', () => import('../views/home/ScanWorkbench.vue'), { permission: { allOf: ['rental-order:update', 'rental-order:list', 'rental-order:query', 'equipment:query'] }, title: '扫码收发工作台', menu: 'hidden', mobileLayout: 'workflow', mobileFilterLayout: 'none', pageType: 'workflow' }),
  route('/payroll', 'Payroll', 'home/Payroll.vue', () => import('../views/home/Payroll.vue'), { permission: 'payroll:view', title: '工资管理', menu: 'visible', mobileLayout: 'form', pageType: 'form' }),
  route('/console', 'Console', 'console/Console.vue', () => import('../views/console/Console.vue'), { permission: 'dashboard:list', title: '工作台', menu: 'visible' }),
  route('/user/list', 'UserList', 'home/UserList.vue', () => import('../views/home/UserList.vue'), { permission: 'user:list', title: '用户管理', menu: 'visible' }),
  route('/category/list', 'CategoryList', 'home/CategoryList.vue', () => import('../views/home/CategoryList.vue'), { permission: 'category:list', title: '设备分类', menu: 'visible' }),
  route('/equipment/list', 'EquipmentList', 'home/EquipmentList.vue', () => import('../views/home/EquipmentList.vue'), { permission: 'equipment:list', title: '设备档案', menu: 'visible' }),
  route('/accessory/list', 'AccessoryList', 'home/AccessoryList.vue', () => import('../views/home/AccessoryList.vue'), { permission: 'accessory:list', title: '配件档案', menu: 'visible' }),
  route('/equipment/schedule', 'EquipmentScheduleBoard', 'home/EquipmentScheduleBoard.vue', () => import('../views/home/EquipmentScheduleBoard.vue'), { permission: { allOf: ['equipment:list', 'rental-order:list'] }, title: '排机看板', menu: 'visible' }),
  route('/category-price/list', 'CategoryPriceList', 'home/CategoryPriceList.vue', () => import('../views/home/CategoryPriceList.vue'), { permission: 'category:list', title: '设备定价', menu: 'visible' }),
  route('/logistics/list', 'LogisticsList', 'home/LogisticsList.vue', () => import('../views/home/LogisticsList.vue'), { permission: 'logistics-company:list', title: '物流公司', menu: 'visible' }),
  route('/logistics/bills', 'LogisticsBills', 'home/LogisticsBills.vue', () => import('../views/home/LogisticsBills.vue'), { permission: 'logistics-bill:list', title: '物流账单', menu: 'visible' }),
  route('/order/list', 'OrderList', 'home/OrderList.vue', () => import('../views/home/OrderList.vue'), { permission: 'rental-order:list', title: '租赁订单', menu: 'visible' }),
  route('/storage-card/orders', 'StorageCardOrders', 'home/StorageCardOrders.vue', () => import('../views/home/StorageCardOrders.vue'), { permission: 'storage-card:list', title: '存储卡台账', menu: 'visible', mobileLayout: 'cards', pageType: 'list' }),
  route('/storage-card/products', 'StorageCardProducts', 'home/StorageCardProducts.vue', () => import('../views/home/StorageCardProducts.vue'), { permission: 'storage-card:product:list', title: '商品明细', menu: 'visible', mobileLayout: 'cards', pageType: 'list' }),
  route('/cash-flow/list', 'CashFlowList', 'home/CashFlowList.vue', () => import('../views/home/CashFlowList.vue'), { permission: 'cash-flow:list', title: '资金流动', menu: 'visible' }),
  route('/logistics-track/list', 'LogisticsTrackList', 'home/LogisticsTrackList.vue', () => import('../views/home/LogisticsTrackList.vue'), { permission: 'logistics-track:list', title: '物流轨迹', menu: 'hidden' }),
  route('/platform/list', 'PlatformList', 'home/PlatformList.vue', () => import('../views/home/PlatformList.vue'), { permission: 'platform:list', title: '运营平台', menu: 'visible' }),
  route('/deposit-platform/list', 'DepositPlatformList', 'home/DepositPlatformList.vue', () => import('../views/home/DepositPlatformList.vue'), { permission: 'deposit-platform:list', title: '免押平台', menu: 'visible' }),
  route('/niuniu/dashboard', 'NiuniuDashboard', 'home/NiuniuDashboard.vue', () => import('../views/home/NiuniuDashboard.vue'), { permission: 'niuniu:list', title: '牛牛免押管理控制台', menu: 'visible' }),
  route('/niuniu/accounts', 'NiuniuAccountList', 'home/NiuniuAccountList.vue', () => import('../views/home/NiuniuAccountList.vue'), { permission: 'niuniu:update', title: '牛牛账号管理', menu: 'visible' }),
  route('/niuniu/qrcode', 'NiuniuQrCode', 'home/NiuniuQrCode.vue', () => import('../views/home/NiuniuQrCode.vue'), { permission: { allOf: ['niuniu:update', 'niuniu:list', 'rental-order:list'] }, title: '牛牛免押码', menu: 'visible' }),
  route('/niuniu/orders', 'NiuniuOrderList', 'home/NiuniuOrderList.vue', () => import('../views/home/NiuniuOrderList.vue'), { permission: 'niuniu:list', title: '牛牛订单列表', menu: 'visible' }),
  route('/profit-share/list', 'ProfitShareList', 'home/ProfitShareList.vue', () => import('../views/home/ProfitShareList.vue'), { permission: 'profit-share:list', title: '分账管理', menu: 'visible' }),
  route('/profit-share/calculate', 'ProfitShareCalculate', 'home/ProfitShareCalculate.vue', () => import('../views/home/ProfitShareCalculate.vue'), { permission: 'profit-share:calculate', title: '分账计算', menu: 'visible' }),
  route('/ops-plan', 'OpsPlan', 'home/OpsPlan.vue', () => import('../views/home/OpsPlan.vue'), { permission: 'ops-plan:list', title: '运营计划', menu: 'visible' }),
  route('/audit-log', 'AuditLog', 'home/AuditLog.vue', () => import('../views/home/AuditLog.vue'), { permission: 'audit-log:list', title: '操作日志', menu: 'visible' }),
  route('/monitor', 'Monitor', 'home/Monitor.vue', () => import('../views/home/Monitor.vue'), { permission: 'monitor:view', title: '运维监控', menu: 'visible' }),
  route('/bi', 'BiDashboard', 'home/BiDashboard.vue', () => import('../views/home/BiDashboard.vue'), { permission: 'bi:view', title: '经营分析', menu: 'visible' }),
  route('/xianyu/order/list', 'XianyuOrderList', 'home/XianyuOrderList.vue', () => import('../views/home/XianyuOrderList.vue'), { permission: 'xianyu:orderList', title: '闲鱼订单', menu: 'hidden' }),
  route('/xianyu/seller/orders', 'XianyuSellerOrders', 'home/XianyuSellerOrders.vue', () => import('../views/home/XianyuSellerOrders.vue'), { permission: 'xianyu:seller:list', title: '卖家订单', menu: 'visible' }),
  route('/xianguanjia/account', 'XianguanjiaAccount', 'home/XianguanjiaAccount.vue', () => import('../views/home/XianguanjiaAccount.vue'), { permission: 'xianguanjia:account:list', title: '闲管家店铺', menu: 'visible' }),
  route('/role/list', 'RoleList', 'home/RoleList.vue', () => import('../views/home/RoleList.vue'), { permission: 'role:list', title: '角色管理', menu: 'visible' }),
  route('/authority/list', 'AuthorityList', 'home/AuthorityList.vue', () => import('../views/home/AuthorityList.vue'), { permission: 'authority:list', title: '权限管理', menu: 'visible' }),
  route('/promoter/list', 'PromoterList', 'home/PromoterList.vue', () => import('../views/home/PromoterList.vue'), { permission: 'promoter:list', title: '推广员管理', menu: 'visible' }),
  route('/profile', 'Profile', 'home/Profile.vue', () => import('../views/home/Profile.vue'), { title: '个人中心', menu: 'hidden' }),
  route('/:pathMatch(.*)*', 'NotFound', 'error/NotFound.vue', () => import('../views/error/NotFound.vue'), { title: '控制台', menu: 'hidden' })
])

export const routeTitleMap = Object.freeze(Object.fromEntries(
  routeDefinitions.map(({ path, title }) => [path, title])
))

export const publicPaths = Object.freeze([
  '/login',
  '/404',
  '/xianyu/check',
  '/xianyu/order/confirm',
  '/xianyu/order/detail',
  '/wechat/check',
  '/wechat/order/confirm',
  '/wechat/order/detail',
  '/promoter/orders'
])

export const publicPathPrefixes = Object.freeze(['/eq/'])

export function getRootQueryRedirect(path, query) {
  if (path !== '/') return null
  if (query.promoterCode) return { path: '/wechat/check', query }
  if (query.orderNo) return { path: '/wechat/order/detail', query }
  return null
}
