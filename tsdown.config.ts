/**
 * Host pass: bundle the tsc-emitted Node half (`lib/types/index.js`) into
 * `packages/status/lib/index.js`, then let the Typert generator emit the face
 * artifacts into `packages/status/lib` from this package's `@Remote` surface.
 *
 * `mode: 'workspace'` makes the plugin resolve the workspace anchor by walking
 * up from the outDir until it finds `tsconfig.host.json`, read the package
 * registrations from that anchor's project references, and emit for every
 * contributing package. The bundle entry and the emitted artifacts share the
 * outDir, so `clean` must stay false.
 */
import { typertPlugin } from '@deepseek-ai/dsh-typert-generator/tsdown'
import { defineConfig } from 'tsdown'
import { nodeLibrary } from './tsdown.client.ts'

export default defineConfig(nodeLibrary('dsh-mcp-mcp-status', ['lib/types/index.js'], {
  plugins: [typertPlugin({ mode: 'workspace', faces: ['host'] })],
}))
