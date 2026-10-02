# dsh-mcp-mcp-status

一个可安装的 DeepSeek Harness 插件，为 Web 设置对话框增加 **MCP** 分区，列出当前 profile 配置的每个 MCP 服务器及其实时连接状态、传输方式、连接目标、工具数量和启用开关。

本包是 `deepseek-harness` 单仓库中 `@deepseek-ai/dsh-host-mcp-inventory` 与 `@deepseek-ai/dsh-client-ui-settings-mcp` 两个包的移植，并合并为一个双面包：包根是 Host 侧（`mcpInventory` 服务），`./client` 导出是浏览器侧（设置分区）。

## 功能

设置分区为每个已配置的 MCP 服务器渲染一行：条目 config 中的服务器名（缺失时回退到 Loader 条目 id）、状态标签、传输方式、连接目标、已注册工具数量，以及一个开关。

状态是运行中的服务器实例发布的实时连接状态——`connected`、`connecting`、`reconnecting`、`unavailable`、`stopped`、`starting` 或 `failed`——被 profile 关闭的行显示为 `disabled`；它仍会被列出，因为已配置集合来自 Loader，而不是来自连接。

开关通过 profile 管理器持久化某个服务器的启用状态，并返回重新读取后的清单；当 Host 未组合 profile 管理器时，`managementAvailable` 为 false，分区会把开关渲染为不可用，而不是假装写入会成功。

这里没有任何内容对模型可见：Host 服务读取 Loader 配置与实时连接事实，分区读取该服务。不涉及提示词、工具 schema 与会话日志条目。

## 从 git 检出安装

把 `<user>` 替换为你自己的 GitHub 所有者；仓库必须命名为 `dsh-mcp-mcp-status`，这样安装后的包名才会与 profile 的依赖键一致（若仓库改名，pnpm 会推导出不同的键，此时需要形如 `dsh-mcp-mcp-status@github:<user>/other-name` 的别名）。

```sh
dsh plugin --profile demo add github:<user>/dsh-mcp-mcp-status
```

第一次执行会失败：pnpm ≥ 10 拒绝运行构建 git 检出的 `prepare` 脚本，`dsh` 会打印被阻止的确切键以及需要编辑的文件。

把该键加入 profile 的 `pnpm-workspace.yaml`——默认位于 `~/.dsh/profiles/demo/pnpm-workspace.yaml`——然后再次执行同一条命令：

```yaml
allowBuilds:
  dsh-mcp-mcp-status: true
```

pnpm ≥ 10 从 `pnpm-workspace.yaml` 而不是 `.npmrc` 读取设置，且键必须与被阻止的包完全一致；其他 pnpm 版本打印的带版本键同样有效。预构建的 tarball 或按路径安装的本地检出不需要该许可，因为两者都不会运行 `prepare` 脚本。

profile 还必须把该包列为 bundle，补丁层才会被应用。`dsh plugin add` 负责写入依赖；profile `package.json` 中 `dsh.profile.bundles` 是有序的分层列表，本包必须排在被它替换的那些行所属 bundle 之后：

```json
{
  "dsh": {
    "profile": {
      "bundles": ["@deepseek-ai/dsh-base", "@deepseek-ai/dsh-web-app", "dsh-mcp-mcp-status"]
    }
  }
}
```

修改 bundle 列表后需要重启服务器；客户端 bundle 由 `lib/` 提供，仅刷新浏览器不会加载重新构建过的插件。

## 替换内置的 MCP 行

`web` profile 的 `@deepseek-ai/dsh-web-app` bundle 已经插入了本包所移植的两行：`mcp-inventory`（`@deepseek-ai/dsh-host-mcp-inventory`）与 `ui-settings-mcp`（`@deepseek-ai/dsh-client-ui-settings-mcp`）。两者会注册同一个 `mcpInventory` 服务，并把同一个设置分区再渲染一次，因此本 bundle 的补丁按 id 关闭了这两行。

