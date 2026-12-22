import * as React from "react"
import { Popover as PopoverPrimitive } from "radix-ui"
import * as stylex from "@stylexjs/stylex"
import type { LayoutStyles } from "./layout"
import { color, control, duration, ease, focus, media, radius, shadow, space, text, weight, z } from "./tokens.stylex"

export type PopoverSide = "top" | "right" | "bottom" | "left"
/** A popover is a small dialog, so it must be named: by a visible title or by `aria-label`. */
type NameProps = { title: React.ReactNode; "aria-label"?: string } | { title?: undefined; "aria-label": string }

export type PopoverProps = Omit<React.ComponentProps<typeof PopoverPrimitive.Content>, "title" | "asChild" | "forceMount" | "aria-label" | "style"> & NameProps & {
  /** The single element that opens the popover, usually a Button. */
  trigger: React.ReactElement
  /** Lets rows that bring their own padding run to the panel's inner edge. */
  flush?: boolean
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  /** Where the panel sits: margins and width. Nothing that changes its look. */
  xstyle?: LayoutStyles
}

/** Closes the surrounding popover. */
export const PopoverClose = PopoverPrimitive.Close

/** Effects only Popover has. Radix measures the room on screen and the origin at run time. */
const local = {
  width: "288px",
  scale: ".97",
  lineHeight: 1.5,
  titleLineHeight: 1.4,
  room: "var(--radix-popover-content-available-height)",
  origin: "var(--radix-popover-content-transform-origin)",
  nudge: "var(--wlkr-popover-x), var(--wlkr-popover-y)",
}

/** It grows out of its trigger and closes quicker than it opens. Reduced motion keeps the fade and drops the movement. */
const enter = stylex.keyframes({ from: { opacity: 0, transform: `translate(${local.nudge}) scale(${local.scale})` } })
const leave = stylex.keyframes({ to: { opacity: 0, transform: `translate(${local.nudge}) scale(${local.scale})` } })
const fadeIn = stylex.keyframes({ from: { opacity: 0 } })
const fadeOut = stylex.keyframes({ to: { opacity: 0 } })

const styles = stylex.create({
  panel: {
    boxSizing: "border-box",
    zIndex: z.overlay,
    overflow: "auto",
    overscrollBehavior: "contain",
    WebkitTapHighlightColor: "transparent",
    width: `min(${local.width}, 100vw - ${space[4]})`,
    maxHeight: local.room,
    padding: space[1],
    borderWidth: 0,
    borderStyle: "none",
    borderColor: "currentColor",
    borderRadius: radius.lg,
    backgroundColor: color.surfaceOverlay,
    color: color.contentPrimary,
    boxShadow: shadow.overlay,
    fontFamily: "inherit",
    fontSize: text.md,
    lineHeight: local.lineHeight,
    textAlign: "start",
    overflowWrap: "anywhere",
    outlineWidth: { default: null, ":focus-visible": focus.width },
    outlineStyle: { default: null, ":focus-visible": "solid" },
    outlineColor: { default: null, ":focus-visible": color.focusRing },
    outlineOffset: { default: null, ":focus-visible": focus.offset },
    transformOrigin: local.origin,
    // Radix sets data-side after it flips the panel for room, and data-state as it opens and closes, so both are read from the attributes.
    "--wlkr-popover-x": { default: "0px", ":is([data-side=right])": `calc(-1 * ${space["0_5"]})`, ":is([data-side=left])": space["0_5"] },
    "--wlkr-popover-y": { default: "0px", ":is([data-side=bottom])": `calc(-1 * ${space["0_5"]})`, ":is([data-side=top])": space["0_5"] },
    animationName: {
      default: null,
      ":is([data-state=open])": enter,
      ":is([data-state=closed])": leave,
      [media.reducedMotion]: { default: null, ":is([data-state=open])": fadeIn, ":is([data-state=closed])": fadeOut },
    },
    animationDuration: { default: null, ":is([data-state=open])": duration.base, ":is([data-state=closed])": duration.fast },
    animationTimingFunction: { default: null, ":is([data-state=open])": ease.out, ":is([data-state=closed])": ease.out },
    animationFillMode: { default: null, ":is([data-state=closed])": "forwards" },
  },
  inSheet: { zIndex: z.modal },
  title: {
    margin: 0,
    paddingBlock: `${space[2]} 0`,
    paddingInline: control.pxMd,
    fontSize: text.md,
    fontWeight: weight.semibold,
    lineHeight: local.titleLineHeight,
  },
  body: { paddingBlock: space[2], paddingInline: control.pxMd },
  /** Rows that bring their own padding run to the panel's inner edge, still clear of a title. */
  flush: { paddingBlock: 0, paddingInline: 0 },
  flushTitled: { paddingBlock: `${space[2]} 0`, paddingInline: 0 },
})

/** Panels render in a portal, so remember where they were opened from: a forced light or dark panel, or a sheet they must stack above. */
function useOrigin() {
  const [theme, setTheme] = React.useState<string>()
  const [inSheet, setInSheet] = React.useState(false)
  const ref = React.useCallback((node: Element | null) => {
    if (!node) return
    const scope = node.closest(".wlkr-light, .wlkr-dark")
    setTheme(scope ? scope.classList.contains("wlkr-light") ? "wlkr-light" : "wlkr-dark" : undefined)
    setInSheet(Boolean(node.closest(".wlkr-sheet")))
  }, [])
  return { theme, inSheet, ref }
}

/** A floating panel anchored to its trigger, for details and small settings that don't need to stop the page. */
export function Popover({
  trigger, title, flush = false, open, defaultOpen, onOpenChange, children, className, xstyle,
  side = "bottom", align = "center", sideOffset = 6, collisionPadding = 8, ...props
}: PopoverProps) {
  const titleId = React.useId()
  const { theme, inSheet, ref: originRef } = useOrigin()
  const panel = stylex.props(styles.panel, inSheet && styles.inSheet, xstyle)
  const classes = [panel.className, theme, className].filter(Boolean).join(" ")
  return (
    <PopoverPrimitive.Root open={open} defaultOpen={defaultOpen} onOpenChange={onOpenChange}>
      <PopoverPrimitive.Trigger asChild ref={originRef}>{trigger}</PopoverPrimitive.Trigger>
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          aria-labelledby={title && !props["aria-label"] ? titleId : undefined}
          {...props}
          side={side}
          align={align}
          sideOffset={sideOffset}
          collisionPadding={collisionPadding}
          {...panel}
          className={classes}
        >
          {title && <h2 id={titleId} {...stylex.props(styles.title)}>{title}</h2>}
          <div {...stylex.props(styles.body, flush && (title ? styles.flushTitled : styles.flush))}>{children}</div>
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  )
}
