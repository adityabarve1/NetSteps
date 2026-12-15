import { Term } from '@/content/components/Term';
import { PrefixSliderSim } from './sim';

/** Section 4: the bit slider (holds the primary simulation). */
export function BitSlider() {
  return (
    <>
      <p>
        Everything so far comes down to one choice: where the line between the
        network bits and the host bits sits. Moving it to the right gives more
        network bits and fewer host bits, so more but smaller subnets. Moving it
        to the left does the opposite. Watch the line move for the network
        192.168.1.0.
      </p>

      <PrefixSliderSim />

      <p>Notice three things:</p>
      <ul>
        <li>
          Every step to the right takes one bit from the hosts. The subnets
          double in number (1, 2, 4, 8) and the usable hosts roughly halve (254,
          126, 62, 30).
        </li>
        <li>
          The address itself never changes. Only the meaning of its bits
          changes, because the mask moves.
        </li>
        <li>
          Moving left joins networks. A /16 is as big as 256 networks of /24
          size, and a /8 is as big as 65,536 of them.
        </li>
      </ul>
      <p>
        The slider in the &ldquo;Try it yourself&rdquo; part lets you move the
        line yourself and type your own address.
      </p>
    </>
  );
}

/** Go deeper: how a router uses the mask. */
export function RouterUsesMaskDeeper() {
  return (
    <>
      <p>
        A <Term id="router">router</Term> does the same AND that you did in
        section 1. It keeps a <Term id="routing-table">routing table</Term>: a
        list of networks, each written with a prefix. For a packet, the router
        checks which networks contain the destination address. If more than one
        does, it uses the one with the longest prefix, because that is the most
        specific. Lesson 3.5 shows this step by step.
      </p>
      <p>
        So the prefix length is not only a way to count hosts. It is the number
        every router in the path uses to decide where a packet goes next.
      </p>
    </>
  );
}
