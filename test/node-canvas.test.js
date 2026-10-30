import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { combineImages } from '../src/index.js';

function solid(width, height, color) {
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, width, height);
  return canvas.encode('png');
}

function pixel(canvas, x, y) {
  return Array.from(canvas.getContext('2d').getImageData(x, y, 1, 1).data);
}

test('combines PNG buffers side by side in Node', async () => {
  const red = await solid(100, 50, '#ff0000');
  const blue = await solid(50, 50, '#0000ff');
  const canvas = await combineImages([red, blue], { gap: 10, background: '#00ff00', createCanvas, loadImage });
  assert.deepEqual([canvas.width, canvas.height], [160, 50]);
  assert.deepEqual(pixel(canvas, 50, 25), [255, 0, 0, 255]);
  assert.deepEqual(pixel(canvas, 105, 25), [0, 255, 0, 255]);
  assert.deepEqual(pixel(canvas, 135, 25), [0, 0, 255, 255]);
});

test('maxSize scales the output down', async () => {
  const red = await solid(1000, 500, '#ff0000');
  const canvas = await combineImages([red, red], { direction: 'vertical', maxSize: 200, createCanvas, loadImage });
  assert.deepEqual([canvas.width, canvas.height], [200, 200]);
});

test('transparent background stays transparent', async () => {
  const red = await solid(40, 40, '#ff0000');
  const canvas = await combineImages([red, red], { gap: 20, background: null, createCanvas, loadImage });
  assert.equal(pixel(canvas, 50, 20)[3], 0);
});