关闭这些行并不会移除内置清单在浏览器中的 Remote：已发布的 Web 应用其客户端装配（`@deepseek-ai/dsh-api-remotes`）会自行无条件挂载 `@deepseek-ai/dsh-host-mcp-inventory/remote`，而 Gateway 拒绝针对同一命名空间的第二份贡献。浏览器侧因此在挂载前先读取该命名空间——非严格模式 `ctx.get('remote.mcpInventory')`——只有当没有任何提供者时才挂载自己生成的贡献。描述符按方法名寻址该命名空间，因此已挂载的那份贡献同样会分发到本包的 Host 服务，而本插件只撤销自己添加的部分。一旦某个 DSH 版本不再附带 `@deepseek-ai/dsh-host-mcp-inventory`，就没有任何提供者，本插件便挂载自己的贡献。

这正是上面的 bundle 列表以 `dsh-mcp-mcp-status` 结尾的原因：这些关闭补丁只能匹配到更早分层插入的行。若某个 profile 从未插入过它们，这两条补丁匹配不到任何行并会带警告跳过，这没有副作用。把本包从 `dsh.profile.bundles` 中移除会同时移除这些关闭补丁，内置的两行随之恢复。

## `mcpInventory` 服务

Host 侧是注册在 `mcpInventory` 键下的 Cordis 服务（可通过 `ctx.mcpInventory` 读取），并以 Remote 命名空间 `remote.mcpInventory` 投射到浏览器。

| Remote 方法 | 签名 | 行为 |
| --- | --- | --- |
| `list` | `() => Promise<McpInventorySnapshot>` | 按 Loader 顺序返回所有以 `@deepseek-ai/dsh-mcp-client` 命名的 Loader 条目，并在存在发布时附带其实时连接状态。 |
| `setEnabled` | `(entryId: PluginEntryId, enabled: boolean) => Promise<McpInventorySnapshot>` | 通过 profile 管理器持久化某个条目的启用状态，并返回重新读取后的清单。当未组合 profile 管理器、管理器判定目标为只读，或取值已经是所请求的状态时，该方法拒绝。 |

`McpServerInfo` 携带 `entryId`、`serverName`、`transport`（`stdio`、`streamable-http` 或 `unknown`）、可选的 `target`、`enabled`、`status`、`tools`、可选的 `error` 与可选的 `readOnlyReason`。`McpInventorySnapshot` 另有 `managementAvailable`。

运行中的服务器实例通过 `register(entryId, facts)` 发布自身事实，该方法返回撤回该次发布的 disposer；发布者是 `@deepseek-ai/dsh-mcp-client`。本清单是该接缝的消费方，而不是它的所有者。

## 本包的构建方式

`prepare` 执行与 `build` 相同的四步，顺序如下：`tsc -b tsconfig.host.json` 把 Host 的声明与 JavaScript 输出到 `packages/status/lib/types`，`tsdown --config tsdown.config.ts` 把 Host 半打包为 `packages/status/lib/index.js` 并让 Typert 生成器在其旁输出各面工件，`tsc -b tsconfig.client.json` 输出浏览器半，`tsdown --config tsdown.client.config.ts` 把它打包为闭包工厂工件 `packages/status/lib/client.js`。

Typert 生成器真实的输入契约正是仓库根目录文件布局的原因。它的 tsdown 插件从构建输出目录逐级向上查找 `tsconfig.host.json` 来解析工作区锚点，因此该文件必须由根目录持有，而 `packages/status` 内不得存在同名文件——包目录里的同名文件会移动锚点并静默停止工件生成。锚点确定后它读取聚合配置的 project references，并且只接受物理位于 `<anchor>/packages` 之下的包，这就是构建项目放在 `packages/status` 而不是根清单旁的原因。每个被接受的注册都必须声明 `./typert` 导出，生成的工件写入该包自己的 `lib/`。

