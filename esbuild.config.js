const esbuild = require('esbuild');

esbuild.build({
  entryPoints: ['src/index.ts'],
  bundle: true,
  platform: 'node',
  target: 'node18',
  outfile: 'dist/index.js',
  external: ['playwright', 'playwright-extra', 'puppeteer-extra-plugin-stealth'],
  banner: {
    js: '#!/usr/bin/env node',
  },
  minify: false,
  sourcemap: false,
}).catch(() => process.exit(1));
