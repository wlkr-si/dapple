import type * as React from "react"
import * as stylex from "@stylexjs/stylex"
import { X } from "lucide-react"
import type { LayoutStyles } from "./layout"
import { color, control, disabled as faded, duration, ease, focus, media, press, radius, space, weight } from "./tokens.stylex"

export type InputProps = Omit<React.ComponentProps<"input">, "size" | "children" | "dangerouslySetInnerHTML" | "style"> & {
  size?: "xs" | "sm" | "default" | "lg"
  icon?: React.ReactNode
  clearable?: boolean
  clearLabel?: string
  /** The text size, when it should differ from the field's size: a small field with default-size text, say. */
  textSize?: "xs" | "sm" | "default" | "lg"
  /** "warning" colours the text, for a value the app refuses while it stays in the field. */
  tone?: "default" | "warning"
  /** Where the field sits in its layout: margins, width, flex and grid placement. */
  xstyle?: LayoutStyles
}

const styles = stylex.create({
  /** The wrapper carries the tint: focus thickens it in the hover fill, since there is no box to ring. */
  root: {
    boxSizing: "border-box",
    display: "inline-flex",
    alignItems: "center",
    maxWidth: "100%",
    padding: 0,
    borderWidth: 0,
    borderStyle: "none",
    borderColor: "currentcolor",
    borderRadius: radius.md,
    color: color.contentPrimary,
    backgroundColor: { default: null, [stylex.when.descendant(":focus")]: color.fillHover },
    boxShadow: { default: null, [stylex.when.descendant(":focus")]: `0 0 0 ${space["1_5"]} ${color.fillHover}` },
    transitionProperty: { default: "background-color, box-shadow", [media.reducedMotion]: "none" },
    transitionDuration: duration.fast,
    transitionTimingFunction: ease.out,
  },
  xs: { "--wlkr-icon-size": control.iconXs, height: control.hXs, gap: control.gapXs },
  sm: { "--wlkr-icon-size": control.iconSm, height: control.hSm, gap: control.gapSm },
  md: { "--wlkr-icon-size": control.iconMd, height: control.hMd, gap: control.gapMd },
  lg: { "--wlkr-icon-size": control.iconLg, height: control.hLg, gap: control.gapLg },
  /** An enabled, valid field tints under the pointer, even while focused. */
  hoverable: {
    backgroundColor: {
      default: null,
      [stylex.when.descendant(":focus")]: color.fillHover,
      [media.hover]: { default: null, ":hover": color.fillSubtle },
    },
    boxShadow: {
      default: null,
      [stylex.when.descendant(":focus")]: `0 0 0 ${space["1_5"]} ${color.fillHover}`,
      [media.hover]: { default: null, ":hover": `0 0 0 ${space["1_5"]} ${color.fillSubtle}` },
    },
  },
  invalid: {
    backgroundColor: color.dangerSubtle,
    boxShadow: `0 0 0 ${space["1_5"]} ${color.dangerSubtle}`,
  },
  disabled: { opacity: faded.opacity },

  icon: { display: "inline-flex", flex: "none", color: color.contentSecondary },

  control: {
    flex: "1",
    minWidth: 0,
    width: "100%",
    height: "100%",
    padding: 0,
    borderWidth: 0,
    borderStyle: "none",
    borderColor: "currentcolor",
    backgroundColor: "transparent",
    outline: "none",
    color: "inherit",
    caretColor: color.focusRing,
    fontFamily: "inherit",
    fontWeight: weight.medium,
    lineHeight: 1,
    "::placeholder": { color: color.contentTertiary, opacity: 1 },
  },
  controlXs: { fontSize: control.fieldTextXs },
  controlSm: { fontSize: control.fieldTextSm },
  controlMd: { fontSize: control.fieldTextMd },
  controlLg: { fontSize: control.fieldTextLg },
  /** The clear button replaces the browser's own search cancel button. */
  noCancel: { "::-webkit-search-cancel-button": { appearance: "none" } },

  clear: {
    position: "relative",
    display: "inline-grid",
    placeItems: "center",
    flex: "none",
    padding: 0,
    borderWidth: 0,
    borderStyle: "none",
    borderColor: "currentcolor",
    borderRadius: radius.sm,
    backgroundColor: { default: "transparent", [media.hover]: { default: "transparent", ":hover": color.fillHover } },
    color: { default: color.contentSecondary, [media.hover]: { default: color.contentSecondary, ":hover": color.contentPrimary } },
    cursor: "pointer",
    // Hidden while the field shows its placeholder, which means it is empty.
    visibility: { default: null, [stylex.when.siblingBefore(":placeholder-shown")]: "hidden" },
    transitionProperty: { default: "color, background-color, transform", [media.reducedMotion]: "none" },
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
      insetBlock: { default: null, [media.coarse]: `max(-1 * (${space[2]}), (100% - ${control.hit}) / 2)` },
      insetInline: { default: null, [media.coarse]: `calc(${control.border} - ${space[1]})` },
    },
  },
  clearXs: { width: `calc(${control.iconXs} + ${control.gapXs})`, height: `calc(${control.iconXs} + ${control.gapXs})` },
  clearSm: { width: `calc(${control.iconSm} + ${control.gapSm})`, height: `calc(${control.iconSm} + ${control.gapSm})` },
  clearMd: { width: `calc(${control.iconMd} + ${control.gapMd})`, height: `calc(${control.iconMd} + ${control.gapMd})` },
  clearLg: { width: `calc(${control.iconLg} + ${control.gapLg})`, height: `calc(${control.iconLg} + ${control.gapLg})` },
  hidden: { visibility: "hidden" },
  clearIcon: { width: "var(--wlkr-icon-size)", height: "var(--wlkr-icon-size)" },
})

