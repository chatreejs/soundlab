import {
  faArrowDown,
  faArrowUp,
  faDownload,
  faTrashCan,
  faUpload,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  App,
  Button,
  Card,
  Empty,
  Flex,
  Popconfirm,
  Segmented,
  Select,
  Space,
  Switch,
  Table,
  Tooltip,
  Typography,
  Upload,
} from 'antd';
import HighchartsReact from 'highcharts-react-official';
import { useMemo, useState } from 'react';

import { Highcharts } from '@components';
import { downloadFile, formatDateTime, formatDb, formatSignedDb } from '@utils';
import {
  bandPoints,
  bandTooltip,
  frequencyAxis,
  rangePoints,
} from '../chartOptions';
import { snapshotColor, TARGET_COLOR, TOLERANCE_COLOR } from '../colors';
import Swatch from '../components/Swatch';
import { bandsFor, Resolution, RESOLUTIONS } from '../dsp/bands';
import { weightedLevel } from '../dsp/weighting';
import {
  parseSnapshotBackup,
  snapshotsToCsv,
  snapshotsToJson,
} from '../exchange';
import { useAppDispatch, useDisplayUnit, useRtaState } from '../hooks';
import type { ISnapshot } from '../interfaces';
import { bandLevels, levelsToPower } from '../levels';
import { AVERAGING_NAMES } from '../options';
import {
  clearSnapshots,
  deleteSnapshot,
  importSnapshots,
  MAX_SNAPSHOTS,
  moveSnapshot,
  setAnalyzer,
  setTarget,
  updateSnapshot,
} from '../slice';
import { targetView } from '../view';

const { Text } = Typography;

const fileStamp = () => new Date().toISOString().slice(0, 10);

