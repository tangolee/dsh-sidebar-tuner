/**
 * Dependency-free 8-bit PNG codec + RGBA differ for the real-host visual net.
 * Supports the non-interlaced RGB/RGBA PNGs emitted by Chromium screenshots.
 */
import { deflateSync, inflateSync } from 'node:zlib';

const SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n += 1) {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  CRC_TABLE[n] = c >>> 0;
}

function crc32(bytes) {
  let c = 0xffffffff;
  for (const byte of bytes) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const name = Buffer.from(type, 'ascii');
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  name.copy(out, 4);
  data.copy(out, 8);
  out.writeUInt32BE(crc32(Buffer.concat([name, data])), 8 + data.length);
  return out;
}

/** Encode RGBA bytes as a portable non-interlaced 8-bit RGBA PNG. */
export function encodePng(width, height, rgba) {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) throw new Error('invalid PNG dimensions');
  if (rgba.length !== width * height * 4) throw new Error('RGBA length does not match dimensions');
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const stride = width * 4;
  const scanlines = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y += 1) {
    // Filter 0: None. Keeps this tiny encoder simple; size is irrelevant for diffs.
    scanlines[y * (stride + 1)] = 0;
    Buffer.from(rgba.buffer, rgba.byteOffset + y * stride, stride).copy(scanlines, y * (stride + 1) + 1);
  }
  return Buffer.concat([
    SIGNATURE,
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(scanlines, { level: 6 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function paeth(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
}

/** Decode a Chromium-style RGB/RGBA 8-bit PNG into RGBA bytes. */
export function decodePng(png) {
  if (png.length < 8 || !png.subarray(0, 8).equals(SIGNATURE)) throw new Error('not a PNG');
  let width = 0;
  let height = 0;
  let colorType = 0;
  const idat = [];
  for (let at = 8; at + 12 <= png.length;) {
    const length = png.readUInt32BE(at);
    const type = png.toString('ascii', at + 4, at + 8);
    const data = png.subarray(at + 8, at + 8 + length);
    if (at + 12 + length > png.length) throw new Error('truncated PNG chunk');
    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      if (data[8] !== 8 || data[10] !== 0 || data[11] !== 0 || data[12] !== 0 || ![2, 6].includes(data[9])) {
        throw new Error('unsupported PNG format (need 8-bit RGB/RGBA, non-interlaced)');
      }
      colorType = data[9];
    } else if (type === 'IDAT') idat.push(data);
    else if (type === 'IEND') break;
    at += 12 + length;
  }
  if (!width || !height || !idat.length) throw new Error('PNG missing IHDR/IDAT');
  const bpp = colorType === 6 ? 4 : 3;
  const stride = width * bpp;
  const packed = inflateSync(Buffer.concat(idat));
  if (packed.length !== (stride + 1) * height) throw new Error('unexpected PNG scanline size');
  const pixels = new Uint8Array(stride * height);
  for (let y = 0; y < height; y += 1) {
    const filter = packed[y * (stride + 1)];
    const row = y * (stride + 1) + 1;
    const out = y * stride;
    for (let x = 0; x < stride; x += 1) {
      const left = x >= bpp ? pixels[out + x - bpp] : 0;
      const up = y ? pixels[out - stride + x] : 0;
      const upLeft = y && x >= bpp ? pixels[out - stride + x - bpp] : 0;
      let predictor = 0;
      if (filter === 1) predictor = left;
      else if (filter === 2) predictor = up;
      else if (filter === 3) predictor = (left + up) >>> 1;
      else if (filter === 4) predictor = paeth(left, up, upLeft);
      else if (filter !== 0) throw new Error(`unsupported PNG filter ${filter}`);
      pixels[out + x] = (packed[row + x] + predictor) & 0xff;
    }
  }
  if (bpp === 4) return { width, height, data: pixels };
  const rgba = new Uint8Array(width * height * 4);
  for (let p = 0, q = 0; p < pixels.length; p += 3, q += 4) {
    rgba[q] = pixels[p];
    rgba[q + 1] = pixels[p + 1];
    rgba[q + 2] = pixels[p + 2];
    rgba[q + 3] = 255;
  }
  return { width, height, data: rgba };
}

/**
 * Compare pixels channel by channel. A pixel differs only when its largest
 * channel delta exceeds `threshold` (0 means exact RGBA equality).
 */
export function comparePngs(baselinePng, actualPng, { threshold = 0 } = {}) {
  const baseline = decodePng(baselinePng);
  const actual = decodePng(actualPng);
  if (baseline.width !== actual.width || baseline.height !== actual.height) {
    return {
      identical: false,
      dimensions: false,
      baseline: { width: baseline.width, height: baseline.height },
      actual: { width: actual.width, height: actual.height },
      diffPixels: Math.max(baseline.data.length, actual.data.length) / 4,
      totalPixels: actual.width * actual.height,
      ratio: null,
      maxDelta: 255,
      meanDelta: null,
      bbox: null,
    };
  }
  const { width, height } = actual;
  let diffPixels = 0;
  let maxDelta = 0;
  let sumDelta = 0;
  let left = width;
  let top = height;
  let right = -1;
  let bottom = -1;
  for (let p = 0, i = 0; i < actual.data.length; p += 1, i += 4) {
    const delta = Math.max(
      Math.abs(baseline.data[i] - actual.data[i]),
      Math.abs(baseline.data[i + 1] - actual.data[i + 1]),
      Math.abs(baseline.data[i + 2] - actual.data[i + 2]),
      Math.abs(baseline.data[i + 3] - actual.data[i + 3]),
    );
    if (delta > threshold) {
      diffPixels += 1;
      sumDelta += delta;
      if (delta > maxDelta) maxDelta = delta;
      const x = p % width;
      const y = Math.floor(p / width);
      if (x < left) left = x;
      if (x > right) right = x;
      if (y < top) top = y;
      if (y > bottom) bottom = y;
    }
  }
  return {
    identical: diffPixels === 0,
    dimensions: true,
    baseline: { width, height },
    actual: { width, height },
    diffPixels,
    totalPixels: width * height,
    ratio: diffPixels / (width * height),
    maxDelta,
    meanDelta: diffPixels ? sumDelta / diffPixels : 0,
    bbox: diffPixels ? { left, top, right, bottom } : null,
  };
}

/** Render a compact visual diff: unchanged pixels dimmed, changed pixels red. */
export function diffPng(baselinePng, actualPng, { threshold = 0 } = {}) {
  const baseline = decodePng(baselinePng);
  const actual = decodePng(actualPng);
  if (baseline.width !== actual.width || baseline.height !== actual.height) throw new Error('cannot diff different dimensions');
  const out = new Uint8Array(baseline.data.length);
  for (let i = 0; i < out.length; i += 4) {
    const delta = Math.max(
      Math.abs(baseline.data[i] - actual.data[i]),
      Math.abs(baseline.data[i + 1] - actual.data[i + 1]),
      Math.abs(baseline.data[i + 2] - actual.data[i + 2]),
      Math.abs(baseline.data[i + 3] - actual.data[i + 3]),
    );
    if (delta > threshold) {
      out[i] = 255;
      out[i + 1] = 0;
      out[i + 2] = 32;
    } else {
      const grey = Math.round((baseline.data[i] + baseline.data[i + 1] + baseline.data[i + 2]) / 12);
      out[i] = grey;
      out[i + 1] = grey;
      out[i + 2] = grey;
    }
    out[i + 3] = 255;
  }
  return encodePng(baseline.width, baseline.height, out);
}
