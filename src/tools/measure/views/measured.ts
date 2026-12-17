import type { IMeasurement } from '../audio/SweepMeasurer';

/**
 * Remembers results worked out from a measurement's impulse response. The
 * response array stays the same when the measurement is renamed or hidden,
 * so it is the key.
 */
export const memoByResponse = <T>() => {
  const cache = new WeakMap<Float64Array, Map<string, T>>();
  return (m: IMeasurement, key: string, make: () => T): T => {
    let results = cache.get(m.ir);
    if (!results) {
      results = new Map();
      cache.set(m.ir, results);
    }
    let result = results.get(key);
    if (result === undefined) {
      result = make();
      results.set(key, result);
    }
    return result;
  };
};
