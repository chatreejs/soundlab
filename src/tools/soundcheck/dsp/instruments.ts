/**
 * What a sound check needs to know about each instrument: where its notes
 * and overtones are, which frequency areas to listen to, how hot to set its
 * gain, and how loud it usually is in a rehearsal room.
 *
 * The figures are rules of thumb from live sound practice, not measurements.
 * Every player, instrument and room differs.
 */

/** How an instrument's level moves, which sets how much headroom it needs */
export type GainProfile = 'percussive' | 'sustained' | 'voice';

export interface IGainTarget {
  /** Where the loudest peaks should land on the channel, in dBFS */
  peak: [min: number, max: number];
  /** What to play while setting the gain */
  howTo: string;
}

export const GAIN_TARGETS: Record<GainProfile, IGainTarget> = {
  percussive: {
    peak: [-12, -6],
    howTo:
      'Hit as hard as in the loudest song. Drums are short and sharp, so their peaks sit far above their average level: set the gain by the peaks.',
  },
  sustained: {
    peak: [-14, -8],
    howTo:
      'Play the loudest part of the set, with every pedal and setting you will use. A steady sound has its peaks close to its average, so it needs a little less headroom.',
  },
  voice: {
    peak: [-12, -6],
    howTo:
      'Sing the loudest line of the set, at full voice. Singers get louder once the band plays, so if the peaks only just reach the zone in a quiet room, that is fine.',
  },
};

/**
 * RMS on a digital meter that matches 0 VU on an analog one. A sound whose
 * average sits near here has room above it for peaks.
 */
export const NOMINAL_RMS = -18;

export interface IFrequencyArea {
  name: string;
  low: number;
  high: number;
  /** What it sounds like and what to do about it */
  hint: string;
}

export type InstrumentGroup = 'drums' | 'strings' | 'keys' | 'vocals' | 'horns';

export const INSTRUMENT_GROUPS: { key: InstrumentGroup; name: string }[] = [
  { key: 'drums', name: 'Drums' },
  { key: 'strings', name: 'Bass and guitars' },
  { key: 'keys', name: 'Keys' },
  { key: 'vocals', name: 'Vocals' },
  { key: 'horns', name: 'Horns and strings' },
];

export interface IInstrument {
  id: string;
  name: string;
  group: InstrumentGroup;
  profile: GainProfile;
  /** Where its notes are, from the lowest to the highest, in Hz */
  notes: [low: number, high: number];
  /** How high its overtones still matter, in Hz */
  overtones: number;
  /** A high-pass filter on its channel can start here without thinning it */
  highPass: number;
  /**
   * A low-pass filter can start here to take out hiss and spill from other
   * instruments, or null where the top end matters and nothing should cut it
   */
  lowPass: number | null;
  areas: IFrequencyArea[];
  /**
   * How loud it usually is at about 1 m, played at song level, in dB(A) Slow.
   * For amplified instruments and vocals, that is the amp or the PA.
   */
  level: [low: number, high: number];
  /** It has a volume knob, so its level can match the drums */
  adjustable: boolean;
}