const sizeStyle = { xs: styles.xs, sm: styles.sm, default: styles.md, lg: styles.lg } as const
const toneWarning = stylex.create({ text: { color: color.warning } })
const controlStyle = { xs: styles.controlXs, sm: styles.controlSm, default: styles.controlMd, lg: styles.controlLg } as const
const clearStyle = { xs: styles.clearXs, sm: styles.clearSm, default: styles.clearMd, lg: styles.clearLg } as const

function clearInput(event: React.MouseEvent<HTMLButtonElement>) {
  const input = event.currentTarget.previousElementSibling
  if (!(input instanceof HTMLInputElement)) return

  // The native setter lets React observe the value change as it would for typing.
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(input, "")
  input.dispatchEvent(new Event("input", { bubbles: true }))
  input.focus()
}

/** A single-line text field on the control scale, with an optional leading icon and clear button. */
export function Input({ size = "default", textSize, tone = "default", icon, clearable = false, clearLabel = "Clear input", className, xstyle, placeholder, disabled, readOnly, ...props }: InputProps) {
  const showClear = clearable && !readOnly
  const invalid = props["aria-invalid"] === true || props["aria-invalid"] === "true" || props["aria-invalid"] === "grammar" || props["aria-invalid"] === "spelling"
  const sx = stylex.props(
    styles.root,
    sizeStyle[size],
    !disabled && !invalid && styles.hoverable,
    invalid && styles.invalid,
    disabled && styles.disabled,
    xstyle,
  )

  return <span data-size={size} {...sx} className={className ? `${sx.className ?? ""} ${className}` : sx.className}>
    {icon && <span {...stylex.props(styles.icon)} data-wlkr-icons="" aria-hidden="true">{icon}</span>}
    <input
      {...props}
      {...stylex.props(stylex.defaultMarker(), styles.control, controlStyle[textSize ?? size], tone === "warning" && toneWarning.text, showClear && styles.noCancel)}
      placeholder={showClear ? placeholder || " " : placeholder}
      disabled={disabled}
      readOnly={readOnly}
    />
    {showClear && <button type="button" {...stylex.props(styles.clear, clearStyle[size], disabled && styles.hidden)} aria-label={clearLabel} disabled={disabled} onClick={clearInput}>
      <X aria-hidden="true" {...stylex.props(styles.clearIcon)} />
    </button>}
  </span>
}
