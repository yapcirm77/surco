import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FRUIT_SPECIES } from '../js/constants.js';
import { FRUIT_PROFILES } from '../js/fruit-profiles.js';
import { getFruitProfile, getFruitProfiles } from '../js/model.js';

const PROFILE_FIELDS = [
  'summary', 'type', 'years', 'climate', 'soil', 'pollination', 'irrigation',
  'pruning', 'feeding', 'harvest', 'pests', 'varieties', 'varietyNote', 'tip',
];

const readLocale = (name) => JSON.parse(readFileSync(new URL(`../js/locales/${name}.json`, import.meta.url), 'utf8'));

test('las 11 fichas de frutales tienen todos los campos en español e inglés', () => {
  const ids = FRUIT_SPECIES.map((species) => species.id);
  assert.deepEqual(Object.keys(FRUIT_PROFILES).sort(), [...ids].sort());
  const catalogs = { es: readLocale('es'), en: readLocale('en') };
  for (const id of ids) {
    for (const field of PROFILE_FIELDS) {
      const key = `catalogue.fruit.${id}.profile.${field}`;
      for (const lang of ['es', 'en']) {
        assert.equal(typeof catalogs[lang][key], 'string', `${key} falta en ${lang}`);
        assert.ok(catalogs[lang][key].trim(), `${key} está vacío en ${lang}`);
      }
    }
    const summary = `catalogue.fruit.${id}.profile.summary`;
    assert.notEqual(catalogs.es[summary], catalogs.en[summary], `La ficha de ${id} no está traducida`);
  }
});

test('getFruitProfile devuelve la ficha localizada y deja fuera las especies propias', () => {
  const profiles = getFruitProfiles();
  assert.equal(profiles.length, 11);
  const avocado = getFruitProfile('aguacate');
  assert.equal(avocado.name, 'Aguacate');
  assert.equal(avocado.scientificName, 'Persea americana');
  assert.equal(avocado.sunLabel, 'Pleno sol');
  assert.deepEqual(avocado.varieties, ['Hass', 'Fuerte', 'Bacon', 'Pinkerton', 'Reed']);
  assert.match(avocado.summary, /Hass y Fuerte/);
  assert.match(avocado.varietyNote, /piel rugosa/);
  assert.equal(getFruitProfile('custom'), null);
  assert.equal(getFruitProfile('chirimoya'), null);
});
