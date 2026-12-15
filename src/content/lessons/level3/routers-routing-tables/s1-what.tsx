import { Term } from '@/content/components/Term';
import styles from './lesson.module.css';

type Row = { question: string; sw: string; router: string };

const ROWS: Row[] = [
  {
    question: 'It reads the',
    sw: 'destination MAC address in the frame',
    router: 'destination IP address in the packet',
  },
  {
    question: 'It joins',
    sw: 'devices inside one network',
    router: 'different networks',
  },
  {
    question: 'What it knows',
    sw: 'which port each MAC address was seen on (it learns this)',
    router: 'a routing table of networks and where to send them',
  },
  {
    question: 'What it does to the frame',
    sw: 'passes the same frame on, unchanged',
    router: 'takes the frame apart and builds a new one for the next cable',
  },
  {
    question: 'Its own addresses',
    sw: 'none that matter for forwarding',
    router: 'each interface has its own MAC address and IP address',
  },
  {
    question: 'A broadcast',
    sw: 'is flooded out of every other port',
    router: 'normally stays inside its own network',
  },
];

/** Section 1: what a router does, and how it differs from a switch. */
export function WhatARouterDoes() {
  return (
    <>
      <p>
        A <Term id="router">router</Term> is a device that joins different
        networks. It has two or more <Term id="interface">interfaces</Term>, and
        each interface sits on a different network, with its own IP address and
        its own MAC address. A packet comes in on one interface. The router
        decides which network it must go toward and sends it out of the
        interface that faces that way.
      </p>
      <p>
        In lesson 3.2 you saw that a computer only talks directly to addresses
        in its own network. A router is what lets{' '}
        <span className={styles.mono}>192.168.1.10</span> reach{' '}
        <span className={styles.mono}>192.168.2.10</span>, which is on another
        network. Without a router, those two networks are separate islands.
      </p>
      <h3>A different job from a switch</h3>
      <p>
        You met the <Term id="switch">switch</Term> in Level 2. A switch and a
        router both pass traffic along, but they work at different layers and
        look at different addresses.
      </p>
      <div data-prose="">
        <table className={styles.table}>
          <caption>A switch compared with a router</caption>
          <thead>
            <tr>
              <th scope="col">Question</th>
              <th scope="col">Switch (layer 2)</th>
              <th scope="col">Router (layer 3)</th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map((r) => (
              <tr key={r.question}>
                <th scope="row">{r.question}</th>
                <td data-label="Switch (layer 2)">{r.sw}</td>
                <td data-label="Router (layer 3)">{r.router}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h3>The box in your home</h3>
      <p>
        The box your internet provider gave you is usually called a router, but
        it is several devices in one. It has a small switch for the cables, a
        Wi-Fi access point, and a router that joins your home network to your
        provider. Most also run address translation and give out addresses
        automatically. Lessons 3.6 and 3.7 explain those two jobs. In this
        lesson, &ldquo;router&rdquo; means only the part that forwards packets
        between networks.
      </p>
    </>
  );
}

/** Go deeper: how a router finds a row quickly. */
export function LookupSpeedDeeper() {
  return (
    <>
      <p>
        A router on the internet backbone may hold a very large table and must
        look up a row for every packet it forwards. Big routers do this in
        special hardware, with data structures built for finding the longest
        matching prefix quickly, instead of reading rows one by one as this
        lesson does.
      </p>
      <p>
        We give no speed numbers here, because they depend on the model. The
        idea is the same as in the lesson: find the matching row with the
        longest prefix. Only the machinery is faster.
      </p>
    </>
  );
}
