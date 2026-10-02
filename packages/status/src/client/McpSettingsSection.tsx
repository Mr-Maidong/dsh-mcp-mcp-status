/** MCP settings section: configured servers, live status, and enablement. */

import { useEffect, useState, type ReactNode } from 'react'
import type { McpInventorySnapshot, McpServerInfo, McpServerStatus } from 'dsh-mcp-mcp-status/types'
import { Button, Switch, Tag } from '@deepseek-ai/dsh-client-ui-primitives'
import type { TagTone } from '@deepseek-ai/dsh-client-ui-primitives'
import type { InjectFace, PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots'
import type { McpSettingsLocaleKey } from './locales.ts'
import css from './McpSettingsSection.module.css'

type McpServer = McpInventorySnapshot['servers'][number]

/** Registration-side Remote face used by the section. */
export interface McpSettingsSectionInjected {
  /** Read the Host's current MCP inventory. */
  list: () => Promise<McpInventorySnapshot>
  /**
   * Persist one server's enablement.
   * @param entryId - Loader entry identity of the server to change.
   * @param enabled - the enablement to persist.
   * @returns the inventory the Host reports after the write.
   */
  setEnabled: (entryId: McpServerInfo['entryId'], enabled: boolean) => Promise<McpInventorySnapshot>
}

/** Full component props assembled by the Settings slot renderer. */
export type McpSettingsSectionProps =
  PropsRuntime<'settings.section'>
  & PropsLocale<'settings.mcp'>
  & InjectFace<McpSettingsSectionInjected>

type Translate = McpSettingsSectionProps['t']

type ViewState =
  | { readonly status: 'loading' }
  | { readonly status: 'error' }
  | { readonly status: 'ready'; readonly snapshot: McpInventorySnapshot }

/** One rejected write, kept beside the last inventory so the list stays readable. */
interface WriteFailure {
  readonly name: string
  readonly error: string
}

const STATUS_KEYS = {
  connected: 'statusConnected',
  connecting: 'statusConnecting',
  reconnecting: 'statusReconnecting',
  unavailable: 'statusUnavailable',
  stopped: 'statusStopped',
  disabled: 'statusDisabled',
  starting: 'statusStarting',
  failed: 'statusFailed',
} satisfies Record<McpServerStatus, McpSettingsLocaleKey>

const STATUS_TONES = {
  connected: 'success',
  connecting: 'info',
  reconnecting: 'warning',
  unavailable: 'warning',
  stopped: 'quiet',
  disabled: 'outline',
  starting: 'info',
  failed: 'danger',
} satisfies Record<McpServerStatus, TagTone>

const TRANSPORT_KEYS = {
  stdio: 'transportStdio',
  'streamable-http': 'transportStreamableHttp',
  unknown: 'transportUnknown',
} satisfies Record<McpServerInfo['transport'], McpSettingsLocaleKey>

const READ_ONLY_KEYS = {
  'management-required': 'readOnlyManagementRequired',
  unaddressable: 'readOnlyUnaddressable',
} satisfies Record<NonNullable<McpServerInfo['readOnlyReason']>, McpSettingsLocaleKey>

/** One configured server: identity, live status, available tools, and its toggle. */
function McpServerRow({ server, t, busy, onToggle }: {
  readonly server: McpServer
  readonly t: Translate
  readonly busy: boolean
  readonly onToggle: (server: McpServer, next: boolean) => void
}): ReactNode {
  const readOnly = server.readOnlyReason
  return (
    <li className={css.row}>
      <div className={css.head}>
        <span className={css.name}>{server.serverName}</span>
        <Tag tone={STATUS_TONES[server.status]}>{t(STATUS_KEYS[server.status])}</Tag>
        <span className={css.spacer} />
        <Switch
          checked={server.enabled}
          disabled={busy || readOnly !== undefined}
          label={t(server.enabled ? 'disableServer' : 'enableServer', { name: server.serverName })}
          onChange={(next) => { onToggle(server, next) }}
        />
      </div>
      <dl className={css.facts}>
        <div className={css.fact}>
          <dt>{t('transport')}</dt>
          <dd>{t(TRANSPORT_KEYS[server.transport])}</dd>
        </div>
        {server.target === undefined ? null : (
          <div className={css.fact}>
            <dt>{t('target')}</dt>
            <dd><code className={css.code}>{server.target}</code></dd>
          </div>
        )}
      </dl>
      <details className={css.tools}>
        <summary className={css.toolsSummary}>{t('toolCount', { count: String(server.tools.length) })}</summary>
        {server.tools.length === 0
          ? <p className={css.notice}>{t('noTools')}</p>
          : (
            <ul className={css.toolList}>
              {server.tools.map(name => <li key={name}><code className={css.code}>{name}</code></li>)}
            </ul>
          )}
      </details>
      {server.error === undefined ? null : <p className={css.failure} role="alert">{server.error}</p>}
      {readOnly === undefined ? null : <p className={css.notice}>{t(READ_ONLY_KEYS[readOnly])}</p>}
    </li>
  )
}

/** Render the MCP server inventory: one row per configured server, each with its own toggle. */
export function McpSettingsSection({ list, setEnabled, t }: McpSettingsSectionProps): ReactNode {
  const [request, setRequest] = useState(0)
  const [view, setView] = useState<ViewState>({ status: 'loading' })
  const [pending, setPending] = useState<ReadonlySet<string>>(() => new Set())
  const [writeFailure, setWriteFailure] = useState<WriteFailure>()

  useEffect(() => {
    let current = true
    void Promise.resolve().then(() => list()).then(
      (snapshot) => { if (current) setView({ status: 'ready', snapshot }) },
      () => { if (current) setView({ status: 'error' }) },
    )
    return () => { current = false }
  }, [list, request])

  const toggle = async (server: McpServer, next: boolean): Promise<void> => {
    setWriteFailure(undefined)
    setPending(previous => new Set(previous).add(server.entryId))
    try {
      setView({ status: 'ready', snapshot: await setEnabled(server.entryId, next) })
    } catch (error) {
      // The write already failed, so the row keeps the state the Host reported last.
      setWriteFailure({
        name: server.serverName,
        error: error instanceof Error ? error.message : String(error),
      })
    } finally {
      setPending((previous) => {
        const remaining = new Set(previous)
        remaining.delete(server.entryId)
        return remaining
      })
    }
  }

  return (
    <div className={css.section}>
      <h2 className={css.heading}>{t('title')}</h2>
      <p className={css.intro}>{t('intro')}</p>
      {view.status === 'loading' ? <p className={css.notice} role="status">{t('loading')}</p> : null}
      {view.status === 'error' ? (
        <div className={css.error} role="alert">
          <span>{t('error')}</span>
          <Button variant="outline" size="sm" onClick={() => {
            setView({ status: 'loading' })
            setRequest(count => count + 1)
          }}>{t('retry')}</Button>
        </div>
      ) : null}
      {view.status === 'ready' ? (
        <>
          {writeFailure === undefined ? null : (
            <p className={css.failure} role="alert">
              {t('writeFailed', { name: writeFailure.name, error: writeFailure.error })}
            </p>
          )}
          {view.snapshot.servers.length === 0 ? <p className={css.notice}>{t('empty')}</p> : (
            <ul className={css.list}>
              {view.snapshot.servers.map(server => (
                <McpServerRow
                  key={server.entryId}
                  server={server}
                  t={t}
                  busy={pending.has(server.entryId)}
                  onToggle={(target, next) => { void toggle(target, next) }}
                />
              ))}
            </ul>
          )}
        </>
      ) : null}
    </div>
  )
}
