import { EncapsulationSim } from './sim';

/** Section 3: wrapping 100 bytes step by step (holds the primary simulation). */
export function StepByStep() {
  return (
    <>
      <p>
        Now follow one real message with real sizes. PC1 sends a 100-byte
        message to PC2 with TCP over IPv4 over Ethernet. The two computers share
        one cable. Each layer on PC1 adds its header, the frame crosses the
        cable, and each layer on PC2 removes the header again.
      </p>
      <p>
        Use <strong>Next</strong> to step through, or press{' '}
        <strong>Play</strong>. The boxes in each row show what the message looks
        like at that layer. A dashed row means that layer has not added its
        header yet, or has already removed it. Reaching the last step counts as
        finishing the simulation.
      </p>
      <EncapsulationSim />
      <p>Notice three things:</p>
      <ul>
        <li>
          <strong>The message grows as it goes down.</strong> It is 100 bytes at
          the top, then 120, then 140 and finally 158 bytes as a frame. Each
          step adds exactly the size of one header, and the last one also adds
          the 4-byte check value.
        </li>
        <li>
          <strong>The newest header is on the outside.</strong> The Ethernet
          header is added last, so it is the first thing the receiver meets.
        </li>
        <li>
          <strong>
            The receiver shrinks the message in the opposite order.
          </strong>{' '}
          It goes 158, 140, 120, 100. The program on PC2 gets the same 100 bytes
          PC1 sent, with nothing added and nothing missing.
        </li>
      </ul>
      <p>
        In this simulation the message is small enough to fit in one frame, and
        the headers have no options. Later sections show what changes when the
        message is very small or very large.
      </p>
    </>
  );
}

/** Go deeper: what the simulation leaves out. */
export function SimLeavesOutDeeper() {
  return (
    <>
      <p>
        The simulation shows one frame on a calm network. A real exchange has
        more in it:
      </p>
      <ul>
        <li>
          Before PC1 can build the Ethernet header it must know PC2&rsquo;s MAC
          address. A protocol called ARP finds it, with messages of its own.
          Lesson 2.5 covers it.
        </li>
        <li>
          TCP first exchanges a few small segments with PC2 to set up a
          connection. Level 4 covers that.
        </li>
        <li>
          A large message is cut into several segments, and each one travels in
          its own frame, with its own copy of every header.
        </li>
        <li>
          The 8 bytes of preamble and the gap between frames are added by the
          adapter, so the simulation shows them only in the caption.
        </li>
      </ul>
    </>
  );
}
