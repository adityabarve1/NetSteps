import { Term } from '@/content/components/Term';
import styles from './lesson.module.css';

/** Section 7: ARP trusts everyone. */
export function ArpTrustsEveryone() {
  return (
    <>
      <p>
        ARP was written in 1982, for networks where everybody was a colleague.
        It has no way to check who is answering. A reply says
        &ldquo;192.168.1.20 is at this MAC address&rdquo;, and a computer that
        receives it writes it down. It does not ask for proof.
      </p>
      <p>
        That has a consequence. Any computer on the local network can send an
        ARP reply, and the computer that receives it may believe it, even if the
        sender does not own the address. Pretending to own another
        device&rsquo;s address this way is called{' '}
        <Term id="arp-spoofing">ARP spoofing</Term>. The false answer can send
        another computer&rsquo;s traffic to the wrong place.
      </p>
      <div className={styles.note}>
        <p>
          <strong>Where this is covered.</strong> This lesson only names the
          problem. The security level shows what such an attack looks like in a
          simulation, and how networks defend against it. This course does not
          teach how to carry one out on a real network.
        </p>
      </div>
      <p>
        You have already seen the weak point. In the duplicate-address case, two
        computers answer the same question, and the asker keeps whichever answer
        arrives last, because every reply overwrites the entry before it. The
        simulation in this course behaves this way, and a real computer may
        choose differently.
      </p>
      <p>
        The practical lesson is a habit of thought. A line in an ARP cache tells
        you what a computer was told, not what is true. When something strange
        happens on a local network, a MAC address that changes for the same IP
        address is a clue worth noticing.
      </p>
    </>
  );
}

/** Go deeper: two computers with one address. */
export function DuplicateAddressDeeper() {
  return (
    <>
      <p>
        Two devices with the same IP address happen by accident more often than
        by attack. Someone sets an address by hand that a DHCP server already
        gave out, or a device is cloned. Both computers answer ARP requests for
        the address. A third computer&rsquo;s cache then holds one MAC address,
        then the other, and its traffic goes to a different device from one
        minute to the next.
      </p>
      <p>
        Many operating systems use the probe from the last section to notice
        this, and they warn you about an address conflict. In the lab, you can
        build the case: give PC3 the address of PC2, ping it from PC1, and read
        PC1&rsquo;s cache. It holds only one of them.
      </p>
    </>
  );
}
