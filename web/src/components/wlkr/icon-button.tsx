import type * as React from "react"
import * as stylex from "@stylexjs/stylex"
import type { LayoutStyles } from "./layout"
import { color, control, disabled as faded, duration, ease, focus, media, press, radius, space } from "./tokens.stylex"

export type IconButtonProps = Omit<React.ComponentProps<"button">, "style"> & {
  "aria-label": string
  variant?: "glass" | "plain" | "outline"
  size?: "xs" | "sm" | "default" | "lg"
  /** Where the button sits in its layout: margins, flex and grid placement. */
  xstyle?: LayoutStyles
}

/** The glass recipe. Each value can be tuned from an ancestor or a class through its custom property. */
const local = {
  glassBlur: "var(--wlkr-icon-button-glass-blur, 16px)",
  glassOpacity: "var(--wlkr-icon-button-glass-opacity, 52%)",
  glassSaturation: "var(--wlkr-icon-button-glass-saturation, 140%)",
}

const styles = stylex.create({
  root: {
    boxSizing: "border-box",
    position: "relative",
    display: "inline-grid",
    placeItems: "center",
    flex: "none",
    padding: 0,
    borderWidth: control.border,
    borderStyle: "solid",
    borderColor: "transparent",
    borderRadius: radius.full,
    backgroundColor: "transparent",
    color: color.contentPrimary,
    fontFamily: "inherit",
    cursor: "pointer",
    WebkitTapHighlightColor: "transparent",
    touchAction: "manipulation",
    userSelect: "none",
    transitionProperty: { default: "background-color, border-color, color, transform", [media.reducedMotion]: "none" },
    transitionDuration: duration.fast,
    transitionTimingFunction: ease.out,
    outlineWidth: { default: null, ":focus-visible": focus.width },
    outlineStyle: { default: null, ":focus-visible": "solid" },
    outlineColor: { default: null, ":focus-visible": color.focusRing },
    outlineOffset: { default: null, ":focus-visible": focus.offset },
    transform: { default: null, ":active": { default: `scale(${press.scale})`, [media.reducedMotion]: "none" } },
    "::before": {
      content: { default: null, [media.coarse]: "''" },
      position: { default: null, [media.coarse]: "absolute" },
      insetBlock: { default: null, [media.coarse]: `max(-1 * (${space[2]} + ${control.border}), (100% - ${control.hit}) / 2)` },
      insetInline: { default: null, [media.coarse]: `calc(-1 * ${space[1]})` },
    },
  },

  xs: { "--wlkr-icon-size": control.iconXs, width: control.hXs, height: control.hXs },
  sm: { "--wlkr-icon-size": control.iconSm, width: control.hSm, height: control.hSm },
  md: { "--wlkr-icon-size": control.iconMd, width: control.hMd, height: control.hMd },
  lg: { "--wlkr-icon-size": control.iconLg, width: control.hLg, height: control.hLg },

  /** Hover lifts the fill and brings the ink to full strength. Pressed buttons replace both, so they never hover. */
  glass: {
    backgroundColor: {
      default: `color-mix(in srgb, ${color.surfaceOverlay} ${local.glassOpacity}, transparent)`,
      [media.hover]: {
        default: `color-mix(in srgb, ${color.surfaceOverlay} ${local.glassOpacity}, transparent)`,
        ":hover": `color-mix(in srgb, ${color.fillSecondary} ${local.glassOpacity}, transparent)`,
      },
    },
    // eslint-disable-next-line @stylexjs/valid-styles -- Safari before 18 reads only the prefixed property
    WebkitBackdropFilter: `blur(${local.glassBlur}) saturate(${local.glassSaturation})`,
    backdropFilter: `blur(${local.glassBlur}) saturate(${local.glassSaturation})`,
  },
  plain: {
    backgroundColor: { default: "transparent", [media.hover]: { default: "transparent", ":hover": color.fillHover } },
    color: { default: color.contentSecondary, [media.hover]: { default: color.contentSecondary, ":hover": color.contentPrimary } },
  },
  outline: {
    backgroundColor: { default: color.fillSubtle, [media.hover]: { default: color.fillSubtle, ":hover": color.fillHover } },
  },

  /** On: a brand fill with a small dot under the icon. */
  pressed: {
    backgroundColor: color.brand,
    color: color.brandInk,
    "::after": {
      content: "''",
      position: "absolute",
      bottom: space["0_5"],
      left: "50%",
      translate: "-50% 0",
      width: space["0_5"],
      height: space["0_5"],
      borderRadius: radius.full,
      backgroundColor: color.brandInk,
    },
  },

  disabled: { opacity: faded.opacity, cursor: "default", transform: "none", pointerEvents: "none" },
})

const sizeStyle = { xs: styles.xs, sm: styles.sm, default: styles.md, lg: styles.lg } as const

/** A round icon-only control for media players and toolbars, with a brand-coloured on state. */
export function IconButton({ variant = "glass", size = "default", type = "button", className, xstyle, children, ...props }: IconButtonProps) {
  const pressed = props["aria-pressed"] === true || props["aria-pressed"] === "true"
  const sx = stylex.props(
    styles.root,
    sizeStyle[size],
    styles[variant],
    pressed && styles.pressed,
    props.disabled && styles.disabled,
    xstyle,
  )
  return <button {...props} {...sx} className={className ? `${sx.className ?? ""} ${className}` : sx.className} type={type} data-wlkr-icons="" data-variant={variant} data-size={size}>
    {children}
  </button>
}
