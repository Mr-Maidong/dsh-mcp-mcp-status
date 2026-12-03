/**
 * MCP server inventory: the Remote projection of every configured MCP server,
 * as the browser Settings page renders it.
 *
 * The configured set comes from the Loader, where each server is an entry
 * naming `@deepseek-ai/dsh-mcp-client`; a disabled or not-yet-started server is
 * therefore still listed. Each entry's status and tool list are derived from
 * that entry plus the tool registry: a server registers its tools under the
 * model-facing `mcp__<serverName>__<rawName>` namespace, so the registered
 * names are the only public evidence that its connection succeeded.
 *
 * @module dsh-mcp-mcp-status
 */

import type { Context, FiberState } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/cordis-plugin-loader'
import { pluginEntryId } from '@deepseek-ai/dsh-host-plugin-inventory'
import type { PluginEntryId } from '@deepseek-ai/dsh-host-plugin-inventory/types'
// Type-only: the optional current-profile manager read through `ctx.get`.
import type {} from '@deepseek-ai/dsh-plugin-manager'
import type { ReadOnlyReason } from '@deepseek-ai/dsh-plugin-manager/types'
// Type-only: pulls the tool registry's Context merge (ctx.tools).
import type {} from '@deepseek-ai/dsh-tools'
import { Remote, TypertRemoteService } from '@deepseek-ai/dsh-typert-protocol'
// Typert-generated ./typert and ./remote artifacts import Zod at runtime.
import type {} from 'zod'
import type {
  McpInventorySnapshot,
  McpServerInfo,
  McpServerStatus,
  McpTransport,
} from './types.ts'

export type * from './types.ts'

declare module '@deepseek-ai/cordis' {
  interface Context {
    /** MCP server inventory the Settings page reads. */
    mcpInventory: McpInventoryGateway
  }
}

/** Module specifier every configured MCP server's Loader entry names. */
const MCP_CLIENT_MODULE = '@deepseek-ai/dsh-mcp-client'

/** Prefix every model-facing MCP tool name opens with, before its server namespace. */
const MCP_TOOL_PREFIX = 'mcp__'

/** Runtime mirror: FiberState is a cross-package const enum. */
const FIBER_FAILED = 3 as FiberState.FAILED

/** Identity one configured server's stored Loader entry options declare. */
interface ConfiguredServer {
  serverName?: string
  transport?: McpTransport
  target?: string
}

/** MCP server inventory Service: the configured Loader entries and their registered tools. */
export class McpInventoryGateway extends TypertRemoteService {
  static inject = ['loader', 'tools']

  /**
   * @param ctx - Context providing the Loader and tool registry services.
   */
  constructor(ctx: Context) {
    super(ctx, 'mcpInventory')
  }

  /**
   * Read the configured MCP servers and derive each one's status from its entry
   * and the tools registered under its namespace.
   * @returns every configured MCP server in Loader order.
   */
  @Remote('list')
  async list(): Promise<McpInventorySnapshot> {
    const readOnly = await this.readReadOnlyReasons()
    const registered = registeredToolNames(this.ctx.tools)
    const servers: McpServerInfo[] = []
    for (const entry of this.ctx.loader.entries()) {
      // A group holds other rows; it configures no server of its own.
      if (entry.options.group || entry.options.name !== MCP_CLIENT_MODULE) continue
      const configured = readConfiguredServer(entry.options.config)
      const serverName = configured.serverName ?? entry.id
      const tools = registered.filter(name => name.startsWith(`${MCP_TOOL_PREFIX}${serverName}__`))
      const readOnlyReason = readOnly?.get(entry.id)
      servers.push({
        entryId: pluginEntryId(entry.id),
        serverName,
        transport: configured.transport ?? 'unknown',
        ...(configured.target === undefined ? {} : { target: configured.target }),
        enabled: !entry.disabled,
        status: serverStatus(entry.disabled, entry.fiber?.state, tools),
        tools,
        ...(readOnlyReason === undefined ? {} : { readOnlyReason }),
      })
    }
    return { managementAvailable: this.ctx.get('pluginManager') !== undefined, servers }
  }

