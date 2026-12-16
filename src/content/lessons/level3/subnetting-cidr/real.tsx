import styles from './lesson.module.css';

// Illustrations, not real output: the addresses are private (RFC 1918) and your
// adapter names, numbers and extra lines will differ. Each block names the
// system it comes from, and each shows the same network, 192.168.1.0/24.
const WINDOWS_IPCONFIG = `C:\\> ipconfig

Windows IP Configuration

Ethernet adapter Ethernet:

   IPv4 Address. . . . . . . . . . . : 192.168.1.23
   Subnet Mask . . . . . . . . . . . : 255.255.255.0
   Default Gateway . . . . . . . . . : 192.168.1.1`;

const MACOS_IFCONFIG = `% ifconfig en0
en0: flags=8863<UP,BROADCAST,SMART,RUNNING,SIMPLEX,MULTICAST> mtu 1500
	inet 192.168.1.23 netmask 0xffffff00 broadcast 192.168.1.255
	status: active`;

const LINUX_IP_ADDR = `$ ip addr
2: eth0: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 qdisc fq_codel state UP group default qlen 1000
    link/ether 00:00:5e:00:53:1a brd ff:ff:ff:ff:ff:ff
    inet 192.168.1.23/24 brd 192.168.1.255 scope global dynamic eth0
       valid_lft 86123sec preferred_lft 86123sec`;

const WINDOWS_ROUTE = `C:\\> route print

IPv4 Route Table
===========================================================================
Active Routes:
Network Destination        Netmask          Gateway       Interface  Metric
          0.0.0.0          0.0.0.0      192.168.1.1    192.168.1.23     25
      192.168.1.0    255.255.255.0         On-link     192.168.1.23    281
===========================================================================`;

const MACOS_NETSTAT = `% netstat -rn
Routing tables

Internet:
Destination        Gateway            Flags           Netif Expire
default            192.168.1.1        UGScg             en0
192.168.1          link#6             UCS               en0`;

const LINUX_ROUTE = `$ ip route
default via 192.168.1.1 dev eth0 proto dhcp src 192.168.1.23 metric 100
192.168.1.0/24 dev eth0 proto kernel scope link src 192.168.1.23 metric 100`;

/** "On your own computer": read your own mask and work out your network. */
export function RealComputer() {
  return (
    <>
      <p>
        Only do this on your own device and network. You will read the subnet
        mask of your own computer and work out the network it belongs to. The
        commands only show settings. They change nothing and send nothing to
        other computers.
      </p>

      <h3>Step 1: show your address and mask</h3>
      <p>
        <strong>Windows.</strong> Open Command Prompt and type{' '}
        <span className={styles.command}>ipconfig</span>. Look for Subnet Mask
        under your adapter. Something like this (an illustration, trimmed):
      </p>
      <pre className={styles.output}>{WINDOWS_IPCONFIG}</pre>
      <p>
        <strong>macOS.</strong> Open Terminal and type{' '}
        <span className={styles.command}>ifconfig en0</span>. On many Macs en0
        is the Wi-Fi adapter. macOS writes the mask in hexadecimal after the
        word netmask. Something like this (an illustration, trimmed):
      </p>
      <pre className={styles.output}>{MACOS_IFCONFIG}</pre>
      <p>
        <strong>Linux.</strong> Open a terminal and type{' '}
        <span className={styles.command}>ip addr</span>. Linux writes the prefix
        length after the address. Something like this (an illustration,
        trimmed):
      </p>
      <pre className={styles.output}>{LINUX_IP_ADDR}</pre>

      <h3>What the mask lines mean</h3>
      <ul>
        <li>
          <strong>Windows Subnet Mask 255.255.255.0</strong> is the prefix /24.
        </li>
        <li>
          <strong>macOS netmask 0xffffff00</strong> is the same mask in
          hexadecimal. Each pair of hex digits is one octet: ff is 11111111
          (255) and 00 is 00000000 (0). So ff ff ff 00 is 255.255.255.0, which
          is /24. A mask 0xfffffff0 would end in f0, which is 240 and makes /28.
        </li>
        <li>
          <strong>Linux 192.168.1.23/24</strong> is the address and the prefix
          length together. The brd value is the broadcast address.
        </li>
      </ul>

      <h3>Step 2: work out your network</h3>
      <p>
        Write the address and the mask as in section 5. For the samples, the
        mask /24 keeps the first three numbers, so the network address is
        192.168.1.0 and the broadcast address is 192.168.1.255. The usable hosts
        run from 192.168.1.1 to 192.168.1.254. Do the same for your own address.
        If your mask is not /24, use the block size method of section 5 and
        check the result with the first try-it card.
      </p>

      <h3>Step 3: find the same network in the route list</h3>
      <p>
        Your computer also keeps a list of the networks it knows. One row is
        your own network, written with its mask. Look for it.
      </p>
      <p>
        <strong>Windows.</strong> Type{' '}
        <span className={styles.command}>route print</span> and look at the IPv4
        Route Table. Something like this (an illustration, trimmed):
      </p>
      <pre className={styles.output}>{WINDOWS_ROUTE}</pre>
      <p>
        <strong>macOS.</strong> Type{' '}
        <span className={styles.command}>netstat -rn</span>. Something like this
        (an illustration, trimmed):
      </p>
      <pre className={styles.output}>{MACOS_NETSTAT}</pre>
      <p>
        <strong>Linux.</strong> Type{' '}
        <span className={styles.command}>ip route</span>. Something like this
        (an illustration):
      </p>
      <pre className={styles.output}>{LINUX_ROUTE}</pre>
      <ul>
        <li>
          <strong>
            The row 192.168.1.0 with 255.255.255.0, or 192.168.1.0/24 on Linux
          </strong>{' '}
          is your own network. Windows shows On-link and macOS shows link#6 in
          the Gateway column: the network is directly connected, so no router is
          needed to reach it.
        </li>
        <li>
          <strong>macOS 192.168.1</strong> is the same network. macOS leaves off
          the final numbers that are 0, so 192.168.1.0 shows as 192.168.1. It
          also leaves off the /24 when the mask is the usual one for an address
          like this.
        </li>
        <li>
          <strong>The row with 0.0.0.0, or default,</strong> is the default
          route: where packets go when no other row fits. Its gateway is your
          router, 192.168.1.1. Lesson 3.5 explains these rows.
        </li>
      </ul>
      <p>
        The numbers will differ on your computer. If you share a screenshot,
        blank out your addresses first.
      </p>
    </>
  );
}
