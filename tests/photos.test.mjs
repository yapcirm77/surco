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
  };
  ensurePhotoIds(state);
  assert.match(state.notes[0].photoId, /^photo-/);
  const stripped = stripStatePhotos(state);
  assert.equal(stripped.notes[0].photo, '');
  assert.equal(stripped.notes[0].photoId, state.notes[0].photoId);
  assert.equal(state.notes[0].photo, 'data:image/jpeg;base64,AAAA');
});

test('las fotos se guardan y recuperan de la caché de IndexedDB', async () => {
  const data = 'data:image/jpeg;base64,BBBB';
  await savePhoto('photo-test', data);
  assert.equal(getPhoto('photo-test'), data);
  const state = {
    notes: [{ id: 'n1', photo: '', photoId: 'photo-test' }],
  };
  await hydrateStatePhotos(state);
  assert.equal(state.notes[0].photo, data);
});
