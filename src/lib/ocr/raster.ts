/** 8-bit greyscale image, 0 = black. */
export interface Gray {
  width: number;
  height: number;
  data: Uint8Array;
}

/** 1 = ink. */
export interface Bitmap {
  width: number;
  height: number;
  data: Uint8Array;
}

/** PDF.js image kinds. */
const BPP1 = 1;
const RGB = 2;

export function toGray(image: { width: number; height: number; kind: number; data: ArrayLike<number> }): Gray {
  const { width, height, kind, data } = image;
  const out = new Uint8Array(width * height);
  if (kind === BPP1) {
    const stride = (width + 7) >> 3;
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) out[y * width + x] = data[y * stride + (x >> 3)]! & (0x80 >> (x & 7)) ? 255 : 0;
    return { width, height, data: out };
  }
  const step = kind === RGB ? 3 : 4;
  for (let i = 0, p = 0; i < out.length; i++, p += step) out[i] = (data[p]! * 77 + data[p + 1]! * 151 + data[p + 2]! * 28) >> 8;
  return { width, height, data: out };
}

/** Samples a source image through an inverse affine map; outside is white. */
function sample(src: Gray, width: number, height: number, map: (x: number, y: number) => readonly [number, number]): Gray {
  const out = new Uint8Array(width * height).fill(255);
  for (let y = 0; y < height; y++) {
    // The maps are affine, so walking along a row only needs its first point and one step.
    const [x0, y0] = map(0, y);
    const [x1, y1] = map(1, y);
    const dx = x1 - x0;
    const dy = y1 - y0;
    for (let x = 0; x < width; x++) {
      const sx = x0 + dx * x;
      const sy = y0 + dy * x;
      const ix = Math.floor(sx);
      const iy = Math.floor(sy);
      if (ix < 0 || iy < 0 || ix >= src.width - 1 || iy >= src.height - 1) continue;
      const fx = sx - ix;
      const fy = sy - iy;
      const p = iy * src.width + ix;
      const top = src.data[p]! * (1 - fx) + src.data[p + 1]! * fx;
      const bottom = src.data[p + src.width]! * (1 - fx) + src.data[p + src.width + 1]! * fx;
      out[y * width + x] = top * (1 - fy) + bottom * fy;
    }
  }
  return { width, height, data: out };
}

/** Averages 2x2 blocks, so large scans shrink without aliasing. */
function halve(src: Gray): Gray {
  const width = src.width >> 1;
  const height = src.height >> 1;
  const out = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const p = 2 * y * src.width + 2 * x;
      out[y * width + x] = (src.data[p]! + src.data[p + 1]! + src.data[p + src.width]! + src.data[p + src.width + 1]!) >> 2;
    }
  }
  return { width, height, data: out };
}

export function resizeTo(src: Gray, width: number): Gray {
  let from = src;
  while (from.width >= width * 2) from = halve(from);
  const ratio = from.width / width;
  if (Math.abs(ratio - 1) < 0.01) return from;
  const height = Math.round(from.height / ratio);
  const s = from;
  return sample(s, width, height, (x, y) => [(x + 0.5) * ratio - 0.5, (y + 0.5) * ratio - 0.5]);
}

/** Quarter turns clockwise. */
export function turn(src: Gray, quarters: number): Gray {
  const q = ((quarters % 4) + 4) % 4;
  if (q === 0) return src;
  const [width, height] = q === 2 ? [src.width, src.height] : [src.height, src.width];
  const out = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const [sx, sy] = q === 1 ? [y, src.height - 1 - x] : q === 2 ? [src.width - 1 - x, src.height - 1 - y] : [src.width - 1 - y, x];
      out[y * width + x] = src.data[sy * src.width + sx]!;
    }
  }
  return { width, height, data: out };
}

/** Marks pixels clearly darker than their neighbourhood, which copes with grey paper and shadows. */
export function binarize(src: Gray, radius = 24, contrast = 0.82): Bitmap {
  const { width, height } = src;
  const sums = new Float64Array((width + 1) * (height + 1));
  for (let y = 0; y < height; y++) {
    let row = 0;
    for (let x = 0; x < width; x++) {
      row += src.data[y * width + x]!;
      sums[(y + 1) * (width + 1) + x + 1] = sums[y * (width + 1) + x + 1]! + row;
    }
  }
  const out = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    const y0 = Math.max(0, y - radius);
    const y1 = Math.min(height, y + radius + 1);
    for (let x = 0; x < width; x++) {
      const x0 = Math.max(0, x - radius);
      const x1 = Math.min(width, x + radius + 1);
      const sum = sums[y1 * (width + 1) + x1]! - sums[y0 * (width + 1) + x1]! - sums[y1 * (width + 1) + x0]! + sums[y0 * (width + 1) + x0]!;
      if (src.data[y * width + x]! < (sum / ((x1 - x0) * (y1 - y0))) * contrast) out[y * width + x] = 1;
    }
  }
  return { width, height, data: out };
}

const MAX_SKEW = 3;

/** Finds the tilt, in degrees, at which text lines and rules are sharpest when projected sideways. */
export function estimateSkew(ink: Bitmap): number {
  const points: number[] = [];
  const total = ink.data.reduce((n, v) => n + v, 0);
  const every = Math.max(1, Math.floor(total / 60_000));
  for (let i = 0, n = 0; i < ink.data.length; i++) if (ink.data[i] && n++ % every === 0) points.push(i);
  const score = (degrees: number) => {
    const slope = Math.tan((degrees * Math.PI) / 180);
    const bins = new Uint32Array(Math.ceil((ink.height + 2 * ink.width * Math.abs(slope)) / 2) + 2);
    const offset = ink.width * Math.abs(slope);
    for (const p of points) {
      const y = Math.floor(p / ink.width);
      bins[Math.floor((y - (p % ink.width) * slope + offset) / 2)]!++;
    }
    let sum = 0;
    for (const b of bins) sum += b * b;
    return sum;
  };
  const search = (from: number, to: number, step: number) => {
    let best = 0;
    let bestScore = -1;
    for (let a = from; a <= to + 1e-9; a += step) {
      const s = score(a);
      if (s > bestScore) [best, bestScore] = [a, s];
    }
    return best;
  };
  const coarse = search(-MAX_SKEW, MAX_SKEW, 0.25);
  return search(coarse - 0.25, coarse + 0.25, 0.05);
}

export function rotate(src: Gray, degrees: number): Gray {
  if (Math.abs(degrees) < 0.04) return src;
  const r = (degrees * Math.PI) / 180;
  const [c, s] = [Math.cos(r), Math.sin(r)];
  const [cx, cy] = [src.width / 2, src.height / 2];
  return sample(src, src.width, src.height, (x, y) => [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c]);
}

/** Binary PGM: a header plus raw pixels, readable by Tesseract without any image library. */
export function toPgm(image: Gray): Uint8Array {
  const header = new TextEncoder().encode(`P5\n${image.width} ${image.height}\n255\n`);
  const out = new Uint8Array(header.length + image.data.length);
  out.set(header);
  out.set(image.data, header.length);
  return out;
}
