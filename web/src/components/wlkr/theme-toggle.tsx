import * as stylex from "@stylexjs/stylex"
import { Moon, Sun } from "lucide-react"
import type { LayoutStyles } from "./layout"
import { useDisplayTheme } from "@/hooks/use-display-theme"
import { color, focus, space, text, weight } from "./tokens.stylex"

export type ThemeToggleProps = {
  showLabel?: boolean
  storageKey?: string
  /** Added to the button after its own classes, which win any conflict. */
  className?: string
  /** Where the toggle sits in its layout: margins, width, flex and grid placement. */
  xstyle?: LayoutStyles
}

/** Values only ThemeToggle has. Everything else comes from the tokens. */
const local = {
  /** A full touch target. */
  target: "44px",
  icon: "17px",
  /** 20px lines at the 14px size. */
  leading: "20px",
  ring: "5px",
  /** The page's own dark class picks the icon, so it is right before the hook reads the preference. */
  inDark: ":is(.dark *)",
}

const styles = stylex.create({
  button: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: space["2_5"],
    minWidth: local.target,
    minHeight: local.target,
    paddingBlock: 0,
    paddingInline: space[3],
    borderWidth: 0,
    borderStyle: "none",
    borderColor: "currentColor",
    borderRadius: 0,
    boxShadow: "none",
    backgroundColor: "transparent",
    color: "inherit",
    fontFamily: "inherit",
    fontSize: text.md,
    fontWeight: weight.medium,
    lineHeight: local.leading,
    whiteSpace: "nowrap",
    cursor: "pointer",
    outlineWidth: { default: null, ":focus-visible": focus.width },
    outlineStyle: { default: null, ":focus-visible": "solid" },
    outlineColor: { default: null, ":focus-visible": color.focusRing },
    outlineOffset: { default: null, ":focus-visible": local.ring },
  },
  icon: { width: local.icon, height: local.icon, flexShrink: 0, pointerEvents: "none" },
  // eslint-disable-next-line @stylexjs/valid-styles -- the rule cannot read a selector from local
  sun: { display: { default: "none", [local.inDark]: "block" } },
  // eslint-disable-next-line @stylexjs/valid-styles -- as above
  moon: { display: { default: "block", [local.inDark]: "none" } },
})

/** A quiet toggle button. Follows the system until an explicit light/dark selection is stored. */
export function ThemeToggle({ showLabel = false, className, storageKey = "wlkr-theme", xstyle }: ThemeToggleProps) {
  const { dark, setMode } = useDisplayTheme(storageKey)
  const pressed = dark ?? false
  const sx = stylex.props(styles.button, xstyle)
  return <button type="button" {...sx} className={className ? `${sx.className ?? ""} ${className}` : sx.className} aria-pressed={pressed} data-state={pressed ? "on" : "off"} onClick={() => setMode(pressed ? "light" : "dark")} aria-label={dark === null ? "Toggle color theme" : dark ? "Switch to light mode" : "Switch to dark mode"}>
    <Sun aria-hidden="true" {...stylex.props(styles.icon, styles.sun)} />
    <Moon aria-hidden="true" {...stylex.props(styles.icon, styles.moon)} />
    {showLabel && <span>{dark === null ? "Theme" : dark ? "Dark mode" : "Light mode"}</span>}
  </button>
}
