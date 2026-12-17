import { Card, Typography } from 'antd';

import { IRoomMode, stackedModes } from '../dsp/roomModes';
import { useRoomState } from '../hooks';

const { Paragraph, Text } = Typography;

/** The usual seat for the fewest deep nulls, as a share of the length */
const SEAT_SHARE = 0.38;

interface IRoomAdviceProps {
  modes: IRoomMode[];
  schroeder: number;
}

/** What the numbers mean for where to sit and what to treat */
const RoomAdvice: React.FC<IRoomAdviceProps> = ({ modes, schroeder }) => {
  const { length } = useRoomState();
  const stacked = stackedModes(modes);

  return (
    <Card size="small" title="What to do">
      <Paragraph>
        <Text strong>Sit off the middle.</Text> Halfway down the room, every odd
        length mode cancels and every even one peaks. Try about{' '}
        {(length * SEAT_SHARE).toFixed(2)} m from the front wall (38 % of the
        length), then move the seat a little and check the bass on the RTA.
      </Paragraph>
      <Paragraph>
        <Text strong>Stacked modes.</Text>{' '}
        {stacked.length
          ? `${stacked.length} pair${stacked.length > 1 ? 's' : ''} of axial modes fall within 5 % of each other, so they add up into one strong peak. Rooms with one size a multiple of another, such as 5 m and 2.5 m, stack the most.`
          : 'No axial modes fall within 5 % of each other, so the bass peaks are spread out.'}
      </Paragraph>
      <Paragraph style={{ marginBottom: 0 }}>
        <Text strong>Below {Math.round(schroeder)} Hz</Text> single modes decide
        what you hear, so treat them one at a time: move the seat or speakers,
        add bass traps in the corners, or cut a peak with EQ. Never boost a
        null; it stays a null. Above that frequency, broadband absorption and
        the target curve take over.
      </Paragraph>
    </Card>
  );
};

export default RoomAdvice;
