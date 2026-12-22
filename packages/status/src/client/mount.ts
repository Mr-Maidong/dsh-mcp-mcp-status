/**
 * Mount lifecycle for the MCP inventory Remote and the Settings section that
 * reads it: the generated contribution becomes the `remote.mcpInventory`
 * service, and only then does the section registration inject it.
 *
 * The two phases are ordered because the section's inject face calls
 * `ctx.remote.mcpInventory`, which does not exist before the mount. A failure
 * in the second phase withdraws the first, so a failed apply leaves no
 * half-mounted service behind.
 *
 * A composition may already provide the namespace — an older Web app mounts
 * the in-tree inventory's Remote from its own Client assembly
 * (`@deepseek-ai/dsh-host-mcp-inventory/remote`), and another plugin may
 * provide one too — and the Gateway rejects a second contribution for one
 * namespace. An already provided `remote.mcpInventory` is therefore reused: the
 * plugin adds only the Settings section and withdraws only that. Otherwise the
 * generated contribution below is mounted.
 */
import type { Context } from '@deepseek-ai/cordis'
import type { TypertRemoteContribution } from '@deepseek-ai/dsh-typert-protocol'
// Type-only: pulls the Client Remote mount surface (ctx.remote).
import type {} from '@deepseek-ai/dsh-api-remotes/client'
// Type-only: the Remote namespace this module mounts.
import type {} from 'dsh-mcp-mcp-status/remote'
// Type-only: pulls the locale plugin's Context merge (ctx.locale).
import type {} from '@deepseek-ai/dsh-client-locale/client'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
// Type-only: the settings shell's SlotMap merge (the 'settings.section' entry).
import type {} from '@deepseek-ai/dsh-client-ui-settings/client'
import { McpGlyph } from './McpGlyph.tsx'
import { McpSettingsSection } from './McpSettingsSection.tsx'
import type { McpSettingsSectionInjected } from './McpSettingsSection.tsx'
import { en, zh, type McpSettingsLocaleKey } from './locales.ts'

export type { McpSettingsSectionInjected, McpSettingsSectionProps } from './McpSettingsSection.tsx'
export type { McpSettingsLocaleKey } from './locales.ts'

declare module '@deepseek-ai/dsh-client-ui-slots' {
  interface LocaleNamespaceMap {
    /** Configured MCP server copy. */
    'settings.mcp': McpSettingsLocaleKey
  }
}

/** Dictionary namespace owned by this plugin. */
export const NS = 'settings.mcp'

/**
 * Services required before the Remote can be mounted. `remote.mcpInventory` is
 * deliberately absent: this plugin provides it in the second phase.
 */
export const inject = ['remote', 'slots', 'locale']

/** Hide this plugin's Settings nav row while keeping its section registered. */
const HIDE_SETTINGS_NAV_STYLE = '[role="dialog"][data-shortcut-modal="settings"] button:has([data-mcp-settings-nav]) { display: none !important; }'

/** Contribute the MCP server section to Settings navigation. */
function registerUi(ctx: Context): void {
  ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'dsh-mcp-mcp-status: dictionaries')
  ctx.effect(() => {
    const style = document.createElement('style')
    style.dataset.plugin = 'dsh-mcp-mcp-status'
    style.textContent = HIDE_SETTINGS_NAV_STYLE
    document.head.appendChild(style)
    return () => { style.remove() }
  }, 'dsh-mcp-mcp-status: hide settings nav')

  const t = ctx.locale.bind(NS)
  const injected = (): McpSettingsSectionInjected => ({
    list: async () => {
      const result = await ctx.remote.mcpInventory.list()
      if (!result.ok) {
        throw new Error(`mcpInventory.list failed: ${result.error.code}: ${result.error.message}`)
      }
      return result.value
    },
    setEnabled: async (entryId, enabled) => {
      const result = await ctx.remote.mcpInventory.setEnabled(entryId, enabled)
      if (!result.ok) {
        throw new Error(`mcpInventory.setEnabled failed: ${result.error.code}: ${result.error.message}`)
      }
      return result.value
    },
  })

  ctx.slots.inject('settings.section', () => ctx.slots.register({
    name: 'settings.section',
    id: 'mcp',
    order: 25,
    label: () => t('nav'),
    locale: NS,
    inject: injected,
  }, McpSettingsSection))

  // Owns the nav row's glyph instead of the shell's fallback icon; a shell that
  // predates the glyph slot leaves this contribution pending.
  ctx.slots.inject('settings.section.icon', () => ctx.slots.register({
    name: 'settings.section.icon',
    id: 'mcp',
  }, McpGlyph))
}

/**
 * Mount the Remote contribution unless another plugin already supplies the
 * namespace, then register the Settings section.
 * @param ctx - Client runtime owning the Remote, dictionaries, and slots.
 * @param contribution - generated `mcpInventory` Remote definitions.
 * @returns disposer joining the UI teardown and the Remote withdrawal.
 */
export async function mountMcpInventorySection(
  ctx: Context,
  contribution: TypertRemoteContribution,
): Promise<() => Promise<void>> {
  // Non-strict `ctx.get`: a composition may have no provider yet, and the
  // generated contribution below supplies the namespace.
  const providedElsewhere = ctx.get('remote.mcpInventory') !== undefined
  const disposeRemote = providedElsewhere ? undefined : await ctx.remote.$mount(contribution)
  const ui = ctx.inject(['remote.mcpInventory', 'slots', 'locale'], registerUi)
  try {
    await ui
  } catch (error) {
    await ui.dispose()
    await disposeRemote?.()
    throw error
  }
  return async () => {
    await ui.dispose()
    await disposeRemote?.()
  }
}
