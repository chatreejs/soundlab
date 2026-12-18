import { faChartColumn } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Card, Divider, Flex, Grid } from 'antd';
import { useLayoutEffect, useRef, useState } from 'react';
import styled from 'styled-components';

import LevelMeter from '../rta/components/LevelMeter';
import MicBar from '../rta/components/MicBar';
import Spectrogram from '../rta/components/Spectrogram';
import SpectrogramLegend from '../rta/components/SpectrogramLegend';
import SpectrumPanel from '../rta/components/SpectrumPanel';
import ToolHeader from '../rta/components/ToolHeader';
import SoundLevel from './SoundLevel';

/** The page's bottom padding, kept below the panels */
const BOTTOM_GAP = 24;
/** Below this the panels stop shrinking and the page scrolls */
const MIN_HEIGHT = 480;

/** A card whose body fills it, for panels that stretch */
const Panel = styled(Card)`
  display: flex;
  flex-direction: column;
  min-height: 0;

  .ant-card-body {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
  }
`;

/**
 * The height from `element` down to the bottom of the window. It updates when
 * the window resizes, fullscreen changes or content above the element moves.
 */
const useHeightToBottom = (
  element: React.RefObject<HTMLElement | null>,
  enabled: boolean,
): number | null => {
  const [height, setHeight] = useState<number | null>(null);
  useLayoutEffect(() => {
    const node = element.current;
    if (!enabled || !node) {
      setHeight(null);
      return;
    }
    const measure = () => {
      const top = node.getBoundingClientRect().top + window.scrollY;
      setHeight(
        Math.max(MIN_HEIGHT, Math.floor(window.innerHeight - top - BOTTOM_GAP)),
      );
    };
    measure();
    // Content above, such as a mic error, can move the top
    const observer = new ResizeObserver(measure);
    observer.observe(document.body);
    window.addEventListener('resize', measure);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [element, enabled]);
  return height;
};

/**
 * The live monitoring page. One card holds the RTA and, at the same height
 * under it, the spectrogram, with the input meter on the right. On wide
 * screens it fills the window's height. On narrow ones the card has a fixed
 * height, with a sideways meter under it.
 */
const Monitor: React.FC = () => {
  const screens = Grid.useBreakpoint();
  const wide = screens.lg !== false;
  const phone = screens.md === false;
  const area = useRef<HTMLDivElement>(null);
  const height = useHeightToBottom(area, wide);

  if (!wide) {
    return (
      <>
        <ToolHeader
          icon={<FontAwesomeIcon icon={faChartColumn} />}
          name="RTA"
        />
        <Flex vertical gap="middle">
          <MicBar meter={false} />
          <Panel
            size="small"
            title="RTA"
            extra={<SpectrogramLegend />}
            style={{ height: phone ? 640 : 760 }}
          >
            <SpectrumPanel monitor below={<Spectrogram />} />
          </Panel>
          <Card size="small" title="Input level">
            <SoundLevel />
            <Divider style={{ margin: '12px 0' }} />
            <LevelMeter />
          </Card>
        </Flex>
      </>
    );
  }

  return (
    <>
      <ToolHeader icon={<FontAwesomeIcon icon={faChartColumn} />} name="RTA" />
      <Flex vertical gap="middle">
        <MicBar meter={false} />
        <Flex ref={area} gap="middle" style={height ? { height } : undefined}>
          <Panel
            size="small"
            title="RTA"
            extra={<SpectrogramLegend />}
            style={{ flex: 1, minWidth: 0 }}
          >
            <SpectrumPanel monitor below={<Spectrogram />} />
          </Panel>
          <Panel
            size="small"
            title="Input level"
            style={{ width: 190, flexShrink: 0 }}
          >
            <SoundLevel />
            <Divider style={{ margin: '12px 0' }} />
            <Flex vertical style={{ flex: 1, minHeight: 0 }}>
              <LevelMeter vertical />
            </Flex>
          </Panel>
        </Flex>
      </Flex>
    </>
  );
};

export default Monitor;
