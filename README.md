# dsh-mcp-mcp-status

An installable DeepSeek Harness plugin that adds an **MCP** section to the Web Settings dialog, listing every MCP server the active profile configures with its live connection status, transport, target, tool count, and an enable/disable switch.

The package is a port of two packages from the `deepseek-harness` monorepo, `@deepseek-ai/dsh-host-mcp-inventory` and `@deepseek-ai/dsh-client-ui-settings-mcp`, merged into one dual-face package: the package root is the Host side (`mcpInventory` service) and the `./client` export is the browser side (the Settings section).

## What it does

The Settings section lists one row per configured MCP server: the server name from the entry's config (falling back to the Loader entry id), a status tag, the transport, the connection target, the number of registered tools, and a switch.

The status is the live connection the running server instance publishes — `connected`, `connecting`, `reconnecting`, `unavailable`, `stopped`, `starting`, or `failed` — and `disabled` for a row the profile has switched off, which is still listed because the configured set comes from the Loader, not from the connection.

The switch persists one server's enablement in the current profile through the profile manager and returns the re-read inventory; when the Host has no profile manager composed, `managementAvailable` is false and the section renders the switches inert rather than pretending the write would work.

Nothing here is model-visible: the Host service reads Loader configuration and live connection facts, and the section reads that service. No prompt, tool schema, or session log entry is involved.

## Install from a git checkout

Substitute your GitHub owner for `<user>`; the repository must be named `dsh-mcp-mcp-status` so the installed package name matches the profile's dependency key (rename the repository and pnpm derives a different key, which then needs an alias such as `dsh-mcp-mcp-status@github:<user>/other-name`).

```sh
dsh plugin --profile demo add github:<user>/dsh-mcp-mcp-status
```

The first run fails: pnpm ≥ 10 refuses to run the `prepare` script that builds the git checkout, and `dsh` prints the exact blocked key and the file to edit.

Add that key to the profile's `pnpm-workspace.yaml` — `~/.dsh/profiles/demo/pnpm-workspace.yaml` by default — then run the same command again:

```yaml
allowBuilds:
  dsh-mcp-mcp-status: true
```

`pnpm-workspace.yaml` is where pnpm ≥ 10 reads its settings, not `.npmrc`, and the key must match the blocked package exactly; a version-qualified key that a different pnpm release prints is equally valid. A prebuilt tarball or a local checkout installed by path needs no allowance, because neither runs the `prepare` script.

The profile must also list the package as a bundle, which is what applies its patch layer. `dsh plugin add` writes the dependency; `dsh.profile.bundles` in the profile's `package.json` is the ordered layer list, and this package has to come after the bundle that owns the rows it replaces:

```json
{
  "dsh": {
    "profile": {
      "bundles": ["@deepseek-ai/dsh-base", "@deepseek-ai/dsh-web-app", "dsh-mcp-mcp-status"]
    }
  }
}
```

Restart the server after a bundle-list edit; client bundles are served from `lib/`, so a browser refresh alone does not pick up a rebuilt plugin.

## Replacing the built-in MCP rows

The `web` profile's `@deepseek-ai/dsh-web-app` bundle already inserts the two rows this package ports, `mcp-inventory` (`@deepseek-ai/dsh-host-mcp-inventory`) and `ui-settings-mcp` (`@deepseek-ai/dsh-client-ui-settings-mcp`). Both would register the same `mcpInventory` service and render the same Settings section a second time, so this bundle's patch disables those two rows by id.

Disabling the rows does not remove the built-in inventory's Remote from the browser: the released Web app's Client assembly (`@deepseek-ai/dsh-api-remotes`) mounts `@deepseek-ai/dsh-host-mcp-inventory/remote` itself, unconditionally, and the Gateway rejects a second contribution for one namespace. The browser half therefore reads the namespace before mounting one — a non-strict `ctx.get('remote.mcpInventory')` — and mounts its own generated contribution only when nothing provides it. The descriptors address the namespace by method name, so an already mounted contribution dispatches to this package's Host service either way, and the plugin withdraws only what it added. Once a DSH release stops shipping `@deepseek-ai/dsh-host-mcp-inventory`, nothing provides the namespace and the plugin mounts its own contribution.

That is why the bundle list above ends with `dsh-mcp-mcp-status`: the disables can only match rows an earlier layer inserted. In a profile that never inserted them the two patches match no row and are skipped with a warning, which is harmless. Removing this package from `dsh.profile.bundles` removes the disables with it and restores the built-in pair.

## The `mcpInventory` service

The Host side is a Cordis service registered under the key `mcpInventory` (readable as `ctx.mcpInventory`) and projected to the browser as the Remote namespace `remote.mcpInventory`.

| Remote method | Signature | Behavior |
| --- | --- | --- |
| `list` | `() => Promise<McpInventorySnapshot>` | Every Loader entry naming `@deepseek-ai/dsh-mcp-client`, in Loader order, each with its live connection state when one is published. |
| `setEnabled` | `(entryId: PluginEntryId, enabled: boolean) => Promise<McpInventorySnapshot>` | Persists one entry's enablement through the profile manager and returns the re-read inventory. Rejects when no profile manager is composed, when the manager refuses the target as read-only, or when the value was already in the requested state. |

