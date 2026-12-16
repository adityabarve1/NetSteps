import styles from './lesson.module.css';

// Illustrations, not real captures: the addresses are private (RFC 1918) and
// the MAC address is from the documentation range 00:00:5e:00:53:xx (RFC 7042).
// Your adapter names, numbers, metrics and extra rows will differ, and the
// samples are trimmed. Each block names the system it comes from.
export const WINDOWS_ROUTE_PRINT = `C:\\> route print

IPv4 Route Table
===========================================================================
Active Routes:
Network Destination        Netmask          Gateway       Interface  Metric
          0.0.0.0          0.0.0.0      192.168.1.1    192.168.1.23     25
      192.168.1.0    255.255.255.0         On-link     192.168.1.23    281
     192.168.1.23  255.255.255.255         On-link     192.168.1.23    281
    192.168.1.255  255.255.255.255         On-link     192.168.1.23    281
===========================================================================`;

export const LINUX_IP_ROUTE = `$ ip route
default via 192.168.1.1 dev eth0 metric 100
192.168.1.0/24 dev eth0 proto kernel scope link src 192.168.1.23 metric 100`;

export const MACOS_NETSTAT = `% netstat -rn
Routing tables

Internet:
Destination        Gateway            Flags               Netif Expire
default            192.168.1.1        UGScg                 en0
192.168.1          link#11            UCS                   en0      !`;

export const WINDOWS_PING_GATEWAY = `C:\\> ping 192.168.1.1

Pinging 192.168.1.1 with 32 bytes of data:
Reply from 192.168.1.1: bytes=32 time=2ms TTL=64
Reply from 192.168.1.1: bytes=32 time=1ms TTL=64
Reply from 192.168.1.1: bytes=32 time=2ms TTL=64
Reply from 192.168.1.1: bytes=32 time=1ms TTL=64`;

export const UNIX_PING_GATEWAY = `$ ping -c 4 192.168.1.1
PING 192.168.1.1 (192.168.1.1) 56(84) bytes of data.
64 bytes from 192.168.1.1: icmp_seq=1 ttl=64 time=1.84 ms
64 bytes from 192.168.1.1: icmp_seq=2 ttl=64 time=1.52 ms
64 bytes from 192.168.1.1: icmp_seq=3 ttl=64 time=1.61 ms
64 bytes from 192.168.1.1: icmp_seq=4 ttl=64 time=1.70 ms`;

/** "On your own computer": read your own routing table. Read-only commands. */
export function RealComputer() {
  return (
    <>
      <p>
        Only do this on your own device and network. You will look at the
        routing table of your own computer and ping your own router. The{' '}
        <strong>print and show</strong> commands below only read settings. Do
        not use any command that adds, changes or deletes a route; that is what
        the practice labs are for.
      </p>

      <h3>Step 1: show your routing table</h3>
      <p>
        <strong>Windows.</strong> Open Command Prompt and type{' '}
        <span className={styles.command}>route print</span>. Look at the IPv4
        Route Table part. Something like this (an illustration, trimmed):
      </p>
      <pre className={styles.output}>{WINDOWS_ROUTE_PRINT}</pre>
      <p>
        <strong>Linux.</strong> Open a terminal and type{' '}
        <span className={styles.command}>ip route</span>. Something like this
        (an illustration):
      </p>
      <pre className={styles.output}>{LINUX_IP_ROUTE}</pre>
      <p>
        <strong>macOS.</strong> Open Terminal and type{' '}
        <span className={styles.command}>netstat -rn</span>. macOS has no{' '}
        <span className={styles.command}>ip</span> command in its usual setup,
        and <span className={styles.command}>route print</span> exists only on
        Windows. Something like this (an illustration, trimmed):
      </p>
      <pre className={styles.output}>{MACOS_NETSTAT}</pre>

      <h3>What the lines mean</h3>
      <ul>
        <li>
          <strong>The default route.</strong> On Windows it is the row with
          destination 0.0.0.0 and netmask 0.0.0.0, which is 0.0.0.0/0. On Linux
          it is the word <strong>default</strong>, and on macOS too. The address
          after <strong>Gateway</strong>, <strong>via</strong> or in the Gateway
          column is your default gateway: the router.
        </li>
        <li>
          <strong>The row for your own network.</strong> The destination is
          192.168.1.0 with a /24 mask. There is no gateway, because your
          computer is attached to that network. Windows writes{' '}
          <strong>On-link</strong> there, macOS writes <strong>link#</strong>{' '}
          and a number, and Linux writes no <strong>via</strong>. macOS also
          leaves off the final 0 numbers and the usual /24, so the row reads
          192.168.1 in the sample.
        </li>
        <li>
          <strong>On Linux</strong>, <strong>proto kernel</strong> means the
          kernel added the row by itself when the interface got its address, and{' '}
          <strong>src</strong> is the address your computer prefers to use on
          that route. <strong>dev</strong> is the interface.
        </li>
        <li>
          <strong>Metric</strong> is a cost number. Windows works it out by
          itself from the speed of each adapter, so its numbers look odd, like
          25 and 281. A lower metric is preferred when two rows are equally
          specific.
        </li>
        <li>
          <strong>Your list will be longer.</strong> Windows adds rows for the
          loopback network, your own address, broadcasts and multicast. Those
          are trimmed here.
        </li>
      </ul>

      <h3>Step 2: decide which row a packet would use</h3>
      <p>
        Pick an address on your own network, such as your router&rsquo;s, and
        another one outside it, such as the address of any website. Using the
        longest-prefix rule from section 4, say which row each would use. The
        first matches your own network row. The second matches only the default
        route.
      </p>

      <h3>Step 3: ping your own router</h3>
      <p>
        Type the address you found after <strong>Gateway</strong> or{' '}
        <strong>via</strong> in place of 192.168.1.1. <strong>Windows:</strong>
      </p>
      <pre className={styles.output}>{WINDOWS_PING_GATEWAY}</pre>
      <p>
        <strong>Linux and macOS:</strong>{' '}
        <span className={styles.command}>ping -c 4</span> and the address. The
        sample is from Linux; macOS prints a similar list.
      </p>
      <pre className={styles.output}>{UNIX_PING_GATEWAY}</pre>
      <ul>
        <li>
          <strong>The times are small</strong> because your router is one cable
          or one Wi-Fi hop away. A reply proves only that the way to the router
          works. It does not prove the internet works.
        </li>
        <li>
          <strong>TTL 64</strong> in the sample means the router started its
          reply at 64 and nobody lowered it. Routers and computers start at
          different values, so yours may be 255 or 128.
        </li>
        <li>
          <strong>No reply?</strong> Some routers are set to ignore ping, so a
          timeout does not always mean a fault.
        </li>
      </ul>

      <h3>A note on privacy</h3>
      <p>
        A routing table shows your addresses and your router&rsquo;s address.
        Blank them out before you share a screenshot.
      </p>
    </>
  );
}
