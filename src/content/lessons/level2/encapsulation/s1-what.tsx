import { Term } from '@/content/components/Term';
import styles from './lesson.module.css';

type Row = { layer: string; chunk: string; adds: string; example: string };

const ROWS: Row[] = [
  {
    layer: 'Application',
    chunk: 'data',
    adds: 'Nothing from the layers below. The program may add its own header.',
    example: 'A web request, with its HTTP header',
  },
  {
    layer: 'Transport',
    chunk: 'segment (TCP) or datagram (UDP)',
    adds: 'A TCP or UDP header, with port numbers',
    example: 'Port 443 on the server',
  },
  {
    layer: 'Internet',
    chunk: 'packet',
    adds: 'An IPv4 header, with IP addresses',
    example: '192.168.1.23 to 192.0.2.10',
  },
  {
    layer: 'Link',
    chunk: 'frame',
    adds: 'An Ethernet header, with MAC addresses, and a check value at the end',
    example: 'Two MAC addresses on one cable',
  },
];

/** Section 1: what encapsulation is. */
export function WhatItIs() {
  return (
    <>
      <p>
        In the last lesson a message went down the layers of PC1, across a cable
        and up the layers of PC2. We said each layer adds its own note. Now we
        look at those notes: what they are, how big they are and how the
        receiver reads them.
      </p>
      <p>
        Wrapping data on the way down is called{' '}
        <Term id="encapsulation">encapsulation</Term>. The note a layer adds is
        a <Term id="header">header</Term>: a few <Term id="byte">bytes</Term> in
        front of the data, which tell the same layer on the other computer what
        to do with it. The data a layer wraps is that layer&rsquo;s{' '}
        <Term id="payload">payload</Term>.
      </p>

      <h3>One chunk, four names</h3>
      <p>
        Every time a layer wraps its payload, the result gets a new name. The
        general name for the chunk of data at one layer is a{' '}
        <Term id="pdu">PDU</Term>. The table lists the four you will meet most.
        The names follow the TCP/IP model from the last lesson.
      </p>
      <div data-prose="">
        <table className={styles.table}>
          <caption>What each layer makes and adds when sending</caption>
          <thead>
            <tr>
              <th scope="col">Layer</th>
              <th scope="col">Its chunk of data</th>
              <th scope="col">What it adds</th>
              <th scope="col">Example</th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map((r) => (
              <tr key={r.layer}>
                <th scope="row">{r.layer}</th>
                <td data-label="Its chunk of data">{r.chunk}</td>
                <td data-label="What it adds">{r.adds}</td>
                <td data-label="Example">{r.example}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        A <Term id="segment">segment</Term> is a piece of a message with a{' '}
        <Term id="tcp">TCP</Term> header on the front. A{' '}
        <Term id="datagram">datagram</Term> is the same idea with a{' '}
        <Term id="udp">UDP</Term> header. A <Term id="packet">packet</Term>{' '}
        carries one of them inside an IP header. A <Term id="frame">frame</Term>{' '}
        carries the packet inside an Ethernet header. Read the table from top to
        bottom and each chunk lives inside the next.
      </p>

      <h3>Letters in envelopes in a parcel</h3>
      <p>
        Think of the letter from the start of this lesson. Your message is the
        letter. The transport layer puts it in an envelope with a port number on
        it. The internet layer puts that envelope in a bigger one with the IP
        addresses. The link layer puts the bigger envelope in a parcel with the
        MAC addresses of this one cable. Each wrapper matters on one part of the
        trip, and each is opened by the layer that closed it.
      </p>
    </>
  );
}

/** Go deeper: why a layer does not read its payload. */
export function PayloadDeeper() {
  return (
    <>
      <p>
        A layer treats its payload as a sealed box. The IP layer does not know
        whether the segment inside a packet holds a web page or a video call. It
        reads its own header, does its job and hands the box on.
      </p>
      <p>
        This is why layers can change independently. When a new kind of link
        arrives, the IP header and everything above stay the same. Only the
        bottom layer&rsquo;s wrapper changes.
      </p>
      <p>
        There are exceptions in practice. A firewall may look inside the box to
        decide whether to let a message through. That device is breaking the
        rule on purpose, and it is not part of how the layers themselves work.
        Later levels cover it.
      </p>
    </>
  );
}
