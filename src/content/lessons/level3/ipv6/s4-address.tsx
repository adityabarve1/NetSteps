import { Term } from '@/content/components/Term';
import { subnetsInside } from '@/netcore/ipv6';
import styles from './lesson.module.css';
import { Ipv6Text } from './Ipv6Text';
import { eui64Steps } from './logic';

const EXAMPLE_MAC = '00:00:5e:00:53:01';
const n = (text: string): string => Number(text).toLocaleString('en-US');

/** Section 4: how a device builds its own IPv6 address. */
export function GettingAnAddress() {
  const steps = eui64Steps(EXAMPLE_MAC) ?? [];
  return (
    <>
      <p>
        An IPv6 address has two halves. The first 64 bits are the prefix. It
        names the subnet, and a router tells the devices on the link what it is.
        The last 64 bits are the{' '}
        <Term id="interface-identifier">interface identifier</Term>. It tells
        devices apart inside the subnet. RFC 4291 says unicast addresses use a
        64-bit identifier in nearly every case.
      </p>
      <h3>Building its own address</h3>
      <p>
        A device does not have to ask a server for an address. In{' '}
        <Term id="slaac">stateless address autoconfiguration</Term> (SLAAC, RFC
        4862) a router announces the prefix of the link. The device adds an
        interface identifier it made itself, and the two halves form its
        address. Before it uses the address, it checks that no other device on
        the link already has it. Other ways to configure a device exist too, and
        a later lesson covers the DHCP way for IPv4.
      </p>
      <h3>Where does the identifier come from?</h3>
      <p>
        The older method is called <Term id="eui-64">EUI-64</Term>. It builds
        the identifier from the 48-bit MAC address of the network adapter. Take
        the MAC address {EXAMPLE_MAC}:
      </p>
      <ol className={styles.steps}>
        {steps.slice(1).map((s) => (
          <li key={s.caption}>
            {s.caption} <Ipv6Text text={s.text} />
          </li>
        ))}
      </ol>
      <p>
        The interface identifier is in the fourth step, and the link-local
        address is in the last. The try-it panel lets you do the same with any
        MAC address.
      </p>
      <h3>Why many devices do not use it</h3>
      <p>
        An identifier built from the MAC address is the same on every network
        you visit, so someone watching could follow your device around. RFC 7217
        describes identifiers that stay the same inside one network but change
        from network to network. RFC 8981 describes temporary addresses that
        change over time. Many operating systems use one of these by default, so
        your own address often does not show your MAC address. Look at your own
        device to see which one it uses.
      </p>
    </>
  );
}

/** Go deeper: how big a prefix an organisation gets. */
export function AllocationDeeper() {
  return (
    <>
      <p>
        An internet provider hands a customer a block of addresses. How big a
        block is not fixed. RFC 6177 says there is no single size that fits
        every site and makes no formal recommendation, though a site should get
        enough space for more than one subnet. It names /48 and /56 as examples.
      </p>
      <p>
        Inside the block, each subnet is normally a /64, because the interface
        identifier takes the last 64 bits. A /48 holds{' '}
        {n(subnetsInside(48, 64))} subnets of that size and a /56 holds{' '}
        {n(subnetsInside(56, 64))}. You do not squeeze subnets to save addresses
        the way you do with IPv4.
      </p>
    </>
  );
}
