/**
 * 路由权限与侧栏菜单的单一数据源。
 * router / Home 均从此处引用，避免两边漂移。
 */

/** path → 所需权限；数组表示任一即可，对象 allOf 表示必须全部具备 */
export const routePermMap = {
  '/payroll': 'payroll:view',
  '/console': 'dashboard:list',
  '/user/list': 'user:list',
  '/role/list': 'role:list',
  '/authority/list': 'authority:list',
  '/category/list': 'category:list',
  '/category-price/list': 'category:list',
  '/equipment/list': 'equipment:list',
  '/accessory/list': 'accessory:list',
  '/equipment/schedule': { allOf: ['equipment:list', 'rental-order:list'] },
  '/logistics/list': 'logistics-company:list',
  '/logistics/bills': 'logistics-bill:list',
  '/platform/list': 'platform:list',
  '/deposit-platform/list': 'deposit-platform:list',
  '/niuniu/dashboard': 'niuniu:list',
  '/niuniu/accounts': 'niuniu:update',
  '/niuniu/qrcode': { allOf: ['niuniu:update', 'niuniu:list', 'rental-order:list'] },
  '/niuniu/orders': 'niuniu:list',
  '/order/list': 'rental-order:list',
  '/storage-card/orders': 'storage-card:list',
  '/storage-card/products': 'storage-card:product:list',
  '/scan-workbench': { allOf: ['rental-order:update', 'rental-order:list', 'rental-order:query', 'equipment:query'] },
  '/cash-flow/list': 'cash-flow:list',
  '/logistics-track/list': 'logistics-track:list',
  '/ops-plan': 'ops-plan:list',
  '/profit-share/list': 'profit-share:list',
  '/profit-share/calculate': 'profit-share:calculate',
  '/audit-log': 'audit-log:list',
  '/monitor': 'monitor:view',
  '/bi': 'bi:view',
  '/xianyu/order/list': 'xianyu:orderList',
  '/xianyu/seller/orders': 'xianyu:seller:list',
  '/xianguanjia/account': 'xianguanjia:account:list',
  '/promoter/list': 'promoter:list',
}

export function matchRoutePerm(required, hasPermission) {
  if (!required) return true
  if (Array.isArray(required)) return required.some(p => hasPermission(p))
  if (required.allOf) return required.allOf.every(p => hasPermission(p))
  return hasPermission(required)
}
