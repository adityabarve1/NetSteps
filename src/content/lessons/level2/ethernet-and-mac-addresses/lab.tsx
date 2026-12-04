import { useId, useState, type SyntheticEvent } from 'react';
import { PracticeLab } from '@/labs/PracticeLab';
import { TerminalLab } from '@/labs/TerminalLab';
import type { TerminalOs } from '@/netcore/terminal';
import styles from './lesson.module.css';
import { FIND_MAC_NET, PC2_MAC } from './labNet';
import { generateMacProblem, macMatches } from './logic';

/** The lab ids. They must equal the lesson's `labIds` in levels/level2.ts. */
export const MAC_PRACTICE_LAB_ID = 'lab-l2-mac-practice';
export const FIND_MAC_LAB_ID = 'lab-l2-find-mac';

/**
 * Lab "MAC practice": five problems about one octet of a MAC address.
 * `onDone` is the lesson page's callback; PracticeLab calls it once, when the
 * learner finishes the first session.
 */
export function MacPracticeLab({ onDone }: { onDone: () => void }) {
  return (
    <>
      <p>
        Goal: read the first octet of a MAC address by hand, in decimal and in
        bits, and tell unicast from multicast. It takes about five minutes.
      </p>
      <ol className={styles.steps}>
        <li>
          Read the problem. It gives one octet in hexadecimal, such as{' '}
          <span className={styles.command}>5E</span>.
        </li>
        <li>
          To get the decimal value, count the first digit in sixteens and the
          second digit in ones. To get the bits, write each hex digit as 4 bits.
          For the type, look at the last bit.
        </li>
        <li>
          Type your answer and press <strong>Check</strong>. For a bits answer
          type all 8 digits, including leading zeros.
        </li>
        <li>
          After a wrong answer, the worked answer appears. Read it, then type
          the right answer to go on. After a right answer, press{' '}
          <strong>Next problem</strong>; on the last problem the button says{' '}
          <strong>Finish</strong>.
        </li>
      </ol>
      <p>
        When you finish, press <strong>Practice again</strong> for a new set.
      </p>
      <PracticeLab generate={generateMacProblem} count={5} onDone={onDone} />
    </>
  );
}

type Verdict = 'none' | 'right' | 'wrong' | 'empty';

const VERDICT_TEXT: Record<Verdict, string> = {
  none: 'Run a command in the terminal, then type PC2’s MAC address and press Check.',
  right: 'Correct. That is the MAC address of PC2.',
  wrong:
    'Not quite. Read the line that says Physical Address (Windows) or link/ether (Linux) again, and check each pair of digits.',
  empty: 'Type an address first.',
};

/**
 * Lab "Find a MAC address": run `getmac`, `ipconfig /all` or `ip link` in a
 * practice terminal on PC2, then type PC2's MAC address. Any notation counts.
 * The terminal only reads the in-memory network and never touches the real one.
 */
export function FindMacLab({ onDone }: { onDone: () => void }) {
  const id = useId();
  const [os, setOs] = useState<TerminalOs>('windows');
  const [typed, setTyped] = useState('');
  const [verdict, setVerdict] = useState<Verdict>('none');

  function check(event: SyntheticEvent) {
    event.preventDefault();
    if (typed.trim() === '') {
      setVerdict('empty');
      return;
    }
    if (macMatches(typed, PC2_MAC)) {
      setVerdict('right');
      onDone();
    } else {
      setVerdict('wrong');
    }
  }

  return (
    <>
      <p>
        Goal: find the MAC address of PC2 with the same commands you can use on
        your own computer. It takes about three minutes. The terminal below is a
        practice terminal: it only works inside this lesson and never touches
        your real network.
      </p>
      <ol className={styles.steps}>
        <li>
          Pick the style of terminal: <strong>Windows</strong> or{' '}
          <strong>Linux</strong>.
        </li>
        <li>
          On Windows, type <span className={styles.command}>getmac</span> or{' '}
          <span className={styles.command}>ipconfig /all</span>. On Linux, type{' '}
          <span className={styles.command}>ip link</span>.
        </li>
        <li>
          Find the line for the Ethernet adapter. Skip the loopback entry on
          Linux: it is the computer talking to itself and has a zero address.
        </li>
        <li>
          Type PC2&rsquo;s MAC address in the box. Any style works: with
          hyphens, with colons, in capitals or not.
        </li>
      </ol>

      <fieldset className={styles.choices}>
        <legend>Terminal style</legend>
        {(['windows', 'unix'] as const).map((o) => (
          <label key={o} className={styles.choice}>
            <input
              type="radio"
              name={`${id}-os`}
              value={o}
              checked={os === o}
              onChange={() => {
                setOs(o);
              }}
            />
            <span>{o === 'windows' ? 'Windows' : 'Linux'}</span>
          </label>
        ))}
      </fieldset>

      <TerminalLab key={os} net={FIND_MAC_NET} hostId="pc2" os={os} />

      <form className={styles.answer} onSubmit={check}>
        <label htmlFor={`${id}-answer`}>PC2&rsquo;s MAC address</label>
        <div className={styles.answerRow}>
          <input
            id={`${id}-answer`}
            type="text"
            value={typed}
            autoComplete="off"
            spellCheck={false}
            maxLength={40}
            onChange={(e) => {
              setTyped(e.target.value);
              setVerdict('none');
            }}
          />
          <button type="submit">Check</button>
        </div>
        <div role="status" className={styles.answerStatus}>
          {VERDICT_TEXT[verdict]}
        </div>
      </form>
      <p>
        Break it on purpose: type PC2&rsquo;s address with colons instead of
        hyphens, or leave out the leading zeros. The check still passes, because
        the same address can be written in several styles.
      </p>
    </>
  );
}
