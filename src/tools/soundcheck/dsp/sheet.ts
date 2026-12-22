import type { ISoundCheckResult } from '../slice';
import { GainAdvice, gainAdvice } from './gain';
import { GAIN_TARGETS, IInstrument, INSTRUMENTS } from './instruments';
import { OVER_DRUMS_DB } from './levelGuide';

export interface ISheetRow {
  instrument: IInstrument;
  result: ISoundCheckResult;
  gain: GainAdvice['kind'];
  /** dB(A) above (or below) the loudest saved drum, or null without both levels */
  vsDrums: number | null;
  /** It has a volume knob and is louder than the drums by more than `OVER_DRUMS_DB` */
  tooLoud: boolean;
}

export interface ISheet {
  rows: ISheetRow[];
  /** The loudest saved drum level, in dB(A) */
  drums: number | null;
  /** The loudest saved level of all, in dB(A) */
  loudest: number | null;
}

/**
 * The saved results in check order, each with its gain verdict and its level
 * against the drums. In a rehearsal room the drums are the one instrument
 * without a volume knob, so they set the level the rest should match.
 */
export const buildSheet = (
  results: Record<string, ISoundCheckResult>,
): ISheet => {
  const saved = INSTRUMENTS.filter((i) => results[i.id]);
  const levelsOf = (list: IInstrument[]) =>
    list
      .map((i) => results[i.id].level)
      .filter((level): level is number => level !== null);
  const drumLevels = levelsOf(saved.filter((i) => i.group === 'drums'));
  const allLevels = levelsOf(saved);
  const drums = drumLevels.length ? Math.max(...drumLevels) : null;
  const loudest = allLevels.length ? Math.max(...allLevels) : null;

  const rows = saved.map((instrument): ISheetRow => {
    const result = results[instrument.id];
    const vsDrums =
      drums !== null && result.level !== null && instrument.group !== 'drums'
        ? result.level - drums
        : null;
    return {
      instrument,
      result,
      gain: gainAdvice(
        result.peak,
        GAIN_TARGETS[instrument.profile].peak,
        false,
      ).kind,
      vsDrums,
      tooLoud:
        instrument.adjustable && vsDrums !== null && vsDrums > OVER_DRUMS_DB,
    };
  });
  return { rows, drums, loudest };
};
