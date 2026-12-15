import { Term } from '@/content/components/Term';
import styles from './lesson.module.css';
import { sameNetwork } from './logic';

const PC = '192.168.1.10';

type Case = { to: string; prefix: number };

const CASES: Case[] = [
  { to: '192.168.1.200', prefix: 24 },
  { to: '192.168.2.5', prefix: 24 },
  { to: '192.168.1.200', prefix: 25 },
];

/** Section 6: same network or not. */
export function SameNetworkOrNot() {
  return (
    <>
      <p>
        Before a device sends a packet, it asks one question: is the destination
        on my own network? It answers by ANDing both addresses with its own
        mask, as in section 1, and comparing the results. If they are equal, the
        destination is local. If not, it is somewhere else.
      </p>
      <p>
        The answer decides what happens next. For a local destination, the
        device asks for that device&rsquo;s MAC address with{' '}
        <Term id="arp">ARP</Term> (Level 2) and sends the frame straight to it.
        For any other destination, the device sends the packet to its{' '}
        <Term id="default-gateway">default gateway</Term> (Level 1), the router
        that leads out, and uses ARP to find the router&rsquo;s MAC address
        instead.
      </p>
      <div data-prose="">
        <table className={styles.table}>
          <caption>What the PC {PC} does for three destinations</caption>
          <thead>
            <tr>
              <th scope="col">Destination</th>
              <th scope="col">PC mask</th>
              <th scope="col">Same network?</th>
              <th scope="col">What the PC does</th>
            </tr>
          </thead>
          <tbody>
            {CASES.map((c) => {
              const same = sameNetwork(PC, c.to, c.prefix);
              return (
                <tr key={`${c.to}-${String(c.prefix)}`}>
                  <th scope="row">{c.to}</th>
                  <td data-label="PC mask">/{c.prefix}</td>
                  <td data-label="Same network?">{same ? 'Yes' : 'No'}</td>
                  <td data-label="What the PC does">
                    {same
                      ? 'Asks for the destination with ARP and sends to it directly'
                      : 'Sends to the default gateway'}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p>
        Look at the first and third rows. The destination is the same and the
        address of the PC is the same. Only the mask differs, and the PC makes a
        different decision. Under /24 the first three numbers, 192.168.1, match,
        so .10 and .200 share a network. Under /25 the line falls inside the
        last number: .10 lies in 0 to 127 and .200 lies in 128 to 255.
      </p>
      <p>
        The second row has a different third number, 2 against 1. Under a /24
        mask that is enough to be a different network. You can check any pair
        yourself in the second &ldquo;Try it yourself&rdquo; card.
      </p>
    </>
  );
}

/** Go deeper: what a wrong mask does. */
export function WrongMaskDeeper() {
  return (
    <>
      <p>
        A device uses only its own mask for this decision. If one device has a
        wrong mask, it disagrees with its neighbours about who is local. A PC
        with /25 in a /24 network treats everything from .128 up as remote. It
        sends that traffic to the gateway instead of straight across.
      </p>
      <p>
        Depending on the other devices, this can make the traffic take a detour
        through the router, or fail. A mask that does not match the rest of the
        network is a classic cause of &ldquo;I can reach some computers but not
        others&rdquo;. When something is unreachable, compare the masks first.
      </p>
    </>
  );
}
