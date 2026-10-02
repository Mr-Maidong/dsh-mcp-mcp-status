/**
 * Browser pass: bundle the tsc-emitted browser half
 * (`lib/types/client/index.js`) into the closure-factory artifact
 * `packages/status/lib/client.js` that the client module registry registers
 * under the package name `dsh-mcp-mcp-status`.
 *
 * The generated Remote contribution is bound explicitly instead of through a
 * package self-reference, so the bundle never depends on the module resolver
 * implementing self-referencing exports. The emitted artifact is already
 * JavaScript, so the Typert generator does not run in this pass.
 */
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'tsdown'
import { clientBundle } from './tsdown.client.ts'

export default defineConfig(clientBundle('dsh-mcp-mcp-status', 'lib/types/client/index.js', {
  alias: {
    'dsh-mcp-mcp-status/remote': fileURLToPath(new URL('./packages/status/lib/typert.remote-client.js', import.meta.url)),
  },
}))
