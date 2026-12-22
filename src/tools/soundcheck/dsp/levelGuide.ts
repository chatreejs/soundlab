import { allowedHours } from '../../manual/data';

export type LevelTone = 'ok' | 'near' | 'over';

export interface ILevelZone {
  /** The zone covers levels below this, in dB(A) */
  below: number;
  name: string;
  advice: string;
  tone: LevelTone;
}

/**
 * How loud a rehearsal is, in dB(A). The edges follow NIOSH's limit of
 * 85 dB(A) for 8 hours, which halves every 3 dB. So 94 dB(A) allows 1 hour
 * and 100 dB(A) allows 15 minutes.
 */
export const LEVEL_ZONES: ILevelZone[] = [
  {
    below: 85,
    name: 'Safe',
    advice: 'Fine for a full day without earplugs.',
    tone: 'ok',
  },
  {
    below: 94,
    name: 'Loud',
    advice:
      'Typical for a band that plays with care. Wear earplugs for a long rehearsal.',
    tone: 'near',
  },
  {
    below: 100,
    name: 'Very loud',
    advice: 'Wear earplugs. Without them, keep it to under an hour a day.',
    tone: 'over',
  },
  {
    below: Infinity,
    name: 'Too loud',
    advice:
      'A small room cannot take this. Turn the amps down until the drums set the level, and wear earplugs.',
    tone: 'over',
  },
];

export const levelZone = (level: number): ILevelZone =>
  LEVEL_ZONES.find((zone) => level < zone.below) ?? LEVEL_ZONES.at(-1)!;

/** 8 → "8 h", 2.5 → "2 h 30 min", 0.25 → "15 min", 0.001 → "under 1 min" */
export const formatHours = (hours: number): string => {
  const minutes = Math.round(hours * 60);
  if (minutes < 1) return 'under 1 min';
  if (minutes >= 24 * 60) return 'over 24 h';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (!h) return `${m} min`;
  return m ? `${h} h ${m} min` : `${h} h`;
};

/** How long a day you may spend at a level, by NIOSH, as text */
export const allowedTime = (level: number): string =>
  formatHours(allowedHours(level));

/** A saved level more than this above the drums is too loud for the room */
export const OVER_DRUMS_DB = 2;
