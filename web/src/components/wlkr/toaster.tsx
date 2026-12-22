import * as React from "react"
import { X } from "lucide-react"
import * as stylex from "@stylexjs/stylex"
import type { LayoutStyles } from "./layout"
import { media } from "./tokens.stylex"

type Tone = "default" | "success" | "error"
type Leaving = false | "drop" | "left" | "right"

export type ToastOptions = {
  description?: string
  tone?: Tone
  /** Milliseconds on screen, 1500–60000. `Infinity` stays until dismissed. */
  duration?: number
  action?: { label: string; onClick: () => void }
  /** Reusing an id updates that toast in place and restarts its timer. */
  id?: string
}

export type ToasterProps = Omit<React.ComponentPropsWithoutRef<"section">, "children" | "aria-label" | "style"> & {
  position?: "bottom-right" | "bottom-left" | "bottom-center" | "top-right" | "top-left" | "top-center"
  /** Toasts visible at once, 1–6. Older ones leave first. */
  max?: number
  /** Accessible name of the region. */
  label?: string
  /** Where the region sits: margins, width, flex and grid placement. */
  xstyle?: LayoutStyles
}

type ToastRecord = { id: string; message: string; description?: string; tone: Tone; duration: number; action?: ToastOptions["action"]; leaving: Leaving }

const POSITIONS = ["bottom-right", "bottom-left", "bottom-center", "top-right", "top-left", "top-center"]
const CELLS = 24
const EXIT = 180
const EMPTY: ToastRecord[] = []
let toasts: ToastRecord[] = EMPTY
let counter = 0
const listeners = new Set<() => void>()
const removals = new Map<string, ReturnType<typeof setTimeout>>()
const remaining = new Map<string, number>()

const emit = (next: ToastRecord[]) => { toasts = next; listeners.forEach(notify => notify()) }
const subscribe = (notify: () => void) => { listeners.add(notify); return () => { listeners.delete(notify) } }
const clampDuration = (input: unknown) => {
  if (input === Infinity) return Infinity
  const number = Number(input)
  return input === "" || input === null || !Number.isFinite(number) ? 4000 : Math.min(60000, Math.max(1500, number))
}

function close(id: string, leaving: Exclude<Leaving, false> = "drop") {
  if (!toasts.some(item => item.id === id && !item.leaving)) return
  remaining.delete(id)
  emit(toasts.map(item => item.id === id ? { ...item, leaving } : item))
  removals.set(id, setTimeout(() => { removals.delete(id); emit(toasts.filter(item => item.id !== id)) }, EXIT))
}

function show(message: string, options: ToastOptions = {}, tone?: Tone): string {
  const id = options.id || `wlkr-toast-${++counter}`
  const record: ToastRecord = { id, message: String(message ?? ""), description: options.description, tone: tone ?? options.tone ?? "default", duration: clampDuration(options.duration), action: options.action, leaving: false }
  clearTimeout(removals.get(id))
  removals.delete(id)
  remaining.delete(id)
  emit(toasts.some(item => item.id === id) ? toasts.map(item => item.id === id ? record : item) : [...toasts, record])
  return id
}

/** Shows a toast from anywhere and returns its id. A `<Toaster />` must be mounted to see it. */
export const toast = Object.assign((message: string, options?: ToastOptions) => show(message, options), {
  success: (message: string, options?: ToastOptions) => show(message, options, "success"),
  error: (message: string, options?: ToastOptions) => show(message, options, "error"),
  /** Dismisses one toast, or all of them without an id. */
  dismiss: (id?: string) => (id === undefined ? toasts.map(item => item.id) : [id]).forEach(each => close(each)),
})

/** Values only Toaster has. It keeps its own fallbacks, so it renders without the WLKR theme. Its colours are written
 *  in place in the styles: the toast is var(--foreground, #010101) with var(--background, #fff) ink, success is
 *  var(--brand, #33f282) (#087d3d in dark) and error #ff938a (#b42318 in dark). */
