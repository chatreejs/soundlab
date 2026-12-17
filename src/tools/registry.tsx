import {
  AudioMutedOutlined,
  BookOutlined,
  BorderOutlined,
  ControlOutlined,
  DashboardOutlined,
  ExperimentOutlined,
  SoundOutlined,
} from '@ant-design/icons';

import { MANUAL_PATH } from './manual/paths';
import { MEASURE_PATH } from './measure/paths';
import { MONITOR_PATH } from './monitor/paths';
import { NOISE_PATH } from './noise/paths';
import { ROOM_PATH } from './room/paths';
import { CALIBRATION_TOOL_PATH } from './rta/paths';
import { SPL_PATH } from './spl/paths';

export interface ISoundLabTool {
  key: string;
  name: string;
  description: string;
  icon: React.ReactNode;
  /** The tool's base path. Its routes live under `${path}/*`. */
  path: string;
}

/**
 * Every SoundLab tool, in menu order. To add a tool, create `src/tools/<tool>`
 * with its routes and, if it keeps state, a reducer. Then list it here, mount
 * its routes in `AppRoutes` and add its reducer to the store.
 */
export const TOOLS: ISoundLabTool[] = [
  {
    key: 'monitor',
    name: 'RTA',
    description:
      'See which sounds are loud and which are quiet, right now. Shows what your mic hears as a live graph from deep bass to high treble, with a picture of the last few seconds and a volume meter.',
    icon: <SoundOutlined />,
    path: MONITOR_PATH,
  },
  {
    key: 'spl',
    name: 'SPL',
    description:
      'Check how loud a place is and whether it is safe for your ears. Shows the volume in decibels as it changes, keeps a history, and warns you when it goes over your limit.',
    icon: <DashboardOutlined />,
    path: SPL_PATH,
  },
  {
    key: 'rta',
    name: 'Calibrate Speaker',
    description:
      'Make your speakers sound balanced, with no bass or treble too loud or too quiet. Plays test sounds, shows how your speakers sound at your seat, and compares that with an ideal curve. It also sets up your mic so volumes read in real decibels.',
    icon: <ControlOutlined />,
    path: CALIBRATION_TOOL_PATH,
  },
  {
    key: 'measure',
    name: 'Measure',
    description:
      "Find out what your speakers and room do to the sound. Plays a short tone that rises from low to high, records it, then shows the speakers' tone, the echoes, how long the room rings, and whether left and right are in time and wired the right way.",
    icon: <ExperimentOutlined />,
    path: MEASURE_PATH,
  },
  {
    key: 'room',
    name: 'Room modes',
    description:
      "Find out which bass notes your room will make too loud or too quiet, before you measure anything. Enter the room's size and it lists those notes and shows the best place for your seat.",
    icon: <BorderOutlined />,
    path: ROOM_PATH,
  },
  {
    key: 'noise',
    name: 'Noise rating',
    description:
      'Check whether your room is quiet enough for recording, mixing or watching movies. Measures background noise such as air conditioning and traffic, and gives it a standard rating to compare with what studios aim for.',
    icon: <AudioMutedOutlined />,
    path: NOISE_PATH,
  },
  {
    key: 'manual',
    name: 'Manual',
    description:
      'Learn how sound measurement works, in plain words. Explains decibels, loudness, bass and treble, rooms and echoes, with formulas and example charts.',
    icon: <BookOutlined />,
    path: MANUAL_PATH,
  },
];
