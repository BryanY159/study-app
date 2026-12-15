import { readFileSync } from 'node:fs';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { VitePWA } from 'vite-plugin-pwa';
import { manifest, variantManifest } from './src/pwa/manifest.ts';
import { VARIANT_IDS } from './scripts/icon-variants.ts';

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };

/**
 * Dev server only (`apply: 'serve'`, so no build contains it): the invented sample pack as a download,
 * to save on a phone and import while testing there.
 */
function samplePackDownload(): Plugin {
  return {
    name: 'sample-pack-download',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/sample-pack.json', (_req, res) => {
        res.setHeader('Content-Type', 'application/json');
        res.setHeader('Content-Disposition', 'attachment; filename="sample-pack.json"');
        res.end(readFileSync(new URL('./test/fixtures/sample-pack.json', import.meta.url)));
      });
    },
  };
}

/** One manifest per icon color, next to the default one the PWA plugin writes. */
function iconManifests(): Plugin {
  return {
    name: 'icon-manifests',
    apply: 'build',
    generateBundle() {
      for (const id of VARIANT_IDS) this.emitFile({ type: 'asset', fileName: `manifest-${id}.webmanifest`, source: JSON.stringify(variantManifest(id)) });
    },
  };
}

export default defineConfig({
  // Relative base so the app works under /study-app/ on GitHub Pages.
  base: './',
  // Written into every exported sync file.
  define: { __APP_VERSION__: JSON.stringify(version) },
  plugins: [
    react(),
    samplePackDownload(),
    iconManifests(),
    viteSingleFile(),
    // PWA: manifest + a service worker that precaches the app shell (offline after the first load).
    // registerType 'prompt': a new version never takes over by itself; the app shows an
    // update banner (only on Home) and activates it when she taps Reload.
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      manifest,
      manifestFilename: 'manifest.webmanifest',
      includeManifestIcons: false,
      workbox: {
        // The default icons, plus each variant's preview so the icon page works offline.
        globPatterns: ['index.html', 'icons/*.{png,svg}', 'icons/*/icon-192.png'],
        // The other files of a variant are only needed once one is chosen.
        runtimeCaching: [{ urlPattern: /\/(icons\/[a-z]+\/[\w-]+\.png|manifest-[a-z]+\.webmanifest)$/, handler: 'StaleWhileRevalidate' }],
        // Never treat a URL as self-versioned: every entry gets a content hash, so a
        // changed index.html is fetched again on update. (/(?!)/ matches nothing.)
        dontCacheBustURLsMatching: /(?!)/,
        globIgnores: ['spike/**'],
        navigateFallback: 'index.html',
        navigateFallbackDenylist: [/^\/?spike\//],
        // The single-file app is ~0.5 MB; leave room to grow.
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        cleanupOutdatedCaches: true,
      },
      devOptions: { enabled: false },
    }),
  ],
  build: { assetsInlineLimit: 100_000_000, cssCodeSplit: false },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}', 'scripts/**/*.test.ts'],
    setupFiles: ['test/setup.ts'],
  },
});
