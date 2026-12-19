import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { translate, t } from '../js/i18n.js';

const jsRoot = fileURLToPath(new URL('../js/', import.meta.url));
const readJson = (name) => JSON.parse(readFileSync(new URL(`../js/locales/${name}.json`, import.meta.url), 'utf8'));
const es = readJson('es');
const en = readJson('en');

function walkJs(dir) {
  const files = [];
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) files.push(...walkJs(path));
    else if (name.endsWith('.js')) files.push(path);
  }
  return files;
}

test('los catálogos español e inglés tienen las mismas claves', () => {
  assert.deepEqual(Object.keys(es).sort(), Object.keys(en).sort());
  for (const [key, value] of Object.entries(en)) {
    assert.equal(typeof value, 'string', `${key} debe ser texto`);
    assert.ok(value.trim(), `${key} no puede estar vacío`);
  }
});

test('las traducciones conservan los mismos marcadores', () => {
  for (const key of Object.keys(es)) {
    const markers = (value) => [...value.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();
    assert.deepEqual(markers(en[key]), markers(es[key]), `marcadores distintos en ${key}`);
  }
});

test('los plurales tienen forma one y other', () => {
  for (const catalog of [es, en]) {
    for (const key of Object.keys(catalog)) {
      if (key.endsWith('.one')) assert.ok(`${key.slice(0, -4)}.other` in catalog, `falta ${key.slice(0, -4)}.other`);
      if (key.endsWith('.other')) assert.ok(`${key.slice(0, -6)}.one` in catalog, `falta ${key.slice(0, -6)}.one`);
    }
  }
});

test('translate interpola y no devuelve claves inexistentes', () => {
  assert.equal(translate(es, 'dashboard.page.title', { season: 2027 }), 'Tu temporada 2027');
  assert.equal(translate(en, 'dashboard.page.title', { season: 2027 }), 'Your 2027 season');
  assert.equal(translate(en, 'no.existe'), null);
});

test('las llamadas estáticas a t, tn y tc existen en ambos idiomas', () => {
  for (const file of walkJs(jsRoot)) {
    const source = readFileSync(file, 'utf8');
    for (const match of source.matchAll(/\b(t|tn|tc)\(\s*'([^']+)'/g)) {
      const [, fn, key] = match;
      if (fn === 't') {
        assert.ok(key in es, `${file}: falta ${key} en español`);
        assert.ok(key in en, `${file}: falta ${key} en inglés`);
      } else {
        assert.ok(`${key}.one` in es && `${key}.other` in es, `${file}: falta el plural español de ${key}`);
        assert.ok(`${key}.one` in en && `${key}.other` in en, `${file}: falta el plural inglés de ${key}`);
      }
    }
  }
});

test('una clave inexistente se devuelve tal cual en vez de romper', () => {
  assert.equal(t('no.existe'), 'no.existe');
});
