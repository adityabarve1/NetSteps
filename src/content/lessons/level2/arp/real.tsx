import styles from './lesson.module.css';

// Illustrations, not real output: the addresses are documentation addresses
// (RFC 7042 for MAC addresses, RFC 1918 private ranges for IP addresses), and
// your own list will have different devices and more rows.
const WINDOWS = `C:\\> ping 192.168.1.1
C:\\> arp -a

Interface: 192.168.1.23 --- 0x4
  Internet Address      Physical Address      Type
  192.168.1.1           00-00-5e-00-53-c8     dynamic
  192.168.1.255         ff-ff-ff-ff-ff-ff     static
  224.0.0.22            01-00-5e-00-00-16     static
  239.255.255.250       01-00-5e-7f-ff-fa     static
  255.255.255.255       ff-ff-ff-ff-ff-ff     static`;

const MACOS = `% ping -c 1 192.168.1.1
% arp -a
? (192.168.1.1) at 0:0:5e:0:53:c8 on en0 ifscope [ethernet]
? (192.168.1.255) at ff:ff:ff:ff:ff:ff on en0 ifscope [ethernet]`;

const LINUX = `$ ping -c 1 192.168.1.1
$ ip neigh
192.168.1.1 dev enp3s0 lladdr 00:00:5e:00:53:c8 REACHABLE`;

const LINUX_ARP = `$ arp -a
? (192.168.1.1) at 00:00:5e:00:53:c8 [ether] on enp3s0`;

/** "On your own computer": read your own ARP cache. */
export function RealComputer() {
  return (
    <>
      <p>
        Only do this on your own device and network. You will look at the ARP
        cache of your own computer, the list of MAC addresses it has learned.
        The list commands only show information and change nothing. The one ping
        in step 1 sends a single test message to your own router.
      </p>

      <h3>Step 1: make sure your router is in the cache</h3>
      <p>
        A cache that was not used lately may be empty. Ping your own router
        once, so that your computer has to ask for its MAC address. Your router
        is the default gateway. It is often 192.168.1.1 or 192.168.0.1, and you
        can read it with <span className={styles.command}>ipconfig</span> on
        Windows, or in your network settings on any system. Use your own
        router&rsquo;s address in the examples below.
      </p>

      <h3>Step 2: list the cache</h3>
      <p>
        <strong>Windows.</strong> Open Command Prompt. Type{' '}
        <span className={styles.command}>ping 192.168.1.1</span> and then{' '}
        <span className={styles.command}>arp -a</span>. Something like this (an
        illustration):
      </p>
      <pre className={styles.output}>{WINDOWS}</pre>
      <p>
        <strong>macOS.</strong> Open Terminal. Type{' '}
        <span className={styles.command}>ping -c 1 192.168.1.1</span> and then{' '}
        <span className={styles.command}>arp -a</span>. Something like this (an
        illustration, trimmed):
      </p>
      <pre className={styles.output}>{MACOS}</pre>
      <p>
        <strong>Linux.</strong> Open a terminal. Type{' '}
        <span className={styles.command}>ping -c 1 192.168.1.1</span> and then{' '}
        <span className={styles.command}>ip neigh</span>. Something like this
        (an illustration):
      </p>
      <pre className={styles.output}>{LINUX}</pre>
      <p>
        Newer Linux systems often do not have the older{' '}
        <span className={styles.command}>arp</span> command installed. If yours
        does, <span className={styles.command}>arp -a</span> shows the same
        information in this style (an illustration):
      </p>
      <pre className={styles.output}>{LINUX_ARP}</pre>

      <h3>Step 3: read the result</h3>
      <ul>
        <li>
          <strong>Your router.</strong> The row for your router&rsquo;s IP
          address, such as 192.168.1.1, shows the MAC address your computer
          learned by asking. On Windows its Type is dynamic: it was learned by
          ARP and it expires.
        </li>
        <li>
          <strong>Windows has extra rows marked static.</strong> They are built
          in and not learned. The row ending in .255 with{' '}
          <span className={styles.command}>ff-ff-ff-ff-ff-ff</span> is the
          broadcast address of your network, and{' '}
          <span className={styles.command}>255.255.255.255</span> is the
          broadcast address that stays on the local network. The rows starting
          with 224 and 239 are multicast groups, and their MAC addresses start
          with <span className={styles.command}>01-00-5e</span>, which is the
          range for IPv4 multicast.
        </li>
        <li>
          <strong>macOS drops leading zeros.</strong> It writes 0:0:5e:0:53:c8
          for 00:00:5e:00:53:c8. It is the same address, written shorter.
        </li>
        <li>
          <strong>Linux shows a state.</strong> REACHABLE means the entry was
          confirmed recently. STALE means it is old and will be checked the next
          time it is used.
        </li>
        <li>
          <strong>The list is short.</strong> It has only devices your computer
          has talked to on your own network lately, and entries disappear after
          a while. Wait a few minutes and run the command again to see that.
        </li>
        <li>
          <strong>No far addresses.</strong> If you browse a website, its
          address does not appear. Your computer asked for the MAC address of
          your router instead, as the lesson explained.
        </li>
      </ul>
    </>
  );
}
