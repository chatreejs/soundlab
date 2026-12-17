export const nextPowerOfTwo = (n: number): number =>
  2 ** Math.ceil(Math.log2(Math.max(1, n)));

const twiddles = new Map<number, { cos: Float64Array; sin: Float64Array }>();

/** cos and sin of 2πk/n for k below n/2, made once per size */
const twiddlesFor = (n: number) => {
  let table = twiddles.get(n);
  if (!table) {
    const half = n / 2;
    table = { cos: new Float64Array(half), sin: new Float64Array(half) };
    for (let k = 0; k < half; k++) {
      table.cos[k] = Math.cos((2 * Math.PI * k) / n);
      table.sin[k] = Math.sin((2 * Math.PI * k) / n);
    }
    twiddles.set(n, table);
  }
  return table;
};

/**
 * An in-place radix-2 FFT of a complex signal in `re` and `im`, whose length
 * is a power of two. The inverse divides by the length, so a forward and an
 * inverse transform give the input back.
 */
export const fft = (re: Float64Array, im: Float64Array, inverse = false) => {
  const n = re.length;
  // Put the samples in bit-reversed order
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  const { cos, sin } = twiddlesFor(n);
  const sign = inverse ? 1 : -1;
  for (let size = 2; size <= n; size <<= 1) {
    const half = size >> 1;
    const step = n / size;
    for (let start = 0; start < n; start += size) {
      for (let k = 0; k < half; k++) {
        const wr = cos[k * step];
        const wi = sign * sin[k * step];
        const a = start + k;
        const b = a + half;
        const tr = re[b] * wr - im[b] * wi;
        const ti = re[b] * wi + im[b] * wr;
        re[b] = re[a] - tr;
        im[b] = im[a] - ti;
        re[a] += tr;
        im[a] += ti;
      }
    }
  }
  if (inverse) {
    for (let i = 0; i < n; i++) {
      re[i] /= n;
      im[i] /= n;
    }
  }
};

/** The FFT of a real signal, zero-padded to `size` */
export const realFft = (
  signal: ArrayLike<number>,
  size: number,
): { re: Float64Array; im: Float64Array } => {
  const re = new Float64Array(size);
  const im = new Float64Array(size);
  const count = Math.min(signal.length, size);
  for (let i = 0; i < count; i++) re[i] = signal[i];
  fft(re, im);
  return { re, im };
};
