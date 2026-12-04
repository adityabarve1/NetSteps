import { LayersSim } from './sim';

/** Section 4: a message going down and up (holds the primary simulation). */
export function DownAndUp() {
  return (
    <>
      <p>
        Now watch the whole journey. PC1 and PC2 are on the same local network,
        joined by one cable. In the browser on PC1 you send the chat message
        &ldquo;Hi&rdquo; to PC2. The message goes down through the layers of
        PC1, crosses the cable as a signal and goes up through the layers of
        PC2.
      </p>
      <p>
        Use <strong>Next</strong> to step through, or press{' '}
        <strong>Play</strong>. The filled row is the layer working on the
        message. Switch to the TCP/IP model to see the same journey with fewer
        steps. Reaching the last step of either model counts as finishing the
        simulation.
      </p>
      <LayersSim />
      <p>Notice three things:</p>
      <ul>
        <li>
          <strong>Each layer does one job and hands the message on.</strong> No
          layer does the work of the one below it.
        </li>
        <li>
          <strong>The receiver works in the opposite order.</strong> The
          receiving layers undo, one by one, what the matching layers on PC1
          did. The last layer to touch the message on the way down is the first
          on the way up.
        </li>
        <li>
          <strong>Only the bottom layer touches the cable.</strong> The cable
          knows nothing about &ldquo;Hi&rdquo;. It carries bits.
        </li>
      </ul>
      <p>
        In this simulation the two computers share one network, so the message
        crosses only one cable. When a message crosses several networks, the
        lower layers repeat at each switch and router on the way. Later levels
        follow that journey.
      </p>
    </>
  );
}

/** Go deeper: why the order reverses. */
export function ReverseOrderDeeper() {
  return (
    <>
      <p>
        Each layer on the way down puts its note on the outside of what it
        received. The last note added, by the lowest layer, is the outermost.
        The receiver meets the outermost note first, so the lowest layer must
        read it first.
      </p>
      <p>
        Think of letters in envelopes: you cannot read the inner letter before
        you open the outer envelope. The next lesson, on encapsulation and
        headers, shows this with real sizes.
      </p>
    </>
  );
}

/** Go deeper: what the simulation leaves out. */
export function LeavesOutDeeper() {
  return (
    <>
      <p>
        The simulation shows one small message and a calm network. A real chat
        or web page also needs more jobs, and some of them run before
        &ldquo;Hi&rdquo; is sent:
      </p>
      <ul>
        <li>
          The program may look up PC2&rsquo;s name with DNS, a lookup that is
          itself a message.
        </li>
        <li>
          TCP may first exchange a few messages with PC2 to set up a connection.
        </li>
        <li>
          PC1 may need PC2&rsquo;s MAC address, which another protocol, ARP,
          finds. You meet ARP later in this level.
        </li>
        <li>
          A longer message is cut into several segments, and each travels in its
          own frame.{' '}
        </li>{' '}
        <li>
          {' '}
          The simulation’s layer 5 and layer 6 steps follow the OSI map. In a
          real browser the program does those jobs itself, as the Go deeper in
          the section on the OSI layers explains.{' '}
        </li>
      </ul>
    </>
  );
}
