// ESM loader shim so Node runs browser ESM (.js) modules in this repo without adding package.json
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const repoJs = new URL('../js/', import.meta.url).href;

registerHooks({
  load(url, context, nextLoad) {
    if (url.startsWith('file://') && url.endsWith('.js') && url.startsWith(repoJs)) {
      return { format: 'module', shortCircuit: true, source: readFileSync(fileURLToPath(url), 'utf8') };
    }
    return nextLoad(url, context);
  },
});

await import('./family_people_test.mjs');
