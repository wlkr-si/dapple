import * as React from "react"
import * as stylex from "@stylexjs/stylex"
import { Slot } from "radix-ui"
import type { LayoutStyles } from "./layout"
import { color, control, disabled as faded, duration, ease, focus, media, press, radius, space, weight } from "./tokens.stylex"

export type ButtonVariant = "default" | "secondary" | "ghost" | "destructive" | "link"
export type ButtonSize = "xs" | "sm" | "default" | "lg" | "icon-xs" | "icon-sm" | "icon" | "icon-lg"

type IconSize = "icon-xs" | "icon-sm" | "icon" | "icon-lg"
/** An icon-only button has no visible text, so it must be named. */
type SizeProps = { size?: Exclude<ButtonSize, IconSize> } | { size: IconSize; "aria-label": string } | { size: IconSize; "aria-labelledby": string }

export type ButtonProps = Omit<React.ComponentProps<"button">, "style"> & SizeProps & {
  variant?: ButtonVariant
  /** A moving spectrum rim and a soft light beneath. One per screen. */
  glow?: boolean
  /** Shows a spinner in place of the label, keeps the width and blocks presses. */
  loading?: boolean
  /** Renders the single child (a link, usually) with the button's look and behaviour. */
  asChild?: boolean
  /** Where the label sits. `start` suits rows of ghost buttons in menus, sheets and side navigation. */
  align?: "center" | "start"
  /** Lets a long label wrap onto more lines, growing the button from its usual height. The icon stays with the first line. */
  wrap?: boolean
  /** Secondary ink at rest and primary on hover, for a row of links such as a site's main navigation. */
  quiet?: boolean
  /** Squares the side that joins another button, for a split button: `end` on the first, `start` on the second. */
  attach?: "start" | "end"
  /** Where the button sits in its layout: margins, width, flex and grid placement. */
  xstyle?: LayoutStyles
}

/** Effects only Button has. Everything else comes from the tokens. */
const local = {
  tracking: "-.006em",
  wrapLeading: 1.3,
  spinnerLine: "1.5px",
  spin: "800ms",
  spinSlow: "2000ms",
  glowBlur: "9px",
  glowDrop: "-4px",
  glowCycle: "3s",
  glowCycleFast: "1.2s",
}

const spin = stylex.keyframes({ to: { transform: "rotate(360deg)" } })
const rim = stylex.keyframes({ to: { backgroundPosition: "0 0, 0 0, -200% 0" } })
const light = stylex.keyframes({ to: { backgroundPosition: "-200% 0" } })