浏览器工件调用 `window.__ModuleLoader__.load({ id: 'dsh-mcp-mcp-status', factory })`，并通过 loader 交给工厂的 `require` 解析外部依赖。该 id 等于包名，也正好是客户端模块注册表用于该行的键；只有 shell 的静态模块表保持外部——`zod` 与生成的 Remote 贡献会被内联，因为模块表无法应答的 `require` 会在工厂实体化时抛出。

`tsdown.client.ts` 是单仓库内部 `packages/client/tsdown.client.ts` 的独立替代。它保留工件规则——闭包工厂包装、基线外部依赖、由 lightningcss 编译并注入每个样式表一个带标记 `style` 的 CSS Modules，以及回链到 `.tsx` 源码的 source map——并去掉了单仓库的仓库级门禁：bundle 输入隔离检查、客户端 bundle 纯净度白名单（其中列出了其他单仓库包）、异步分块 `require.async` 改写（本包没有动态分块），以及 `?inline`/全局样式表加载器（本包只发布一个 `.module.css`）。

## 兼容性

Host 半以类型方式导入 `@deepseek-ai/dsh-mcp-client` 的 `McpServerFacts` 发布接缝。该导出存在于本包移植来源的 harness 检出中，但**不**存在于已发布的 `0.2.0-rc.2`（`next`）版本：其发布文件只有 `lib/index.js` 和 `lib/types` 声明——没有 `types.d.ts`、没有 `./types` 子路径，也没有 `McpServerFacts` 或 `McpInventoryRegistry`。

后果是具体的：`pnpm install` 之后，`prepare` 会因缺失 `McpServerFacts` 成员而报 TypeScript 错误，因此真实的 `github:` 安装在 `0.2.0-rc.2` 上无法构建完成。不要通过在本地打桩、复制或重新声明该接口来绕过：运行中的 `@deepseek-ai/dsh-mcp-client` 必须调用同一个已发布的名称，否则清单永远收不到实时状态，每个服务器都会渲染为 `starting`。请在携带该接缝的版本发布后再安装本包，并同时提升 `@deepseek-ai/dsh-*` 的范围。

所有 `@deepseek-ai/dsh-*` 依赖与 peer 均为 `^0.2.0-rc.2`；`@deepseek-ai/cordis` 为 `~4.0.4`，`@deepseek-ai/cordis-plugin-loader` 为 `~1.0.5`，两者位于各自的版本线而非 DSH 版本线。

## 已知限制

移植过来的单元测试没有包含在内。它们针对 `@deepseek-ai/dsh-client-test-runtime` 编写，而该包未发布，浏览器套件因此无法解析其运行时；`vitest` 与 `@testing-library/react` 也会给一个只负责构建期 `prepare` 的包引入仅测试用的依赖树。

`tsdown.client.ts` 中的浏览器基线是 shell 静态模块表（`PLATFORM_MODULES` 与空的 `PRELOADED_CLIENT_EXTERNALS`）的副本。若在本文件写就之后 shell 模块表新增了一行，本包不会请求它，因而会在此内联而不是共享；这只会重复一份模块标识，不会导致加载失败，把该说明符加入副本即可修复。

移植环境中无法针对真实 profile 运行：上述接缝阻断了构建，因此该行、补丁分层、命名空间复用与设置渲染都是依据其移植来源记录的，而不是在运行中的 `dsh web` 里观察到的。`cordis.patch.yml` 中的两条按 id 关闭遵循 harness 记录的组合规则——被禁用的行既会被 Loader 跳过，也会被客户端模块扫描跳过——但这一配对同样未在运行时验证。

`README.i18n.yaml` 有意缺失。译文 README 旁边的双语配对记录由 harness 仓库自身的 `verify-translation-pairing --write` 步骤生成，本独立仓库中不存在该步骤；手写其逐标题摘要会记录下没有任何东西校验过的数值。

## 许可证

MIT。
