// Keep the production build playable directly from disk as well as on Pages.
import { readFileSync, writeFileSync } from 'node:fs';

const read = path => readFileSync('dist/' + path, 'utf8');
const html = read('index.html')
  .replace(/<link rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/g,
    (_, path) => `<style>${read(path)}</style>`)
  .replace(/<script type="module"[^>]*src="([^"]+)"><\/script>/g,
    (_, path) => `<script type="module">${read(path).replaceAll('</script', '<\\/script')}</script>`);

writeFileSync('dist/index.html', html);
