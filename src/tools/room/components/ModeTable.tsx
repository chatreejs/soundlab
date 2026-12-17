import { Card, Segmented, Table, Tag } from 'antd';
import { useMemo, useState } from 'react';

import {
  axialDimension,
  IRoomMode,
  ModeKind,
  orderLabel,
  stackedModes,
} from '../dsp/roomModes';

type Filter = 'axial' | 'tangential' | 'all';

const SHOWN: Record<Filter, ModeKind[]> = {
  axial: ['axial'],
  tangential: ['axial', 'tangential'],
  all: ['axial', 'tangential', 'oblique'],
};

const KIND_COLORS: Record<ModeKind, string> = {
  axial: 'blue',
  tangential: 'orange',
  oblique: 'green',
};

interface IModeTableProps {
  modes: IRoomMode[];
}

/** The modes as a list, with the axial ones that stack up marked */
const ModeTable: React.FC<IModeTableProps> = ({ modes }) => {
  const [filter, setFilter] = useState<Filter>('tangential');

  const stacked = useMemo(() => {
    const partners = new Map<IRoomMode, IRoomMode[]>();
    for (const [a, b] of stackedModes(modes)) {
      partners.set(a, [...(partners.get(a) ?? []), b]);
      partners.set(b, [...(partners.get(b) ?? []), a]);
    }
    return partners;
  }, [modes]);

  const rows = modes.filter((mode) => SHOWN[filter].includes(mode.kind));

  return (
    <Card
      size="small"
      title="Mode list"
      extra={
        <Segmented<Filter>
          size="small"
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'axial', label: 'Axial' },
            { value: 'tangential', label: '+ Tangential' },
            { value: 'all', label: 'All' },
          ]}
        />
      }
    >
      <Table<IRoomMode>
        size="small"
        rowKey={orderLabel}
        dataSource={rows}
        pagination={{ pageSize: 12, hideOnSinglePage: true }}
        columns={[
          {
            title: 'Frequency',
            render: (_, mode) => `${mode.frequency.toFixed(1)} Hz`,
          },
          {
            title: 'Order (L,W,H)',
            render: (_, mode) => orderLabel(mode),
          },
          {
            title: 'Kind',
            render: (_, mode) => (
              <Tag color={KIND_COLORS[mode.kind]} bordered={false}>
                {mode.kind}
                {mode.kind === 'axial' ? `, ${axialDimension(mode)}` : ''}
              </Tag>
            ),
          },
          {
            title: 'Note',
            render: (_, mode) => {
              const partners = stacked.get(mode);
              return partners
                ? `Stacks with ${partners.map((m) => `${m.frequency.toFixed(0)} Hz`).join(', ')}`
                : '';
            },
          },
        ]}
      />
    </Card>
  );
};

export default ModeTable;
