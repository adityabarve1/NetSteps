import { Term } from '@/content/components/Term';
import styles from './lesson.module.css';

/** Section 2: how a switch learns. */
export function HowASwitchLearns() {
  return (
    <>
      <p>
        When you plug a computer into a switch, nobody tells the switch which
        computer it is. The switch has to find out. It does that with one simple
        habit:{' '}
        <strong>
          it reads the source address of every frame that arrives.
        </strong>
      </p>
      <p>
        Every frame carries two <Term id="mac-address">MAC addresses</Term>:
        where it is going (the destination) and where it came from (the source).
        Suppose a frame from{' '}
        <code className={styles.command}>00-00-5E-00-53-01</code> arrives on
        port 1. The switch now knows something for certain: the device with that
        address can be reached through port 1. It writes this in its{' '}
        <Term id="mac-table">MAC table</Term>, one row for each address, with
        the <Term id="switch-port">port</Term> it was heard on and the time.
      </p>
      <div data-prose="">
        <table className={styles.table}>
          <caption>One row of a MAC table</caption>
          <thead>
            <tr>
              <th scope="col">MAC address</th>
              <th scope="col">Port</th>
              <th scope="col">Meaning</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">00-00-5E-00-53-01</th>
              <td data-label="Port">1</td>
              <td data-label="Meaning">
                A frame from this address arrived on port 1, so send frames for
                it to port 1
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>
        Why the source and not the destination? The destination tells the switch
        who the sender wants to reach. It says nothing about where that device
        is. The source is the only address the switch can be sure about, because
        the frame really did come in on that port.
      </p>

      <h3>The learning rules</h3>
      <ul>
        <li>
          <strong>Learn from every frame.</strong> The source address of every
          frame that arrives goes into the table, or refreshes its row.
        </li>
        <li>
          <strong>Learn only from what arrives.</strong> A switch never guesses.
          A device that has not sent a frame has no row, however long it has
          been plugged in. In the simulation below, PC2 stays out of the table
          for exactly this reason.
        </li>
        <li>
          <strong>Never learn a group address as a source.</strong> A source
          address is always one adapter, so a broadcast or multicast address
          there is not remembered.
        </li>
        <li>
          <strong>The newest answer wins.</strong> If an address is heard on a
          different port later, the row is changed to the new port. That is how
          a switch copes when you move a cable.
        </li>
      </ul>
      <p>
        A switch learns by watching real traffic, the way a new employee in a
        mail room learns which desk is whose by reading the return addresses on
        the envelopes. The mail room clerk is a good picture of what a switch
        does, and the analogy at the top of this lesson says where it stops
        being true.
      </p>
    </>
  );
}

/** Go deeper: a device that moves. */
export function MovedDeviceDeeper() {
  return (
    <>
      <p>
        Suppose a laptop is unplugged from port 2 and plugged into port 5. Its
        old row says port 2, which is now wrong. The row does not have to be
        deleted by hand. The first frame the laptop sends from port 5 arrives
        with the same source address, and the switch replaces the port in that
        row with 5.
      </p>
      <p>
        Many switches also remove the rows of a port as soon as the cable is
        pulled out, and the simulator in this lesson does too. Either way,
        within a frame or two the table is right again. Until it is, a frame
        meant for the laptop might go to the wrong port, which is one reason a
        newly moved device can be unreachable for a moment.
      </p>
    </>
  );
}
