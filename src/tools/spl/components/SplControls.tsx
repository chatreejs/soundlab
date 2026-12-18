import { faDownload, faRotateRight } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Button, Card, Flex, InputNumber, Popconfirm, Typography } from 'antd';
import { useEffect, useState } from 'react';

import { downloadFile } from '@utils';

import { useAppDispatch, useDisplayUnit } from '../../rta/hooks';
import { useSplLog, useSplMeter } from '../audio/splContext';
import { msToDb, peakToDb, SPL_WEIGHTINGS } from '../dsp/levels';
import type { SplLog } from '../dsp/SplLog';
import { formatDuration } from '../format';
import { useSplState } from '../hooks';
import { setLimit } from '../slice';

const { Text } = Typography;

/** The time now, updated every second */
const useNow = (): number => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  return now;
};

/** Every logged second as CSV, with the calibration offset added */
const toCsv = (log: SplLog, offset: number): string => {
  const header = [
    'Time',
    ...SPL_WEIGHTINGS.flatMap((w) => [`L${w}eq 1 s`, `L${w}Fmax`, `L${w}peak`]),
  ];
  const level = (db: number) =>
    Number.isFinite(db) ? (db + offset).toFixed(1) : '';
  const rows = log.seconds.map((second) => [
    new Date(second.t).toISOString(),
    ...SPL_WEIGHTINGS.flatMap((_, w) => [
      level(msToDb(second.eq[w])),
      level(msToDb(second.fastMax[w])),
      level(peakToDb(second.peak[w])),
    ]),
  ]);
  return [header, ...rows].map((row) => row.join(',')).join('\n');
};

/** The clock, how long the log has run, the limit, reset and export */
const SplControls: React.FC = () => {
  const dispatch = useAppDispatch();
  const meter = useSplMeter();
  const log = useSplLog(1000);
  const { limit } = useSplState();
  const { offset, unit, calibrated } = useDisplayUnit();
  const now = useNow();
  const date = new Date(now);

  return (
    <Card size="small" style={{ height: '100%' }}>
      <Flex vertical gap="middle">
        <div>
          <div
            style={{
              fontSize: 36,
              fontWeight: 600,
              lineHeight: 1.1,
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {date.toLocaleTimeString([], { hour12: false })}
          </div>
          <Text type="secondary">
            {date.toLocaleDateString([], {
              weekday: 'long',
              day: 'numeric',
              month: 'long',
              year: 'numeric',
            })}
          </Text>
        </div>
        <Text>
          {log.startedAt
            ? `Logging since ${new Date(log.startedAt).toLocaleTimeString([], { hour12: false })}, ${formatDuration(log.seconds.length)} logged`
            : 'Start the mic to start logging'}
        </Text>
        <Flex align="center" gap="small" wrap>
          <Text type="secondary">Limit</Text>
          <InputNumber
            size="small"
            min={40}
            max={140}
            value={limit}
            onChange={(value) => value !== null && dispatch(setLimit(value))}
            suffix="dB"
            style={{ width: 110 }}
          />
          {!calibrated && (
            <Text type="secondary" style={{ fontSize: 12 }}>
              Applies after calibration
            </Text>
          )}
        </Flex>
        <Flex gap="small" wrap>
          <Popconfirm
            title="Clear the log and every max?"
            okText="Reset"
            onConfirm={() => meter.reset()}
          >
            <Button icon={<FontAwesomeIcon icon={faRotateRight} />}>
              Reset
            </Button>
          </Popconfirm>
          <Button
            icon={<FontAwesomeIcon icon={faDownload} />}
            disabled={!log.seconds.length}
            onClick={() =>
              downloadFile(
                toCsv(log, offset),
                `spl-${new Date().toISOString().slice(0, 19).replace(/:/g, '')}.csv`,
                'text/csv',
              )
            }
          >
            CSV ({unit})
          </Button>
        </Flex>
      </Flex>
    </Card>
  );
};

export default SplControls;
