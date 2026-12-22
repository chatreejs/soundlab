import { Alert, Card, Col, Flex, Row, Table, Typography } from 'antd';
import { Link } from 'react-router-dom';
import styled from 'styled-components';

import { formatDb } from '@utils';

import { MIC_PATH } from '../../mic/paths';
import { useDisplayUnit } from '../../rta/hooks';
import { useSplLog } from '../../spl/audio/splContext';
import { weightingIndex } from '../../spl/dsp/levels';
import { IInstrument } from '../dsp/instruments';
import {
  allowedTime,
  ILevelZone,
  LEVEL_ZONES,
  LevelTone,
  levelZone,
} from '../dsp/levelGuide';
import { ILiveCheck, WINDOW_S } from '../hooks';

const { Text } = Typography;

const A = weightingIndex('A');

const TONE_COLORS: Record<LevelTone, string> = {
  ok: 'var(--sl-zone-ok)',
  near: 'var(--sl-zone-near)',
  over: 'var(--sl-zone-over)',
};

const Name = styled.div`
  font-size: 13px;
  color: var(--sl-text-secondary);
`;

const Big = styled.div`
  font-size: 40px;
  font-weight: 600;
  line-height: 1.1;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
`;

const zoneRange = (zone: ILevelZone, i: number): string => {
  const from = i === 0 ? null : LEVEL_ZONES[i - 1].below;
  if (from === null) return `under ${zone.below}`;
  if (!Number.isFinite(zone.below)) return `${from} and up`;
  return `${from}–${zone.below}`;
};

/** Where the level sits against what the instrument usually reaches */
const comparison = (level: number, [low, high]: [number, number]) => {
  if (level < low - 10)
    return 'well below what it usually reaches. Is it playing?';
  if (level < low) return 'a little quieter than usual.';
  if (level <= high) return 'about as loud as usual.';
  return 'louder than usual. If it has a volume knob, turn it down.';
};

interface ILevelCardProps {
  instrument: IInstrument;
  live: ILiveCheck;
}

/**
 * How loud the instrument is in the room, in dB(A), and how long the band
 * can play at that level
 */
const LevelCard: React.FC<ILevelCardProps> = ({ instrument, live }) => {
  const log = useSplLog(500);
  const { offset, calibrated } = useDisplayUnit();
  const show = (db: number | null) => (db === null ? null : db + offset);
  const level = show(live.level);
  const loudest = show(live.levelMax);
  const leq = calibrated ? show(log.leq('leq15', A)) : null;
  const zone = calibrated && loudest !== null ? levelZone(loudest) : null;
  const [low, high] = instrument.level;

  return (
    <Card size="small" title="Sound level guide">
      <Flex vertical gap="middle">
        {!calibrated && (
          <Alert
            type="warning"
            showIcon
            message="Calibrate the mic to see real levels"
            description={
              <>
                The guide compares levels in dB(A), so it needs a calibrated
                mic. Calibrate on the <Link to={MIC_PATH}>Calibrate Mic</Link>{' '}
                page. Gain and range work without it.
              </>
            }
          />
        )}
        <Row gutter={[16, 12]}>
          <Col xs={12} md={8}>
            <Name>Now, dB(A) Slow</Name>
            <Big>{calibrated ? formatDb(level) : '–'}</Big>
          </Col>
          <Col xs={12} md={8}>
            <Name>Loudest, last {WINDOW_S} s</Name>
            <Big style={{ color: zone ? TONE_COLORS[zone.tone] : undefined }}>
              {calibrated ? formatDb(loudest) : '–'}
            </Big>
          </Col>
          <Col xs={24} md={8}>
            <Name>Last 15 min, Leq</Name>
            <Big>{formatDb(leq)}</Big>
            <Text type="secondary" style={{ fontSize: 12 }}>
              {leq === null ? ' ' : `Allowed ${allowedTime(leq)} a day`}
            </Text>
          </Col>
        </Row>
        <Text>
          {instrument.name}: usually{' '}
          <Text strong>
            {low}–{high} dB(A)
          </Text>{' '}
          at about 1 m, played at song level
          {instrument.adjustable ? ' (through its amp or the PA)' : ''}.
          {calibrated && loudest !== null && (
            <> Here it is {comparison(loudest, instrument.level)}</>
          )}
        </Text>
        <Table
          size="small"
          rowKey="name"
          pagination={false}
          dataSource={LEVEL_ZONES}
          rowClassName={(row) => (row === zone ? 'ant-table-row-selected' : '')}
          columns={[
            {
              title: 'dB(A)',
              render: (_, row, i) => (
                <span style={{ whiteSpace: 'nowrap' }}>
                  {zoneRange(row, i)}
                </span>
              ),
            },
            {
              title: 'Level',
              dataIndex: 'name',
              render: (name: string, row) => (
                <Text strong style={{ color: TONE_COLORS[row.tone] }}>
                  {name}
                </Text>
              ),
            },
            { title: 'What to do', dataIndex: 'advice' },
          ]}
        />
        <Text type="secondary" style={{ fontSize: 13 }}>
          The times follow NIOSH: 8 hours a day at 85 dB(A), half as long for
          every 3 dB more. In a small room, set the drums first; the amps and
          the PA should sit at or below them, not above.
        </Text>
      </Flex>
    </Card>
  );
};

export default LevelCard;
