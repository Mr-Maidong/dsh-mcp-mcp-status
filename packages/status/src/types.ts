/** Records one configured MCP server, its Loader entry, and its registered tools. */

import type { PluginEntryId } from '@deepseek-ai/dsh-host-plugin-inventory/types'
import type { ReadOnlyReason } from '@deepseek-ai/dsh-plugin-manager/types'

/**
 * Lifecycle of one configured MCP server as the Settings page reports it,
 * derived from the server's Loader entry plus the tool registry. `disabled`
 * and `failed` come from the entry: it is switched off, directly or through an
 * ancestor group, or its root fiber failed. Otherwise the entry's registered
 * `mcp__<serverName>__<rawName>` tools decide: `connected` once at least one
 * is registered, and `starting` while none is.
 *
 * Neither public surface distinguishes a connection that is negotiating or
 * retrying from one that has not started, and a connected server that registers
 * no tool is equally invisible: all three report `starting`.
 */
export type McpServerStatus = 'connected' | 'starting' | 'disabled' | 'failed'

/** Transport one configured MCP server connects over. */
export type McpTransport = 'stdio' | 'streamable-http'

/** One configured MCP server in the Settings inventory. */
export interface McpServerInfo {
  /** Loader entry identity this server's plugin instance runs under. */
  readonly entryId: PluginEntryId
  /** Namespace this server's model-facing tool names are built from. */
  readonly serverName: string
  /** `unknown` when the stored entry options declare no readable transport. */
  readonly transport: McpTransport | 'unknown'
  /** Connection target the configured transport names; absent when it declares none. */
  readonly target?: string
  /** Effective Loader enablement, including disabled ancestor groups. */
  readonly enabled: boolean
  /** Status derived from the Loader entry plus this server's registered tools. */
  readonly status: McpServerStatus
  /** Model-facing tool names currently registered under this server's namespace; empty until it registers one. */
  readonly tools: readonly string[]
  /** Why this Host cannot persist an enablement change; absent when it can. */
  readonly readOnlyReason?: ReadOnlyReason
}

/** Point-in-time MCP inventory returned by the mcpInventory Remote. */
export interface McpInventorySnapshot {
  /** Whether this Host exposes persistent current-profile management. */
  readonly managementAvailable: boolean
  readonly servers: readonly McpServerInfo[]
}