/** The saved curves page, to compare, rename, reorder, export and import them */
const Snapshots: React.FC = () => {
  const { message } = App.useApp();
  const dispatch = useAppDispatch();
  const { snapshots, analyzer, calibration, target } = useRtaState();
  const { offset, unit } = useDisplayUnit();
  const { resolution, curveWeighting } = analyzer;
  const [referenceId, setReferenceId] = useState<string | null>(null);
  const reference = snapshots.find((s) => s.id === referenceId) ?? null;
  const bands = bandsFor(resolution);

  const options = useMemo((): Highcharts.Options => {
    const levelsOf = (snapshot: ISnapshot) =>
      bandLevels(
        levelsToPower(snapshot.levels),
        resolution,
        curveWeighting,
        offset,
      );
    const referenceLevels = reference ? levelsOf(reference) : null;
    const relativeUnit = referenceLevels ? 'dB' : unit;
    const relative = (levels: (number | null)[]) =>
      referenceLevels
        ? levels.map((v, j) => {
            const r = referenceLevels[j];
            return v === null || r === null ? null : v - r;
          })
        : levels;

    const shown = snapshots
      .map((snapshot, i) => ({ snapshot, color: snapshotColor(i) }))
      .filter(({ snapshot }) => snapshot.visible || snapshot === reference);

    // With an auto level, the target lines up with the reference snapshot.
    // Without a reference, it lines up with the first snapshot on the chart.
    const alignTo = reference ?? shown[0]?.snapshot ?? null;
    const view = alignTo ? targetView(bands, levelsOf(alignTo), target) : null;
    const targetSeries: Highcharts.SeriesOptionsType[] = view
      ? [
          {
            type: 'arearange',
            id: 'tolerance',
            name: `Target ±${target.tolerance} dB`,
            data: rangePoints(
              bands,
              view.tolerance.map((range, j) => {
                const r = referenceLevels ? referenceLevels[j] : 0;
                return range === null || r === null
                  ? null
                  : [range[0] - r, range[1] - r];
              }),
            ),
            color: TOLERANCE_COLOR,
            fillColor: TOLERANCE_COLOR,
            lineWidth: 0,
            enableMouseTracking: false,
            zIndex: 0,
          },
          {
            type: 'line',
            id: 'target',
            name: 'Target',
            color: TARGET_COLOR,
            dashStyle: 'Dash',
            lineWidth: 2,
            data: bandPoints(bands, relative(view.levels)),
            zIndex: 4,
          },
        ]
      : [];

    return {
      chart: { height: 420 },
      plotOptions: { series: { animation: false } },
      xAxis: frequencyAxis(bands),
      yAxis: {
        title: {
          text: referenceLevels
            ? `Difference from ${reference?.name} (dB)`
            : unit,
        },
        tickInterval: referenceLevels ? 3 : 10,
        plotLines: referenceLevels
          ? [{ value: 0, color: TARGET_COLOR, width: 1, zIndex: 3 }]
          : [],
      },
      tooltip: bandTooltip(bands, relativeUnit),
      series: [
        ...targetSeries,
        ...shown.map(({ snapshot, color }): Highcharts.SeriesOptionsType => ({
          type: 'line',
          id: snapshot.id,
          name: snapshot.name,
          color,
          data: bandPoints(bands, relative(levelsOf(snapshot))),
          zIndex: 2,
        })),
      ],
    };
  }, [
    snapshots,
    reference,
    bands,
    resolution,
    curveWeighting,
    offset,
    unit,
    target,
  ]);

  // Compare each snapshot with the target separately, at the chart's
  // resolution. With an auto level, the target lines up with that snapshot.
  const errors = useMemo(
    () =>
      new Map(
        snapshots.map((snapshot) => {
          const levels = bandLevels(
            levelsToPower(snapshot.levels),
            resolution,
            curveWeighting,
            offset,
          );
          const view = targetView(bands, levels, target);
          return [snapshot.id, view?.summary ?? null];
        }),
      ),
    [snapshots, bands, resolution, curveWeighting, offset, target],
  );

  const exportCsv = () =>
    downloadFile(
      snapshotsToCsv(
        snapshots.filter((s) => s.visible),
        resolution,
        offset,
        unit,
      ),
      `rta-snapshots-1-${resolution}-octave-${fileStamp()}.csv`,
      'text/csv',
    );

  const exportJson = () =>
    downloadFile(
      snapshotsToJson(snapshots, calibration.offset),
      `rta-snapshots-${fileStamp()}.json`,
      'application/json',
    );

  const importJson = async (file: File) => {
    try {
      const items = parseSnapshotBackup(await file.text());
      const before = snapshots.length;
      dispatch(importSnapshots(items));
      const room = MAX_SNAPSHOTS - before;
      void message.info(
        items.length > room
          ? `Imported ${room} of ${items.length}: there is room for ${MAX_SNAPSHOTS} snapshots.`
          : `Imported ${items.length} snapshot${items.length === 1 ? '' : 's'}.`,
      );
    } catch (error) {
      void message.error(
        error instanceof SyntaxError
          ? 'This is not a JSON file.'
          : (error as Error).message,
      );
    }
  };

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Card
        size="small"
        title="Compare"
        extra={
          <Flex wrap gap="small" align="center">
            <Space size={4}>
              <Switch
                size="small"
                checked={target.enabled}
                onChange={(enabled) => dispatch(setTarget({ enabled }))}
              />
              <Text>Target</Text>
            </Space>
            <Segmented<Resolution>
              size="small"
              options={RESOLUTIONS.map((r) => ({ label: `1/${r}`, value: r }))}
              value={resolution}
              onChange={(value) => dispatch(setAnalyzer({ resolution: value }))}
            />
            <Select<string>
              size="small"
              style={{ width: 200 }}
              value={reference?.id ?? 'none'}
              onChange={(value) =>
                setReferenceId(value === 'none' ? null : value)
              }
              options={[
                { label: 'Absolute levels', value: 'none' },
                ...snapshots.map((s) => ({
                  label: `Relative to ${s.name}`,
                  value: s.id,
                })),
              ]}
            />
          </Flex>
        }
      >
        {snapshots.length ? (
          <HighchartsReact
            highcharts={Highcharts}
            options={options}
            updateArgs={[true, true, false]}
          />
        ) : (
          <Empty description="Capture snapshots on the Analyzer page to compare them here." />
        )}
      </Card>

      <Card
        size="small"
        title={`Snapshots (${snapshots.length} of ${MAX_SNAPSHOTS})`}
        extra={
          <Flex wrap gap="small">
            <Button
              size="small"
              icon={<FontAwesomeIcon icon={faDownload} />}
              disabled={!snapshots.some((s) => s.visible)}
              onClick={exportCsv}
            >
              CSV
            </Button>
            <Button
              size="small"
              icon={<FontAwesomeIcon icon={faDownload} />}
              disabled={!snapshots.length}
              onClick={exportJson}
            >
              Backup
            </Button>
            <Upload
              accept=".json,application/json"
              showUploadList={false}
              beforeUpload={(file) => {
                void importJson(file);
                return false;
              }}
            >
              <Button size="small" icon={<FontAwesomeIcon icon={faUpload} />}>
                Import
              </Button>
            </Upload>
            <Popconfirm
              title="Delete every snapshot?"
              okText="Delete all"
              okButtonProps={{ danger: true }}
              onConfirm={() => dispatch(clearSnapshots())}
              disabled={!snapshots.length}
            >
              <Button
                size="small"
                danger
                icon={<FontAwesomeIcon icon={faTrashCan} />}
                disabled={!snapshots.length}
              >
                Delete all
              </Button>
            </Popconfirm>
          </Flex>
        }
      >
        <Table<ISnapshot>
          rowKey="id"
          size="small"
          pagination={false}
          dataSource={snapshots}
          scroll={{ x: 'max-content' }}
          locale={{ emptyText: 'No snapshots yet' }}
          columns={[
            {
              title: 'Show',
              key: 'visible',
              width: 64,
              render: (_, snapshot) => (
                <Switch
                  size="small"
                  checked={snapshot.visible}
                  onChange={(visible) =>
                    dispatch(updateSnapshot({ id: snapshot.id, visible }))
                  }
                />
              ),
            },
            {
              title: 'Name',
              key: 'name',
              render: (_, snapshot, i) => (
                <Space>
                  <Swatch color={snapshotColor(i)} />
                  <Text
                    editable={{
                      maxLength: 40,
                      onChange: (name) =>
                        name.trim() &&
                        dispatch(
                          updateSnapshot({
                            id: snapshot.id,
                            name: name.trim(),
                          }),
                        ),
                    }}
                    style={{ marginBottom: 0 }}
                  >
                    {snapshot.name}
                  </Text>
                </Space>
              ),
            },
            {
              title: `Level (Z)`,
              key: 'level',
              align: 'right',
              render: (_, snapshot) =>
                `${formatDb(weightedLevel(levelsToPower(snapshot.levels), 'Z') + offset)} ${unit}`,
            },
            {
              title: (
                <Tooltip
                  title={`Mean square error (MSE) of the snapshot against the target, over the target's range at 1/${resolution} octave. RMS is its square root in dB, which is the typical distance from the target.`}
                >
                  <span>Target error</span>
                </Tooltip>
              ),
              key: 'error',
              render: (_, snapshot) => {
                if (!target.enabled) {
                  return <Text type="secondary">Target off</Text>;
                }
                const error = errors.get(snapshot.id);
                if (!error) return <Text type="secondary">–</Text>;
                const worstBand = bands[error.worstIndex]?.label;
                return (
                  <Space direction="vertical" size={0}>
                    <Text>
                      MSE {formatDb(error.rms ** 2)} dB²{' '}
                      <Text type="secondary">
                        · RMS ±{formatDb(error.rms)} dB
                      </Text>
                    </Text>
                    <Text type="secondary" style={{ fontSize: 12 }}>
                      {error.within} of {error.total} bands within ±
                      {target.tolerance} dB · worst{' '}
                      {formatSignedDb(error.worst)} dB
                      {worstBand ? ` at ${worstBand} Hz` : ''}
                    </Text>
                  </Space>
                );
              },
            },
            {
              title: 'Averaging',
              key: 'averaging',
              render: (_, snapshot) => (
                <Text type="secondary">
                  {AVERAGING_NAMES[snapshot.averaging]} ·{' '}
                  {snapshot.seconds.toFixed(1)} s
                </Text>
              ),
            },
            {
              title: 'Captured',
              key: 'createdAt',
              render: (_, snapshot) => (
                <Text type="secondary">
                  {formatDateTime(snapshot.createdAt)}
                </Text>
              ),
            },
            {
              key: 'actions',
              align: 'right',
              render: (_, snapshot, i) => (
                <Space size={0}>
                  <Button
                    type="text"
                    size="small"
                    icon={<FontAwesomeIcon icon={faArrowUp} />}
                    aria-label="Move up"
                    disabled={i === 0}
                    onClick={() =>
                      dispatch(moveSnapshot({ id: snapshot.id, by: -1 }))
                    }
                  />
                  <Button
                    type="text"
                    size="small"
                    icon={<FontAwesomeIcon icon={faArrowDown} />}
                    aria-label="Move down"
                    disabled={i === snapshots.length - 1}
                    onClick={() =>
                      dispatch(moveSnapshot({ id: snapshot.id, by: 1 }))
                    }
                  />
                  <Popconfirm
                    title={`Delete ${snapshot.name}?`}
                    okText="Delete"
                    okButtonProps={{ danger: true }}
                    onConfirm={() => {
                      if (snapshot.id === referenceId) setReferenceId(null);
                      dispatch(deleteSnapshot(snapshot.id));
                    }}
                  >
                    <Button
                      type="text"
                      size="small"
                      danger
                      icon={<FontAwesomeIcon icon={faTrashCan} />}
                      aria-label="Delete"
                    />
                  </Popconfirm>
                </Space>
              ),
            },
          ]}
        />
        <Text
          type="secondary"
          style={{ display: 'block', marginTop: 8, fontSize: 13 }}
        >
          Snapshots are kept in dBFS, so a new calibration moves them all by the
          same amount. Colors follow list order. The CSV holds the visible
          snapshots at the selected resolution.
        </Text>
      </Card>
    </Space>
  );
};

export default Snapshots;
