import { BuilderLab } from '@/labs/BuilderLab';
import { PracticeLab } from '@/labs/PracticeLab';
import type { DeviceKind } from '@/netcore/network';
import { joinTasks } from './labChecks';
import { JOIN_LAB_START } from './labNet';
import styles from './lesson.module.css';
import { generateRouteProblem } from './logic';

/** The lab ids. They must equal the lesson's `labIds` in levels/level3.ts. */
export const JOIN_LAB_ID = 'lab-l3-join-two-networks';
export const WHICH_ROUTE_LAB_ID = 'lab-l3-which-route';

// One list of goals for the whole life of the page, so the builder does not
// re-check against a new array on every render.
const TASKS = joinTasks();
const PALETTE: DeviceKind[] = ['pc', 'switch', 'router'];
const PANELS = { routingTables: true, arpCaches: true } as const;

/**
 * Lab "Join two networks": cable two computers to a router, address its
 * interfaces, set the gateways and ping both ways. `onDone` is the lesson
 * page's callback; the builder calls it once, the first time every goal is
 * ticked.
 */
export function JoinTwoNetworksLab({ onDone }: { onDone: () => void }) {
  return (
    <>
      <p>
        Goal: join two networks with one router. PC1 (
        <code className={styles.command}>192.168.1.10</code>) and PC2 (
        <code className={styles.command}>192.168.2.10</code>) are on different
        networks, so they cannot talk yet. Router1 has no cables and no
        addresses. It takes about fifteen minutes.
      </p>
      <ol className={styles.steps}>
        <li>
          Cable both computers to Router1. Select PC1, press{' '}
          <strong>Connect PC1 to another device</strong>, then select Router1.
          Do the same for PC2. Router1 now has two interfaces, eth0 and eth1.
        </li>
        <li>
          Select Router1. Give eth0 the IP address{' '}
          <code className={styles.command}>192.168.1.1</code> and the subnet
          mask <code className={styles.command}>/24</code>. Give eth1{' '}
          <code className={styles.command}>192.168.2.1</code> and{' '}
          <code className={styles.command}>/24</code>. Make sure eth0 is the
          interface cabled to PC1 and eth1 the one cabled to PC2, as the
          interface headings say.
        </li>
        <li>
          Look at the routing table under the picture. Router1 added two
          connected routes by itself, one for each network.
        </li>
        <li>
          Select PC1 and type{' '}
          <code className={styles.command}>192.168.1.1</code> in the Gateway
          box. Select PC2 and type{' '}
          <code className={styles.command}>192.168.2.1</code>. Each computer
          uses the router address on its own network.
        </li>
        <li>
          Select PC1 and press <strong>Open terminal</strong>. Type{' '}
          <code className={styles.command}>ping 192.168.2.10</code>. The reply
          shows TTL=127: the terminal starts at 128, and the one router lowered
          it once. Read the ARP caches below the picture: PC1 holds the MAC
          address of Router1&rsquo;s eth0, not the MAC address of PC2.
        </li>
        <li>Ping from PC2 to PC1 as well.</li>
      </ol>
      <p>
        The goals tick by themselves. The last goal needs both pings to work
        through Router1: a cable straight from PC1 to PC2 does not count, and
        neither does a second computer with the same address.
      </p>
      <p>
        Break it on purpose. Change PC1&rsquo;s gateway to{' '}
        <code className={styles.command}>192.168.1.254</code> and ping again.
        You see &ldquo;Destination host unreachable&rdquo;, sent from PC1
        itself: nobody on the network owns that address, so ARP got no answer.
        Put the gateway back, then clear the Gateway box of PC2 and ping from
        PC1. Now you see &ldquo;Request timed out&rdquo;. The request reached
        PC2, but PC2 had no gateway to send the reply to. Explain to yourself
        why the two messages differ.
      </p>
      <BuilderLab
        initial={JOIN_LAB_START}
        tasks={TASKS}
        palette={PALETTE}
        lanPanels={PANELS}
        onAllDone={onDone}
      />
    </>
  );
}

/**
 * Lab "Which route?": five practice problems of three kinds. `onDone` is
 * called once, when the learner finishes the first session.
 */
export function WhichRouteLab({ onDone }: { onDone: () => void }) {
  return (
    <>
      <p>
        Goal: practise reading a routing table. Each problem shows a table of
        four to six rows and a packet. Find every row that contains the
        destination, then pick the one with the longest prefix. It takes about
        ten minutes.
      </p>
      <ol className={styles.steps}>
        <li>
          Read the table and the question. Some ask for a row number, some for
          an address, some for 1 (forwarded) or 0 (dropped).
        </li>
        <li>
          Press <strong>Check</strong>. After a wrong answer, the worked answer
          appears. Read it, then type the right answer to go on.
        </li>
        <li>
          After a right answer, press <strong>Next problem</strong>; on the last
          problem the button says <strong>Finish</strong>.
        </li>
      </ol>
      <PracticeLab generate={generateRouteProblem} count={5} onDone={onDone} />
    </>
  );
}
