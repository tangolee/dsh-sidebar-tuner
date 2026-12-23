import test from 'node:test';
import assert from 'node:assert/strict';
import { encodePng, decodePng, comparePngs, diffPng } from './host/png.mjs';

const rgba = Uint8Array.from([
  255, 0, 0, 255, 0, 255, 0, 255,
  0, 0, 255, 255, 255, 255, 255, 128,
]);

test('host png: RGBA round-trips through a real zlib-compressed PNG without changing bytes', () => {
  const png = encodePng(2, 2, rgba);
  assert.deepEqual([...png.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
  assert.deepEqual({ width: 2, height: 2, data: [...decodePng(png).data] }, { width: 2, height: 2, data: [...rgba] });
});

test('host png: pixel comparison reports exact match, one changed pixel, and dimension mismatch', () => {
  const png = encodePng(2, 2, rgba);
  assert.equal(comparePngs(png, png).identical, true);
  const changed = rgba.slice();
  changed[8] = 55; // red channel of pixel 2: 0 -> 55
  const one = comparePngs(png, encodePng(2, 2, changed));
  assert.equal(one.identical, false);
  assert.equal(one.diffPixels, 1);
  assert.equal(one.maxDelta, 55);
  assert.deepEqual(one.bbox, { left: 0, top: 1, right: 0, bottom: 1 });
  assert.equal(comparePngs(png, encodePng(1, 4, new Uint8Array(16))).dimensions, false);
});

test('host png: visual diff marks changed pixels red and still encodes as a readable PNG', () => {
  const baseline = encodePng(2, 2, rgba);
  const changed = rgba.slice();
  changed[0] = 254;
  const heat = decodePng(diffPng(baseline, encodePng(2, 2, changed)));
  assert.deepEqual([...heat.data.subarray(0, 4)], [255, 0, 32, 255]);
  assert.notDeepEqual([...heat.data.subarray(4, 8)], [255, 0, 32, 255]);
  assert.equal(comparePngs(baseline, encodePng(2, 2, changed), { threshold: 1 }).diffPixels, 0);
});
