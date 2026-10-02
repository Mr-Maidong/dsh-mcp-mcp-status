/** Records one configured MCP server, its Loader entry, and its live connection. */

import type { PluginEntryId } from '@deepseek-ai/dsh-host-plugin-inventory/types'
import type { ReadOnlyReason } from '@deepseek-ai/dsh-plugin-manager/types'

/**
 * Lifecycle of one configured MCP server as the Settings page reports it. The
 * five connection values repeat what a live mcp-client instance reports through
 * `McpServerFacts['status']`; they are restated here because this payload is
 * read from the Client compiler face, which cannot reach that plugin package's
 * sources. The inventory's own suite asserts the repetition stays a superset.
 * `disabled`, `starting`, and `failed` describe the Loader entry, which is the
 * only source for a server whose instance does not exist or cannot start.
 */
export type McpServerStatus =
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'unavailable'
  | 'stopped'
  | 'disabled'
  | 'starting'
  | 'failed'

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
  readonly status: McpServerStatus
  /** Model-facing tool names currently registered for this server; empty while it has no live connection. */
  readonly tools: readonly string[]
  /** Most recent connection failure text; absent while no attempt has failed. */
  readonly error?: string
  /** Why this Host cannot persist an enablement change; absent when it can. */
  readonly readOnlyReason?: ReadOnlyReason
}

/** Point-in-time MCP inventory returned by the mcpInventory Remote. */
export interface McpInventorySnapshot {
  /** Whether this Host exposes persistent current-profile management. */
  readonly managementAvailable: boolean
  readonly servers: readonly McpServerInfo[]
}
