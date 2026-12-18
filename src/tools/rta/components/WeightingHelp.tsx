import { faCircleQuestion } from '@fortawesome/free-regular-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Button, Popover, Typography } from 'antd';

const { Paragraph, Text } = Typography;

const content = (
  <div style={{ maxWidth: 300 }}>
    <Paragraph style={{ marginBottom: 8 }}>
      A weighting turns some frequencies down before the level is added up, the
      way a sound level meter does.
    </Paragraph>
    <Paragraph style={{ marginBottom: 8 }}>
      <Text strong>Z (zero)</Text> is flat: every frequency counts the same. Use
      it to see the real frequency curve and to compare speakers.
    </Paragraph>
    <Paragraph style={{ marginBottom: 8 }}>
      <Text strong>A</Text> follows how the ear hears quiet sound. It cuts the
      bass hard (−19 dB at 100 Hz, −39 dB at 31.5 Hz) and a little of the top.
      Use it for noise and for how loud a room sounds at low volume.
    </Paragraph>
    <Paragraph style={{ marginBottom: 0 }}>
      <Text strong>C</Text> is almost flat. It cuts only the deepest bass and
      the highest treble (−3 dB at 31.5 Hz and 8 kHz). Use it to set monitor
      level, such as 79 or 85 dB C, because it still counts the bass.
    </Paragraph>
  </div>
);

/** A "?" button that explains Z, A and C weighting. It opens on a tap, so it works on a phone. */
const WeightingHelp: React.FC = () => (
  <Popover title="Z, A and C weighting" content={content} trigger="click">
    <Button
      type="text"
      size="small"
      aria-label="What Z, A and C weighting mean"
      icon={
        <FontAwesomeIcon
          icon={faCircleQuestion}
          style={{ color: 'var(--sl-text-tertiary)' }}
        />
      }
      style={{ width: 20, height: 20, minWidth: 20 }}
    />
  </Popover>
);

export default WeightingHelp;
