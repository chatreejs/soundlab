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
      'Watch sound live: a real-time analyzer, a spectrogram of the last 10 seconds and an input level meter with a clip light.',
    icon: <SoundOutlined />,
    path: MONITOR_PATH,
  },
  {
    key: 'spl',
    name: 'SPL',
    description:
      'Log sound level over time: Fast, Slow, peak and rolling Leq in Z, A or C, with a limit, history charts, L10/L50/L90 and CSV export.',
    icon: <DashboardOutlined />,
    path: SPL_PATH,
  },
  {
    key: 'rta',
    name: 'Calibrate Speaker',
    description:
      'Calibrate monitor speakers: measure loudness and the frequency curve from your mic, with a signal generator, a target curve and snapshots to compare.',
    icon: <ControlOutlined />,
    path: CALIBRATION_TOOL_PATH,
  },
  {
    key: 'measure',
    name: 'Measure',
    description:
      'Measure with a sine sweep: the impulse response, the frequency response with a room or gated window, the reverb time (RT60) per octave, and the delay and polarity between speakers.',
    icon: <ExperimentOutlined />,
    path: MEASURE_PATH,
  },
  {
    key: 'room',
    name: 'Room modes',
    description:
      'Work out the bass frequencies a room boosts and cancels from its size, see where your seat sits in them, and find the Schroeder frequency.',
    icon: <BorderOutlined />,
    path: ROOM_PATH,
  },
  {
    key: 'noise',
    name: 'Noise rating',
    description:
      "Rate a room's background noise against the NC and NR curves from octave band levels, and compare it with what studios, theaters and offices aim for.",
    icon: <AudioMutedOutlined />,
    path: NOISE_PATH,
  },
  {
    key: 'manual',
    name: 'Manual',
    description:
      'How the app measures, in plain words: decibels, calibration, Fast, Slow and Leq, A and C weighting, the analyzer, test signals, room modes and reverb time, with formulas and example charts.',
    icon: <BookOutlined />,
    path: MANUAL_PATH,
  },
];
