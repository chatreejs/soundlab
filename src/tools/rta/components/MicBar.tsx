import { Alert, Card } from 'antd';

import { useEngineStatus } from '../audio/engineContext';
import LevelMeter from './LevelMeter';

interface IMicBarProps {
  /** Shows the horizontal input meter. Off where the page has its own. */
  meter?: boolean;
}

/**
 * The input meter and any mic error. The mic's start button and settings are
 * in the header's `MicControl`.
 */
const MicBar: React.FC<IMicBarProps> = ({ meter = true }) => {
  const status = useEngineStatus();
  const error =
    status.mic === 'error' && status.error ? (
      <Alert type="error" showIcon message={status.error} />
    ) : null;
  if (!meter) return error;
  return (
    <Card size="small">
      <LevelMeter />
      {error && <div style={{ marginTop: 12 }}>{error}</div>}
    </Card>
  );
};

export default MicBar;
