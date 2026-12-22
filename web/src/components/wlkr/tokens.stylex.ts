import * as stylex from "@stylexjs/stylex"

export const color = stylex.defineConsts({
  surfacePage: "var(--wlkr-surface-page)",
  surfaceSunken: "var(--wlkr-surface-sunken)",
  surfaceRaised: "var(--wlkr-surface-raised)",
  surfaceOverlay: "var(--wlkr-surface-overlay)",
  surfaceScrim: "var(--wlkr-surface-scrim)",
  contentPrimary: "var(--wlkr-content-primary)",
  contentSecondary: "var(--wlkr-content-secondary)",
  contentTertiary: "var(--wlkr-content-tertiary)",
  contentInverse: "var(--wlkr-content-inverse)",
  borderSubtle: "var(--wlkr-border-subtle)",
  borderDefault: "var(--wlkr-border-default)",
  borderStrong: "var(--wlkr-border-strong)",
  fillSubtle: "var(--wlkr-fill-subtle)",
  fillHover: "var(--wlkr-fill-hover)",
  fillActive: "var(--wlkr-fill-active)",
  fillSecondary: "var(--wlkr-fill-secondary)",
  actionPrimary: "var(--wlkr-action-primary)",
  actionPrimaryHover: "var(--wlkr-action-primary-hover)",
  actionPrimaryInk: "var(--wlkr-action-primary-ink)",
  brand: "var(--wlkr-brand)",
  brandInk: "var(--wlkr-brand-ink)",
  focusRing: "var(--wlkr-focus-ring)",
  success: "var(--wlkr-success)",
  danger: "var(--wlkr-danger)",
  dangerSubtle: "var(--wlkr-danger-subtle)",
  dangerSubtleHover: "var(--wlkr-danger-subtle-hover)",
  warning: "var(--wlkr-warning)",
  chart1: "var(--wlkr-chart-1)",
  chart2: "var(--wlkr-chart-2)",
  chart3: "var(--wlkr-chart-3)",
  chart4: "var(--wlkr-chart-4)",
  chart5: "var(--wlkr-chart-5)",
  chart6: "var(--wlkr-chart-6)",
  chart7: "var(--wlkr-chart-7)",
  chart8: "var(--wlkr-chart-8)",
  chartGrid: "var(--wlkr-chart-grid)",
  chartAxis: "var(--wlkr-chart-axis)",
  chartAxisText: "var(--wlkr-chart-axis-text)",
  chartPositive: "var(--wlkr-chart-positive)",
  chartNegative: "var(--wlkr-chart-negative)",
  spectrum: "var(--wlkr-spectrum)",
})

export const space = stylex.defineConsts({
  "1": "var(--wlkr-space-1)",
  "2": "var(--wlkr-space-2)",
  "3": "var(--wlkr-space-3)",
  "4": "var(--wlkr-space-4)",
  "5": "var(--wlkr-space-5)",
  "6": "var(--wlkr-space-6)",
  "8": "var(--wlkr-space-8)",
  "10": "var(--wlkr-space-10)",
  "12": "var(--wlkr-space-12)",
  "16": "var(--wlkr-space-16)",
  "20": "var(--wlkr-space-20)",
  "0_5": "var(--wlkr-space-0_5)",
  "1_5": "var(--wlkr-space-1_5)",
  "2_5": "var(--wlkr-space-2_5)",
})

export const radius = stylex.defineConsts({
  xs: "var(--wlkr-radius-xs)",
  sm: "var(--wlkr-radius-sm)",
  md: "var(--wlkr-radius-md)",
  lg: "var(--wlkr-radius-lg)",
  xl: "var(--wlkr-radius-xl)",
  full: "var(--wlkr-radius-full)",
})

export const text = stylex.defineConsts({
  "2xs": "var(--wlkr-text-2xs)",
  xs: "var(--wlkr-text-xs)",
  sm: "var(--wlkr-text-sm)",
  md: "var(--wlkr-text-md)",
  lg: "var(--wlkr-text-lg)",
  xl: "var(--wlkr-text-xl)",
  "2xl": "var(--wlkr-text-2xl)",
  "3xl": "var(--wlkr-text-3xl)",
  "4xl": "var(--wlkr-text-4xl)",
  "5xl": "var(--wlkr-text-5xl)",
})

export const weight = stylex.defineConsts({
  regular: "var(--wlkr-weight-regular)",
  medium: "var(--wlkr-weight-medium)",
  semibold: "var(--wlkr-weight-semibold)",
})

export const font = stylex.defineConsts({
  mono: "var(--wlkr-font-mono)",
})

