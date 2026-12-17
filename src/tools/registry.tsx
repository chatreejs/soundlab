import {
  BookOutlined,
  ControlOutlined,
  DashboardOutlined,
  SoundOutlined,
} from '@ant-design/icons';

import { MANUAL_PATH } from './manual/paths';
import { MONITOR_PATH } from './monitor/paths';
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
    name: 'RTA monitor',
    description:
      'Watch sound live: a real-time analyzer, a spectrogram of the last 10 seconds and an input level meter with a clip light.',
    icon: <SoundOutlined />,
    path: MONITOR_PATH,
  },
  {
    key: 'spl',
    name: 'SPL meter',
    description:
      'Log sound level over time: Fast, Slow, peak and rolling Leq in Z, A or C, with a limit, history charts, L10/L50/L90 and CSV export.',
    icon: <DashboardOutlined />,
    path: SPL_PATH,
  },
  {
    key: 'rta',
    name: 'Monitor calibration',
    description:
      'Calibrate monitor speakers: measure loudness and the frequency curve from your mic, with a signal generator, a target curve and snapshots to compare.',
    icon: <ControlOutlined />,
    path: CALIBRATION_TOOL_PATH,
  },
  {
    key: 'manual',
    name: 'Manual',
    description:
      'How the app measures, in plain words: decibels, calibration, Fast, Slow and Leq, A and C weighting, the analyzer, pink noise and test signals, with formulas and example charts.',
    icon: <BookOutlined />,
    path: MANUAL_PATH,
  },
];
