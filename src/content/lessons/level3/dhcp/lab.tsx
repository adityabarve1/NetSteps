import { useId, useState } from 'react';
import { BuilderLab } from '@/labs/BuilderLab';
import { PracticeLab } from '@/labs/PracticeLab';
import { TerminalLab } from '@/labs/TerminalLab';
import type { DeviceKind } from '@/netcore/network';
import type { TerminalOs } from '@/netcore/terminal';
import { dhcpLabTasks } from './labChecks';
import { DHCP_LAB_START, DORA_NET } from './labNet';
import styles from './lesson.module.css';
import { generateDhcpProblem } from './logic';

/** The lab id. It must equal the lesson's `labIds` in levels/level3.ts. */
export const DHCP_LAB_ID = 'lab-l3-dhcp-lease';

// One list of goals for the whole life of the page, so the builder does not
// re-check against a new array on every render.
const TASKS = dhcpLabTasks();
const PALETTE: DeviceKind[] = ['pc', 'switch', 'router'];
const PANELS = { dhcpLeases: true, arpCaches: true, clock: true } as const;

/** A second terminal on a fixed network, to compare the Windows and Linux commands. */
function OsTerminal() {
  const id = useId();
  const [os, setOs] = useState<TerminalOs>('windows');
  return (
    <>
      <h3>Extra: the same exchange on Windows and on Linux</h3>
      <p>
        This practice terminal is on a separate small network where R1 already
        serves addresses. On Windows type{' '}
        <code className={styles.command}>ipconfig /renew</code>. On Linux type{' '}
        <code className={styles.command}>dhclient -v</code> and read the four
        messages it prints. Both commands exist only in this simulator. Do not
        run them on your own computer in this lesson.
      </p>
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
      <TerminalLab key={os} net={DORA_NET} hostId="pc1" os={os} />
    </>
  );
}

/**
 * Lab "DHCP lease": a home network with no DHCP server. The learner turns
 * the server on at R1, switches PC1 and PC2 to automatic addresses and renews
 * until both hold a lease. `onDone` is the lesson page's callback; the builder
 * calls it once, the first time every goal is ticked.
 */
export function DhcpLeaseLab({ onDone }: { onDone: () => void }) {
  return (
    <>
      <p>
        Goal: give PC1 and PC2 their addresses from a DHCP server. R1 is cabled
        to Switch1 and has the address{' '}
        <code className={styles.command}>192.168.1.1</code>. PC1 and PC2 are
        cabled to Switch1 and have typed addresses (
        <code className={styles.command}>192.168.1.50</code> and{' '}
        <code className={styles.command}>192.168.1.51</code>). PC3 already asks
        for an address. Nobody is a DHCP server yet. It takes about fifteen
        minutes.
      </p>
      <ol className={styles.steps}>
        <li>
          Select PC1 and tick{' '}
          <strong>Obtain an address automatically (DHCP)</strong>. Do the same
          for PC2.
        </li>
        <li>
          Select PC1, press <strong>Open terminal</strong> and type{' '}
          <code className={styles.command}>ipconfig /renew</code>. After a
          moment you see &ldquo;unable to contact your DHCP server&rdquo;:
          nobody answered the DISCOVER, because no server is switched on.
        </li>
        <li>
          Select R1. Under <strong>DHCP server</strong> tick{' '}
          <strong>Hand out addresses (DHCP server)</strong> and fill in: pool
          start <code className={styles.command}>192.168.1.100</code>, pool end{' '}
          <code className={styles.command}>192.168.1.101</code>, gateway to hand
          out <code className={styles.command}>192.168.1.1</code>, DNS server{' '}
          <code className={styles.command}>192.168.1.1</code> and lease length{' '}
          <code className={styles.command}>600</code> seconds.
        </li>
        <li>
          Run <code className={styles.command}>ipconfig /renew</code> on PC1,
          then on PC2. Each one now holds an address from the pool. Run{' '}
          <code className={styles.command}>ipconfig /all</code> on PC1 and find
          the address, the gateway, the DNS server and the DHCP server. Read the
          lease table under the picture: it has one row for each computer.
        </li>
        <li>
          From PC2 type{' '}
          <code className={styles.command}>ping 192.168.1.100</code>. PC1 asked
          first, so it holds the first address of the pool.
        </li>
      </ol>
      <p>
        The goals tick by themselves. They read the leases that R1 really holds:
        a computer you typed an address into never counts, even if the address
        is inside the pool. A lease only counts while it has not run out.
      </p>
      <p>
        Break it on purpose. Run{' '}
        <code className={styles.command}>ipconfig /renew</code> on PC3. The pool
        has only two addresses and both are taken, so R1 has nothing to offer
        and PC3 gives itself a{' '}
        <code className={styles.command}>169.254.x.y</code> link-local address
        (169.254.83.3 here). Widen the pool: set the pool end to{' '}
        <code className={styles.command}>192.168.1.110</code> and renew PC3
        again; it gets the next free address. Then select R1, press{' '}
        <strong>Remove cable to Switch1</strong> and press{' '}
        <strong>Wait 5 minutes</strong> twice. The leases are not renewed, they
        run out after 10 minutes, and the lease table empties. The goals turn
        back to not done. In this simulation a computer does not ask again by
        itself: after you plug R1 back in, run{' '}
        <code className={styles.command}>ipconfig /renew</code> again.
      </p>
      <BuilderLab
        initial={DHCP_LAB_START}
        tasks={TASKS}
        palette={PALETTE}
        lanPanels={PANELS}
        onAllDone={onDone}
      />
      <OsTerminal />
      <h3>Extra practice: lease times and the pool</h3>
      <p>
        These five problems are optional and do not change the goals above.
        Press <strong>Check</strong>; after a wrong answer the worked answer
        appears.
      </p>
      <PracticeLab generate={generateDhcpProblem} count={5} />
    </>
  );
}
