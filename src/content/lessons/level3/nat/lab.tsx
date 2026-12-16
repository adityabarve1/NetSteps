import { BuilderLab } from '@/labs/BuilderLab';
import { PracticeLab } from '@/labs/PracticeLab';
import type { DeviceKind } from '@/netcore/network';
import { natLabTasks } from './labChecks';
import { NAT_LAB_START } from './labNet';
import styles from './lesson.module.css';
import { generateNatProblem } from './logic';

/** The lab ids. They must equal the lesson's `labIds` in levels/level3.ts. */
export const NAT_LAB_ID = 'lab-l3-nat-table';

// One list of goals for the whole life of the page, so the builder does not
// re-check against a new array on every render.
const TASKS = natLabTasks();
const PALETTE: DeviceKind[] = ['pc', 'switch', 'router', 'server'];
const PANELS = { routingTables: true, natTables: true, clock: true } as const;

/**
 * Lab "NAT table": a home network is built but cannot reach a server on the
 * internet. The learner adds R1's default route, switches NAT on, and reads
 * the translation table. `onDone` is the lesson page's callback; the builder
 * calls it once, the first time every goal is ticked.
 */
export function NatTableLab({ onDone }: { onDone: () => void }) {
  return (
    <>
      <p>
        Goal: make a home network reach a server on the internet by switching on
        NAT. PC1 (<code className={styles.command}>192.168.1.10</code>) and PC2
        (<code className={styles.command}>192.168.1.20</code>) sit behind R1. R2
        is the provider&rsquo;s router, and the Server (
        <code className={styles.command}>203.0.113.50</code>) is on the
        internet. Everything is cabled and addressed already. R1 has no default
        route and NAT is off. It takes about fifteen minutes.
      </p>
      <ol className={styles.steps}>
        <li>
          Select PC1, press <strong>Open terminal</strong> and type{' '}
          <code className={styles.command}>ping 203.0.113.50</code>. You see
          &ldquo;Destination net unreachable&rdquo; from{' '}
          <code className={styles.command}>192.168.1.1</code>, which is R1: it
          has no row for that network.
        </li>
        <li>
          Select R1. Under <strong>Static routes</strong> add a default route:
          destination network <code className={styles.command}>0.0.0.0</code>,
          route mask <code className={styles.command}>/0</code>, next hop{' '}
          <code className={styles.command}>198.51.100.1</code> (the provider
          router, R2). Read R1&rsquo;s routing table under the picture.
        </li>
        <li>
          Ping again from PC1. Now you see &ldquo;Request timed out&rdquo;. The
          request reaches the Server, but it carries the private source{' '}
          <code className={styles.command}>192.168.1.10</code>. R2 has no row
          for that network, so the reply is lost. The internet cannot answer a
          private address.
        </li>
        <li>
          Select R1. Under <strong>Network address translation</strong> tick{' '}
          <strong>Translate private addresses (NAT)</strong>. Check that the
          inside interface is the one cabled to Switch1 and the outside
          interface is the one cabled to R2.
        </li>
        <li>
          Ping from PC1 again. This time you see replies with TTL=126. Ping from
          PC2 as well. Read the NAT table under the picture: R1 has one row for
          each computer, and both rows show the outside address{' '}
          <code className={styles.command}>198.51.100.7</code> with different
          identifiers. A ping has no ports, so the simulation uses the echo
          identifier where a web connection would use a port.
        </li>
      </ol>
      <p>
        The goals tick by themselves. The last two goals need real traffic: a
        cable straight from PC1 to the Server does not count, a duplicate
        address does not count, and a row only counts while it has not timed
        out.
      </p>
      <p>
        Break it on purpose. Press <strong>Wait 5 minutes</strong> and watch the
        NAT table empty: an idle ping row is removed after 60 seconds in this
        simulation, so the last goal turns back to not done. Ping again and the
        row returns. Then untick NAT and ping again: you see &ldquo;Request
        timed out&rdquo; again. In this lab only ping creates rows, because the
        simulator sends only ICMP echo.
      </p>
      <BuilderLab
        initial={NAT_LAB_START}
        tasks={TASKS}
        palette={PALETTE}
        lanPanels={PANELS}
        onAllDone={onDone}
      />
      <h3>Extra practice: the port arithmetic</h3>
      <p>
        These five problems are optional and do not change the goals above. Each
        is about a router that gives every new connection the lowest free
        outside port. Press <strong>Check</strong>; after a wrong answer the
        worked answer appears.
      </p>
      <PracticeLab generate={generateNatProblem} count={5} />
    </>
  );
}
