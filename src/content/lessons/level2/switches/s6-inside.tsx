import { Term } from '@/content/components/Term';
import styles from './lesson.module.css';
import { frameTimeMicroseconds } from './logic';

// Worked out from the lesson's own function so the text cannot drift from it.
const FULL_FRAME_BYTES = 1518;
const MICROSECONDS_1G = frameTimeMicroseconds(FULL_FRAME_BYTES, 1e9);
const MICROSECONDS_100M = frameTimeMicroseconds(FULL_FRAME_BYTES, 1e8);
const BITS = FULL_FRAME_BYTES * 8;

/** Section 6: inside a switch. */
export function InsideASwitch() {
  return (
    <>
      <p>
        So far a switch has been a table and a decision. Three more ideas
        explain what you meet on real switches.
      </p>

      <h3>Store-and-forward and cut-through</h3>
      <p>There are two ways to move a frame from one port to another.</p>
      <ul>
        <li>
          <Term id="store-and-forward">Store-and-forward</Term>: the switch
          waits until the whole frame has arrived, checks the{' '}
          <Term id="fcs">FCS</Term> at the end, and sends the frame on only if
          the check passes. A damaged frame is dropped here, so the damage does
          not spread. It costs a little time, because the switch cannot start
          sending until the last bit is in.
        </li>
        <li>
          <Term id="cut-through">Cut-through</Term>: the switch starts sending
          as soon as it has read the destination address at the front of the
          frame. It is quicker, but the FCS is at the very end, so the switch
          cannot check it before it starts. A damaged frame may be passed on,
          and the receiving adapter drops it later.
        </li>
      </ul>
      <p>
        The wait in store-and-forward is the time to receive the whole frame,
        which is the number of bits divided by the bit rate. A full-size frame
        of {FULL_FRAME_BYTES} bytes is {BITS.toLocaleString('en-US')} bits. At 1
        Gbps that takes {MICROSECONDS_1G.toFixed(1)} microseconds. At 100 Mbps
        it takes {MICROSECONDS_100M.toFixed(1)} microseconds. Both are far too
        short for a person to notice. Many switches use store-and-forward, and
        some can run cut-through.
      </p>

      <h3>Full duplex, and what a switch does not change</h3>
      <p>
        Each port of a modern switch works in full duplex, so a device can send
        and receive at the same time. The switch normally passes each frame on
        unchanged: the MAC addresses and the data you sent are what arrive. A
        router, which you will meet in a later level, is the device that builds
        a new frame.
      </p>

      <h3>Managed and unmanaged switches</h3>
      <p>
        An <Term id="unmanaged-switch">unmanaged switch</Term> has no settings.
        You plug it in, and it learns by itself. The small switch in a home
        router, and the cheap four-port or eight-port box on a desk, are usually
        unmanaged. A managed switch can be logged in to and set up. It can show
        you its table, split itself into VLANs and report errors on each port.
        Companies use managed switches so that engineers can see and control the
        network.
      </p>
      <p>
        On a managed switch you can ask for the table and see rows like the ones
        in the simulation. Many vendors call it the MAC address table, and some
        call it the CAM table, after the type of fast memory used to look
        addresses up.
      </p>
      <div className={styles.note}>
        <p>
          The lookup has to be fast, because a busy switch may decide about
          millions of frames a second. That is why a switch uses special
          hardware for it instead of an ordinary program.
        </p>
      </div>
    </>
  );
}

/** Go deeper: the arithmetic of store-and-forward. */
export function StoreForwardDeeper() {
  return (
    <>
      <p>
        Here is the calculation, so you can check it. A full Ethernet frame is{' '}
        {FULL_FRAME_BYTES} bytes, and each byte is 8 bits, so it is{' '}
        {FULL_FRAME_BYTES} &times; 8 = {BITS.toLocaleString('en-US')} bits. At 1
        Gbps, which is 1,000,000,000 bits each second, sending that many bits
        takes {BITS.toLocaleString('en-US')} &divide; 1,000,000,000 seconds ={' '}
        {MICROSECONDS_1G.toFixed(3)} microseconds.
      </p>
      <p>
        A 64-byte frame, the smallest allowed, is 512 bits and takes{' '}
        {frameTimeMicroseconds(64, 1e9).toFixed(3)} microseconds at 1 Gbps. The
        preamble and the gap between frames, from the lesson on Ethernet, are
        extra time on the wire and are left out here.
      </p>
      <p>
        A store-and-forward switch repeats this wait at every switch a frame
        crosses, but it is tiny next to the delay of the internet, which is
        counted in milliseconds.
      </p>
    </>
  );
}
