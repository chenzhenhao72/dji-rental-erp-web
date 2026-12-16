import { defineComponent, h } from 'vue'
import {
  PhCurrencyCircleDollar,
  PhAddressBook,
  PhBarcode,
  PhBroadcast,
  PhCalculator,
  PhCalendarDots,
  PhCards,
  PhCamera,
  PhChartLineUp,
  PhClipboardText,
  PhGauge,
  PhKey,
  PhGitFork,
  PhIdentificationBadge,
  PhFileText,
  PhKanban,
  PhListMagnifyingGlass,
  PhLockKey,
  PhMemory,
  PhMegaphone,
  PhPackage,
  PhPlug,
  PhPulse,
  PhQrCode,
  PhReceipt,
  PhShareNetwork,
  PhShieldCheck,
  PhShieldChevron,
  PhShoppingBag,
  PhSlidersHorizontal,
  PhSpeedometer,
  PhStorefront,
  PhTag,
  PhToolbox,
  PhTreeStructure,
  PhTruck,
  PhUsersThree,
  PhWallet
} from '@phosphor-icons/vue/compact'

const glyphRegistry = Object.freeze({
  UserGovernance: PhUsersThree,
  EquipmentSuite: PhToolbox,
  OperationsSwitchboard: PhSlidersHorizontal,
  GuaranteeSuite: PhShieldChevron,
  ShareManagement: PhShareNetwork,
  LogisticsSuite: PhPackage,
  StorageCardSuite: PhCards,
  Cockpit: PhGauge,
  AccountBadge: PhAddressBook,
  RoleBadge: PhIdentificationBadge,
  PermissionTree: PhLockKey,
  PromoterMegaphone: PhMegaphone,
  CategoryTree: PhTreeStructure,
  DeviceSerial: PhCamera,
  AccessoryPlug: PhPlug,
  StorageCard: PhMemory,
  StorageCardProduct: PhBarcode,
  ScheduleBars: PhCalendarDots,
  DurationTag: PhTag,
  CarrierDepot: PhTruck,
  BillDocument: PhFileText,
  RentalContract: PhClipboardText,
  OpsFlow: PhKanban,
  PayrollLedger: PhCurrencyCircleDollar,
  CashLedger: PhWallet,
  ChannelHub: PhBroadcast,
  DepositShield: PhShieldCheck,
  GuaranteeGauge: PhSpeedometer,
  GuaranteeAccount: PhKey,
  GuaranteeQr: PhQrCode,
  GuaranteeReceipt: PhReceipt,
  ShareTree: PhGitFork,
  ShareCalc: PhCalculator,
  SellerSync: PhStorefront,
  ShopSync: PhShoppingBag,
  InsightLens: PhChartLineUp,
  AuditTrail: PhListMagnifyingGlass,
  ServerPulse: PhPulse
})

const createNavigationIcon = (token, Glyph) => defineComponent({
  name: `Workbench${token}Icon`,
  inheritAttrs: false,
  props: {
    size: { type: [Number, String], default: '1em' },
    weight: { type: String, default: 'regular' },
    color: { type: String, default: 'currentColor' }
  },
  setup(props, { attrs }) {
    return () => h(Glyph, {
      ...attrs,
      size: props.size,
      weight: props.weight,
      color: props.color,
      'aria-hidden': attrs['aria-hidden'] ?? 'true',
      focusable: attrs.focusable ?? 'false',
      'data-workbench-icon': '',
      'data-workbench-nav-icon': token,
      'data-icon-weight': props.weight
    })
  }
})

const iconRegistry = Object.freeze(Object.fromEntries(
  Object.entries(glyphRegistry).map(([token, Glyph]) => [token, createNavigationIcon(token, Glyph)])
))

export const workbenchIconTokens = Object.freeze(Object.keys(iconRegistry))

export const workbenchIcon = token => {
  const icon = iconRegistry[token]
  if (!icon) throw new TypeError(`Unknown workbench navigation icon: ${token}`)
  return icon
}
