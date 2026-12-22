import { Button, Typography } from 'antd';

import { AIM_TOLERANCE, IAim } from '../dsp/placement';

const { Text } = Typography;

const cm = (m: number) => `${Math.round(Math.abs(m) * 100)} cm`;

interface IAimNoteProps {
  aim: IAim;
  tilt: number;
  desk: boolean;
  onUseBest: () => void;
}

/** Where the speakers point against the ears, and the tilt that would aim at them */
const AimNote: React.FC<IAimNoteProps> = ({ aim, tilt, desk, onUseBest }) => {
  const best = Math.round(Math.max(0, aim.bestTilt));
  const onTarget = Math.abs(aim.offAxis) <= AIM_TOLERANCE;
  const where = aim.offset >= 0 ? 'above' : 'below';
  return (
    <Text type="secondary" style={{ fontSize: 12 }}>
      {onTarget ? (
        <Text type="success" style={{ fontSize: 12 }}>
          Aims at your ears.
        </Text>
      ) : (
        <Text type="warning" style={{ fontSize: 12 }}>
          Aims {where} your ears.
        </Text>
      )}{' '}
      The tweeters&apos; axis passes {cm(aim.offset)} {where} them, so your ears
      are {Math.abs(aim.offAxis).toFixed(0)}° off axis
      {onTarget
        ? `, inside the ±${AIM_TOLERANCE}° where a tweeter sounds as intended.`
        : `. Past ±${AIM_TOLERANCE}° the treble starts to fall.`}{' '}
      {best !== Math.round(tilt) && (
        <>
          A tilt of about {best}° aims straight at them.{' '}
          <Button
            type="link"
            size="small"
            style={{ padding: 0, height: 'auto', fontSize: 12 }}
            onClick={onUseBest}
          >
            Use {best}°
          </Button>
        </>
      )}
      {desk &&
        tilt > 0 &&
        ' Tilting up also points the tweeters away from the desk, so less treble bounces off it. The bass dips below stay the same, since bass spreads in every direction.'}
    </Text>
  );
};

export default AimNote;
