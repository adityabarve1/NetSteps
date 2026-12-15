import { Term } from '@/content/components/Term';
import styles from './lesson.module.css';

/** Section 7: how a device gets an address, and what an address does not say. */
export function GettingAnAddress() {
  return (
    <>
      <p>
        A device gets its IPv4 address in one of two ways. A person can type it
        in, which is a <strong>static</strong> address. Or the device can ask
        for one when it joins a network, and a <Term id="dhcp">DHCP</Term>{' '}
        server answers with an address and some other settings. Homes use DHCP
        almost always: your router is the DHCP server. Lesson 3.7 shows the
        exchange step by step.
      </p>
      <div data-prose="">
        <table className={styles.table}>
          <caption>Two ways to get an address</caption>
          <thead>
            <tr>
              <th scope="col">Way</th>
              <th scope="col">Who chooses</th>
              <th scope="col">Typical use</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Static</th>
              <td data-label="Who chooses">A person types it</td>
              <td data-label="Typical use">Servers, printers, routers</td>
            </tr>
            <tr>
              <th scope="row">DHCP</th>
              <td data-label="Who chooses">A server hands it out</td>
              <td data-label="Typical use">
                Laptops, phones, most home devices
              </td>
            </tr>
            <tr>
              <th scope="row">Link-local</th>
              <td data-label="Who chooses">The device picks 169.254.x.x</td>
              <td data-label="Typical use">No DHCP server answered</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>
        If a device is set to use DHCP and no server answers, many systems, such
        as Windows and macOS, give themselves a link-local address from
        169.254.0.0/16. The device can then talk to others on the same link, but
        nothing beyond it. Seeing an address that starts with 169.254 is a clue
        that DHCP failed.
      </p>

      <h3>What an address does not tell you</h3>
      <ul>
        <li>
          <strong>It is not a permanent name.</strong> A DHCP address can change
          when you restart or move to another network. Your laptop has one
          address at home and another at a cafe.
        </li>
        <li>
          <strong>It does not say where you are.</strong> An address belongs to
          a network. Services guess a location from it by using lists that
          providers publish, and the guess can be wrong by many kilometres.
        </li>
        <li>
          <strong>It does not identify one device.</strong> A device with two
          interfaces has two addresses, and a home with many devices often shows
          the internet one public address.
        </li>
      </ul>
    </>
  );
}
