import {
  faBook,
  faCouch,
  faChartColumn,
  faCube,
  faDrum,
  faFilter,
  faFlask,
  faGauge,
  faMicrophone,
  faMicrophoneSlash,
  faSliders,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';

import { EQ_PATH } from './eq/paths';
import { MANUAL_PATH } from './manual/paths';
import { MEASURE_PATH } from './measure/paths';
import { MIC_PATH } from './mic/paths';
import { MONITOR_PATH } from './monitor/paths';
import { NOISE_PATH } from './noise/paths';
import { PLACEMENT_PATH } from './placement/paths';
import { ROOM_PATH } from './room/paths';
import { CALIBRATION_TOOL_PATH } from './rta/paths';
import { SOUNDCHECK_PATH } from './soundcheck/paths';
import { SPL_PATH } from './spl/paths';

export type ToolSection = 'live' | 'rehearsal' | 'room' | 'calibration';

/** The menu's sections, in order. Tools without a section come after them. */
export const SECTIONS: { key: ToolSection; name: string }[] = [
  { key: 'live', name: 'Live monitoring' },
  { key: 'rehearsal', name: 'Rehearsal room' },
  { key: 'room', name: 'Acoustic measurement' },
  { key: 'calibration', name: 'Calibration' },
];

export interface ISoundLabTool {
  key: string;
  section?: ToolSection;
  name: string;
  description: string;
  icon: React.ReactNode;
  /** The tool's base path. Its routes live under `${path}/*`. */
  path: string;
}

/**
 * Every SoundLab tool, in menu order within its section. To add a tool, create
 * `src/tools/<tool>` with its routes and, if it keeps state, a reducer. Then
 * list it here with a section, mount its routes in `AppRoutes` and add its
 * reducer to the store.
 */
export const TOOLS: ISoundLabTool[] = [
  {
    key: 'monitor',
    section: 'live',
    name: 'RTA',
    description:
      'See which sounds are loud and which are quiet, right now. Shows what your mic hears as a live graph from deep bass to high treble, with a picture of the last few seconds and a volume meter.',
    icon: <FontAwesomeIcon icon={faChartColumn} />,
    path: MONITOR_PATH,
  },
  {
    key: 'spl',
    section: 'live',
    name: 'SPL',
    description:
      'Check how loud a place is and whether it is safe for your ears. Shows the volume in decibels as it changes, keeps a history, and warns you when it goes over your limit.',
    icon: <FontAwesomeIcon icon={faGauge} />,
    path: SPL_PATH,
  },
  {
    key: 'noise',
    section: 'live',
    name: 'Noise rating',
    description:
      'Check whether your room is quiet enough for recording, mixing or watching movies. Measures background noise such as air conditioning and traffic, and gives it a standard rating to compare with what studios aim for.',
    icon: <FontAwesomeIcon icon={faMicrophoneSlash} />,
    path: NOISE_PATH,
  },
  {
    key: 'soundcheck',
    section: 'rehearsal',
    name: 'Sound check',
    description:
      'Set up each instrument before the band plays. Shows how far to turn the gain, where the instrument sits from bass to treble with the frequencies to listen for, how loud it is in the room, and keeps a sheet of every channel.',
    icon: <FontAwesomeIcon icon={faDrum} />,
    path: SOUNDCHECK_PATH,
  },
  {
    key: 'measure',
    section: 'room',
    name: 'Measure',
    description:
      "Find out what your speakers and room do to the sound. Plays a short tone that rises from low to high, records it, then shows the speakers' tone, the echoes, how long the room rings, and whether left and right are in time and wired the right way.",
    icon: <FontAwesomeIcon icon={faFlask} />,
    path: MEASURE_PATH,
  },
  {
    key: 'eq',
    section: 'room',
    name: 'EQ suggestions',
    description:
      'Get the EQ settings that fix the bass peaks Measure found. Lists the filters to set, shows the sound before and after, and saves them for Equalizer APO, a miniDSP or any parametric EQ.',
    icon: <FontAwesomeIcon icon={faFilter} />,
    path: EQ_PATH,
  },
  {
    key: 'room',
    section: 'room',
    name: 'Room modes',
    description:
      "Find out which bass notes your room will make too loud or too quiet, before you measure anything. Enter the room's size and it lists those notes and shows the best place for your seat.",
    icon: <FontAwesomeIcon icon={faCube} />,
    path: ROOM_PATH,
  },
  {
    key: 'placement',
    section: 'room',
    name: 'Speaker placement',
    description:
      'Find where your seat, desk and speakers should go, before you measure, even with the desk in a corner. Shows the room in 3D with the spots where sound bounces toward you, predicts the bass at your seat, and maps where in the room the bass is smoothest.',
    icon: <FontAwesomeIcon icon={faCouch} />,
    path: PLACEMENT_PATH,
  },
  {
    key: 'mic',
    section: 'calibration',
    name: 'Calibrate Mic',
    description:
      'Make the app read real decibels, the same as a sound level meter. Plays a test noise, then you type what your meter shows. Every tool then shows levels in dB SPL, and a live meter lets you check the result.',
    icon: <FontAwesomeIcon icon={faMicrophone} />,
    path: MIC_PATH,
  },
  {
    key: 'rta',
    section: 'calibration',
    name: 'Calibrate Speaker',
    description:
      'Make your speakers sound balanced, with no bass or treble too loud or too quiet. Plays test sounds, shows how your speakers sound at your seat, and compares that with an ideal curve.',
    icon: <FontAwesomeIcon icon={faSliders} />,
    path: CALIBRATION_TOOL_PATH,
  },
  {
    key: 'manual',
    name: 'Manual',
    description:
      'Learn how sound measurement works, in plain words. Explains decibels, loudness, bass and treble, rooms and echoes, with formulas and example charts.',
    icon: <FontAwesomeIcon icon={faBook} />,
    path: MANUAL_PATH,
  },
];

/** The tools in one section, or the ones in none */
export const toolsIn = (section: ToolSection | undefined): ISoundLabTool[] =>
  TOOLS.filter((tool) => tool.section === section);
