// Builds the production page with the Hop test fixture at the third gate.
import { resolve } from 'node:path';
import { build } from 'vite';

if (!process.argv[2]) throw new Error('Pass an output directory.');
await build({
  build: { outDir: resolve(process.argv[2]), emptyOutDir: true },
  plugins: [{
    name: 'hop-fixture',
    enforce: 'pre',
    transform(code, id) {
      if (!id.endsWith('/src/games/load.ts')) return;
      return code.replace('// Append yours here.', "{ game: 'hop', color: '#134879', model: () => import('../../test/hop/gate'), load: () => import('../../test/hop/entrance') },\n  // Append yours here.");
    },
  }],
});
