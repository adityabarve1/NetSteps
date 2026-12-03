import { Term } from '@/content/components/Term';
import styles from './lesson.module.css';

type Row = { part: string; says: string; example: string };

const ROWS: Row[] = [
  {
    part: 'Cables and signals',
    says: 'Which cables to use and how bits are sent as electrical or light signals',
    example: 'Copper twisted-pair cable, or optical fibre',
  },
  {
    part: 'Speeds',
    says: 'The bit rates a link can run at',
    example: '10 Mbps up to 400 Gbps, and beyond',
  },
  {
    part: 'The frame',
    says: 'What a frame looks like: its fields and its sizes',
    example: 'Destination, source, type, data, check value',
  },
  {
    part: 'Addresses',
    says: 'How an adapter is named on the local network',
    example: 'A 48-bit MAC address',
  },
];

/** Section 1: what Ethernet is. */
export function WhatIsEthernet() {
  return (
    <>
      <p>
        In the last lesson the link layer wrapped a packet in a frame and sent
        it over one cable. On wired networks, the most common way to do that is{' '}
        <Term id="ethernet">Ethernet</Term>. If a cable with a small plastic
        clip is plugged into your laptop, router or games console, that cable
        carries Ethernet.
      </p>
      <p>
        Ethernet is defined by a standard called{' '}
        <Term id="ieee-802-3">IEEE 802.3</Term>. Every maker follows the same
        standard, so an adapter from one company works with a switch from
        another. The standard covers four things.
      </p>
      <div data-prose="">
        <table className={styles.table}>
          <caption>What the Ethernet standard covers</caption>
          <thead>
            <tr>
              <th scope="col">Part</th>
              <th scope="col">What the standard says</th>
              <th scope="col">Example</th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map((r) => (
              <tr key={r.part}>
                <th scope="row">{r.part}</th>
                <td data-label="What the standard says">{r.says}</td>
                <td data-label="Example">{r.example}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h3>Ethernet is not Wi-Fi, but they share an idea</h3>
      <p>
        <Term id="wi-fi">Wi-Fi</Term> is a different standard, IEEE 802.11. It
        sends signals through the air, and its frames have their own format. It
        still names each device with the same kind of 48-bit address. That is
        why a phone that never touches a cable still has a MAC address. This
        lesson uses Ethernet for the frame, because it is the language a wired
        switch speaks.
      </p>
      <p>
        Ethernet is one choice for the link layer, not the only one. The layers
        above it do not care which link carried the frame, which is the point of
        having layers.
      </p>
    </>
  );
}

type Speed = { name: string; speed: string; medium: string };

const SPEEDS: Speed[] = [
  { name: '10BASE-T', speed: '10 Mbps', medium: 'Twisted-pair copper' },
  { name: '100BASE-TX', speed: '100 Mbps', medium: 'Twisted-pair copper' },
  { name: '1000BASE-T', speed: '1 Gbps', medium: 'Twisted-pair copper' },
  { name: '10GBASE-T', speed: '10 Gbps', medium: 'Twisted-pair copper' },
  { name: '1000BASE-SX', speed: '1 Gbps', medium: 'Optical fibre' },
];

/** Go deeper: how to read the names of Ethernet cable standards. */
export function SpeedsDeeper() {
  return (
    <>
      <p>
        An Ethernet standard name has three parts. The number is the speed: 10,
        100 or 1000 Mbps, or 10G for 10 Gbps. BASE means the signal is sent as
        is, with no carrier wave. The last part names the cable: T for
        twisted-pair copper, and letters such as SX for fibre.
      </p>
      <div data-prose="">
        <table className={styles.table}>
          <caption>Some Ethernet standard names</caption>
          <thead>
            <tr>
              <th scope="col">Name</th>
              <th scope="col">Speed</th>
              <th scope="col">Cable</th>
            </tr>
          </thead>
          <tbody>
            {SPEEDS.map((s) => (
              <tr key={s.name}>
                <th scope="row">{s.name}</th>
                <td data-label="Speed">{s.speed}</td>
                <td data-label="Cable">{s.medium}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        Faster standards keep arriving. Links of 100 Gbps and 400 Gbps run in
        data centres, mostly over fibre. The frame format stays the same across
        all of them, which is why one switch can mix several speeds.
      </p>
    </>
  );
}

/** Go deeper: where Ethernet came from. */
export function HistoryDeeper() {
  return (
    <>
      <p>
        Ethernet began at Xerox&rsquo;s research centre in 1973, where Robert
        Metcalfe and David Boggs designed a way for computers to share one
        cable. The first versions ran at about 3 Mbps.
      </p>
      <p>
        In 1980 Digital, Intel and Xerox published a 10 Mbps standard, often
        called DIX Ethernet. The engineering body IEEE then wrote its own
        version, IEEE 802.3, approved in 1983. The two differ in one field of
        the frame, which the section on the frame explains.
      </p>
      <p>
        The early cable was thick coaxial cable, and every computer tapped into
        it. Twisted-pair cable and boxes in the middle took over in the 1990s.
      </p>
    </>
  );
}
