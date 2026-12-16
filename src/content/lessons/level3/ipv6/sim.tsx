import { useLessonRun } from '@/pages/lessonRun';
import { SimPlayer } from '@/sim/SimPlayer';
import { Ipv6Text } from './Ipv6Text';
import { FULL_EXAMPLE, shortenSteps, type TextStep } from './logic';
import styles from './sim.module.css';

/** The lesson's primary simulation. Must equal `lesson.primarySimulationId`. */
export const IPV6_SHORTEN_SIM_ID = 'sim-l3-ipv6-shorten';

// Worked out once: the example never changes.
const STEPS: TextStep[] = shortenSteps(FULL_EXAMPLE) ?? [];

/** One frame: the address as it looks after this step, with its length. */
export function ShortenFrame({ step }: { step: TextStep }) {
  return (
    <div className={styles.frame}>
      <p className={styles.big}>
        <Ipv6Text text={step.text} highlight={step.highlight} />
      </p>
      <p className={styles.count}>{step.text.length} characters</p>
    </div>
  );
}

/** The address 2001:0db8:... gets shorter step by step. The last step finishes it. */
export function Ipv6ShortenSim() {
  const { markSimFinished } = useLessonRun();
  return (
    <SimPlayer
      id={IPV6_SHORTEN_SIM_ID}
      label="Simulation: an IPv6 address is shortened step by step"
      steps={STEPS}
      caption={(s) => s.caption}
      render={(s) => <ShortenFrame step={s} />}
      onFinished={markSimFinished}
      stepMs={5200}
    />
  );
}
