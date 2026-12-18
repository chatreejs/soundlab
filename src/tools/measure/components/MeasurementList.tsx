import { faDownload, faTrashCan } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  Button,
  Card,
  Checkbox,
  Empty,
  Flex,
  Tag,
  Tooltip,
  Typography,
} from 'antd';

import { downloadFile } from '@utils';

import { encodeWav } from '../dsp/wav';
import { useMeasurer, useMeasureState } from '../audio/measureContext';
import type { IMeasurement } from '../audio/SweepMeasurer';

const { Text } = Typography;

/** Below this, T30 and the deep bass become unreliable */
const LOW_PEAK_TO_NOISE = 45;

const exportWav = (m: IMeasurement) => {
  const wav = encodeWav(m.ir.subarray(m.zero), m.sampleRate);
  downloadFile(
    wav,
    `soundlab-ir-${m.name.replace(/\s+/g, '-').toLowerCase()}.wav`,
    'audio/wav',
  );
};

/** The measurements, to show, hide, rename, export or delete */
const MeasurementList: React.FC = () => {
  const measurer = useMeasurer();
  const { measurements } = useMeasureState();

  return (
    <Card size="small" title="Measurements">
      {measurements.length === 0 ? (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description="Press Measure to add one. Measurements are kept until the page reloads."
        />
      ) : (
        <Flex vertical gap="small">
          {measurements.map((m) => (
            <Flex key={m.id} align="center" gap="small">
              <Checkbox
                checked={m.visible}
                onChange={(e) =>
                  measurer.update(m.id, { visible: e.target.checked })
                }
              />
              <span
                style={{
                  width: 12,
                  height: 12,
                  borderRadius: 2,
                  background: m.color,
                  flexShrink: 0,
                }}
              />
              <div style={{ flex: 1, minWidth: 0 }}>
                <Text
                  editable={{
                    onChange: (name) =>
                      name.trim() && measurer.update(m.id, { name }),
                  }}
                  style={{ marginBottom: 0 }}
                >
                  {m.name}
                </Text>
                <div>
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    {m.delayMs.toFixed(1)} ms · {Math.round(m.peakToNoise)} dB
                    above noise
                  </Text>{' '}
                  {m.clipped && (
                    <Tooltip title="The mic input reached full scale. Lower the sweep level or the mic volume.">
                      <Tag color="red" bordered={false}>
                        Clipped
                      </Tag>
                    </Tooltip>
                  )}
                  {m.peakToNoise < LOW_PEAK_TO_NOISE && (
                    <Tooltip title="Little above the room noise. Use a longer or louder sweep, or a quieter room.">
                      <Tag color="orange" bordered={false}>
                        Noisy
                      </Tag>
                    </Tooltip>
                  )}
                </div>
              </div>
              <Tooltip title="Download the impulse response as WAV">
                <Button
                  size="small"
                  type="text"
                  icon={<FontAwesomeIcon icon={faDownload} />}
                  onClick={() => exportWav(m)}
                />
              </Tooltip>
              <Tooltip title="Delete">
                <Button
                  size="small"
                  type="text"
                  danger
                  icon={<FontAwesomeIcon icon={faTrashCan} />}
                  onClick={() => measurer.remove(m.id)}
                />
              </Tooltip>
            </Flex>
          ))}
          <Text type="secondary" style={{ fontSize: 12 }}>
            The delay includes the device&apos;s own audio delay, so compare it
            between measurements: 1 ms more is 34 cm further away.
          </Text>
        </Flex>
      )}
    </Card>
  );
};

export default MeasurementList;
