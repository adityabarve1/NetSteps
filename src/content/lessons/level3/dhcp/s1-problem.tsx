import { Term } from '@/content/components/Term';
import styles from './lesson.module.css';

/** Section 1: why addresses are not typed by hand. */
export function TheProblem() {
  return (
    <>
      <p>
        To talk on a network, a computer needs four settings. Without them it
        can reach no one outside its own cable.
      </p>
      <div data-prose="">
        <table className={styles.table}>
          <caption>The four settings a computer needs</caption>
          <thead>
            <tr>
              <th scope="col">Setting</th>
              <th scope="col">What it is for</th>
              <th scope="col">Example</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">
                <Term id="ip-address">IP address</Term>
              </th>
              <td data-label="What it is for">
                Names this computer on the network
              </td>
              <td data-label="Example" className={styles.mono}>
                192.168.1.100
              </td>
            </tr>
            <tr>
              <th scope="row">
                <Term id="subnet-mask">Subnet mask</Term>
              </th>
              <td data-label="What it is for">
                Says which addresses are on the same network
              </td>
              <td data-label="Example" className={styles.mono}>
                255.255.255.0
              </td>
            </tr>
            <tr>
              <th scope="row">
                <Term id="default-gateway">Default gateway</Term>
              </th>
              <td data-label="What it is for">
                The router that takes everything for other networks
              </td>
              <td data-label="Example" className={styles.mono}>
                192.168.1.1
              </td>
            </tr>
            <tr>
              <th scope="row">
                <Term id="dns">DNS</Term> server
              </th>
              <td data-label="What it is for">Turns names into addresses</td>
              <td data-label="Example" className={styles.mono}>
                192.168.1.1
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>
        You could type these four values into every device by hand. On a network
        such as 192.168.1.0/24, which has 254 usable addresses, that is a lot of
        typing. That works for a printer or a server that never moves. It does
        not work for a phone that joins your Wi-Fi at breakfast, a laptop that
        moves between three offices, or a school with hundreds of devices.
      </p>
      <h3>What goes wrong with typing</h3>
      <ul>
        <li>
          <strong>Typing mistakes.</strong> One wrong digit in the mask or the
          gateway and the device works on the local network but not beyond it.
        </li>
        <li>
          <strong>Two devices with one address.</strong> If two people pick
          192.168.1.50, both devices have trouble and neither error message is
          clear.
        </li>
        <li>
          <strong>Moving.</strong> A laptop taken to another network needs
          different values there, and someone has to change them every time.
        </li>
      </ul>
      <p>
        <Term id="dhcp">DHCP</Term> (Dynamic Host Configuration Protocol) solves
        this. A <Term id="dhcp-server">DHCP server</Term> keeps a list of free
        addresses. A <Term id="dhcp-client">DHCP client</Term>, which is any
        device set to &ldquo;obtain an address automatically&rdquo;, asks the
        server for the four settings when it joins. The next section follows one
        such request.
      </p>
    </>
  );
}

/** Go deeper: typed addresses still have a place. */
export function StaticDeeper() {
  return (
    <>
      <p>
        Some devices should keep the same address for ever: a printer, a network
        camera, a server that others look up. You can type a fixed address into
        them, or tell the DHCP server to always give them the same one (a{' '}
        <Term id="dhcp-reservation">DHCP reservation</Term>, section 3).
      </p>
      <p>
        If you type a fixed address, choose one outside the pool the server
        hands out. In this simulation the server never gives out an address that
        is typed into another device, but a real server may not know about it
        and could hand the same address to someone else.
      </p>
    </>
  );
}
