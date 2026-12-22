import * as React from "react"
import * as stylex from "@stylexjs/stylex"
import type { LayoutStyles } from "./layout"
import { color, control, disabled as faded, duration, ease, focus, media, press, radius, space, text, weight, z } from "./tokens.stylex"

export type SegmentedOption = { value: string; label: React.ReactNode; disabled?: boolean }
type GroupName = { label: string } | { "aria-label": string } | { "aria-labelledby": string }

export type SegmentedProps = Omit<React.ComponentProps<"div">, "defaultValue" | "onChange" | "children" | "role" | "style"> & GroupName & {
  options: SegmentedOption[]
  value?: string
  defaultValue?: string
  onValueChange?: (value: string) => void
  label?: string
  size?: "xs" | "sm" | "default"
  disabled?: boolean
  /** Where the control sits in its layout: margins, width, flex and grid placement. */
  xstyle?: LayoutStyles
}

const styles = stylex.create({
  root: {
    boxSizing: "border-box",
    display: "inline-flex",
    alignItems: "center",
    gap: space["0_5"],
    maxWidth: "100%",
    padding: space["0_5"],
    borderWidth: 0,
    borderStyle: "none",
    borderColor: { default: "currentColor", [media.hover]: { default: "currentColor", [stylex.when.descendant(":enabled:hover")]: color.borderStrong } },
    borderRadius: radius.md,
    backgroundColor: color.fillSubtle,
    fontFamily: "inherit",
    fontWeight: weight.medium,
    lineHeight: 1,
    transitionProperty: { default: "border-color", [media.reducedMotion]: "none" },
    transitionDuration: duration.fast,
    transitionTimingFunction: ease.out,
  },
  rootXs: { height: control.hXs, fontSize: control.textXs },
  rootSm: { height: control.hSm, fontSize: control.textSm },
  rootMd: { height: control.hMd, fontSize: control.textMd },
  faded: { opacity: faded.opacity },

  label: {
    minWidth: 0,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
    paddingInline: space[1],
    color: color.contentSecondary,
    fontSize: text.xs,
  },

  option: {
    boxSizing: "border-box",
    height: "100%",
    minWidth: 0,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
    borderWidth: 0,
    borderStyle: "none",
    borderColor: "currentColor",
    borderRadius: radius.sm,
    backgroundColor: { default: "transparent", [media.hover]: { default: "transparent", ":hover": { default: color.fillHover, ":disabled": "transparent" } } },
    color: { default: color.contentSecondary, [media.hover]: { default: color.contentSecondary, ":hover": { default: color.contentPrimary, ":disabled": color.contentSecondary } } },
    font: "inherit",
    cursor: { default: "pointer", ":disabled": "default" },
    transitionProperty: { default: "background-color, color, transform", [media.reducedMotion]: "none" },
    transitionDuration: duration.fast,
    transitionTimingFunction: ease.out,
    zIndex: { default: null, ":focus-visible": z.raised },
    outlineWidth: { default: null, ":focus-visible": focus.width },
    outlineStyle: { default: null, ":focus-visible": "solid" },
    outlineColor: { default: null, ":focus-visible": color.focusRing },
    outlineOffset: { default: null, ":focus-visible": focus.offset },
    transform: { default: null, ":active": { default: `scale(${press.scale})`, ":disabled": "none", [media.reducedMotion]: "none" } },
  },
  optionXs: { paddingInline: control.pxXs },
  optionSm: { paddingInline: control.pxSm },
  optionMd: { paddingInline: control.pxMd },
  checked: { backgroundColor: color.fillActive, color: color.contentPrimary },
  /** Disabled options leave the press to the page, as the CSS version did. */
  still: { transform: null },
})

const rootSize = { xs: styles.rootXs, sm: styles.rootSm, default: styles.rootMd } as const
const optionSize = { xs: styles.optionXs, sm: styles.optionSm, default: styles.optionMd } as const

export function Segmented({
  options, value, defaultValue, onValueChange, label, size = "default", disabled = false,
  className, xstyle, onKeyDown, "aria-label": ariaLabel, "aria-labelledby": labelledBy, ...props
}: SegmentedProps) {
  const labelId = React.useId()
  const [inner, setInner] = React.useState(defaultValue ?? options.find(option => !option.disabled)?.value)
  const current = value ?? inner
  const buttons = React.useRef<(HTMLButtonElement | null)[]>([])
  const enabled = options.map((option, index) => !disabled && !option.disabled ? index : -1).filter(index => index >= 0)
  const selected = options.findIndex(option => option.value === current)
  const tabStop = enabled.includes(selected) ? selected : enabled[0]
  function choose(next: string) {
    if (value === undefined) setInner(next)
    if (next !== current) onValueChange?.(next)
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    onKeyDown?.(event)
    if (event.defaultPrevented || !enabled.length) return

    let next: number | undefined
    if (event.key === "Home") next = enabled[0]
    if (event.key === "End") next = enabled.at(-1)
    if (["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp"].includes(event.key)) {
      const rtl = getComputedStyle(event.currentTarget).direction === "rtl"
      const forward = event.key === "ArrowDown" || event.key === (rtl ? "ArrowLeft" : "ArrowRight")
      const position = enabled.findIndex(index => buttons.current[index] === event.target)
      const start = position === -1 && !forward ? 0 : position
      next = enabled[(start + (forward ? 1 : -1) + enabled.length) % enabled.length]
    }
    if (next === undefined) return
    event.preventDefault()
    choose(options[next].value)
    buttons.current[next]?.focus()
  }

  const sx = stylex.props(styles.root, rootSize[size], disabled && styles.faded, xstyle)

  return (
    <div
      {...props}
      {...sx}
      role="radiogroup"
      aria-label={ariaLabel}
      aria-labelledby={labelledBy ?? (label && !ariaLabel ? labelId : undefined)}
      aria-disabled={disabled || undefined}
      data-size={size}
      className={className ? `${sx.className ?? ""} ${className}` : sx.className}
      onKeyDown={handleKeyDown}
    >
      {label && <span id={labelId} {...stylex.props(styles.label)}>{label}</span>}
      {options.map((option, index) => <button
        key={option.value}
        ref={node => { buttons.current[index] = node }}
        type="button"
        role="radio"
        aria-checked={current === option.value}
        disabled={disabled || option.disabled}
        tabIndex={index === tabStop ? 0 : -1}
        {...stylex.props(stylex.defaultMarker(), styles.option, optionSize[size], current === option.value && styles.checked, !disabled && option.disabled && styles.faded, (disabled || option.disabled) && styles.still)}
        onClick={() => choose(option.value)}
      >
        {option.label}
      </button>)}
    </div>
  )
}
