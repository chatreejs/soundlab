import { describe, expect, it } from 'vitest';

import {
  GAIN_TARGETS,
  INSTRUMENT_GROUPS,
  INSTRUMENTS,
  instrumentById,
  nextInstrument,
  rangePart,
} from './instruments';

describe('INSTRUMENTS', () => {
  it('has unique ids', () => {
    const ids = INSTRUMENTS.map((instrument) => instrument.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('lists every instrument under a known group, in group order', () => {
    const order = INSTRUMENT_GROUPS.map((group) => group.key);
    const groups = INSTRUMENTS.map((instrument) =>
      order.indexOf(instrument.group),
    );
    expect(groups.every((g) => g >= 0)).toBe(true);
    expect([...groups].sort((a, b) => a - b)).toEqual(groups);
  });

  it.each(INSTRUMENTS)('$name has ranges that make sense', (instrument) => {
    const [low, high] = instrument.notes;
    expect(low).toBeLessThan(high);
    expect(high).toBeLessThanOrEqual(instrument.overtones);
    expect(instrument.overtones).toBeLessThanOrEqual(20000);
    expect(instrument.highPass).toBeLessThanOrEqual(low * 2);
    expect(instrument.level[0]).toBeLessThan(instrument.level[1]);
    if (instrument.lowPass !== null) {
      expect(instrument.lowPass).toBeGreaterThan(high * 2);
      expect(instrument.lowPass).toBeLessThanOrEqual(20000);
    }
    instrument.areas.forEach((area) => {
      expect(area.low).toBeLessThan(area.high);
      expect(area.low).toBeGreaterThanOrEqual(instrument.highPass);
      expect(area.high).toBeLessThanOrEqual(instrument.overtones);
    });
  });
});

describe('GAIN_TARGETS', () => {
  it('keeps every zone below full scale with at least 6 dB of headroom', () => {
    Object.values(GAIN_TARGETS).forEach(({ peak: [min, max] }) => {
      expect(min).toBeLessThan(max);
      expect(max).toBeLessThanOrEqual(-6);
    });
  });
});

describe('instrumentById', () => {
  it('finds an instrument', () => {
    expect(instrumentById('snare').name).toBe('Snare');
  });

  it('falls back to the first one for an unknown id', () => {
    expect(instrumentById('kazoo')).toBe(INSTRUMENTS[0]);
  });
});

describe('nextInstrument', () => {
  it('steps through the list and stops after the last', () => {
    expect(nextInstrument('kick')?.id).toBe('snare');
    expect(nextInstrument(INSTRUMENTS.at(-1)!.id)).toBeNull();
  });
});

describe('rangePart', () => {
  const bass = instrumentById('bass');

  it('places frequencies against the high-pass, notes and overtones', () => {
    expect(rangePart(20, bass)).toBe('below');
    expect(rangePart(35, bass)).toBe('low');
    expect(rangePart(41, bass)).toBe('notes');
    expect(rangePart(400, bass)).toBe('notes');
    expect(rangePart(1000, bass)).toBe('overtones');
    expect(rangePart(8000, bass)).toBe('above');
  });
});
