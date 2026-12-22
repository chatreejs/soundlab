import { faCircleCheck } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Button, Card, Flex, Typography } from 'antd';

import { INSTRUMENT_GROUPS, INSTRUMENTS } from '../dsp/instruments';

const { Text } = Typography;

interface IInstrumentPickerProps {
  value: string;
  /** Instruments already on the sheet get a check mark */
  saved: Record<string, unknown>;
  onChange: (id: string) => void;
}

/** Every instrument as a button, grouped, in check order */
const InstrumentPicker: React.FC<IInstrumentPickerProps> = ({
  value,
  saved,
  onChange,
}) => (
  <Card size="small" title="Instrument">
    <Flex vertical gap="middle">
      {INSTRUMENT_GROUPS.map((group) => (
        <div key={group.key}>
          <Text type="secondary" style={{ fontSize: 12 }}>
            {group.name}
          </Text>
          <Flex wrap gap={6} style={{ marginTop: 4 }}>
            {INSTRUMENTS.filter((i) => i.group === group.key).map((i) => (
              <Button
                key={i.id}
                size="small"
                type={i.id === value ? 'primary' : 'default'}
                icon={
                  saved[i.id] ? (
                    <FontAwesomeIcon icon={faCircleCheck} />
                  ) : undefined
                }
                onClick={() => onChange(i.id)}
              >
                {i.name}
              </Button>
            ))}
          </Flex>
        </div>
      ))}
    </Flex>
  </Card>
);

export default InstrumentPicker;