const local = {
  /** Above everything an app is likely to stack. */
  layer: 2147483000,
  inset: "16px",
  /** Sonner's gap between toasts. */
  gap: "14px",
  width: "min(360px, calc(100vw - 32px))",
  minHeight: "44px",
  padStart: "16px",
  /** The close button brings its own room, so the end padding is small. */
  padEnd: "5px",
  /** Sonner's toast size, which shadcn keeps. */
  textSize: "13px",
  leading: "20px",
  descriptionGap: "2px",
  smallSize: "13px",
  /** Sonner's action button size. */
  actionSize: "12px",
  smallLeading: "18px",
  quiet: 0.7,
  tone: "8px",
  toneTop: "22px",
  toneGap: "10px",
  bodyPad: "16px",
  buttonTop: "4px",
  actionGap: "8px",
  underlineGap: "3px",
  ring: "2px",
  ringGap: "3px",
  close: "44px",
  closeIcon: "16px",
  timerEdge: "16px",
  timerFoot: "6px",
  cell: "3px",
  /** A drag that is let go springs back with a little overshoot. */
  settle: "320ms",
  settleEase: "cubic-bezier(.3,1.4,.5,1)",
  enter: "260ms",
  enterEase: "cubic-bezier(.2,.7,.2,1)",
  exit: `${EXIT}ms`,
  exitEase: "cubic-bezier(.4,0,1,1)",
}

const slideIn = stylex.keyframes({ from: { opacity: 0, transform: "translateY(calc(var(--wlkr-toaster-dir) * (100% + 16px)))" } })
const drop = stylex.keyframes({ to: { opacity: 0, transform: "translateY(calc(var(--wlkr-toaster-dir) * 12px))" } })
const toLeft = stylex.keyframes({ to: { opacity: 0, transform: "translateX(-100%)" } })
const toRight = stylex.keyframes({ to: { opacity: 0, transform: "translateX(100%)" } })
const fadeIn = stylex.keyframes({ from: { opacity: 0 } })
const fadeOut = stylex.keyframes({ to: { opacity: 0 } })

