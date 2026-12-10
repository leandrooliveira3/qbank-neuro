import path from 'path';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

function offlineShell(): Plugin {
  return {
    name: 'qbank-offline-shell',
    apply: 'build',
    enforce: 'post',
    async writeBundle({ dir }) {
      if (!dir) return;
      const html = await readFile(path.join(dir, 'index.html'), 'utf8');
      const workerPath = path.join(dir, 'sw.js');
      const worker = await readFile(workerPath, 'utf8');
      const assets = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((match) => match[1]);
      if (!assets.some((asset) => asset.endsWith('.js'))) {
        throw new Error('O HTML de produção não inclui o módulo de entrada para uso offline.');
      }
      const revision = createHash('sha256').update(html).update(worker).digest('hex').slice(0, 16);
      await writeFile(workerPath, worker
        .replace("'neuro-portal-build-development'", `'neuro-portal-build-${revision}'`)
        .replace('const SHELL_ASSETS = [];', `const SHELL_ASSETS = ${JSON.stringify(['/index.html', '/manifest.json', '/icon.svg', '/pwa-192x192.png', '/pwa-512x512.png', '/apple-touch-icon.png', '/sql-wasm.wasm', ...new Set(assets)])};`));
    },
  };
}

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, '.', '');
    return {
      server: {
        port: 3000,
        host: '0.0.0.0',
        allowedHosts: true,
      },
      plugins: [react(), offlineShell()],
      worker: { format: 'es' },
      define: {
        'process.env.API_KEY': JSON.stringify(env.GEMINI_API_KEY),
        'process.env.GEMINI_API_KEY': JSON.stringify(env.GEMINI_API_KEY)
      },
      resolve: {
        alias: {
          '@': path.resolve(__dirname, '.'),
        }
      },
      optimizeDeps: {
        include: ['sql.js', 'dicom-parser', 'three/examples/jsm/objects/MarchingCubes.js'],
      },
    };
});
