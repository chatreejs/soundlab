import { faRotateLeft } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  Button,
  Card,
  Col,
  Divider,
  Flex,
  Form,
  InputNumber,
  Radio,
  Row,
  Segmented,
  Space,
  Switch,
  Typography,
} from 'antd';
import HighchartsReact from 'highcharts-react-official';
import { useMemo } from 'react';

import { Highcharts } from '@components';
import {
  bandPoints,
  bandTooltip,
  frequencyAxis,
  rangePoints,
} from '../chartOptions';
import { TARGET_COLOR, TOLERANCE_COLOR } from '../colors';
import { bandsFor } from '../dsp/bands';
import { ITargetCurve, TARGET_PRESETS, targetLevels } from '../dsp/target';
import { useAppDispatch, useDisplayUnit, useRtaState } from '../hooks';
import { applyTargetPreset, resetTarget, setTarget } from '../slice';

const { Text, Paragraph } = Typography;

const PRESET_KEYS = Object.keys(
  TARGET_PRESETS,
) as (keyof typeof TARGET_PRESETS)[];

/** A number field that saves on every valid change */
const NumberField: React.FC<{
  label: string;
  field: keyof ITargetCurve;
  value: number;
  min: number;
  max: number;
  step?: number;
  suffix: string;
}> = ({ label, field, value, min, max, step = 1, suffix }) => {
  const dispatch = useAppDispatch();
  return (
    <Form.Item label={label} style={{ marginBottom: 12 }}>
      <InputNumber
        value={value}
        min={min}
        max={max}
        step={step}
        addonAfter={suffix}
        style={{ width: '100%' }}
        onChange={(next) =>
          next !== null && dispatch(setTarget({ [field]: next }))
        }
      />
    </Form.Item>
  );
};

