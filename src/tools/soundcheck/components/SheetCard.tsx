import { faTrashCan, faXmark } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Button, Card, Popconfirm, Table, Typography } from 'antd';

import { formatDb, formatSignedDb } from '@utils';

import { GAIN_TARGETS } from '../dsp/instruments';
import { allowedTime } from '../dsp/levelGuide';
import { buildSheet, ISheetRow } from '../dsp/sheet';
import type { ISoundCheckResult } from '../slice';

const { Text } = Typography;

const GAIN_TEXT: Record<
  ISheetRow['gain'],
  { text: string; type?: 'success' | 'warning' | 'danger' }
> = {
  good: { text: 'Good', type: 'success' },
  'too-low': { text: 'Too low', type: 'warning' },
  'too-hot': { text: 'Too hot', type: 'warning' },
  clipping: { text: 'Clipping', type: 'danger' },
  silent: { text: 'No signal', type: 'warning' },
};

interface ISheetCardProps {
  results: Record<string, ISoundCheckResult>;
  onSelect: (id: string) => void;
  onRemove: (id: string) => void;
  onClear: () => void;
}

/** The saved check of every instrument, with each level against the drums */
const SheetCard: React.FC<ISheetCardProps> = ({
  results,
  onSelect,
  onRemove,
  onClear,
}) => {
  const sheet = buildSheet(results);

  return (
    <Card
      size="small"
      title="Sound check sheet"
      extra={
        <Popconfirm
          title="Clear the sheet?"
          okText="Clear"
          onConfirm={onClear}
          disabled={!sheet.rows.length}
        >
          <Button
            size="small"
            icon={<FontAwesomeIcon icon={faTrashCan} />}
            disabled={!sheet.rows.length}
          >
            Clear
          </Button>
        </Popconfirm>
      }
    >
      <Table<ISheetRow>
        size="small"
        rowKey={(row) => row.instrument.id}
        pagination={false}
        dataSource={sheet.rows}
        scroll={{ x: 'max-content' }}
        locale={{
          emptyText:
            'Check an instrument and save it to add it here. The sheet stays until you clear it.',
        }}
        columns={[
          {
            title: 'Instrument',
            render: (_, row) => (
              <Button
                type="link"
                size="small"
                style={{ padding: 0 }}
                onClick={() => onSelect(row.instrument.id)}
              >
                {row.instrument.name}
              </Button>
            ),
          },
          {
            title: 'Peak (dBFS)',
            align: 'right',
            render: (_, row) => formatDb(row.result.peak),
          },
          {
            title: 'Gain',
            render: (_, row) => {
              const { text, type } = GAIN_TEXT[row.gain];
              const [min, max] = GAIN_TARGETS[row.instrument.profile].peak;
              return (
                <Text
                  type={type}
                  title={`Peaks should land ${min} to ${max} dBFS`}
                >
                  {text}
                </Text>
              );
            },
          },
          {
            title: 'Level (dB(A))',
            align: 'right',
            render: (_, row) => formatDb(row.result.level),
          },
          {
            title: 'vs drums',
            align: 'right',
            render: (_, row) =>
              row.vsDrums === null ? (
                '–'
              ) : (
                <Text type={row.tooLoud ? 'danger' : undefined}>
                  {formatSignedDb(row.vsDrums)} dB
                </Text>
              ),
          },
          {
            title: 'Note',
            render: (_, row) =>
              row.tooLoud ? (
                <Text type="danger">
                  Louder than the drums: turn it down about{' '}
                  {Math.round(row.vsDrums ?? 0)} dB
                </Text>
              ) : row.gain === 'good' ? (
                ''
              ) : (
                <Text type="secondary">Check the gain again</Text>
              ),
          },
          {
            title: '',
            width: 40,
            render: (_, row) => (
              <Button
                type="text"
                size="small"
                aria-label={`Remove ${row.instrument.name}`}
                icon={<FontAwesomeIcon icon={faXmark} />}
                onClick={() => onRemove(row.instrument.id)}
              />
            ),
          },
        ]}
      />
      {sheet.loudest !== null && (
        <Text type="secondary" style={{ display: 'block', marginTop: 12 }}>
          The loudest instrument reached {formatDb(sheet.loudest)} dB(A). The
          whole band together is louder still: a full band at that level allows
          about {allowedTime(sheet.loudest)} a day without earplugs.
        </Text>
      )}
    </Card>
  );
};

export default SheetCard;
