import { faBook } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Anchor, Card, Col, Grid, Row, Typography } from 'antd';

import ToolHeader from '../rta/components/ToolHeader';
import Frequency from './sections/Frequency';
import {
  FREQUENCY_SECTIONS,
  LEVEL_SECTIONS,
  ROOM_SECTIONS,
  TIME_SECTIONS,
} from './sections/info';
import Levels from './sections/Levels';
import Rooms from './sections/Rooms';
import Time from './sections/Time';

const { Paragraph } = Typography;

const PARTS = [
  { title: 'Levels', sections: LEVEL_SECTIONS },
  { title: 'Time', sections: TIME_SECTIONS },
  { title: 'Frequency', sections: FREQUENCY_SECTIONS },
  { title: 'Rooms', sections: ROOM_SECTIONS },
];

/** Below the sticky header */
const ANCHOR_OFFSET = 80;

/**
 * How the app measures, for people who aren't sound engineers: decibels,
 * dBFS and calibration, time weighting and Leq, frequency weighting, the
 * analyzer, pink noise, test signals, target curves, room modes, the impulse
 * response and reverb time. Each formula has an
 * example chart computed by the app's own code.
 */
const Manual: React.FC = () => {
  const wide = Grid.useBreakpoint().lg !== false;
  return (
    <>
      <ToolHeader icon={<FontAwesomeIcon icon={faBook} />} name="Manual" />
      <Row gutter={24}>
        <Col xs={24} lg={18}>
          <Card>
            <Paragraph style={{ fontSize: 15 }}>
              This page explains what the numbers in SoundLab mean and how the
              app works them out, from the basics of decibels to calibrating
              speakers. Each formula comes with an example chart made by the
              same code the app measures with. You don&apos;t need to follow the
              math to use the app: the text around each formula says what it
              means in plain words.
            </Paragraph>
            <Levels />
            <Time />
            <Frequency />
            <Rooms />
          </Card>
        </Col>
        {wide && (
          <Col lg={6}>
            <Anchor
              offsetTop={ANCHOR_OFFSET}
              targetOffset={ANCHOR_OFFSET}
              replace
              items={PARTS.map((part) => ({
                key: part.title,
                href: `#${part.sections[0].id}`,
                title: part.title,
                children: part.sections.map((section) => ({
                  key: section.id,
                  href: `#${section.id}`,
                  title: section.title,
                })),
              }))}
            />
          </Col>
        )}
      </Row>
    </>
  );
};

export default Manual;