const styles = stylex.create({
  root: {
    boxSizing: "border-box",
    position: "relative",
    display: "inline-flex",
    flex: "none",
    alignItems: "center",
    justifyContent: "center",
    maxWidth: "100%",
    borderWidth: control.border,
    borderStyle: "solid",
    borderColor: "transparent",
    borderRadius: radius.md,
    backgroundColor: "var(--wlkr-button-fill)",
    fontFamily: "inherit",
    fontWeight: weight.medium,
    lineHeight: 1,
    letterSpacing: local.tracking,
    whiteSpace: "nowrap",
    textDecoration: "none",
    cursor: "pointer",
    WebkitTapHighlightColor: "transparent",
    touchAction: "manipulation",
    userSelect: "none",
    willChange: "transform",
    backfaceVisibility: "hidden",
    transitionProperty: { default: "color, border-color, background-color, transform", [media.reducedMotion]: "none" },
    transitionDuration: duration.fast,
    transitionTimingFunction: `ease, ease, ease, ${ease.out}`,
    outlineWidth: { default: null, ":focus-visible": focus.width },
    outlineStyle: { default: null, ":focus-visible": "solid" },
    outlineColor: { default: null, ":focus-visible": color.focusRing },
    outlineOffset: { default: null, ":focus-visible": focus.offset },
    transform: { default: null, ":active": { default: `scale(${press.scale})`, [media.reducedMotion]: "none" } },
  },
  label: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "inherit",
    minWidth: 0,
    overflow: "hidden",
    textOverflow: "ellipsis",
  },
  hidden: { visibility: "hidden" },
  labelWrap: { alignItems: "flex-start" },
  start: { justifyContent: "flex-start" },
  quiet: { color: { default: color.contentSecondary, [media.hover]: { default: color.contentSecondary, ":hover": color.contentPrimary } } },
  attachEnd: { borderStartEndRadius: 0, borderEndEndRadius: 0 },
  attachStart: { borderStartStartRadius: 0, borderEndStartRadius: 0 },

  xs: { "--wlkr-icon-size": control.iconXs, height: control.hXs, paddingInline: control.pxXs, gap: control.gapXs, fontSize: control.textXs, borderRadius: radius.sm },
  sm: { "--wlkr-icon-size": control.iconSm, height: control.hSm, paddingInline: control.pxSm, gap: control.gapSm, fontSize: control.textSm },
  md: { "--wlkr-icon-size": control.iconMd, height: control.hMd, paddingInline: control.pxMd, gap: control.gapMd, fontSize: control.textMd },
  lg: { "--wlkr-icon-size": control.iconLg, height: control.hLg, paddingInline: control.pxLg, gap: control.gapLg, fontSize: control.textLg },
  /** The icon sizes are squares as tall as their text twins. */
  squareXs: { width: control.hXs, minWidth: control.hXs, paddingInline: 0 },
  squareSm: { width: control.hSm, minWidth: control.hSm, paddingInline: 0 },
  squareMd: { width: control.hMd, minWidth: control.hMd, paddingInline: 0 },
  squareLg: { width: control.hLg, minWidth: control.hLg, paddingInline: 0 },
  hit: {
    display: { default: "none", [media.coarse]: "block" },
    position: "absolute",
    insetBlock: `max(-1 * (${space[2]} + ${control.border}), (100% - ${control.hit}) / 2)`,
    insetInline: `calc(-1 * ${space[1]})`,
  },
  hitAttachStart: { insetInlineStart: `calc(-1 * ${control.border})` },
  hitAttachEnd: { insetInlineEnd: `calc(-1 * ${control.border})` },
  /** A leading icon sits a little closer to the edge than text would. Decided in CSS, because frameworks such as
   *  Astro hand children over in wrappers that JavaScript cannot see through. */
  leadXs: { paddingInlineStart: { default: null, ":has(> span > svg:first-child)": `calc(${control.pxXs} * .75)` } },
  leadSm: { paddingInlineStart: { default: null, ":has(> span > svg:first-child)": `calc(${control.pxSm} * .75)` } },
  leadMd: { paddingInlineStart: { default: null, ":has(> span > svg:first-child)": `calc(${control.pxMd} * .75)` } },
  leadLg: { paddingInlineStart: { default: null, ":has(> span > svg:first-child)": `calc(${control.pxLg} * .75)` } },

  default: {
    "--wlkr-button-fill": { default: color.actionPrimary, [media.hover]: { default: color.actionPrimary, ":hover": color.actionPrimaryHover } },
    color: color.actionPrimaryInk,
  },
  secondary: {
    "--wlkr-button-fill": { default: color.fillSecondary, [media.hover]: { default: color.fillSecondary, ":hover": `color-mix(in srgb, ${color.fillSecondary}, ${color.contentPrimary} 7%)` } },
    color: color.contentPrimary,
  },
  ghost: {
    "--wlkr-button-fill": { default: "transparent", [media.hover]: { default: "transparent", ":hover": color.fillHover } },
    color: color.contentPrimary,
  },
  pressed: { "--wlkr-button-fill": color.fillActive },
  destructive: {
    "--wlkr-button-fill": { default: color.dangerSubtle, [media.hover]: { default: color.dangerSubtle, ":hover": color.dangerSubtleHover } },
    color: color.danger,
  },
  link: {
    "--wlkr-button-fill": "transparent",
    color: color.contentPrimary,
    height: "auto",
    paddingInline: 0,
    textUnderlineOffset: space[1],
    textDecorationThickness: control.border,
    textDecorationLine: { default: null, [media.hover]: { default: null, ":hover": "underline" } },
    transform: { default: null, ":active": "none" },
  },
  /** A wrapping label grows the button from its usual height. */
  wrap: { height: "auto", paddingBlock: space[1], lineHeight: local.wrapLeading, whiteSpace: "normal", textAlign: "start" },
  wrapXs: { minHeight: control.hXs },
  wrapSm: { minHeight: control.hSm },
  wrapMd: { minHeight: control.hMd },
  wrapLg: { minHeight: control.hLg },
  linkXs: { minHeight: control.hXs },
  linkSm: { minHeight: control.hSm },
  linkMd: { minHeight: control.hMd },
  linkLg: { minHeight: control.hLg },

  blocked: { opacity: faded.opacity, cursor: "default", transform: "none", pointerEvents: "none" },
  loading: { opacity: 1 },
  spinner: {
    position: "absolute",
    inset: 0,
    margin: "auto",
    boxSizing: "border-box",
    width: "var(--wlkr-icon-size)",
    height: "var(--wlkr-icon-size)",
    borderWidth: local.spinnerLine,
    borderStyle: "solid",
    borderColor: "color-mix(in srgb, currentColor 25%, transparent)",
    borderTopColor: "currentColor",
    borderRadius: radius.full,
    animationName: spin,
    animationDuration: { default: local.spin, [media.reducedMotion]: local.spinSlow },
    animationTimingFunction: "linear",
    animationIterationCount: "infinite",
  },

  glow: {
    isolation: "isolate",
    backgroundColor: "transparent",
    "::after": {
      content: "''",
      position: "absolute",
      pointerEvents: "none",
      borderRadius: "inherit",
      inset: "-1px",
      zIndex: -1,
      borderWidth: local.spinnerLine,
      borderStyle: "solid",
      borderColor: "transparent",
      backgroundImage: "linear-gradient(var(--wlkr-button-fill), var(--wlkr-button-fill)), linear-gradient(var(--wlkr-button-fill) 15%, transparent 70%), var(--wlkr-spectrum)",
      // eslint-disable-next-line @stylexjs/valid-styles -- one value per background layer: valid CSS the rule's list does not cover
      backgroundOrigin: "padding-box, border-box, border-box",
      // eslint-disable-next-line @stylexjs/valid-styles -- one value per background layer, as above
      backgroundClip: "padding-box, border-box, border-box",
      backgroundSize: "100% 100%, 100% 100%, 200% 100%",
      animationName: { default: rim, [media.reducedMotion]: "none" },
      animationDuration: local.glowCycle,
      animationTimingFunction: "linear",
      animationIterationCount: "infinite",
    },
    "::before": {
      content: "''",
      position: "absolute",
      pointerEvents: "none",
      borderRadius: "inherit",
      inset: `50% 0 ${local.glowDrop}`,
      zIndex: -2,
      backgroundImage: "var(--wlkr-spectrum)",
      backgroundSize: "200% 100%",
      filter: `blur(${local.glowBlur}) saturate(1.3) brightness(1.1)`,
      opacity: 0.9,
      animationName: { default: light, [media.reducedMotion]: "none" },
      animationDuration: local.glowCycle,
      animationTimingFunction: "linear",
      animationIterationCount: "infinite",
    },
  },
})

