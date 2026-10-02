/** Copy dictionaries for the MCP settings section. */

/** Simplified Chinese dictionary and key source of truth. */
export const zh = {
  nav: 'MCP 服务',
  title: 'MCP 服务',
  intro: '这里列出当前配置的 MCP 服务，可查看连接状态与可用工具，并启用或停用单个服务。',
  loading: '正在读取 MCP 服务…',
  error: '暂时无法读取 MCP 服务。',
  retry: '重试',
  empty: '当前没有配置 MCP 服务。',
  toolCount: '{count} 个工具',
  noTools: '暂无可用工具',
  transport: '连接方式',
  target: '连接目标',
  enableServer: '启用 {name}',
  disableServer: '停用 {name}',
  writeFailed: '未能保存“{name}”的启用状态：{error}',
  statusConnected: '已连接',
  statusDisabled: '已停用',
  statusStarting: '启动中',
  statusFailed: '启动失败',
  transportStdio: 'stdio',
  transportStreamableHttp: 'Streamable HTTP',
  transportUnknown: '未知',
  readOnlyManagementRequired: '此 Host 未启用插件管理，无法在此更改启用状态。',
  readOnlyUnaddressable: '此服务来自不可寻址的来源，无法在此更改启用状态。',
} satisfies Record<string, string>

/** MCP settings locale key union. */
export type McpSettingsLocaleKey = keyof typeof zh

/** English dictionary checked against the Chinese key set. */
export const en = {
  nav: 'MCP',
  title: 'MCP servers',
  intro: 'Every configured MCP server, with its connection status and available tools. Enable or disable one server here.',
  loading: 'Reading MCP servers…',
  error: 'MCP servers are temporarily unavailable.',
  retry: 'Retry',
  empty: 'No MCP server is configured.',
  toolCount: '{count} tools',
  noTools: 'No tool is available.',
  transport: 'Transport',
  target: 'Target',
  enableServer: 'Enable {name}',
  disableServer: 'Disable {name}',
  writeFailed: 'Could not save the enablement of “{name}”: {error}',
  statusConnected: 'Connected',
  statusDisabled: 'Disabled',
  statusStarting: 'Starting',
  statusFailed: 'Failed to start',
  transportStdio: 'stdio',
  transportStreamableHttp: 'Streamable HTTP',
  transportUnknown: 'Unknown',
  readOnlyManagementRequired: 'This Host does not expose plugin management, so enablement cannot change here.',
  readOnlyUnaddressable: 'This server comes from a source that cannot be addressed, so enablement cannot change here.',
} satisfies Record<McpSettingsLocaleKey, string>