export const control = stylex.defineConsts({
  hXs: "var(--wlkr-control-h-xs)",
  hSm: "var(--wlkr-control-h-sm)",
  hMd: "var(--wlkr-control-h-md)",
  hLg: "var(--wlkr-control-h-lg)",
  pxXs: "var(--wlkr-control-px-xs)",
  pxSm: "var(--wlkr-control-px-sm)",
  pxMd: "var(--wlkr-control-px-md)",
  pxLg: "var(--wlkr-control-px-lg)",
  textXs: "var(--wlkr-control-text-xs)",
  textSm: "var(--wlkr-control-text-sm)",
  textMd: "var(--wlkr-control-text-md)",
  textLg: "var(--wlkr-control-text-lg)",
  iconXs: "var(--wlkr-control-icon-xs)",
  iconSm: "var(--wlkr-control-icon-sm)",
  iconMd: "var(--wlkr-control-icon-md)",
  iconLg: "var(--wlkr-control-icon-lg)",
  gapXs: "var(--wlkr-control-gap-xs)",
  gapSm: "var(--wlkr-control-gap-sm)",
  gapMd: "var(--wlkr-control-gap-md)",
  gapLg: "var(--wlkr-control-gap-lg)",
  fieldTextXs: "var(--wlkr-control-field-text-xs)",
  fieldTextSm: "var(--wlkr-control-field-text-sm)",
  fieldTextMd: "var(--wlkr-control-field-text-md)",
  fieldTextLg: "var(--wlkr-control-field-text-lg)",
  hit: "var(--wlkr-control-hit)",
  border: "var(--wlkr-control-border)",
})

export const focus = stylex.defineConsts({
  width: "var(--wlkr-focus-width)",
  offset: "var(--wlkr-focus-offset)",
})

export const press = stylex.defineConsts({
  scale: "var(--wlkr-press-scale)",
})

export const disabled = stylex.defineConsts({
  opacity: "var(--wlkr-disabled-opacity)",
})

export const shadow = stylex.defineConsts({
  raised: "var(--wlkr-shadow-raised)",
  overlay: "var(--wlkr-shadow-overlay)",
  dialog: "var(--wlkr-shadow-dialog)",
})

export const z = stylex.defineConsts({
  raised: "var(--wlkr-z-raised)",
  sticky: "var(--wlkr-z-sticky)",
  overlay: "var(--wlkr-z-overlay)",
  modal: "var(--wlkr-z-modal)",
  toast: "var(--wlkr-z-toast)",
})

export const duration = stylex.defineConsts({
  instant: "var(--wlkr-duration-instant)",
  fast: "var(--wlkr-duration-fast)",
  base: "var(--wlkr-duration-base)",
  slow: "var(--wlkr-duration-slow)",
  slower: "var(--wlkr-duration-slower)",
})

export const ease = stylex.defineConsts({
  out: "var(--wlkr-ease-out)",
  inOut: "var(--wlkr-ease-in-out)",
  spring: "var(--wlkr-ease-spring)",
})

export const chart = stylex.defineConsts({
  lineWidth: "var(--wlkr-chart-line-width)",
  ruleWidth: "var(--wlkr-chart-rule-width)",
  ringWidth: "var(--wlkr-chart-ring-width)",
  pointSize: "var(--wlkr-chart-point-size)",
  barRadius: "var(--wlkr-chart-bar-radius)",
})

export const layout = stylex.defineConsts({
  headerH: "var(--wlkr-layout-header-h)",
  railW: "var(--wlkr-layout-rail-w)",
  sidebarW: "var(--wlkr-layout-sidebar-w)",
  panelW: "var(--wlkr-layout-panel-w)",
  formW: "var(--wlkr-layout-form-w)",
  statusbarH: "var(--wlkr-layout-statusbar-h)",
  gutter: "var(--wlkr-layout-gutter)",
  gutterSm: "var(--wlkr-layout-gutter-sm)",
  breakPanel: "var(--wlkr-layout-break-panel)",
  breakSidebar: "var(--wlkr-layout-break-sidebar)",
  breakRail: "var(--wlkr-layout-break-rail)",
})

export const media = stylex.defineConsts({
  hover: "@media (hover: hover) and (pointer: fine)",
  coarse: "@media (pointer: coarse)",
  reducedMotion: "@media (prefers-reduced-motion: reduce)",
  forcedColors: "@media (forced-colors: active)",
  panelDown: "@media (max-width: 1100px)",
  panelUp: "@media (min-width: 1101px)",
  sidebarDown: "@media (max-width: 900px)",
  sidebarUp: "@media (min-width: 901px)",
  railDown: "@media (max-width: 640px)",
  railUp: "@media (min-width: 641px)",
})