const sizeStyle = { xs: styles.xs, sm: styles.sm, default: styles.md, lg: styles.lg } as const
const leadStyle = { xs: styles.leadXs, sm: styles.leadSm, default: styles.leadMd, lg: styles.leadLg } as const
const squareStyle = { xs: styles.squareXs, sm: styles.squareSm, default: styles.squareMd, lg: styles.squareLg } as const
const wrapStyle = { xs: styles.wrapXs, sm: styles.wrapSm, default: styles.wrapMd, lg: styles.wrapLg } as const
const linkStyle = { xs: styles.linkXs, sm: styles.linkSm, default: styles.linkMd, lg: styles.linkLg } as const

/** The everyday action: five variants, four sizes each with a square icon twin, loading and an optional spectrum glow. */
export function Button({ variant = "default", size = "default", align = "center", wrap = false, quiet = false, attach, glow = false, loading = false, asChild = false, disabled, children, className, xstyle, onClickCapture, type = "button", ...props }: ButtonProps) {
  const blocked = disabled || loading
  const pressed = props["aria-pressed"] === true || props["aria-pressed"] === "true"
  const square = size.startsWith("icon")
  const step = (square ? size.replace(/^icon-?/, "") || "default" : size) as keyof typeof sizeStyle
  const Comp = asChild ? Slot.Root : "button"
  // Server-rendered children can arrive as lazy nodes. Traversing resolves them
  // before Children.only validates the element that Slot will receive.
  const resolved = asChild && !React.isValidElement(children) ? React.Children.toArray(children) : null
  const child = asChild
    ? React.Children.only(resolved?.length === 1 ? resolved[0] : children) as React.ReactElement<{ children?: React.ReactNode }>
    : null
  const label = child ? child.props.children : children
  const sx = stylex.props(
    styles.root,
    sizeStyle[step],
    square && squareStyle[step],
    align === "start" && styles.start,
    wrap && !square && [styles.wrap, wrapStyle[step]],
    !square && variant !== "link" && leadStyle[step],
    styles[variant],
    quiet && styles.quiet,
    variant === "link" && linkStyle[step],
    pressed && (variant === "secondary" || variant === "ghost") && styles.pressed,
    glow && styles.glow,
    blocked && styles.blocked,
    loading && styles.loading,
    attach === "end" && styles.attachEnd,
    attach === "start" && styles.attachStart,
    xstyle,
  )
  const content = <>
    <span {...stylex.props(styles.label, wrap && styles.labelWrap, loading && styles.hidden)}>{label}</span>
    {loading && <span {...stylex.props(styles.spinner)} aria-hidden="true" />}
    {square && <span {...stylex.props(styles.hit, attach === "start" && styles.hitAttachStart, attach === "end" && styles.hitAttachEnd)} aria-hidden="true" />}
  </>
  return (
    <Comp {...props} {...sx} className={className ? `${sx.className ?? ""} ${className}` : sx.className} type={asChild ? undefined : type} disabled={asChild ? undefined : blocked} aria-disabled={blocked || props["aria-disabled"] || undefined} aria-busy={loading || props["aria-busy"] || undefined} tabIndex={asChild && blocked ? -1 : props.tabIndex} data-wlkr-icons="" data-variant={variant} data-size={size} onClickCapture={event => {
      if (blocked) { event.preventDefault(); event.stopPropagation(); return }
      onClickCapture?.(event)
    }}>
      {child ? React.cloneElement(child, {}, content) : content}
    </Comp>
  )
}