const styles = stylex.create({
  /** --wlkr-toaster-dir is 1 when toasts rise from the bottom and -1 when they drop from the top. */
  root: {
    "--wlkr-toaster-dir": 1,
    position: "fixed",
    zIndex: local.layer,
    display: "flex",
    padding: local.inset,
    pointerEvents: "none",
  },
  bottom: { bottom: 0 },
  top: { "--wlkr-toaster-dir": -1, top: 0 },
  right: { right: 0 },
  left: { left: 0 },
  center: { left: 0, right: 0, justifyContent: "center" },
  list: {
    position: "relative",
    display: "flex",
    flexDirection: "column",
    gap: local.gap,
    margin: 0,
    padding: 0,
    listStyle: "none",
  },
  listTop: { flexDirection: "column-reverse" },
  item: { width: local.width, pointerEvents: "auto" },
  itemLeaving: { pointerEvents: "none" },
  /** The drag code writes --wlkr-toaster-dx and data-dragging straight onto the toast. */
  toast: {
    position: "relative",
    display: "flex",
    alignItems: "flex-start",
    boxSizing: "border-box",
    minHeight: local.minHeight,
    paddingTop: 0,
    paddingRight: local.padEnd,
    paddingBottom: 0,
    paddingLeft: local.padStart,
    borderRadius: 0,
    backgroundColor: "var(--foreground, #010101)",
    backgroundImage: "none",
    color: "var(--background, #fff)",
    fontSize: local.textSize,
    lineHeight: local.leading,
    touchAction: "pan-y",
    translate: "var(--wlkr-toaster-dx, 0px) 0",
    transitionProperty: { default: "translate", ":is([data-dragging])": "none", [media.reducedMotion]: "none" },
    transitionDuration: { default: local.settle, ":is([data-dragging])": "0s", [media.reducedMotion]: "0s" },
    // eslint-disable-next-line @stylexjs/valid-styles -- the rule cannot read a curve from local
    transitionTimingFunction: { default: local.settleEase, ":is([data-dragging])": "ease", [media.reducedMotion]: "ease" },
    userSelect: { default: null, ":is([data-dragging])": "none" },
    // eslint-disable-next-line @stylexjs/valid-styles -- Safari still needs the prefix to stop selection while dragging
    WebkitUserSelect: { default: null, ":is([data-dragging])": "none" },
    animationName: { default: slideIn, [media.reducedMotion]: fadeIn },
    animationDuration: local.enter,
    // eslint-disable-next-line @stylexjs/valid-styles -- the rule cannot read a curve from local
    animationTimingFunction: local.enterEase,
  },
  leaving: {
    animationDuration: local.exit,
    // eslint-disable-next-line @stylexjs/valid-styles -- the rule cannot read a curve from local
    animationTimingFunction: local.exitEase,
    animationFillMode: "forwards",
  },
  exitDrop: { animationName: { default: drop, [media.reducedMotion]: fadeOut } },
  exitLeft: { animationName: { default: toLeft, [media.reducedMotion]: fadeOut } },
  exitRight: { animationName: { default: toRight, [media.reducedMotion]: fadeOut } },
  tone: {
    flex: "none",
    width: local.tone,
    height: local.tone,
    marginTop: local.toneTop,
    marginRight: local.toneGap,
    marginBottom: 0,
    marginLeft: 0,
  },
  success: { backgroundColor: { default: "var(--brand, #33f282)", ":is(.dark *)": "#087d3d" } },
  error: { backgroundColor: { default: "#ff938a", ":is(.dark *)": "#b42318" } },
  body: { flex: "1 1 auto", minWidth: 0, paddingBlock: local.bodyPad, paddingInline: 0, overflowWrap: "anywhere" },
  description: {
    display: "block",
    marginTop: local.descriptionGap,
    fontSize: local.smallSize,
    lineHeight: local.smallLeading,
    opacity: local.quiet,
  },
  button: {
    flex: "none",
    minHeight: local.minHeight,
    marginTop: local.buttonTop,
    marginRight: 0,
    marginBottom: 0,
    marginLeft: 0,
    borderWidth: 0,
    borderStyle: "none",
    borderColor: "currentColor",
    borderRadius: 0,
    backgroundColor: "transparent",
    backgroundImage: "none",
    color: "inherit",
    fontFamily: "inherit",
    fontSize: "inherit",
    fontWeight: "inherit",
    fontStyle: "inherit",
    lineHeight: "inherit",
    cursor: "pointer",
    touchAction: "manipulation",
    outlineWidth: { default: null, ":focus-visible": local.ring },
    outlineStyle: { default: null, ":focus-visible": "solid" },
    outlineColor: { default: null, ":focus-visible": "var(--background, #fff)" },
    outlineOffset: { default: null, ":focus-visible": local.ringGap },
  },
  action: {
    marginLeft: local.actionGap,
    paddingBlock: 0,
    paddingInline: local.actionGap,
    fontSize: local.actionSize,
    fontWeight: 500,
    textDecorationLine: "underline",
    textUnderlineOffset: local.underlineGap,
  },
  close: {
    display: "grid",
    placeItems: "center",
    width: local.close,
    padding: 0,
    opacity: { default: local.quiet, ":hover": 1 },
  },
  closeIcon: { width: local.closeIcon, height: local.closeIcon },
  timer: {
    position: "absolute",
    left: local.timerEdge,
    right: local.timerEdge,
    bottom: local.timerFoot,
    display: "flex",
    justifyContent: "space-between",
    pointerEvents: "none",
  },
  /** The frame loop writes --wlkr-toaster-on, the number of cells still lit, onto each toast's item. */
  cell: {
    width: local.cell,
    height: local.cell,
    backgroundColor: "currentColor",
    opacity: `clamp(.2, calc(var(--wlkr-toaster-on, ${CELLS}) - var(--wlkr-toaster-i)), 1)`,
  },
  cellAt: (index: string) => ({ "--wlkr-toaster-i": index }),
})

const leaveStyle = { drop: styles.exitDrop, left: styles.exitLeft, right: styles.exitRight } as const
const xStyle = { right: styles.right, left: styles.left, center: styles.center } as const


const cells = Array.from({ length: CELLS }, (_, index) => <span key={index} {...stylex.props(styles.cell, styles.cellAt(String(index)))} />)

