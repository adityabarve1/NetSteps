import { Term } from '@/content/components/Term';
import { runCommand } from '@/netcore/terminal';
import { TRACE_NET } from './labNet';
import styles from './lesson.module.css';

// The practice terminal's own Windows line for a ping to 127.0.0.1.
const LOOPBACK_LINE =
  runCommand(TRACE_NET, 'pc1', 'ping 127.0.0.1', 'windows').lines[1] ?? '';

type Step = { cmd: string; proves: string; fail: string };

const STEPS: Step[] = [
  {
    cmd: 'ping 127.0.0.1',
    proves:
      'Your own network software works. The message never leaves your computer.',
    fail: 'Something is wrong inside your own computer, such as a damaged network setup. Fix this first.',
  },
  {
    cmd: 'ping <your own address>',
    proves: 'Your network adapter has the address you think it has.',
    fail: 'The adapter is off or has no address. Look at ipconfig (Windows) or ip addr (Linux).',
  },
  {
    cmd: 'ping <your default gateway>',
    proves: 'The cable or Wi-Fi to your router works, and ARP works.',
    fail: 'The problem is between you and your router: the link, the gateway address or the mask.',
  },
  {
    cmd: 'ping <a far address>',
    proves:
      'The path to that address works in both directions, at least for ICMP.',
    fail: 'The problem is beyond your router, or ICMP is blocked. Go to the next step.',
  },
  {
    cmd: 'tracert or traceroute <the far address>',
    proves: 'Which routers answer, in order.',
    fail: 'Find the row where the answers stop or the router that says unreachable. The problem is at that router or right after it.',
  },
];

/** Section 7: a troubleshooting routine. */
export function TroubleshootingRoutine() {
  return (
    <>
      <p>
        When something does not work, do not start at the far end. Start at your
        own computer and move outward one step at a time. Each step proves one
        more piece of the path, so the first step that fails tells you where to
        look. The addresses in this table are the ones that fit the lesson
        network: your own address is 192.168.1.10, your gateway is 192.168.1.1.
      </p>
      <div data-prose="">
        <table className={styles.table}>
          <caption>Five steps from your computer outward</caption>
          <thead>
            <tr>
              <th scope="col">Step</th>
              <th scope="col">What a reply proves</th>
              <th scope="col">If it fails</th>
            </tr>
          </thead>
          <tbody>
            {STEPS.map((s, i) => (
              <tr key={s.cmd}>
                <th scope="row">
                  {i + 1}. <span className={styles.mono}>{s.cmd}</span>
                </th>
                <td data-label="What a reply proves">{s.proves}</td>
                <td data-label="If it fails">{s.fail}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        The address 127.0.0.1 belongs to the{' '}
        <Term id="loopback-address">loopback</Term> range, 127.0.0.0/8: a
        message sent there goes back to the same computer. The practice terminal
        prints a reply for it even on a computer with no cable, which shows that
        step 1 tests only your own software:
      </p>
      <pre className={styles.output}>{LOOPBACK_LINE}</pre>
      <p>
        You will use this routine in the lab &ldquo;Find the fault&rdquo;. The
        first ping fails with a message from PC1 itself. The second fails with a
        timeout. The trace shows that the probes reach the far side but the
        answers do not come back.
      </p>
    </>
  );
}
