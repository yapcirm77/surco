import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addDays,
  addMonths,
  bedNameSequence,
  diffDays,
  endOfWeekISO,
  formatBytes,
  formatDate,
  formatMinutes,
  formatMoney,
  formatRelative,
  normalizeText,
  parseISO,
  startOfWeekISO,
  toCsv,
  todayISO,
  safeColor,
} from '../js/utils.js';

test('suma y resta de días sin problemas de zona horaria', () => {
  assert.equal(addDays('2027-02-28', 1), '2027-03-01');
  assert.equal(addDays('2024-02-28', 1), '2024-02-29');
  assert.equal(addDays('2027-03-01', -1), '2027-02-28');
  assert.equal(diffDays('2027-02-28', '2027-03-05'), 5);
});

test('suma de meses ajustando finales de mes', () => {
  assert.equal(addMonths('2030-01-31', 1), '2030-02-28');
  assert.equal(addMonths('2028-02-29', 12), '2029-02-28');
  assert.equal(addMonths('2030-03-31', -1), '2030-02-28');
});

test('formato de tamaños de copia', () => {
  assert.equal(formatBytes(0), '0 B');
  assert.equal(formatBytes(1536), '1,5 KB');
  assert.equal(formatBytes(10 * 1024 * 1024), '10 MB');
  assert.equal(formatBytes(2 * 1024 * 1024 * 1024), '2 GB');
});

test('semana empieza en lunes', () => {
  assert.equal(startOfWeekISO('2027-03-01'), '2027-03-01'); // lunes
  assert.equal(startOfWeekISO('2027-03-07'), '2027-03-01'); // domingo
  assert.equal(endOfWeekISO('2027-03-03'), '2027-03-07');
});

test('fechas legibles en español', () => {
  assert.match(formatDate('2027-03-15', { year: true }), /15/);
  assert.equal(formatRelative('2027-03-15'), formatRelative('2027-03-15'));
  assert.equal(formatRelative('2027-03-15', '2027-03-14'), 'Mañana');
  assert.equal(formatRelative('2027-03-15', '2027-03-15'), 'Hoy');
  assert.equal(formatRelative('2027-03-15', '2027-03-16'), 'Ayer');
});

test('formato de tiempos de trabajo', () => {
  assert.equal(formatMinutes(0), '0 min');
  assert.equal(formatMinutes(45), '45 min');
  assert.equal(formatMinutes(60), '1 h');
  assert.equal(formatMinutes(90), '1 h 30 min');
  assert.equal(formatMinutes(150), '2 h 30 min');
});

test('formato de importes en euros', () => {
  assert.match(formatMoney(0), /^0,00\s€$/);
  assert.match(formatMoney(12.5), /^12,50\s€$/);
  assert.match(formatMoney(1234.5), /1234,50\s€$/);
});

test('CSV con separador, comillas y saltos de línea', () => {
  assert.equal(
    toCsv([['a', 'b;c'], ['d"e', 'f\ng']]),
    'a;"b;c"\r\n"d""e";"f\ng"',
  );
});

test('normalización de texto para búsquedas', () => {
  assert.equal(normalizeText('Lechuga Romana'), 'lechuga romana');
  assert.equal(normalizeText('Brócoli'), 'brocoli');
  assert.equal(normalizeText('Rábano picante'), 'rabano picante');
});

test('colores seguros', () => {
  assert.equal(safeColor('#AABBCC'), '#AABBCC');
  assert.equal(safeColor('red; background:url(javascript:1)', '#123456'), '#123456');
});

test('parseISO devuelve el día local correcto', () => {
  const date = parseISO('2027-12-31');
  assert.equal(date.getFullYear(), 2027);
  assert.equal(date.getMonth(), 11);
  assert.equal(date.getDate(), 31);
});

test('todayISO es una fecha ISO válida', () => {
  assert.match(todayISO(), /^\d{4}-\d{2}-\d{2}$/);
});

test('nombres de bancales en lote y copia', () => {
  assert.deepEqual(bedNameSequence('Bancal 1', 3), ['Bancal 1', 'Bancal 2', 'Bancal 3']);
  assert.deepEqual(bedNameSequence('Bancal', 60).slice(0, 2), ['Bancal 1', 'Bancal 2']);
  assert.equal(bedNameSequence('Bancal', 60).length, 60);
  assert.equal(bedNameSequence('Bancal', 60).at(-1), 'Bancal 60');
  assert.deepEqual(bedNameSequence('Bancal 10', 2), ['Bancal 10', 'Bancal 11']);
  assert.deepEqual(bedNameSequence('Bancal 1', 2, ['Bancal 1', 'Bancal 2']), ['Bancal 3', 'Bancal 4']);
  assert.deepEqual(bedNameSequence('Bancal 1', 1, ['Bancal 1']), ['Bancal 2']);
});
