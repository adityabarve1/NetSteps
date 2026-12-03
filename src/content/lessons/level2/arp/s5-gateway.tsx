import { Term } from '@/content/components/Term';
import styles from './lesson.module.css';

/** Section 5: ARP for the gateway, not for the far computer. */
export function ToAnotherNetwork() {
  return (
    <>
      <p>
        ARP only works inside one local network, because a broadcast does not
        cross a router. So what happens when PC1 pings a computer that is far
        away, such as <code className={styles.command}>203.0.113.5</code> on the
        internet? PC1 cannot ask that computer for its MAC address, because the
        question would never reach it.
      </p>
      <p>
        PC1 does something else. It first checks whether the address is on its
        own network, using its <Term id="subnet">subnet</Term> mask. If it is
        not, PC1 hands the data to its{' '}
        <Term id="default-gateway">default gateway</Term>, the{' '}
        <Term id="router">router</Term> that leads out of the network. And it is
        the gateway&rsquo;s MAC address that PC1 asks about.
      </p>
      <div data-prose="">
        <table className={styles.table}>
          <caption>
            PC1 (192.168.1.10, gateway 192.168.1.1) pings 203.0.113.5
          </caption>
          <thead>
            <tr>
              <th scope="col">Step</th>
              <th scope="col">What happens</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">1</th>
              <td data-label="What happens">
                PC1 compares 203.0.113.5 with its own network, 192.168.1.0/24.
                It is not on it.
              </td>
            </tr>
            <tr>
              <th scope="row">2</th>
              <td data-label="What happens">
                PC1 sends an ARP request for 192.168.1.1, the gateway, and gets
                its MAC address.
              </td>
            </tr>
            <tr>
              <th scope="row">3</th>
              <td data-label="What happens">
                PC1 builds the frame. The destination MAC address is the
                gateway&rsquo;s. The destination IP address, inside the frame,
                is still 203.0.113.5.
              </td>
            </tr>
            <tr>
              <th scope="row">4</th>
              <td data-label="What happens">
                The gateway receives the frame, reads the IP address and passes
                the data on. It does the same trick on the next network.
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>
        So the MAC address changes at every hop, and the IP address does not.
        The far computer&rsquo;s MAC address never reaches PC1. The details of
        how routers choose where to go next belong to Level 3, and the labs in
        this level have no router.
      </p>
    </>
  );
}

/** Go deeper: what this means when something fails. */
export function GatewayFailureDeeper() {
  return (
    <>
      <p>
        This explains a common situation. If the gateway is switched off or
        unplugged, PC1 can still ping computers on its own network, because
        those need no gateway. Pings to the internet fail, and the ARP request
        for 192.168.1.1 gets no answer.
      </p>
      <p>
        It also explains a misleading symptom. When PC1 pings a far address and
        you look at its ARP cache, you see the gateway&rsquo;s address and not
        the far one. That is correct. The cache only holds addresses on your own
        network.
      </p>
    </>
  );
}
