import { Term } from '@/content/components/Term';
import { addressCountDecimal } from '@/netcore/ipv6';

const IPV4_TOTAL = (2 ** 32).toLocaleString('en-US');

/** Section 1: why a new version of IP exists. */
export function WhyNew() {
  return (
    <>
      <p>
        Every device on the internet needs an address.{' '}
        <Term id="ipv4">IPv4</Term> addresses are 32 bits long, so there are at
        most {IPV4_TOTAL} of them. One person may now own a phone, a laptop, a
        TV and a watch, and IPv4 addresses are running short.
      </p>
      <p>
        <Term id="ipv6">IPv6</Term> is the newer version of the Internet
        Protocol. It is defined in RFC 8200. Its addresses are 128 bits long, so
        the supply is not a worry any more.
      </p>
      <h3>What the shortage led to</h3>
      <p>
        Networks coped with the shortage by sharing. One public IPv4 address is
        used by a whole home or office, and the router swaps private addresses
        for it. That is called <Term id="nat">NAT</Term>, and a later lesson in
        this level explains it. It works, but it hides the devices behind one
        address, which makes some programs harder to build.
      </p>
      <p>
        With IPv6 there are enough addresses for every device to have its own.
        Whether another computer can then reach that device is a separate
        question, and it depends on the rules of the network and of a firewall.
      </p>
      <h3>What stays the same</h3>
      <p>
        IPv6 does the same job as IPv4: it gives each device an address and lets
        routers carry packets from one network to another. The ideas of a
        prefix, a subnet and a default gateway all carry over. What changes is
        the length of the address, how it is written, and some details you will
        meet in this lesson.
      </p>
    </>
  );
}

/** Go deeper: how big 2 to the power 128 is. */
export function ScaleDeeper() {
  const all = addressCountDecimal(0);
  const perSubnet = addressCountDecimal(64);
  return (
    <>
      <p>
        An address with 128 bits has 2 to the power 128 possible values. Written
        out, that is {all}. Numbers this big are easier to compare by counting
        bits than digits: every extra bit doubles the count.
      </p>
      <p>
        A single ordinary IPv6 subnet has a 64-bit host part, so it holds{' '}
        {perSubnet} addresses. That is {IPV4_TOTAL} times as many addresses as
        the whole IPv4 internet, inside one subnet. This is why IPv6 subnets are
        not sized to the number of hosts the way IPv4 subnets are.
      </p>
    </>
  );
}