/** The target curve page, for its shape, range, tolerance and level */
const Target: React.FC = () => {
  const dispatch = useAppDispatch();
  const { target } = useRtaState();
  const { unit } = useDisplayUnit();
  const bands = bandsFor(48);

  const options = useMemo((): Highcharts.Options => {
    const levels = targetLevels(bands, target, 0);
    return {
      chart: { height: 320 },
      legend: { enabled: false },
      plotOptions: { series: { animation: false } },
      xAxis: frequencyAxis(bands),
      yAxis: {
        softMin: -10,
        softMax: 10,
        tickInterval: 2,
        title: { text: 'Relative level (dB)' },
      },
      tooltip: bandTooltip(bands, 'dB'),
      series: [
        {
          type: 'arearange',
          name: 'Tolerance',
          data: rangePoints(
            bands,
            levels.map((v) =>
              v === null ? null : [v - target.tolerance, v + target.tolerance],
            ),
          ),
          color: TOLERANCE_COLOR,
          fillColor: TOLERANCE_COLOR,
          lineWidth: 0,
          enableMouseTracking: false,
        },
        {
          type: 'line',
          name: 'Target',
          data: bandPoints(bands, levels),
          color: TARGET_COLOR,
          lineWidth: 2,
        },
      ],
    };
  }, [bands, target]);

  return (
    <Row gutter={[16, 16]}>
      <Col xs={24} lg={9}>
        <Card
          size="small"
          title={
            <Space>
              <Switch
                checked={target.enabled}
                onChange={(enabled) => dispatch(setTarget({ enabled }))}
              />
              Target curve
            </Space>
          }
          extra={
            <Button
              size="small"
              icon={<FontAwesomeIcon icon={faRotateLeft} />}
              onClick={() => dispatch(resetTarget())}
            >
              Reset
            </Button>
          }
        >
          <Form layout="vertical" disabled={!target.enabled}>
            <Form.Item label="Preset" style={{ marginBottom: 12 }}>
              <Radio.Group
                value={target.preset}
                onChange={(e) =>
                  dispatch(
                    applyTargetPreset(
                      e.target.value as (typeof PRESET_KEYS)[number],
                    ),
                  )
                }
              >
                <Space direction="vertical">
                  {PRESET_KEYS.map((key) => (
                    <Radio key={key} value={key}>
                      <Text strong>{TARGET_PRESETS[key].name}</Text>
                      <br />
                      <Text type="secondary" style={{ fontSize: 13 }}>
                        {TARGET_PRESETS[key].description}
                      </Text>
                    </Radio>
                  ))}
                  <Radio value="custom" disabled>
                    <Text strong>Custom</Text>
                    <br />
                    <Text type="secondary" style={{ fontSize: 13 }}>
                      Change the shape below to make your own.
                    </Text>
                  </Radio>
                </Space>
              </Radio.Group>
            </Form.Item>

            <Divider orientation="left" plain>
              Shape
            </Divider>
            <Row gutter={12}>
              <Col span={12}>
                <NumberField
                  label="Bass lift"
                  field="bassGain"
                  value={target.bassGain}
                  min={-6}
                  max={15}
                  step={0.5}
                  suffix="dB"
                />
              </Col>
              <Col span={12}>
                <NumberField
                  label="Bass corner"
                  field="bassCorner"
                  value={target.bassCorner}
                  min={20}
                  max={500}
                  step={10}
                  suffix="Hz"
                />
              </Col>
              <Col span={12}>
                <NumberField
                  label="Treble slope"
                  field="tilt"
                  value={target.tilt}
                  min={-3}
                  max={3}
                  step={0.1}
                  suffix="dB/oct"
                />
              </Col>
              <Col span={12}>
                <NumberField
                  label="Slope from"
                  field="tiltStart"
                  value={target.tiltStart}
                  min={100}
                  max={10000}
                  step={100}
                  suffix="Hz"
                />
              </Col>
            </Row>

            <Divider orientation="left" plain>
              Range and tolerance
            </Divider>
            <Row gutter={12}>
              <Col span={12}>
                <NumberField
                  label="From"
                  field="low"
                  value={target.low}
                  min={20}
                  max={target.high}
                  step={5}
                  suffix="Hz"
                />
              </Col>
              <Col span={12}>
                <NumberField
                  label="To"
                  field="high"
                  value={target.high}
                  min={target.low}
                  max={20000}
                  step={500}
                  suffix="Hz"
                />
              </Col>
              <Col span={12}>
                <NumberField
                  label="Tolerance"
                  field="tolerance"
                  value={target.tolerance}
                  min={0.5}
                  max={10}
                  step={0.5}
                  suffix="± dB"
                />
              </Col>
            </Row>
            <Paragraph type="secondary" style={{ fontSize: 13 }}>
              Set <b>From</b> to the lowest frequency your speakers reach, so
              their natural roll-off does not count as off target.
            </Paragraph>

            <Divider orientation="left" plain>
              Level
            </Divider>
            <Form.Item style={{ marginBottom: 12 }}>
              <Segmented
                options={[
                  { label: 'Follow the measurement', value: 'auto' },
                  { label: 'Fixed level', value: 'fixed' },
                ]}
                value={target.level === 'auto' ? 'auto' : 'fixed'}
                onChange={(mode) =>
                  dispatch(setTarget({ level: mode === 'auto' ? 'auto' : 75 }))
                }
              />
            </Form.Item>
            {target.level === 'auto' ? (
              <>
                <Row gutter={12}>
                  <Col span={12}>
                    <NumberField
                      label="Align from"
                      field="alignLow"
                      value={target.alignLow}
                      min={20}
                      max={target.alignHigh}
                      step={50}
                      suffix="Hz"
                    />
                  </Col>
                  <Col span={12}>
                    <NumberField
                      label="Align to"
                      field="alignHigh"
                      value={target.alignHigh}
                      min={target.alignLow}
                      max={20000}
                      step={500}
                      suffix="Hz"
                    />
                  </Col>
                </Row>
                <Paragraph type="secondary" style={{ fontSize: 13 }}>
                  The target moves to the average level of the curve between
                  these frequencies, so you compare shape, not loudness.
                </Paragraph>
              </>
            ) : (
              <Flex vertical>
                <NumberField
                  label="Level at 1 kHz"
                  field="level"
                  value={target.level}
                  min={-120}
                  max={130}
                  suffix={unit}
                />
                <Paragraph type="secondary" style={{ fontSize: 13 }}>
                  A fixed level also checks loudness, for example 79 dB SPL per
                  speaker at the listening position.
                </Paragraph>
              </Flex>
            )}
          </Form>
        </Card>
      </Col>
      <Col xs={24} lg={15}>
        <Card size="small" title="Shape preview">
          <HighchartsReact highcharts={Highcharts} options={options} />
          <Paragraph type="secondary" style={{ marginTop: 8, marginBottom: 0 }}>
            On the analyzer, the target sits on the live curve (or on the first
            visible snapshot while the mic is off) with the gray band showing
            the tolerance. Below the spectrum, each band is green inside the
            tolerance and orange outside it. Cut peaks with EQ rather than
            boosting dips: dips are usually room cancellations that EQ cannot
            fill.
          </Paragraph>
        </Card>
      </Col>
    </Row>
  );
};

export default Target;
