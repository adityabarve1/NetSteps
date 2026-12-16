import { useId, useState, type SyntheticEvent } from 'react';
import { BuilderLab } from '@/labs/BuilderLab';
import { PracticeLab } from '@/labs/PracticeLab';
import { TerminalLab } from '@/labs/TerminalLab';
import type { DeviceKind } from '@/netcore/network';
import type { TerminalOs } from '@/netcore/terminal';
import { faultTasks, traceAnswerRight } from './labChecks';
import { FAULT_LAB_START, READ_NET } from './labNet';
import styles from './lesson.module.css';
import { generateTraceProblem } from './logic';

/** The lab ids. They must equal the lesson's `labIds` in levels/level3.ts. */
export const FAULT_LAB_ID = 'lab-l3-find-the-fault';
export const READ_LAB_ID = 'lab-l3-read-traceroute';

// One list of goals for the whole life of the page, so the builder does not
// re-check against a new array on every render.
const TASKS = faultTasks();
const PALETTE: DeviceKind[] = ['pc', 'switch', 'router', 'server'];
const PANELS = { routingTables: true, arpCaches: true } as const;

/**
 * Lab "Find the fault": PC1 cannot reach the Server and there are two faults.
 * `onDone` is the lesson page's callback; the builder calls it once, the first
 * time every goal is ticked.
 */
export function FindTheFaultLab({ onDone }: { onDone: () => void }) {
  return (
    <>
      <p>
        Goal: find and fix two faults. PC1 (
        <code className={styles.command}>192.168.1.10</code>) is cabled to
        Router1, and so is the Server (
        <code className={styles.command}>192.168.2.10</code>). Both should talk
        through Router1, but they do not. It takes about fifteen minutes.
      </p>
      <ol className={styles.steps}>
        <li>
          Select PC1, press <strong>Open terminal</strong> and type{' '}
          <code className={styles.command}>ping 192.168.2.10</code>. You see
          &ldquo;Destination host unreachable&rdquo;, and the line starts with
          PC1&rsquo;s own address: PC1 itself gave up, because ARP for its
          gateway got no answer.
        </li>
        <li>
          Look at PC1&rsquo;s settings. Its gateway is{' '}
          <code className={styles.command}>192.168.1.254</code>. Read
          Router1&rsquo;s interface addresses in the routing table under the
          picture: nobody owns .254. Change the gateway to the address of
          Router1 on PC1&rsquo;s network.
        </li>
        <li>
          Ping again. Now the message is &ldquo;Request timed out&rdquo;: the
          request got somewhere, and nothing came back.
        </li>
        <li>
          Type <code className={styles.command}>tracert 192.168.2.10</code>{' '}
          (this terminal is in Windows style; the next lab lets you switch to
          Linux). Row 1 is Router1. After that there are only stars. The probes
          reach the Server, but its answers have no way home.
        </li>
        <li>
          Select the Server and give it the gateway address of Router1 on the
          Server&rsquo;s network. Ping and trace again from PC1: the trace now
          ends at the Server on row 2.
        </li>
      </ol>
      <p>
        The goals tick by themselves. The last goal needs both pings to work
        through Router1: a direct cable between PC1 and the Server does not
        count, and neither does a second computer with the same address.
      </p>
      <p>
        Break it on purpose. Change PC1&rsquo;s mask to{' '}
        <code className={styles.command}>/16</code> and ping the Server again.
        PC1 now believes the Server is on its own network, asks for it with ARP
        and gets no answer, so you see &ldquo;Destination host
        unreachable&rdquo; from PC1&rsquo;s own address. Put the mask back and
        unplug Router1 from the Server. Compare the message with the ones above
        and say who sent each one.
      </p>
      <BuilderLab
        initial={FAULT_LAB_START}
        tasks={TASKS}
        palette={PALETTE}
        lanPanels={PANELS}
        onAllDone={onDone}
      />
    </>
  );
}

/**
 * Lab "Read a traceroute": a fixed chain of four routers where R2 is silent
 * and R3 has no row for the far network. The learner traces from PC1 and types
 * the address of the router that reports the problem. `onDone` is called once,
 * on the first right answer.
 */
export function ReadTracerouteLab({ onDone }: { onDone: () => void }) {
  const id = useId();
  const [os, setOs] = useState<TerminalOs>('windows');
  const [text, setText] = useState('');
  const [result, setResult] = useState<'none' | 'right' | 'wrong'>('none');

  function check(event: SyntheticEvent) {
    event.preventDefault();
    if (traceAnswerRight(text)) {
      setResult('right');
      onDone();
    } else {
      setResult('wrong');
    }
  }

  return (
    <>
      <p>
        Goal: read a traceroute and name the router that reports the problem.
        PC1 wants to reach <code className={styles.command}>192.168.2.10</code>{' '}
        across four routers, R1 to R4, and it does not arrive. One router is
        silent on purpose. It takes about ten minutes.
      </p>
      <ol className={styles.steps}>
        <li>
          Choose a terminal style. In the terminal type{' '}
          <code className={styles.command}>
            {os === 'windows' ? 'tracert' : 'traceroute'} 192.168.2.10
          </code>
          .
        </li>
        <li>
          Read the rows. A row of stars is a router that did not answer. A row
          that says &ldquo;unreachable&rdquo; (Windows) or ends in !N (Linux) is
          a router that answered with an ICMP error.
        </li>
        <li>
          Type the address printed on the row of the router that reports the
          problem. Write it the usual way, such as 192.168.1.1. Spaces around it
          are fine.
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
      <TerminalLab key={os} net={READ_NET} hostId="pc1" os={os} />
      <form className={styles.answerRow} onSubmit={check}>
        <label htmlFor={`${id}-answer`}>
          Address of the router that reports the problem
        </label>
        <input
          id={`${id}-answer`}
          type="text"
          value={text}
          maxLength={60}
          autoComplete="off"
          spellCheck={false}
          onChange={(e) => {
            setText(e.target.value);
            setResult('none');
          }}
        />
        <button type="submit">Check</button>
      </form>
      <div role="status" className={styles.note}>
        {result === 'right' ? (
          <p>
            <strong>Right.</strong> R3 reports &ldquo;network
            unreachable&rdquo;: it has no row for 192.168.2.0/24. The stars on
            row 2 are R2, which forwards but sends no ICMP messages. R2 is not
            the fault; it is only silent.
          </p>
        ) : result === 'wrong' ? (
          <p>
            <strong>Not yet.</strong> Look for the row where a router names
            itself and says the network is unreachable. Stars mean silence, not
            a fault. The address is the one printed on that row, not the one of
            the next router.
          </p>
        ) : (
          <p>Type an address and press Check.</p>
        )}
      </div>
      <h3>Extra practice: read a printed trace</h3>
      <p>
        These five problems are optional and do not change the goal above. Each
        one prints the rows of a trace and asks about them. Press{' '}
        <strong>Check</strong>; after a wrong answer the worked answer appears.
      </p>
      <PracticeLab generate={generateTraceProblem} count={5} />
    </>
  );
}
