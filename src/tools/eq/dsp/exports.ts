import { IPeakingFilter, peakingCoefficients } from './peaking';

export type ExportFormat = 'apo' | 'minidsp' | 'text';

export const EXPORT_FORMATS: {
  value: ExportFormat;
  label: string;
  file: string;
}[] = [
  { value: 'apo', label: 'Equalizer APO', file: 'soundlab-eq.txt' },
  {
    value: 'minidsp',
    label: 'miniDSP biquads',
    file: 'soundlab-eq-minidsp.txt',
  },
  { value: 'text', label: 'Plain text', file: 'soundlab-eq-filters.txt' },
];

const fixed = (value: number, digits: number) => value.toFixed(digits);

/** Equalizer APO's config.txt: a preamp line and one PK line per filter */
const apo = (filters: IPeakingFilter[], preampDb: number): string =>
  [
    `Preamp: ${fixed(preampDb, 1)} dB`,
    ...filters.map(
      (f, i) =>
        `Filter ${i + 1}: ON PK Fc ${fixed(f.frequency, 1)} Hz Gain ${fixed(f.gain, 1)} dB Q ${fixed(f.q, 2)}`,
    ),
  ].join('\n') + '\n';

/**
 * miniDSP's advanced biquad format. miniDSP flips the sign of a1 and a2, and
 * the coefficients are for the processor's own sample rate.
 */
const minidsp = (filters: IPeakingFilter[], sampleRate: number): string =>
  filters
    .map((f, i) => {
      const [b0, b1, b2, a1, a2] = peakingCoefficients(f, sampleRate);
      const last = i === filters.length - 1;
      return [
        `biquad${i + 1},`,
        `b0=${b0.toPrecision(16)},`,
        `b1=${b1.toPrecision(16)},`,
        `b2=${b2.toPrecision(16)},`,
        `a1=${(-a1).toPrecision(16)},`,
        `a2=${(-a2).toPrecision(16)}${last ? '' : ','}`,
      ].join('\n');
    })
    .join('\n') + '\n';

const text = (filters: IPeakingFilter[], preampDb: number): string =>
  [
    `Preamp ${fixed(preampDb, 1)} dB`,
    ...filters.map(
      (f, i) =>
        `${i + 1}. ${fixed(f.frequency, 1)} Hz, ${fixed(f.gain, 1)} dB, Q ${fixed(f.q, 2)}`,
    ),
  ].join('\n') + '\n';

/** The filters in one format, as the text of a file */
export const exportFilters = (
  format: ExportFormat,
  filters: IPeakingFilter[],
  preampDb: number,
  sampleRate: number,
): string => {
  if (format === 'minidsp') return minidsp(filters, sampleRate);
  return format === 'apo' ? apo(filters, preampDb) : text(filters, preampDb);
};
