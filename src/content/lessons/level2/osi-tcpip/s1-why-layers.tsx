import { Term } from '@/content/components/Term';
import styles from './lesson.module.css';

type Change = { change: string; layer: string; same: string };

const CHANGES: Change[] = [
  {
    change: 'You move from Wi-Fi to a network cable',
    layer: 'The bottom layers: how the bits are sent and framed',
    same: 'Your browser and the web protocols it speaks',
  },
  {
    change: 'A website changes the program that serves its pages',
    layer: 'The top layer: the program and its protocol',
    same: 'The cables, the radio and the way data is addressed',
  },
  {
    change: 'A faster cable standard arrives',
    layer: 'The bottom layers: signals and framing',
    same: 'Every program that already used the network',
  },
  {
    change: 'The world moves from IPv4 to IPv6 addresses',
    layer: 'The middle: how devices are addressed',
    same: 'Most of the programs and the cables',
  },
];

/** Section 1: why networks are built in layers. */
export function WhyLayers() {
  return (
    <>
      <p>
        Sending the message “Hi” to a friend sounds like one job. It is really
        many. Letters must become numbers. The right program on the right
        computer must get them. The message must find that computer, cross a
        cable or a radio link, and arrive undamaged. If one huge program did all
        of this, it would be hard to build, hard to fix and impossible to change
        one part of without touching the rest.
      </p>
      <p>
        Networks avoid that by splitting the work into a stack of{' '}
        <Term id="layer">layers</Term>. Each layer does one job. It uses the
        layer directly below it and serves the layer directly above it, and it
        ignores everything else.
      </p>

      <h3>One layer, one job</h3>
      <p>
        Think back to the letter at the start of this lesson. The writer, the
        assistant, the mail room and the driver each do one job, and each only
        needs to know what to expect from the person before and the person
        after. In a network, the layer at the top deals with what the message
        means, and the layer at the bottom deals with the signal on the cable.
        The layers in between turn one into the other.
      </p>
      <p>
        Two layers meet at a fixed point called an interface: a short list of
        what the upper layer may ask and what the lower layer promises. Because
        the interface is fixed, you can swap what is on either side of it.
      </p>

      <h3>Three reasons layers pay off</h3>
      <ul>
        <li>
          <strong>Division of work.</strong> One team can build a browser while
          another builds a network card. Neither needs to know how the other
          works inside.
        </li>
        <li>
          <strong>Standard interfaces.</strong> Any browser can run over any
          cable, because the layers agree where they meet.
        </li>
        <li>
          <strong>Change one layer without the others.</strong> When something
          improves or breaks, the fix stays in one layer. The table shows how
          far a change reaches.
        </li>
      </ul>
      <div data-prose="">
        <table className={styles.table}>
          <caption>What changes, and what stays the same</caption>
          <thead>
            <tr>
              <th scope="col">The change</th>
              <th scope="col">Layers that change</th>
              <th scope="col">Layers that carry on as before</th>
            </tr>
          </thead>
          <tbody>
            {CHANGES.map((c) => (
              <tr key={c.change}>
                <th scope="row">{c.change}</th>
                <td data-label="Layers that change">{c.layer}</td>
                <td data-label="Carry on as before">{c.same}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h3>The price of layers</h3>
      <p>
        Layers are not free. Most layers add a little extra information to the
        message, and a strict stack sometimes blocks a shortcut. Real systems
        bend the rules when they must. Treat the layers as a way to think, not
        as walls.
      </p>
    </>
  );
}

/** Go deeper: peer layers. */
export function PeerLayersDeeper() {
  return (
    <>
      <p>
        On the way, data goes down one stack and up the other. Yet each layer
        behaves as if it were talking straight to the same layer on the other
        computer. The third layer from the bottom on your computer
        &ldquo;talks&rdquo; to the third layer on your friend&rsquo;s, and so on
        up the stack. Layers that talk like this are called peers.
      </p>
      <p>
        Peers cannot shout across the network, so they talk by leaving notes in
        the <Term id="header">header</Term> they add to the message. The peer
        reads its own note and ignores the rest. The next lesson, on
        encapsulation and headers, shows these notes with real sizes.
      </p>
    </>
  );
}

/** Go deeper: protocol versus layer. */
export function ProtocolVsLayerDeeper() {
  return (
    <>
      <p>
        A <Term id="protocol">protocol</Term> is a set of rules that two peers
        follow when they talk, such as the order of messages and what each
        means. A layer is a place in the stack. Many protocols can live in one
        layer: HTTP, SMTP and DNS all work at the top.
      </p>
      <p>
        So when someone says &ldquo;a transport protocol&rdquo;, they mean a set
        of rules that does one particular job in the middle of the stack. TCP
        and UDP are two of them, and they do that job in different ways.
      </p>
    </>
  );
}
