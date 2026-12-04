import { Term } from '@/content/components/Term';
import styles from './lesson.module.css';

type Row = { device: string; layers: string; reads: string };

const ROWS: Row[] = [
  {
    device: 'A cable, a fibre or a radio link',
    layers: 'Layer 1',
    reads: 'Nothing. It only carries the signal.',
  },
  {
    device: 'A hub (an old, simple box)',
    layers: 'Layer 1',
    reads:
      'Nothing. It copies every bit it receives out of all its other ports.',
  },
  {
    device: 'A network adapter (your Wi-Fi chip or Ethernet port)',
    layers: 'Layer 2, using layer 1 below it',
    reads: 'The MAC address in each frame, to see if the frame is for it.',
  },
  {
    device: 'A switch',
    layers: 'Layer 2',
    reads: 'The MAC addresses in each frame, to pick the right port.',
  },
  {
    device: 'A Wi-Fi access point',
    layers: 'Layer 2, using layer 1 below it',
    reads: 'Frames. It joins the radio link to the wired network.',
  },
  {
    device: 'A router',
    layers: 'Layer 3, using layers 1 and 2 below it',
    reads: 'The IP address in each packet, to pick the next hop.',
  },
  {
    device: 'Your computer',
    layers: 'Layer 7, using every layer below it',
    reads: 'Everything, from the signal up to the program.',
  },
];

/** Section 5: which device works at which layer. */
export function Devices() {
  return (
    <>
      <p>
        Most devices in a network handle the message up to a certain layer and
        no further. Firewalls, routers that translate addresses and load
        balancers look higher, at port numbers or even web addresses, and later
        levels cover them. A device &ldquo;works at&rdquo; the highest layer
        whose header it reads and uses to decide what to do. It still needs the
        layers below that one to receive the message at all.
      </p>
      <div data-prose="">
        <table className={styles.table}>
          <caption>The highest layer each device works at</caption>
          <thead>
            <tr>
              <th scope="col">Device</th>
              <th scope="col">Works at</th>
              <th scope="col">What it reads</th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map((r) => (
              <tr key={r.device}>
                <th scope="row">{r.device}</th>
                <td data-label="Works at">{r.layers}</td>
                <td data-label="What it reads">{r.reads}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h3>Reading the table</h3>
      <p>
        A <Term id="switch">switch</Term> looks at MAC addresses and does not
        need to open the IP header, so it works at layer 2. A{' '}
        <Term id="router">router</Term> receives a frame, takes the packet out,
        reads its IP address and puts it in a new frame for the next link, so it
        works at layer 3. Your own <Term id="host">computer</Term> is the only
        one in the table that goes all the way to the program.
      </p>
      <p>
        The box on a shelf at home, which most people call the router, is
        usually several devices in one: a router, a switch and a Wi-Fi access
        point. That is why it appears in more than one row of this table.
      </p>
    </>
  );
}

/** Go deeper: layer 3 switches, and why the answer can be "it depends". */
export function LayerThreeSwitchDeeper() {
  return (
    <>
      <p>
        The rule &ldquo;a switch works at layer 2&rdquo; fits an ordinary
        switch. Some larger switches, called layer 3 switches, can also read IP
        addresses and route between networks, quickly and in hardware. They are
        a switch and a router in one case.
      </p>
      <p>
        So the layer of a device tells you what it does when it does the simple
        thing. Always check what the particular device is set up to do.
      </p>
    </>
  );
}

/** Go deeper: Wi-Fi and Ethernet span two layers. */
export function SpanDeeper() {
  return (
    <>
      <p>
        Wi-Fi and Ethernet are not single-layer technologies. Each is a standard
        from the IEEE that defines both a physical layer (the signal) and the
        rules of the data link layer (the frame and the MAC address) together.
        That is why the table puts a network adapter at layers 1 and 2.
      </p>
      <p>
        It also explains why changing from Wi-Fi to a cable changes both of the
        bottom layers at once. The layers above carry on working the same way,
        though your computer may get a new IP address on the new adapter.
      </p>
    </>
  );
}
