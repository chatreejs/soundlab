import { Alert } from 'antd';

import { formatDb } from '@utils';

import { useEngineStatus, useFrameValue } from '../audio/engineContext';
import { GOOD_RMS_MAX, GOOD_RMS_MIN, levelAdvice } from '../levelAdvice';

/** Tells a beginner, live, whether to turn the computer's mic volume up or down */
const MicLevelCheck: React.FC = () => {
  const { mic, signal } = useEngineStatus();
  const input = useFrameValue(
    (frame) => ({
      rms: frame.rms,
      peak: frame.peak,
      clipping: frame.clipping,
    }),
    500,
  );

  if (mic !== 'running' || !input) {
    return (
      <Alert
        type="info"
        showIcon
        message="Press Start mic at the top of the page to check the mic level."
      />
    );
  }

  const advice = levelAdvice(input.rms, input.peak, input.clipping, signal);
  const now = `Now: ${formatDb(input.rms, 0)} dBFS.`;
  const range = `${formatDb(GOOD_RMS_MIN, 0)} and ${formatDb(GOOD_RMS_MAX, 0)}`;

  switch (advice.kind) {
    case 'no-noise':
      return (
        <Alert
          type="info"
          showIcon
          message="Press Play in the signal generator first. The mic level can only be judged while a signal plays."
        />
      );
    case 'clipping':
      return (
        <Alert
          type="error"
          showIcon
          message="Too loud: the mic is overloaded (CLIP)."
          description="Turn the computer’s mic input volume down a lot (about half), then click the CLIP light to clear it. If it lights again, turn the speaker volume down a little."
        />
      );
    case 'too-loud':
      return (
        <Alert
          type="warning"
          showIcon
          message={`A bit too loud for the mic. ${now}`}
          description={`Turn the computer’s mic input volume down by about ${advice.change} dB in small steps until the number is between ${range}.`}
        />
      );
    case 'too-quiet':
      return (
        <Alert
          type="warning"
          showIcon
          message={`Too quiet for the mic. ${now}`}
          description={`Turn the computer’s mic input volume up by about ${advice.change} dB in small steps until the number is between ${range}. If the mic volume is already at maximum, that is fine: go on to the next step.`}
        />
      );
    case 'good':
      return (
        <Alert
          type="success"
          showIcon
          message={`Good mic level. ${now}`}
          description="Leave the computer’s mic volume where it is from now on."
        />
      );
  }
};

export default MicLevelCheck;