/** Renders the toast stack. Mount one, anywhere; call `toast()` from anywhere. */
export function Toaster({ position = "bottom-right", max = 3, label = "Notifications", className, xstyle, ...props }: ToasterProps) {
  const all = React.useSyncExternalStore(subscribe, () => toasts, () => EMPTY)
  const limit = Math.round(Number.isFinite(Number(max)) ? Math.min(6, Math.max(1, Number(max))) : 3)
  const [y, x] = (POSITIONS.includes(position) ? position : "bottom-right").split("-")
  const section = React.useRef<HTMLElement>(null)
  const list = React.useRef<HTMLOListElement>(null)
  const pointer = React.useRef({ type: "mouse", down: false })
  const returnTo = React.useRef<HTMLElement | null>(null)
  const tops = React.useRef(new Map<string, number>())
  const drag = React.useRef<{ id: string; pointer: number; x: number; y: number; dx: number; time: number; speed: number; active: boolean } | null>(null)
  const limitRef = React.useRef(limit)
  React.useEffect(() => { limitRef.current = limit })

  const active = all.filter(item => !item.leaving)
  const hidden = new Set(active.slice(0, Math.max(0, active.length - limit)).map(item => item.id))
  const shown = all.filter(item => !hidden.has(item.id))

  React.useEffect(() => {
    let raf = 0
    let last = 0
    const tick = (now: number) => {
      const elapsed = Math.min(100, now - last)
      last = now
      const root = section.current
      const listElement = list.current
      const paused = document.hidden || pointer.current.down || (pointer.current.type !== "touch" && !!listElement?.matches(":hover")) || !!root?.contains(document.activeElement)
      const live = toasts.filter(item => !item.leaving)
      live.slice(0, Math.max(0, live.length - limitRef.current)).forEach(item => close(item.id))
      for (const item of live.slice(-limitRef.current)) {
        if (item.duration === Infinity) continue
        const left = (remaining.get(item.id) ?? item.duration) - (paused ? 0 : elapsed)
        if (left <= 0) { close(item.id); continue }
        remaining.set(item.id, left)
        const on = String(Math.ceil((left / item.duration) * CELLS))
        const element = listElement?.querySelector<HTMLElement>(`[data-toast-id="${CSS.escape(item.id)}"]`)
        if (element && element.style.getPropertyValue("--wlkr-toaster-on") !== on) element.style.setProperty("--wlkr-toaster-on", on)
      }
      raf = toasts.some(item => !item.leaving && item.duration !== Infinity) ? requestAnimationFrame(tick) : 0
    }
    const wake = () => { if (!raf && toasts.some(item => !item.leaving)) { last = performance.now(); raf = requestAnimationFrame(tick) } }
    const unsubscribe = subscribe(wake)
    wake()
    return () => { unsubscribe(); cancelAnimationFrame(raf) }
  }, [])

  React.useLayoutEffect(() => {
    const listElement = list.current
    if (!listElement) return
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    const next = new Map<string, number>()
    for (const element of Array.from(listElement.children) as HTMLElement[]) {
      const id = element.dataset.toastId ?? ""
      const before = tops.current.get(id)
      next.set(id, element.offsetTop)
      if (!still && before !== undefined && before !== element.offsetTop) element.animate([{ translate: `0 ${before - element.offsetTop}px` }, { translate: "0 0" }], { duration: 260, easing: "cubic-bezier(.2,.7,.2,1)" })
    }
    tops.current = next
  })

  function onKeyDown(event: React.KeyboardEvent<HTMLElement>) {
    props.onKeyDown?.(event)
    const item = (event.target as HTMLElement).closest<HTMLElement>("[data-toast-id]")
    if (event.key !== "Escape" || !item || !list.current) return
    event.preventDefault()
    const items = Array.from(list.current.querySelectorAll<HTMLElement>("[data-toast-id]:not([inert])"))
    const index = items.indexOf(item)
    const next = (items[index + 1] ?? items[index - 1])?.querySelector("button")
    close(item.dataset.toastId ?? "")
    if (next) next.focus()
    else if (returnTo.current?.isConnected) returnTo.current.focus()
    else (document.activeElement as HTMLElement | null)?.blur()
  }

  function endDrag(event: React.PointerEvent<HTMLDivElement>) {
    const state = drag.current
    if (!state || state.pointer !== event.pointerId) return
    drag.current = null
    const element = event.currentTarget
    if (!state.active) return
    delete element.dataset.dragging
    const far = Math.abs(state.dx) > element.offsetWidth * 0.4
    const flick = Math.abs(state.dx) > 24 && Math.abs(state.speed) > 0.6 && Math.sign(state.speed) === Math.sign(state.dx)
    if (event.type === "pointerup" && (far || flick)) close(state.id, state.dx < 0 ? "left" : "right")
    else element.style.setProperty("--wlkr-toaster-dx", "0px")
  }

  const sx = stylex.props(styles.root, y === "top" ? styles.top : styles.bottom, xStyle[x as keyof typeof xStyle], xstyle)
  return (
    <section
      {...props}
      ref={section}
      aria-label={label}
      data-x={x}
      data-y={y}
      {...sx}
      className={className ? `${sx.className ?? ""} ${className}` : sx.className}
      onKeyDown={onKeyDown}
      onFocus={event => { props.onFocus?.(event); if (!event.currentTarget.contains(event.relatedTarget)) returnTo.current = event.relatedTarget as HTMLElement | null }}
    >
      <ol
        ref={list}
        {...stylex.props(styles.list, y === "top" && styles.listTop)}
        onPointerMove={event => { pointer.current.type = event.pointerType }}
        onPointerDown={event => { pointer.current = { type: event.pointerType, down: event.pointerType === "touch" } }}
        onPointerUp={() => { pointer.current.down = false }}
        onPointerCancel={() => { pointer.current.down = false }}
      >
        {shown.map(item => (
          <li key={item.id} data-toast-id={item.id} {...stylex.props(styles.item, !!item.leaving && styles.itemLeaving)} inert={!!item.leaving} aria-hidden={item.leaving ? true : undefined}>
            <div
              role={item.tone === "error" ? "alert" : "status"}
              aria-atomic="true"
              {...stylex.props(styles.toast, item.leaving && [styles.leaving, leaveStyle[item.leaving]])}
              onPointerDown={event => {
                if (event.button !== 0 || (event.target as HTMLElement).closest("button")) return
                drag.current = { id: item.id, pointer: event.pointerId, x: event.clientX, y: event.clientY, dx: 0, time: event.timeStamp, speed: 0, active: false }
              }}
              onPointerMove={event => {
                const state = drag.current
                if (!state || state.pointer !== event.pointerId) return
                const dx = event.clientX - state.x
                const dy = event.clientY - state.y
                if (!state.active) {
                  if (Math.abs(dy) > 8 && Math.abs(dy) > Math.abs(dx)) { drag.current = null; return }
                  if (Math.abs(dx) < 6) return
                  state.active = true
                  event.currentTarget.dataset.dragging = ""
                  window.getSelection()?.removeAllRanges()
                  try { event.currentTarget.setPointerCapture(event.pointerId) } catch {}
                }
                state.speed = (dx - state.dx) / Math.max(1, event.timeStamp - state.time)
                state.dx = dx
                state.time = event.timeStamp
                event.currentTarget.style.setProperty("--wlkr-toaster-dx", `${dx}px`)
              }}
              onPointerUp={endDrag}
              onPointerCancel={endDrag}
            >
              {item.tone !== "default" && <span {...stylex.props(styles.tone, item.tone === "success" ? styles.success : styles.error)} aria-hidden="true" />}
              <div {...stylex.props(styles.body)}>
                {item.message}
                {item.description && <span {...stylex.props(styles.description)}>{item.description}</span>}
              </div>
              {item.action && <button type="button" {...stylex.props(styles.button, styles.action)} onClick={() => { item.action?.onClick(); close(item.id) }}>{item.action.label}</button>}
              <button type="button" {...stylex.props(styles.button, styles.close)} aria-label="Dismiss" onClick={() => close(item.id)}><X {...stylex.props(styles.closeIcon)} aria-hidden="true" /></button>
              {item.duration !== Infinity && <span {...stylex.props(styles.timer)} aria-hidden="true">{cells}</span>}
            </div>
          </li>
        ))}
      </ol>
    </section>
  )
}
