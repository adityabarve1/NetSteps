import { Term } from '@/content/components/Term';
import styles from './lesson.module.css';

/** Section 1: what an IP address is for. */
export function WhatItIsFor() {
  return (
    <>
      <p>
        Every device on the internet or on a home network needs a way for other
        devices to name it. An <Term id="ip-address">IP address</Term> is that
        name. It is written on every packet, once for the sender and once for
        the receiver, so that each router along the way knows where the packet
        came from and where it must go.
      </p>
      <p>
        The version this lesson covers is <Term id="ipv4">IPv4</Term>. It is the
        version that most of the internet still uses today. Level 2 gave every
        network card a MAC address. A MAC address only works on one local
        network. An IP address is the one that works across many networks, so
        the two do different jobs: the MAC address finishes the last step inside
        a network, and the IP address steers the packet across all of them.
      </p>

      <h3>An address has two parts</h3>
      <p>
        Take the address 192.168.1.10. It names two things at once: the network
        the device is on and the device itself. On a typical home network the
        first three numbers name the network, and the last number names the
        device. Where the line between the two parts falls is set by something
        called the <Term id="subnet-mask">subnet mask</Term>. Lesson 3.2 shows
        how. For now, remember only that there are two parts.
      </p>
      <div data-prose="">
        <table className={styles.table}>
          <caption>One address, two parts (a typical home network)</caption>
          <thead>
            <tr>
              <th scope="col">Address</th>
              <th scope="col">Network part</th>
              <th scope="col">Host part</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">192.168.1.10</th>
              <td data-label="Network part">192.168.1</td>
              <td data-label="Host part">10</td>
            </tr>
            <tr>
              <th scope="row">192.168.1.11</th>
              <td data-label="Network part">192.168.1</td>
              <td data-label="Host part">11</td>
            </tr>
            <tr>
              <th scope="row">192.168.2.10</th>
              <td data-label="Network part">192.168.2</td>
              <td data-label="Host part">10</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>
        The first two devices share a network and can talk directly. The third
        has the same host number, 10, but it is on a different network, so it is
        a different device. That is how one number can be used in millions of
        places at once.
      </p>

      <h3>The address belongs to a connection</h3>
      <p>
        An address is given to a network <Term id="interface">interface</Term>:
        one connection to one network. A laptop with Wi-Fi and a cable has two
        interfaces and can hold two addresses. A <Term id="router">router</Term>{' '}
        always has at least two, one for each network it joins.
      </p>
    </>
  );
}

/** Go deeper: the IPv4 header. */
export function HeaderDeeper() {
  return (
    <>
      <p>
        The two addresses travel in the <Term id="header">header</Term> at the
        front of every IPv4 packet. The header is 20 bytes long, and it can grow
        up to 60 bytes when options are added. These are its fields.
      </p>
      <div data-prose="">
        <table className={styles.table}>
          <caption>Fields of the IPv4 header</caption>
          <thead>
            <tr>
              <th scope="col">Field</th>
              <th scope="col">Size</th>
              <th scope="col">What it is for</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Version</th>
              <td data-label="Size">4 bits</td>
              <td data-label="What it is for">The number 4 for IPv4</td>
            </tr>
            <tr>
              <th scope="row">Header length (IHL)</th>
              <td data-label="Size">4 bits</td>
              <td data-label="What it is for">
                How long the header is, in 4-byte words (5 to 15)
              </td>
            </tr>
            <tr>
              <th scope="row">Type of service (now DSCP and ECN)</th>
              <td data-label="Size">8 bits</td>
              <td data-label="What it is for">A hint about how urgent it is</td>
            </tr>
            <tr>
              <th scope="row">Total length</th>
              <td data-label="Size">16 bits</td>
              <td data-label="What it is for">Header plus data, in bytes</td>
            </tr>
            <tr>
              <th scope="row">Identification, flags, fragment offset</th>
              <td data-label="Size">16, 3 and 13 bits</td>
              <td data-label="What it is for">
                Used when a packet is cut into pieces
              </td>
            </tr>
            <tr>
              <th scope="row">
                <Term id="ttl">TTL</Term> (time to live)
              </th>
              <td data-label="Size">8 bits</td>
              <td data-label="What it is for">
                Lowered by one at every router; at 0 the packet is dropped
              </td>
            </tr>
            <tr>
              <th scope="row">Protocol</th>
              <td data-label="Size">8 bits</td>
              <td data-label="What it is for">
                What is inside: 1 for ICMP, 6 for TCP, 17 for UDP
              </td>
            </tr>
            <tr>
              <th scope="row">Header checksum</th>
              <td data-label="Size">16 bits</td>
              <td data-label="What it is for">
                A check of the header only, as in lesson 2.6
              </td>
            </tr>
            <tr>
              <th scope="row">Source address</th>
              <td data-label="Size">32 bits</td>
              <td data-label="What it is for">Where the packet came from</td>
            </tr>
            <tr>
              <th scope="row">Destination address</th>
              <td data-label="Size">32 bits</td>
              <td data-label="What it is for">Where the packet is going</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>
        The fields before the addresses add up to 12 bytes, the two addresses
        add another 8, and that makes the 20-byte minimum. The rest of the
        header is optional and rarely used.
      </p>
    </>
  );
}
