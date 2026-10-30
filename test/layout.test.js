import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeLayout, drawLayout, sizeOf } from '../src/index.js';

const wide = { width: 400, height: 200 };
const tall = { width: 200, height: 400 };

test('horizontal scales every image to the shortest height', () => {
  const layout = computeLayout([wide, tall], { gap: 10, padding: 5 });
  assert.equal(layout.height, 210);
  assert.deepEqual(layout.cells.map(c => [c.x, c.y, c.width, c.height]), [[5, 5, 400, 200], [415, 5, 100, 200]]);
  assert.equal(layout.width, 520);
});

test('horizontal honours an explicit height', () => {
  const layout = computeLayout([wide, wide], { height: 100 });
  assert.deepEqual([layout.width, layout.height], [400, 100]);
});

test('vertical scales every image to the narrowest width', () => {
  const layout = computeLayout([wide, tall], { direction: 'vertical', gap: 20 });
  assert.equal(layout.width, 200);
  assert.deepEqual(layout.cells.map(c => [c.y, c.height]), [[0, 100], [120, 400]]);
  assert.equal(layout.height, 520);
});

test('grid picks columns and centres a short last row', () => {
  const layout = computeLayout([wide, wide, wide, wide, wide], { direction: 'grid', gap: 10 });
  assert.equal(layout.cells.length, 5);
  assert.equal(new Set(layout.cells.map(c => c.width)).size, 1);
  const lastRow = layout.cells.slice(3);
  const rowWidth = lastRow.at(-1).x + lastRow.at(-1).width - lastRow[0].x;
  assert.ok(Math.abs(lastRow[0].x - (layout.width - rowWidth) / 2) < 1e-9);
  assert.equal(layout.cells[0].fit, 'cover');
});

test('grid respects columns, cell size and fit', () => {
  const layout = computeLayout([wide, tall, wide], { direction: 'grid', columns: 1, cellWidth: 300, cellHeight: 300, fit: 'contain' });
  assert.deepEqual([layout.width, layout.height], [300, 900]);
  assert.ok(layout.cells.every(c => c.fit === 'contain'));
});

test('bad input is rejected', () => {
  assert.throws(() => computeLayout([]), TypeError);
  assert.throws(() => computeLayout([wide], { direction: 'diagonal' }), RangeError);
  assert.throws(() => computeLayout([wide], { gap: -1 }), RangeError);
  assert.throws(() => computeLayout([{ width: 0, height: 10 }]), TypeError);
});

test('sizeOf reads natural sizes first', () => {
  assert.deepEqual(sizeOf({ naturalWidth: 30, naturalHeight: 20, width: 3, height: 2 }), { width: 30, height: 20 });
});

test('drawLayout sizes the canvas and draws every image', () => {
  const calls = [];
  const ctx = new Proxy({}, {
    get: (_t, key) => key === 'measureText' ? () => ({ width: 40 }) : (...args) => calls.push([key, ...args]),
    set: () => true,
  });
  const canvas = { width: 0, height: 0, getContext: () => ctx };
  const layout = computeLayout([wide, tall]);
  drawLayout(canvas, [wide, tall], layout, { scale: 0.5, labels: ['Before', 'After'] });
  assert.deepEqual([canvas.width, canvas.height], [250, 100]);
  assert.equal(calls.filter(c => c[0] === 'drawImage').length, 2);
  assert.deepEqual(calls.filter(c => c[0] === 'fillText').map(c => c[1]), ['Before', 'After']);
});
