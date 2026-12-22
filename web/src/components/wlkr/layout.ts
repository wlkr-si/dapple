import type { StyleXStyles } from "@stylexjs/stylex"

type Length = string | number

/** The only styles an app may hand a WLKR component: where it sits, never how it looks. */
export type LayoutStyles = StyleXStyles<{
  margin?: Length; marginBlock?: Length; marginInline?: Length
  marginTop?: Length; marginRight?: Length; marginBottom?: Length; marginLeft?: Length
  marginBlockStart?: Length; marginBlockEnd?: Length; marginInlineStart?: Length; marginInlineEnd?: Length
  width?: Length; minWidth?: Length; maxWidth?: Length
  flex?: Length; flexGrow?: number; flexShrink?: number; flexBasis?: Length
  alignSelf?: string; justifySelf?: string; order?: number
  gridArea?: string; gridColumn?: string; gridRow?: string
}>
