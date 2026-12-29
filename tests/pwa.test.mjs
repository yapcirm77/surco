import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { APP_VERSION } from '../js/constants.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (relative) => readFileSync(resolve(root, relative), 'utf8');

test('el manifest de la PWA es válido y tiene iconos instalables', () => {
  const manifest = JSON.parse(read('manifest.webmanifest'));
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.start_url, './');
  assert.equal(manifest.scope, './');
  assert.ok(manifest.name);
  assert.ok(manifest.short_name);
  const pngIcons = manifest.icons.filter((icon) => icon.type === 'image/png');
  assert.ok(pngIcons.some((icon) => icon.sizes === '192x192'));
  assert.ok(pngIcons.some((icon) => icon.sizes === '512x512'));
  assert.ok(pngIcons.some((icon) => icon.purpose === 'maskable'));
  for (const icon of manifest.icons) {
    assert.ok(existsSync(resolve(root, icon.src)), `Falta el icono ${icon.src}`);
  }
  for (const shortcut of manifest.shortcuts || []) {
    assert.ok(shortcut.url.startsWith('./#/'));
  }
});

test('todos los recursos precacheados por el service worker existen', () => {
  const sw = read('sw.js');
  const match = /const ASSET_PATHS = \[([\s\S]*?)\];/.exec(sw);
  assert.ok(match, 'No se encontró ASSET_PATHS en sw.js');
  const paths = [...match[1].matchAll(/'([^']+)'/g)].map((entry) => entry[1]);
  assert.ok(paths.includes('./index.html'));
  assert.ok(paths.includes('./js/app.js'));
  assert.ok(paths.some((path) => path.startsWith('./css/styles.css?v=')));
  for (const asset of paths) {
    if (asset === './') continue;
    assert.ok(existsSync(resolve(root, asset.split('?')[0])), `Falta el recurso ${asset}`);
  }
});

test('la hoja de estilos versionada coincide en el documento y en el precache para saltar cachés antiguas', () => {
  const html = read('index.html');
  const sw = read('sw.js');
  const href = /<link rel="stylesheet" href="([^"]+)">/.exec(html)?.[1];
  assert.ok(href, 'No se encontró la hoja de estilos en index.html');
  assert.match(href, /^css\/styles\.css\?v=.+$/);
  assert.ok(sw.includes(`'./${href}'`), 'El service worker debe precachear la misma URL versionada');
});

test('la franja de crecimiento usa un relleno sólido compatible con Safari en iPad', () => {
  const styles = read('css/styles.css');
  const block = /\.tl-growth\s*\{([^}]+)\}/.exec(styles)?.[1] || '';
  assert.ok(block, 'No se encontró la regla .tl-growth');
  assert.ok(!block.includes('color-mix'), 'El crecimiento no debe depender de color-mix()');
  assert.match(block, /height:\s*18px/);
  assert.match(block, /background:\s*#[0-9a-f]{6}/i);
  assert.match(block, /border-left:\s*4px solid var\(--crop-color/);
});

test('el documento y el registro de la aplicación apuntan al manifest y al service worker', () => {
  const html = read('index.html');
  assert.ok(html.includes('rel="manifest"'));
  assert.ok(html.includes('manifest.webmanifest'));
  assert.ok(html.includes('type="module"'));
  assert.ok(html.includes('beforeinstallprompt'));
  const app = read('js/app.js');
  assert.ok(app.includes("serviceWorker.register('./sw.js')"));
  assert.ok(app.includes('surco:install-available'));
  const server = read('serve.mjs');
  assert.ok(server.includes('application/manifest+json'));
});

test('la versión de la aplicación coincide con package.json y el service worker', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('sw.js');
  assert.equal(pkg.version, APP_VERSION);
  assert.ok(sw.includes(`const CACHE_NAME = 'surco-v${APP_VERSION}`));
});
