import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

// Les corps sculptés restent sur le téléphone tant que la sculpture ne change pas
process.env.VITE_FORMES = createHash('sha1').update(['sculpt', 'fencer', 'shapes', 'coiffes', 'matieres', 'kit', 'batisse', 'univers', 'univers2', 'details', 'foule', 'monde', 'affine'].map((f) => readFileSync(new URL(`./src/${f}.js`, import.meta.url))).join('')).digest('hex').slice(0, 12);

export default defineConfig({ base: './', plugins: [viteSingleFile()], build: { chunkSizeWarningLimit: 2000, modulePreload: false } });