export const INSTRUMENTS: IInstrument[] = [
  {
    id: 'kick',
    name: 'Kick drum',
    group: 'drums',
    profile: 'percussive',
    notes: [40, 100],
    overtones: 8000,
    highPass: 30,
    lowPass: 8000,
    areas: [
      {
        name: 'Weight',
        low: 40,
        high: 80,
        hint: 'The thump you feel. A small boost adds weight; too much muddies the bass guitar.',
      },
      {
        name: 'Boxy',
        low: 250,
        high: 500,
        hint: 'Sounds like hitting a cardboard box. Cut here first.',
      },
      {
        name: 'Click',
        low: 2000,
        high: 5000,
        hint: 'The beater hitting the head. Boost it to hear the kick through the band.',
      },
    ],
    level: [90, 105],
    adjustable: false,
  },
  {
    id: 'snare',
    name: 'Snare',
    group: 'drums',
    profile: 'percussive',
    notes: [150, 250],
    overtones: 10000,
    highPass: 80,
    lowPass: null,
    areas: [
      {
        name: 'Body',
        low: 150,
        high: 250,
        hint: 'The fat part of the hit. Boost a little if the snare sounds thin.',
      },
      {
        name: 'Ring',
        low: 400,
        high: 900,
        hint: 'A long ringing note. Cut it with a narrow filter, or damp the head.',
      },
      {
        name: 'Crack',
        low: 3000,
        high: 6000,
        hint: 'The sharp attack that cuts through the guitars.',
      },
      {
        name: 'Snares',
        low: 6000,
        high: 10000,
        hint: 'The sizzle of the snare wires.',
      },
    ],
    level: [95, 110],
    adjustable: false,
  },
  {
    id: 'toms',
    name: 'Toms',
    group: 'drums',
    profile: 'percussive',
    notes: [60, 300],
    overtones: 8000,
    highPass: 50,
    lowPass: 8000,
    areas: [
      {
        name: 'Body',
        low: 80,
        high: 200,
        hint: 'The note of the drum: low for a floor tom, higher for rack toms.',
      },
      {
        name: 'Boxy',
        low: 300,
        high: 800,
        hint: 'A hollow, boxy sound. Cut here.',
      },
      {
        name: 'Attack',
        low: 3000,
        high: 5000,
        hint: 'The stick hitting the head. Boost for toms that speak in a fill.',
      },
    ],
    level: [90, 105],
    adjustable: false,
  },
  {
    id: 'cymbals',
    name: 'Cymbals and hi-hat',
    group: 'drums',
    profile: 'percussive',
    notes: [400, 6000],
    overtones: 16000,
    highPass: 200,
    lowPass: null,
    areas: [
      {
        name: 'Clang',
        low: 400,
        high: 1000,
        hint: 'A gong-like ring, loudest on big crashes and rides.',
      },
      {
        name: 'Harsh',
        low: 2000,
        high: 5000,
        hint: 'Hurts in a small room. Cut here before you turn the treble down.',
      },
      {
        name: 'Air',
        low: 10000,
        high: 16000,
        hint: 'The shimmer of the cymbals.',
      },
    ],
    level: [90, 105],
    adjustable: false,
  },
  {
    id: 'bass',
    name: 'Bass guitar',
    group: 'strings',
    profile: 'sustained',
    notes: [41, 400],
    overtones: 5000,
    highPass: 30,
    lowPass: 5000,
    areas: [
      {
        name: 'Weight',
        low: 60,
        high: 100,
        hint: 'The low end of the band. Leave the lowest part to the kick drum.',
      },
      {
        name: 'Mud',
        low: 200,
        high: 300,
        hint: 'Notes blur together. Cut here when the low end sounds woolly.',
      },
      {
        name: 'Growl',
        low: 700,
        high: 1200,
        hint: 'What lets you hear the notes on small speakers.',
      },
      {
        name: 'Clank',
        low: 2000,
        high: 4000,
        hint: 'String and fret noise, and the snap of a pick or slap.',
      },
    ],
    level: [90, 105],
    adjustable: true,
  },
  {
    id: 'guitar',
    name: 'Electric guitar',
    group: 'strings',
    profile: 'sustained',
    notes: [82, 1320],
    overtones: 8000,
    highPass: 90,
    lowPass: 7000,
    areas: [
      {
        name: 'Mud',
        low: 200,
        high: 400,
        hint: 'Gets in the way of the bass and the vocals. Cut a little here.',
      },
      {
        name: 'Bite',
        low: 2000,
        high: 4000,
        hint: 'Where a guitar cuts through. Too much hurts at high levels.',
      },
      {
        name: 'Fizz',
        low: 5000,
        high: 8000,
        hint: 'A buzzy edge on distorted sounds. Cut here.',
      },
    ],
    level: [90, 108],
    adjustable: true,
  },
  {
    id: 'acoustic',
    name: 'Acoustic guitar',
    group: 'strings',
    profile: 'sustained',
    notes: [82, 1320],
    overtones: 12000,
    highPass: 80,
    lowPass: null,
    areas: [
      {
        name: 'Boom',
        low: 80,
        high: 200,
        hint: 'The body of the guitar. Cut it if the guitar booms or feeds back.',
      },
      {
        name: 'Mud',
        low: 200,
        high: 400,
        hint: 'A dull, boxy sound. Cut here.',
      },
      {
        name: 'Presence',
        low: 2000,
        high: 5000,
        hint: 'The pick on the strings. Boost to bring the guitar forward.',
      },
      {
        name: 'Sparkle',
        low: 8000,
        high: 12000,
        hint: 'The shine on strummed chords.',
      },
    ],
    level: [70, 85],
    adjustable: false,
  },
  {
    id: 'keys',
    name: 'Keyboard or piano',
    group: 'keys',
    profile: 'sustained',
    notes: [27.5, 4186],
    overtones: 12000,
    highPass: 40,
    lowPass: null,
    areas: [
      {
        name: 'Low end',
        low: 40,
        high: 120,
        hint: 'The left hand. In a band, a high-pass near 100 Hz leaves room for the bass.',
      },
      {
        name: 'Mud',
        low: 200,
        high: 500,
        hint: 'Chords in the middle of the keyboard pile up here. Cut a little.',
      },
      {
        name: 'Presence',
        low: 2000,
        high: 5000,
        hint: 'The attack of each note.',
      },
    ],
    level: [80, 100],
    adjustable: true,
  },
  {
    id: 'lead-vocal',
    name: 'Lead vocal',
    group: 'vocals',
    profile: 'voice',
    notes: [85, 1100],
    overtones: 12000,
    highPass: 100,
    lowPass: null,
    areas: [
      {
        name: 'Body',
        low: 100,
        high: 250,
        hint: 'Warmth. Close to the mic it grows (the proximity effect).',
      },
      {
        name: 'Boxy',
        low: 300,
        high: 500,
        hint: 'A dull, closed-in sound. Cut a little here.',
      },
      {
        name: 'Nasal',
        low: 800,
        high: 1200,
        hint: 'Sounds like singing through the nose, or on a phone. Cut if so.',
      },
      {
        name: 'Presence',
        low: 3000,
        high: 5000,
        hint: 'Makes the words clear. Boost before you turn the vocal up.',
      },
      {
        name: 'Sibilance',
        low: 5000,
        high: 9000,
        hint: 'Sharp S and T sounds. Cut if they hurt.',
      },
    ],
    level: [85, 100],
    adjustable: true,
  },
  {
    id: 'backing-vocal',
    name: 'Backing vocal',
    group: 'vocals',
    profile: 'voice',
    notes: [85, 1100],
    overtones: 12000,
    highPass: 150,
    lowPass: 12000,
    areas: [
      {
        name: 'Body',
        low: 150,
        high: 300,
        hint: 'Keep less of it than on the lead vocal, so the lead stays in front.',
      },
      {
        name: 'Presence',
        low: 3000,
        high: 5000,
        hint: 'Keep it a little lower than on the lead vocal.',
      },
      {
        name: 'Sibilance',
        low: 5000,
        high: 9000,
        hint: 'Several singers add up their S sounds. Cut if they hurt.',
      },
    ],
    level: [80, 95],
    adjustable: true,
  },
  {
    id: 'trumpet',
    name: 'Trumpet',
    group: 'horns',
    profile: 'sustained',
    notes: [185, 1050],
    overtones: 10000,
    highPass: 150,
    lowPass: 12000,
    areas: [
      {
        name: 'Body',
        low: 200,
        high: 500,
        hint: 'The fullness of the note.',
      },
      {
        name: 'Harsh',
        low: 2000,
        high: 4000,
        hint: 'Piercing on loud high notes. Cut here, or move the mic off-axis.',
      },
    ],
    level: [95, 110],
    adjustable: false,
  },
  {
    id: 'sax',
    name: 'Saxophone',
    group: 'horns',
    profile: 'sustained',
    notes: [100, 900],
    overtones: 10000,
    highPass: 100,
    lowPass: 12000,
    areas: [
      {
        name: 'Body',
        low: 150,
        high: 400,
        hint: 'The warmth of a tenor; less of it on an alto.',
      },
      {
        name: 'Honk',
        low: 800,
        high: 1500,
        hint: 'A nasal, honking sound. Cut a little if it sticks out.',
      },
      {
        name: 'Edge',
        low: 3000,
        high: 6000,
        hint: 'The reed and breath. Boost for a solo.',
      },
    ],
    level: [90, 105],
    adjustable: false,
  },
  {
    id: 'violin',
    name: 'Violin',
    group: 'horns',
    profile: 'sustained',
    notes: [196, 3000],
    overtones: 12000,
    highPass: 150,
    lowPass: null,
    areas: [
      {
        name: 'Body',
        low: 200,
        high: 400,
        hint: 'The wood of the instrument.',
      },
      {
        name: 'Scratch',
        low: 2000,
        high: 5000,
        hint: 'The bow on the strings. Cut here if it sounds scratchy.',
      },
      {
        name: 'Air',
        low: 8000,
        high: 12000,
        hint: 'The sheen of the strings.',
      },
    ],
    level: [80, 95],
    adjustable: false,
  },
];

export const instrumentById = (id: string): IInstrument =>
  INSTRUMENTS.find((instrument) => instrument.id === id) ?? INSTRUMENTS[0];

/** The instrument after `id` in check order, or null after the last one */
export const nextInstrument = (id: string): IInstrument | null => {
  const i = INSTRUMENTS.findIndex((instrument) => instrument.id === id);
  return INSTRUMENTS[i + 1] ?? null;
};

export type RangePart = 'below' | 'low' | 'notes' | 'overtones' | 'above';

/**
 * Where a frequency sits for an instrument: below its high-pass point, between
 * that and its lowest note, among its notes, in its overtones, or above them
 */
export const rangePart = (f: number, instrument: IInstrument): RangePart => {
  if (f < instrument.highPass) return 'below';
  if (f < instrument.notes[0]) return 'low';
  if (f <= instrument.notes[1]) return 'notes';
  if (f <= instrument.overtones) return 'overtones';
  return 'above';
};
