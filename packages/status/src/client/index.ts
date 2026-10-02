/**
 * MCP settings section, browser half: mounts the generated `mcpInventory`
 * Remote and contributes the Settings section that consumes it.
 *
 * The Host state arrives through the generated Remote, which is the projection
 * of this package's Host service. Nothing else in the profile mounts it, so
 * the plugin owns both phases of the mount and withdraws both on disposal.
 */
import type { Context as ClientContext } from '@deepseek-ai/cordis'
import mcpInventoryRemote from 'dsh-mcp-mcp-status/remote'
import { mountMcpInventorySection } from './mount.ts'

export { inject } from './mount.ts'
export type { McpSettingsLocaleKey } from './locales.ts'
export type { McpSettingsSectionInjected, McpSettingsSectionProps } from './McpSettingsSection.tsx'

/**
 * Mount the Remote face, then the Settings section, as one plugin lifecycle.
 * @param ctx - Client runtime owning the Remote, the dictionaries, and the slots.
 * @returns disposer joined over the Remote withdrawal and the UI teardown.
 */
export async function apply(ctx: ClientContext): Promise<() => Promise<void>> {
  return await mountMcpInventorySection(ctx, mcpInventoryRemote)
}
