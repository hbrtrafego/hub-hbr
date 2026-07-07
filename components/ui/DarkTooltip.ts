// ── Centralized dark-theme Recharts tooltip styles ────────────────────────────
// Import and spread these into every <Tooltip> in the app.
// Usage:  <Tooltip {...RECHARTS_TOOLTIP} />
// Or per-prop: <Tooltip contentStyle={TOOLTIP_CONTENT} labelStyle={TOOLTIP_LABEL} />

export const TOOLTIP_CONTENT: React.CSSProperties = {
  backgroundColor: '#252528',
  border: '1px solid rgba(255,255,255,0.07)',
  borderRadius: 10,
  color: '#e0e0de',
  fontSize: 12,
  boxShadow: '0 4px 20px rgba(0,0,0,0.55)',
  padding: '8px 12px',
}

export const TOOLTIP_LABEL: React.CSSProperties = {
  color: '#9098a8',
  marginBottom: 4,
  fontSize: 11,
}

export const TOOLTIP_ITEM: React.CSSProperties = {
  color: '#e0e0de',
}

export const TOOLTIP_CURSOR = {
  fill: 'rgba(255,255,255,0.04)',
  stroke: 'none',
}

/** Spread into <Tooltip {...RECHARTS_TOOLTIP} /> */
export const RECHARTS_TOOLTIP = {
  contentStyle: TOOLTIP_CONTENT,
  labelStyle:   TOOLTIP_LABEL,
  itemStyle:    TOOLTIP_ITEM,
  cursor:       TOOLTIP_CURSOR,
} as const
