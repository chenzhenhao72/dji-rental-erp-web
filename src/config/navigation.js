import { matchRoutePerm } from '../constants/permissions.js'
import { routeTitleMap } from '../router/routeMetadata.js'
const destination = (path, title, permission, icon, mobilePrimary = false) => ({
  path,
  title,
  permission,
  icon,
  ...(mobilePrimary ? { mobilePrimary: true } : {})
})

/**
 * Leaf titles are concise menu labels. Canonical page titles are available only
 * through getRouteTitle(), which reads the router metadata title map.
 */
export const navigationGroups = Object.freeze([
  { id: 'console', title: '工作台', destinations: [destination('/console', '工作台', 'dashboard:list', 'Cockpit', true)] },
  { id: 'user', title: '用户管理', icon: 'UserGovernance', destinations: [
    destination('/user/list', '用户列表', 'user:list', 'AccountBadge'),
    destination('/role/list', '角色管理', 'role:list', 'RoleBadge'),
    destination('/authority/list', '权限管理', 'authority:list', 'PermissionTree'),
    destination('/promoter/list', '推广员管理', 'promoter:list', 'PromoterMegaphone')
  ] },
  { id: 'equipment', title: '设备管理', icon: 'EquipmentSuite', destinations: [
    destination('/category/list', '设备分类', 'category:list', 'CategoryTree'),
    destination('/equipment/list', '设备档案', 'equipment:list', 'DeviceSerial'),
    destination('/accessory/list', '配件档案', 'accessory:list', 'AccessoryPlug'),
    destination('/equipment/schedule', '排机看板', { allOf: ['equipment:list', 'rental-order:list'] }, 'ScheduleBars', true),
    destination('/category-price/list', '设备定价', 'category:list', 'DurationTag')
  ] },
  { id: 'logistics', title: '物流管理', icon: 'LogisticsSuite', destinations: [
    destination('/logistics/list', '物流公司', 'logistics-company:list', 'CarrierDepot'),
    destination('/logistics/bills', '物流账单', 'logistics-bill:list', 'BillDocument')
  ] },
  { id: 'orders', title: '订单管理', destinations: [destination('/order/list', '租赁订单', 'rental-order:list', 'RentalContract', true)] },
  { id: 'storage-card', title: '存储卡', icon: 'StorageCardSuite', destinations: [
    destination('/storage-card/orders', '存储卡台账', 'storage-card:list', 'StorageCard'),
    destination('/storage-card/products', '商品明细', 'storage-card:product:list', 'StorageCardProduct')
  ] },
  { id: 'ops-plan', title: '运营计划', destinations: [destination('/ops-plan', '运营计划', 'ops-plan:list', 'OpsFlow', true)] },
  { id: 'cash-flow', title: '资金流动', destinations: [destination('/cash-flow/list', '资金流动', 'cash-flow:list', 'CashLedger')] },
  { id: 'operation', title: '运营管理', icon: 'OperationsSwitchboard', destinations: [
    destination('/platform/list', '运营平台', 'platform:list', 'ChannelHub'),
    destination('/deposit-platform/list', '免押平台', 'deposit-platform:list', 'DepositShield')
  ] },
  { id: 'niuniu', title: '牛牛免押管理', icon: 'GuaranteeSuite', destinations: [
    destination('/niuniu/dashboard', '控制台', 'niuniu:list', 'GuaranteeGauge'),
    destination('/niuniu/accounts', '账号管理', 'niuniu:update', 'GuaranteeAccount'),
    destination('/niuniu/qrcode', '免押码', { allOf: ['niuniu:update', 'niuniu:list', 'rental-order:list'] }, 'GuaranteeQr'),
    destination('/niuniu/orders', '订单列表', 'niuniu:list', 'GuaranteeReceipt')
  ] },
  { id: 'payroll', title: '工资管理', destinations: [destination('/payroll', '工资管理', 'payroll:view', 'PayrollLedger')] },
  { id: 'profit-share', title: '分账管理', icon: 'ShareManagement', destinations: [
    destination('/profit-share/list', '分账组管理', 'profit-share:list', 'ShareTree'),
    destination('/profit-share/calculate', '分账计算', 'profit-share:calculate', 'ShareCalc')
  ] },
  { id: 'seller-orders', title: '卖家订单', destinations: [destination('/xianyu/seller/orders', '卖家订单', 'xianyu:seller:list', 'SellerSync')] },
  { id: 'xianguanjia', title: '闲管家', destinations: [destination('/xianguanjia/account', '闲管家', 'xianguanjia:account:list', 'ShopSync')] },
  { id: 'analytics', title: '经营分析', destinations: [destination('/bi', '经营分析', 'bi:view', 'InsightLens')] },
  { id: 'audit', title: '操作日志', destinations: [destination('/audit-log', '操作日志', 'audit-log:list', 'AuditTrail')] },
  { id: 'monitor', title: '运维监控', destinations: [destination('/monitor', '运维监控', 'monitor:view', 'ServerPulse')] }
])

export function getPermittedNavigation(hasPermission) {
  if (typeof hasPermission !== 'function') throw new TypeError('hasPermission must be a function')
  return navigationGroups
    .map(group => ({
      ...group,
      destinations: group.destinations
        .filter(item => matchRoutePerm(item.permission, hasPermission))
        .map(item => ({ ...item }))
    }))
    .filter(group => group.destinations.length > 0)
}

export function getRouteTitle(path) {
  return routeTitleMap[path] || '控制台'
}
