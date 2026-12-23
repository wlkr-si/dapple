import * as React from "react"
import * as stylex from "@stylexjs/stylex"
import { ChevronDown } from "lucide-react"
import type { LayoutStyles } from "./layout"
import { color, control, disabled as faded, duration, ease, media, radius, space, weight } from "./tokens.stylex"

export type SelectSize = "xs" | "sm" | "default" | "lg"

export type SelectProps = Omit<React.ComponentProps<"select">, "size" | "multiple" | "value" | "defaultValue" | "style"> & {
  /** Visible prefix and accessible name, unless overridden by ARIA. */
  label?: string
  size?: SelectSize
  multiple?: false
  value?: string | number
  defaultValue?: string | number
  /** Where the select sits in its layout: margins, width, flex and grid placement. */
  xstyle?: LayoutStyles
}

const styles = stylex.create({
  root: {
    WebkitTapHighlightColor: "transparent",
    touchAction: "manipulation",
    boxSizing: "border-box",
    position: "relative",
    display: "inline-flex",
    alignItems: "center",
    maxWidth: "100%",
    minWidth: 0,
    borderWidth: 0,
    borderStyle: "none",
    borderColor: "currentcolor",
    borderRadius: radius.md,
    color: color.contentPrimary,
    cursor: "pointer",
    fontFamily: "inherit",
    fontWeight: weight.medium,
    lineHeight: 1,
    // The wrapper tints while the select inside has keyboard focus.
    backgroundColor: { default: null, [stylex.when.descendant(":focus-visible")]: color.fillHover },
    boxShadow: { default: null, [stylex.when.descendant(":focus-visible")]: `0 0 0 ${space["1_5"]} ${color.fillHover}` },
    transitionProperty: { default: "background-color, transform", [media.reducedMotion]: "none" },
    transitionDuration: duration.fast,
    transitionTimingFunction: ease.out,
  },
  xs: { height: control.hXs, fontSize: control.textXs },
  sm: { height: control.hSm, fontSize: control.textSm },
  md: { height: control.hMd, fontSize: control.textMd },
  lg: { height: control.hLg, fontSize: control.textLg },
  /** Hover tints an enabled select; keyboard focus keeps its own tint under the pointer. */
  hoverable: {
    backgroundColor: {
      default: null,
      [stylex.when.descendant(":focus-visible")]: color.fillHover,
      [media.hover]: { default: null, ":hover": { default: color.fillSubtle, [stylex.when.descendant(":focus-visible")]: color.fillHover } },
    },
    boxShadow: {
      default: null,
      [stylex.when.descendant(":focus-visible")]: `0 0 0 ${space["1_5"]} ${color.fillHover}`,
      [media.hover]: { default: null, ":hover": { default: `0 0 0 ${space["1_5"]} ${color.fillSubtle}`, [stylex.when.descendant(":focus-visible")]: `0 0 0 ${space["1_5"]} ${color.fillHover}` } },
    },
  },
  invalid: {
    backgroundColor: color.dangerSubtle,
    boxShadow: `0 0 0 ${space["1_5"]} ${color.dangerSubtle}`,
  },
  disabled: { opacity: faded.opacity, cursor: "default" },

  label: {
    minWidth: 0,
    marginInlineStart: 0,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
    color: color.contentSecondary,
  },

  control: {
    appearance: "none",
    boxSizing: "border-box",
    flex: "1",
    minWidth: 0,
    height: "100%",
    paddingBlock: 0,
    paddingInlineStart: 0,
    borderWidth: 0,
    borderStyle: "none",
    borderColor: "currentcolor",
    outline: "none",
    backgroundColor: "transparent",
    color: "inherit",
    cursor: "inherit",
    font: "inherit",
    textOverflow: "ellipsis",
    // eslint-disable-next-line @stylexjs/valid-styles -- the theme sets light or dark here; the rule only knows keywords
    colorScheme: "var(--wlkr-color-scheme)",
  },
  /** Room on the end for the chevron. */
  controlXs: { paddingInlineEnd: `calc(${control.iconXs} + ${control.gapXs})`, fontSize: control.fieldTextXs },
  controlSm: { paddingInlineEnd: `calc(${control.iconSm} + ${control.gapSm})`, fontSize: control.fieldTextSm },
  controlMd: { paddingInlineEnd: `calc(${control.iconMd} + ${control.gapMd})`, fontSize: control.fieldTextMd },
  controlLg: { paddingInlineEnd: `calc(${control.iconLg} + ${control.gapLg})`, fontSize: control.fieldTextLg },
  /** A gap between the prefix and the value. */
  afterLabelXs: { paddingInlineStart: control.gapXs },
  afterLabelSm: { paddingInlineStart: control.gapSm },
  afterLabelMd: { paddingInlineStart: control.gapMd },
  afterLabelLg: { paddingInlineStart: control.gapLg },

  chevron: {
    position: "absolute",
    insetInlineEnd: 0,
    insetBlock: 0,
    marginBlock: "auto",
    color: color.contentSecondary,
    pointerEvents: "none",
  },
  chevronXs: { width: control.iconXs, height: control.iconXs },
  chevronSm: { width: control.iconSm, height: control.iconSm },
  chevronMd: { width: control.iconMd, height: control.iconMd },
  chevronLg: { width: control.iconLg, height: control.iconLg },
})

const sizeStyle = { xs: styles.xs, sm: styles.sm, default: styles.md, lg: styles.lg } as const
const controlStyle = { xs: styles.controlXs, sm: styles.controlSm, default: styles.controlMd, lg: styles.controlLg } as const
const afterLabelStyle = { xs: styles.afterLabelXs, sm: styles.afterLabelSm, default: styles.afterLabelMd, lg: styles.afterLabelLg } as const
const chevronStyle = { xs: styles.chevronXs, sm: styles.chevronSm, default: styles.chevronMd, lg: styles.chevronLg } as const

/** A native select on the control scale, with an optional faint prefix that also names it. */
export function Select({ label, size = "default", className, xstyle, children, ...props }: SelectProps) {
  const Wrapper = label ? "label" : "span"
  const invalid = props["aria-invalid"] === true || props["aria-invalid"] === "true" || props["aria-invalid"] === "grammar" || props["aria-invalid"] === "spelling"
  const sx = stylex.props(
    styles.root,
    sizeStyle[size],
    !props.disabled && styles.hoverable,
    invalid && styles.invalid,
    props.disabled && styles.disabled,
    xstyle,
  )

  return <Wrapper data-size={size} {...sx} className={className ? `${sx.className ?? ""} ${className}` : sx.className}>
    {label && <span {...stylex.props(styles.label)}>{label}</span>}
    <select {...props} {...stylex.props(stylex.defaultMarker(), styles.control, controlStyle[size], label ? afterLabelStyle[size] : null)}>{children}</select>
    <ChevronDown aria-hidden="true" {...stylex.props(styles.chevron, chevronStyle[size])} />
  </Wrapper>
}
