/**
 * Settings nav glyph for the MCP section: one server node above the two tool
 * nodes it exposes. Drawn in the shell's outline style — 16×16,
 * `currentColor`, 1.3px stroke — so it sits beside the built-in nav glyphs.
 * @returns the nav glyph element.
 */
export function McpGlyph() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      strokeWidth="1.3"
      data-mcp-settings-nav=""
    >
      <rect x="5.5" y="2.5" width="5" height="5" rx="1.5" stroke="currentColor" />
      <circle cx="3.5" cy="12.25" r="1.75" stroke="currentColor" />
      <circle cx="12.5" cy="12.25" r="1.75" stroke="currentColor" />
      <path d="M6.75 7.5 3.9 10.6M9.25 7.5l2.85 3.1" stroke="currentColor" />
    </svg>
  )
}
