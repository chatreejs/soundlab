import { faCouch } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Card, Col, Flex, Row, Segmented, Switch, Typography } from 'antd';
import { useDeferredValue, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';

import { MEASURE_PATH } from '../measure/paths';
import SeatChart from '../room/components/SeatChart';
import { ROOM_PATH } from '../room/paths';
import ToolHeader from '../rta/components/ToolHeader';
import BassCard from './components/BassCard';
import PlacementForm from './components/PlacementForm';
import ReflectionsCard from './components/ReflectionsCard';
import RoomView3D from './components/RoomView3D';
import TopView from './components/TopView';
import {
  bassMap,
  logFrequencies,
  MAP_BAD,
  MAP_GOOD,
  mapColor,
} from './dsp/modal';
import { EAR_HEIGHT, positions } from './dsp/placement';
import { usePlacementModel } from './hooks';

const { Paragraph, Text } = Typography;

/** The evenness map judges each spot over this band */
const MAP_FREQUENCIES = logFrequencies(30, 150, 16);

type View = '3d' | 'top';

/**
 * Where to put the seat, the desk and the speakers in a rectangular room,
 * before measuring. The setup can sit anywhere across the room, such as a
 * desk in a corner. It shows the room in 3D with the reflection paths, the
 * bass at the seat from the room's modes, and the dips from nearby surfaces.
 */
const PlacementPage: React.FC = () => {
  const model = usePlacementModel();
  const [view, setView] = useState<View>('3d');
  const [showMap, setShowMap] = useState(false);
  // The map takes a moment to work out, so it follows the sliders a little behind
  const deferred = useDeferredValue(model);
  const map = useMemo(() => {
    if (!showMap || view !== 'top') return null;
    const spots = positions(deferred.size, deferred.placement);
    return bassMap(
      deferred.size,
      deferred.rt60,
      [spots.left, spots.right],
      EAR_HEIGHT,
      MAP_FREQUENCIES,
    );
  }, [deferred, showMap, view]);

  return (
    <>
      <ToolHeader
        icon={<FontAwesomeIcon icon={faCouch} />}
        name="Speaker placement"
      />
      <Row gutter={[16, 16]}>
        <Col xs={24} lg={9}>
          <PlacementForm />
        </Col>
        <Col xs={24} lg={15}>
          <Flex vertical gap="middle">
            <Card
              size="small"
              title="Room"
              extra={
                <Segmented<View>
                  size="small"
                  options={[
                    { value: '3d', label: '3D' },
                    { value: 'top', label: 'From above' },
                  ]}
                  value={view}
                  onChange={setView}
                />
              }
            >
              {view === '3d' ? (
                <RoomView3D
                  room={model.size}
                  placement={model.placement}
                  desk={model.desk}
                  tilt={model.tilt}
                />
              ) : (
                <Flex vertical gap="small">
                  <Flex justify="space-between" align="center" wrap gap="small">
                    <Text>
                      <Switch
                        size="small"
                        checked={showMap}
                        onChange={setShowMap}
                      />{' '}
                      Bass evenness map
                    </Text>
                    {showMap && (
                      <Text type="secondary" style={{ fontSize: 12 }}>
                        <span style={{ color: mapColor(MAP_GOOD) }}>■</span>{' '}
                        even, {MAP_GOOD} dB or less{'  '}
                        <span style={{ color: mapColor(MAP_BAD) }}>■</span>{' '}
                        uneven, {MAP_BAD} dB or more
                      </Text>
                    )}
                  </Flex>
                  <TopView
                    room={model.size}
                    placement={model.placement}
                    desk={model.desk}
                    map={map}
                  />
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    The colored marks on the walls are the mirror points, where
                    each speaker&apos;s sound bounces toward you.
                    {showMap &&
                      ' The map shows how even the bass from 30 to 150 Hz would be with your head at each spot, with the speakers where they are now.'}
                  </Text>
                </Flex>
              )}
            </Card>
            <BassCard model={model} />
            <ReflectionsCard model={model} />
            <SeatChart />
            <Paragraph type="secondary" style={{ fontSize: 13 }}>
              The room&apos;s size is shared with{' '}
              <Link to={ROOM_PATH}>Room modes</Link>. Once the speakers are in
              place, check the result with{' '}
              <Link to={MEASURE_PATH}>Measure</Link>.
            </Paragraph>
          </Flex>
        </Col>
      </Row>
    </>
  );
};

export default PlacementPage;
