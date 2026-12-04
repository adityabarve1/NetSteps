import styles from './lesson.module.css';

// Illustrations, not real output: the addresses are documentation addresses
// (RFC 7042) or an example of a random Wi-Fi address, and your adapter names,
// numbers and extra lines will differ.
const WINDOWS = `C:\\> ipconfig /all

Ethernet adapter Ethernet:

   Media State . . . . . . . . . . . : Media disconnected
   Description . . . . . . . . . . . : Example Ethernet Adapter
   Physical Address. . . . . . . . . : 00-00-5E-00-53-1A

Wireless LAN adapter Wi-Fi:

   Description . . . . . . . . . . . : Example Wireless Adapter
   Physical Address. . . . . . . . . : DA-A1-19-00-00-01
   DHCP Enabled. . . . . . . . . . . : Yes
   IPv4 Address. . . . . . . . . . . : 192.168.1.23(Preferred)`;

const MACOS = `% ifconfig en0
en0: flags=8863<UP,BROADCAST,SMART,RUNNING,SIMPLEX,MULTICAST> mtu 1500
	ether 00:00:5e:00:53:1a
	inet 192.168.1.23 netmask 0xffffff00 broadcast 192.168.1.255
	media: autoselect (1000baseT <full-duplex>)
	status: active`;

const LINUX = `$ ip link
1: lo: <LOOPBACK,UP,LOWER_UP> mtu 65536 qdisc noqueue state UNKNOWN mode DEFAULT group default qlen 1000
    link/loopback 00:00:00:00:00:00 brd 00:00:00:00:00:00
2: enp3s0: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 qdisc fq_codel state UP mode DEFAULT group default qlen 1000
    link/ether 00:00:5e:00:53:1a brd ff:ff:ff:ff:ff:ff
3: wlp2s0: <BROADCAST,MULTICAST> mtu 1500 qdisc noop state DOWN mode DEFAULT group default qlen 1000
    link/ether da:a1:19:00:00:01 brd ff:ff:ff:ff:ff:ff`;

/** "On your own computer": which kind of port are you on, and what is your address? */
export function RealComputer() {
  return (
    <>
      <p>
        Only do this on your own device and network. You will find out whether
        your computer is cabled to a switch or joined by Wi-Fi, and which MAC
        address a switch would learn from you. The commands only show settings.
        They change nothing and send nothing to other computers.
      </p>

      <h3>Step 1: list your adapters</h3>
      <p>
        <strong>Windows.</strong> Open Command Prompt and type{' '}
        <span className={styles.command}>ipconfig /all</span>. Each adapter has
        its own section. Something like this (an illustration, trimmed):
      </p>
      <pre className={styles.output}>{WINDOWS}</pre>
      <p>
        <strong>macOS.</strong> Open Terminal and type{' '}
        <span className={styles.command}>ifconfig en0</span>. On many Macs en0
        is the Wi-Fi adapter and on others it is a wired one. If the output has
        no ether line, open Settings, choose Network and see which adapter you
        use. Something like this for a wired adapter (an illustration, trimmed):
      </p>
      <pre className={styles.output}>{MACOS}</pre>
      <p>
        <strong>Linux.</strong> Open a terminal and type{' '}
        <span className={styles.command}>ip link</span>. Something like this (an
        illustration):
      </p>
      <pre className={styles.output}>{LINUX}</pre>

      <h3>Step 2: read the result</h3>
      <ul>
        <li>
          <strong>Which adapter is in use?</strong> On Windows it is the one
          with an IPv4 address, and an adapter that says Media disconnected has
          no cable or no connection. On Linux look for state UP. On a Mac the
          adapter with status: active is in use.
        </li>
        <li>
          <strong>Wired or Wi-Fi?</strong> Windows names the sections Ethernet
          adapter and Wireless LAN adapter. Linux names starting with en or eth
          are usually wired, and names starting with wl are Wi-Fi. On a Mac a
          media line that names a speed such as 1000baseT and full-duplex shows
          a wired adapter.
        </li>
        <li>
          <strong>Your MAC address</strong> is the Physical Address, ether or
          link/ether line. If you are cabled, a switch learns this address on
          the port your cable is plugged into.
        </li>
        <li>
          <strong>On Wi-Fi</strong>, the access point is between you and the
          switch, so the switch learns your address on the port that leads to
          the access point. Many devices use a random address for Wi-Fi, as the
          last lesson explained, so it can look different from the one printed
          on the device.
        </li>
      </ul>

      <h3>Why you cannot read the table at home</h3>
      <p>
        The switch in your home router is almost certainly unmanaged, so it has
        no screen that shows its MAC table. The same rules are at work inside
        it, as in the lab. Some router settings pages list connected devices
        with their MAC addresses. That list is related, and it is not the
        switch&rsquo;s table. If you look at it, change nothing.
      </p>
    </>
  );
}