`McpServerInfo` carries `entryId`, `serverName`, `transport` (`stdio`, `streamable-http`, or `unknown`), an optional `target`, `enabled`, `status`, `tools`, an optional `error`, and an optional `readOnlyReason`. `McpInventorySnapshot` adds `managementAvailable`.

A running server instance publishes its own facts with `register(entryId, facts)`, which returns the disposer that withdraws that publication; `@deepseek-ai/dsh-mcp-client` is the publisher. This inventory is the consumer of that seam, not its owner.

## How this package is built

`prepare` runs the same four steps that `build` runs, in this order: `tsc -b tsconfig.host.json` emits the Host types and JavaScript into `packages/status/lib/types`, `tsdown --config tsdown.config.ts` bundles the Host half into `packages/status/lib/index.js` and lets the Typert generator emit the face artifacts beside it, `tsc -b tsconfig.client.json` emits the browser half, and `tsdown --config tsdown.client.config.ts` bundles it into the closure-factory artifact `packages/status/lib/client.js`.

The Typert generator's real input contract is the reason for the file layout at the repository root. Its tsdown plugin resolves the workspace anchor by walking up from the build's output directory until it finds a `tsconfig.host.json`, so the root must own that file and `packages/status` must not contain one — a file of that name inside the package directory would move the anchor and silently stop artifact generation. From the anchor it reads the aggregate's project references, and it accepts only packages physically under `<anchor>/packages`, which is why the build project lives at `packages/status` rather than beside the root manifest. Each accepted registration must declare a `./typert` export, and the emitted artifacts are written into that package's own `lib/`.

The browser artifact calls `window.__ModuleLoader__.load({ id: 'dsh-mcp-mcp-status', factory })` and resolves externals through the `require` the loader hands to the factory. The id equals the package name, which is exactly the key the client module registry uses for the row, and only the shell's static module table stays external — `zod` and the generated Remote contribution are inlined, because a `require` the module table cannot answer throws when the factory materializes.

`tsdown.client.ts` is a standalone replacement for the monorepo's repository-internal `packages/client/tsdown.client.ts`. It keeps the artifact rules — closure-factory wrapper, baseline externals, lightningcss-compiled CSS Modules injecting one tagged `style` per stylesheet, and source maps chained back through the `.tsx` sources — and drops the monorepo's repository-level gates: the bundle-input isolation check, the client bundle purity allowlist (it names other monorepo packages), the async-chunk `require.async` rewrite (this package has no dynamic chunks), and the `?inline`/global stylesheet loaders (this package ships only a `.module.css`).

## Compatibility

The Host half imports the type-only `McpServerFacts` publication seam from `@deepseek-ai/dsh-mcp-client`. That export exists in the harness checkout this package was ported from, but **not** in the published `0.2.0-rc.2` (`next`) release, whose published files are `lib/index.js` and the `lib/types` declarations only — there is no `types.d.ts`, no `./types` subpath, and no `McpServerFacts` or `McpInventoryRegistry`.

The consequence is concrete: after `pnpm install`, `prepare` fails with a TypeScript error for the missing `McpServerFacts` member, and a real `github:` install therefore cannot build through `0.2.0-rc.2`. Do not work around it by stubbing, copying, or re-declaring the interface locally: the running `@deepseek-ai/dsh-mcp-client` has to call the same published name, or the inventory never receives a live status and every server would render as `starting`. Install this package once a release carrying the seam is published, and bump the `@deepseek-ai/dsh-*` ranges then.

Every `@deepseek-ai/dsh-*` dependency and peer is `^0.2.0-rc.2`; `@deepseek-ai/cordis` is `~4.0.4` and `@deepseek-ai/cordis-plugin-loader` is `~1.0.5`, both being published on their own version lines rather than the DSH line.

## Known limitations

The ported unit tests are not included. They were written against `@deepseek-ai/dsh-client-test-runtime`, which is not published, so the browser suites cannot resolve their runtime; `vitest` and `@testing-library/react` would add a test-only dependency tree to a package whose whole job is a build-time `prepare`.

The browser baseline in `tsdown.client.ts` is a copy of the shell's static module table (`PLATFORM_MODULES` plus the empty `PRELOADED_CLIENT_EXTERNALS`). A row added to the shell's table after this file was written is not requested by this package, so it would be inlined here instead of shared; that is a duplicated module identity, not a load failure, and it is fixed by adding the specifier to the copy.

No run against a live profile was possible in the port environment: the seam above blocks the build, so the row, the patch layering, the namespace reuse, and the Settings rendering are documented from the source they were ported from rather than observed in a running `dsh web`. The two id-disables in `cordis.patch.yml` follow the composition rules the harness documents — disabled rows are skipped by both the Loader and the client module scan — but that pairing is likewise unverified at runtime here.

`README.i18n.yaml` is intentionally absent. The bilingual pairing record next to a translated README is generated by the harness repository's own `verify-translation-pairing --write` step, which does not exist in this standalone repository; hand-writing its per-heading digests would record values nothing verified.

## License

MIT.