  /**
   * Persist one server's enablement in the current profile, then re-read.
   * @param entryId - Loader entry identity of the server to change.
   * @param enabled - Whether that server's entry should run.
   * @returns the inventory after the change.
   * @throws Error when no current-profile manager is composed, or the manager refused or failed the change.
   */
  @Remote('setEnabled')
  async setEnabled(entryId: PluginEntryId, enabled: boolean): Promise<McpInventorySnapshot> {
    const manager = this.ctx.get('pluginManager')
    if (manager === undefined) {
      throw new Error('mcp-inventory: this Host has no current-profile manager to persist enablement with')
    }
    const result = await manager.setPluginEnabled(entryId, enabled)
    if (result.error !== undefined) {
      throw new Error(result.error.diagnostic === undefined
        ? `mcp-inventory: the Host refused the change (${result.error.code})`
        : `mcp-inventory: the Host refused the change (${result.error.code}): ${result.error.diagnostic}`)
    }
    // `overridden` and `cancelled` leave the profile as it was, so reporting a
    // post-change snapshot would claim persistence that never happened.
    if (!result.changed) {
      throw new Error(`mcp-inventory: the Host left this server unchanged (${result.application})`)
    }
    return await this.list()
  }

  /**
   * Ask the current-profile manager which entries it can persist a change for.
   * Enablement is only addressable through the profile patch a manager owns, so
   * an entry composed by any other layer reports a read-only reason instead.
   * @returns read-only reasons by entry id, or undefined when no manager is composed.
   */
  private async readReadOnlyReasons(): Promise<Map<string, ReadOnlyReason> | undefined> {
    const manager = this.ctx.get('pluginManager')
    if (manager === undefined) return undefined
    const reasons = new Map<string, ReadOnlyReason>()
    for (const row of await manager.listPlugins()) {
      if ('readOnlyReason' in row) reasons.set(row.entryId, row.readOnlyReason)
    }
    return reasons
  }
}

export default McpInventoryGateway

/**
 * Model-facing tool names the running Host offers.
 *
 * The 0.2.3 tool registry replaced `schemas()` with `getAll()`; a server's
 * tools are only visible through whichever read the Host declares, so one
 * build serves both registry generations.
 * @param tools - the Host's tool registry (`ctx.tools`).
 * @returns the registered names, or none when the registry offers neither read.
 */
function registeredToolNames(tools: object): readonly string[] {
  const registry = tools as Partial<Record<'getAll' | 'schemas', (scope?: never) => readonly { name: string }[]>>
  const read = registry.getAll ?? registry.schemas
  return read === undefined ? [] : read.call(tools).map(tool => tool.name)
}

/**
 * Resolve the reported status of one configured server.
 * @param disabled - Whether the Loader entry is disabled, directly or through an ancestor group.
 * @param state - The entry's Fiber state, when it has one.
 * @param registered - Model-facing tool names currently registered under this server's namespace.
 * @returns the entry-level state, refined to `connected` once the server has registered a tool.
 */
function serverStatus(
  disabled: boolean | null | undefined,
  state: FiberState | undefined,
  registered: readonly string[],
): McpServerStatus {
  if (disabled === true) return 'disabled'
  if (state === FIBER_FAILED) return 'failed'
  return registered.length > 0 ? 'connected' : 'starting'
}

/**
 * Read the identity a stored entry config declares. Loader config is an untyped
 * composition boundary, so every field is checked before use; a server whose
 * config is unreadable still appears, described by its entry id.
 * @param config - The entry's stored `config` value.
 * @returns the fields that config declares in a readable form.
 */
function readConfiguredServer(config: unknown): ConfiguredServer {
  if (!isRecord(config)) return {}
  const serverName = typeof config.serverName === 'string' ? config.serverName : undefined
  const transport = config.transport === 'stdio' || config.transport === 'streamable-http'
    ? config.transport
    : undefined
  const target = transport === 'stdio'
    ? readStdioTarget(config)
    : transport === 'streamable-http' && typeof config.url === 'string' ? config.url : undefined
  return {
    ...(serverName === undefined ? {} : { serverName }),
    ...(transport === undefined ? {} : { transport }),
    ...(target === undefined ? {} : { target }),
  }
}

/**
 * Render a stdio config as the command line it launches.
 * @param config - A record carrying the stdio transport's `command` and `args`.
 * @returns the command line, or undefined when the config names no command.
 */
function readStdioTarget(config: Record<string, unknown>): string | undefined {
  if (typeof config.command !== 'string') return undefined
  const args = Array.isArray(config.args)
    ? config.args.filter((arg): arg is string => typeof arg === 'string')
    : []
  return [config.command, ...args].join(' ')
}

/**
 * @param value - Any composed config value.
 * @returns whether the value is an indexable object.
 */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
