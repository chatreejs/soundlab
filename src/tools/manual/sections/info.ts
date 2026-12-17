/** The sections of each part of the manual, for the table of contents */

export const LEVEL_SECTIONS = [
  { id: 'decibels', title: 'Sound, pressure and decibels' },
  { id: 'adding', title: 'Adding sound levels' },
  { id: 'rms-peak', title: 'RMS and peak' },
  { id: 'dbfs', title: 'dBFS: levels inside the computer' },
  { id: 'calibration', title: 'Mic calibration: from dBFS to dB SPL' },
];

export const TIME_SECTIONS = [
  { id: 'time-weighting', title: 'Fast and Slow: how a meter follows sound' },
  { id: 'leq', title: 'Leq: the average level' },
  { id: 'statistics', title: 'L10, L50 and L90' },
  { id: 'exposure', title: 'Hearing safety' },
];

export const FREQUENCY_SECTIONS = [
  { id: 'frequency', title: 'Frequency and octaves' },
  { id: 'weighting', title: 'A, C and Z weighting' },
  { id: 'analyzer', title: 'How the analyzer splits frequencies' },
  { id: 'pink-noise', title: 'Pink noise and white noise' },
  { id: 'test-signals', title: 'Tones, sweeps and stereo noise' },
  { id: 'target', title: 'Target curves and the target error' },
  { id: 'generic-mic', title: 'What a generic mic can and cannot do' },
];

export const ROOM_SECTIONS = [
  { id: 'room-modes', title: 'Room modes' },
  { id: 'impulse-response', title: 'The impulse response' },
  { id: 'reverb-time', title: 'Reverb time (RT60)' },
];
