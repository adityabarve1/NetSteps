import { Term } from '@/content/components/Term';
import styles from './lesson.module.css';

type Row = { question: string; hub: string; sw: string };

const ROWS: Row[] = [
  {
    question: 'What it reads',
    hub: 'Nothing. It repeats signals.',
    sw: 'The source and destination MAC addresses of each frame',
  },
  {
    question: 'Where a frame goes',
    hub: 'Out of every other port, always',
    sw: 'Out of one port when it knows the destination',
  },
  {
    question: 'Who hears a frame meant for someone else',
    hub: 'Every computer on the hub',
    sw: 'Nobody else, once the switch has learned the destination',
  },
  {
    question: 'Collisions',
    hub: 'All ports share one wire, so they can collide',
    sw: 'None on a full-duplex port: each port has its own wire',
  },
];

/** Section 1: the problem a switch solves. */
export function TheProblem() {
  return (
    <>
      <p>
        Think about an office with a dozen computers. You could run a cable from
        every computer to every other computer, but that is 66 cables for 12
        machines, and every new machine needs 12 more. Nobody builds networks
        that way. You plug every computer into one box instead, and the box
        passes the data along.
      </p>
      <p>
        The oldest box for this job is a <Term id="hub">hub</Term>. A hub does
        not look at the data at all. Whatever arrives on one port, it repeats
        out of all the others. Plug four computers into a hub and it behaves
        like the shared cable from the last lesson: when PC1 talks to PC3, PC2
        and PC4 hear every bit as well, and two computers that send at once
        collide.
      </p>
      <p>
        A <Term id="switch">switch</Term> is a smarter box for the same job. It
        reads the addresses at the front of each <Term id="frame">frame</Term>{' '}
        and sends the frame only where it needs to go. A hub makes everyone
        share one conversation. A switch gives each conversation its own path.
      </p>

      <h3>A hub and a switch side by side</h3>
      <div data-prose="">
        <table className={styles.table}>
          <caption>A hub compared with a switch</caption>
          <thead>
            <tr>
              <th scope="col">Question</th>
              <th scope="col">Hub</th>
              <th scope="col">Switch</th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map((r) => (
              <tr key={r.question}>
                <th scope="row">{r.question}</th>
                <td data-label="Hub">{r.hub}</td>
                <td data-label="Switch">{r.sw}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        You will need a hub only to understand the history. Almost every wired
        network today uses switches. The try-it later in this lesson has a Hub
        and Switch toggle, so you can see the difference for yourself.
      </p>
      <p>
        In the next sections you will see how a switch knows where each computer
        is without anyone telling it. The answer is that it watches.
      </p>
    </>
  );
}

/** Go deeper: switch, bridge and the word "layer 2". */
export function BridgeDeeper() {
  return (
    <>
      <p>
        A switch is often described as a multi-port bridge. A bridge is an older
        device with two ports that learned addresses the same way and joined two
        separate cables into one network. A switch does the same job with many
        ports, built into hardware so it is fast.
      </p>
      <p>
        You will also hear that a switch &ldquo;works at layer 2&rdquo;. That
        means it uses only the data link layer: MAC addresses and frames. It
        does not read IP addresses. A hub works at layer 1, because it only
        repeats signals. Some switches add routing and are called layer 3
        switches. The deeper block in the section on more than one switch says a
        little about them.
      </p>
    </>
  );
}
