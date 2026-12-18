import { faCube } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Col, Flex, Row } from 'antd';
import { useMemo } from 'react';

import ToolHeader from '../rta/components/ToolHeader';
import ModeChart from './components/ModeChart';
import ModeTable from './components/ModeTable';
import RoomAdvice from './components/RoomAdvice';
import RoomForm from './components/RoomForm';
import SeatChart from './components/SeatChart';
import {
  MAX_MODE_FREQUENCY,
  roomModes,
  schroederFrequency,
} from './dsp/roomModes';
import { useRoomState } from './hooks';

/**
 * The room mode calculator. It finds the bass frequencies a rectangular room
 * boosts and cancels, and where a seat sits in the length modes. It needs no
 * mic.
 */
const RoomPage: React.FC = () => {
  const room = useRoomState();
  const { length, width, height, rt60 } = room;
  const modes = useMemo(
    () => roomModes({ length, width, height }, MAX_MODE_FREQUENCY),
    [length, width, height],
  );
  const volume = length * width * height;
  const schroeder = schroederFrequency(rt60, volume);

  return (
    <>
      <ToolHeader icon={<FontAwesomeIcon icon={faCube} />} name="Room modes" />
      <Row gutter={[16, 16]}>
        <Col xs={24} lg={8}>
          <Flex vertical gap="middle">
            <RoomForm volume={volume} schroeder={schroeder} />
            <RoomAdvice modes={modes} schroeder={schroeder} />
          </Flex>
        </Col>
        <Col xs={24} lg={16}>
          <Flex vertical gap="middle">
            <ModeChart modes={modes} schroeder={schroeder} />
            <SeatChart />
            <ModeTable modes={modes} />
          </Flex>
        </Col>
      </Row>
    </>
  );
};

export default RoomPage;
