import { ControlOutlined, SoundOutlined } from '@ant-design/icons';

import { MONITOR_PATH } from './monitor/paths';
import { CALIBRATION_TOOL_PATH } from './rta/paths';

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
    key: 'rta',
    name: 'Monitor calibration',
    description:
      'Calibrate monitor speakers: measure loudness and the frequency curve from your mic, with pink noise, a target curve and snapshots to compare.',
    icon: <ControlOutlined />,
    path: CALIBRATION_TOOL_PATH,
  },
];
