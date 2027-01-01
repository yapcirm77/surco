import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ensurePhotoIds,
  getPhoto,
  hydrateStatePhotos,
  savePhoto,
  stripStatePhotos,
} from '../js/photos.js';

test('las fotos se referencian y no se escriben en el estado persistente', () => {
  const state = {
    notes: [
      { id: 'n1', photo: 'data:image/jpeg;base64,AAAA', photoId: '' },
      { id: 'n2', photo: '', photoId: '' },
    ],
    scouting: [
      { id: 's1', photos: ['data:image/jpeg;base64,CCCC'], photoIds: [] },
    ],
  };
  ensurePhotoIds(state);
  assert.match(state.notes[0].photoId, /^photo-/);
  assert.match(state.scouting[0].photoIds[0], /^photo-/);
  const stripped = stripStatePhotos(state);
  assert.equal(stripped.notes[0].photo, '');
  assert.equal(stripped.notes[0].photoId, state.notes[0].photoId);
  assert.equal(state.notes[0].photo, 'data:image/jpeg;base64,AAAA');
  assert.deepEqual(stripped.scouting[0].photos, []);
  assert.equal(stripped.scouting[0].photoIds[0], state.scouting[0].photoIds[0]);
  assert.equal(state.scouting[0].photos[0], 'data:image/jpeg;base64,CCCC');
});

test('las fotos se guardan y recuperan de la caché de IndexedDB', async () => {
  const data = 'data:image/jpeg;base64,BBBB';
  await savePhoto('photo-test', data);
  assert.equal(getPhoto('photo-test'), data);
  const state = {
    notes: [{ id: 'n1', photo: '', photoId: 'photo-test' }],
    scouting: [{ id: 's1', photos: [], photoIds: ['photo-test'] }],
  };
  await hydrateStatePhotos(state);
  assert.equal(state.notes[0].photo, data);
  assert.equal(state.scouting[0].photos[0], data);
});
