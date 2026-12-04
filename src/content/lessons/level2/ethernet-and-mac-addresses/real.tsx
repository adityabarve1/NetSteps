import styles from './lesson.module.css';

// Illustrations, not real output: the addresses are documentation addresses
// (RFC 7042) and your adapter names, numbers and extra lines will differ.
const WINDOWS_GETMAC = `C:\\> getmac

Physical Address    Transport Name
=================== ==========================================================
00-00-5E-00-53-1A   \\Device\\Tcpip_{8A1C5E3D-0000-4000-8000-000000000001}`;

const WINDOWS_IPCONFIG = `C:\\> ipconfig /all

Ethernet adapter Ethernet:

   Description . . . . . . . . . . . : Example Ethernet Adapter
   Physical Address. . . . . . . . . : 00-00-5E-00-53-1A
   DHCP Enabled. . . . . . . . . . . : Yes
   IPv4 Address. . . . . . . . . . . : 192.168.1.23(Preferred)`;

const MACOS = `% ifconfig en0
en0: flags=8863<UP,BROADCAST,SMART,RUNNING,SIMPLEX,MULTICAST> mtu 1500
	ether 00:00:5e:00:53:1a
	inet 192.168.1.23 netmask 0xffffff00 broadcast 192.168.1.255
	status: active`;

const LINUX = `$ ip link
1: lo: <LOOPBACK,UP,LOWER_UP> mtu 65536 qdisc noqueue state UNKNOWN mode DEFAULT group default qlen 1000
    link/loopback 00:00:00:00:00:00 brd 00:00:00:00:00:00
2: eth0: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 qdisc fq_codel state UP mode DEFAULT group default qlen 1000
    link/ether 00:00:5e:00:53:1a brd ff:ff:ff:ff:ff:ff`;

/** "On your own computer": find your own MAC address and read it. */
export function RealComputer() {
  return (
    <>
      <p>
        Only do this on your own device and network. You will look up the MAC
        address of your own network adapter. The commands only show settings.
        They change nothing and send nothing to other computers.
      </p>

      <h3>Step 1: show your MAC address</h3>
      <p>
        <strong>Windows.</strong> Open Command Prompt and type{' '}
        <span className={styles.command}>getmac</span>. For more detail, type{' '}
        <span className={styles.command}>ipconfig /all</span> and look for the
        line called Physical Address. Something like this (an illustration):
      </p>
      <pre className={styles.output}>{WINDOWS_GETMAC}</pre>
      <pre className={styles.output}>{WINDOWS_IPCONFIG}</pre>
      <p>
        <strong>macOS.</strong> Open Terminal and type{' '}
        <span className={styles.command}>ifconfig en0</span>. On many Macs en0
        is the Wi-Fi adapter, and on others it is a wired one, so if the output
        has no ether line, open Settings, choose Network and check which adapter
        you use. Something like this (an illustration, trimmed):
      </p>
      <pre className={styles.output}>{MACOS}</pre>
      <p>
        <strong>Linux.</strong> Open a terminal and type{' '}
        <span className={styles.command}>ip link</span>. Something like this (an
        illustration):
      </p>
      <pre className={styles.output}>{LINUX}</pre>

      <h3>What the lines mean</h3>
      <ul>
        <li>
          <strong>Physical Address, ether and link/ether</strong> are your MAC
          address. The three systems use different words for the same thing.
        </li>
        <li>
          <strong>The style differs, the address does not.</strong> Windows uses
          capitals and hyphens. macOS and Linux use lowercase and colons.
        </li>
        <li>
          <strong>Windows getmac</strong> lists one row for each adapter. A row
          that says Media disconnected is an adapter with no cable or no
          connection.
        </li>
        <li>
          <strong>Linux names</strong> vary: eth0, enp3s0 for wired adapters,
          wlan0 or wlp2s0 for Wi-Fi. The lo entry is the loopback, the computer
          talking to itself. Its address is all zeros, and it is not a real
          adapter.
        </li>
        <li>
          <strong>brd ff:ff:ff:ff:ff:ff</strong> on Linux is the broadcast
          address you met in this lesson.
        </li>
      </ul>

      <h3>Step 2: check whether your Wi-Fi address is random</h3>
      <p>
        Find the address of your Wi-Fi adapter. On Windows, it is in the section
        of ipconfig /all called Wireless LAN adapter. On a Mac it is the one for
        Wi-Fi, often en0. On Linux it is the wlan0 or wlp entry. Look at the
        first octet. If its second hex digit is 2, 6, A or E, the U/L bit is 1,
        and the address was chosen by software. That is a random MAC address. If
        the digit is 0, 4, 8 or C, it is the one the maker stored. Many phones
        show a random address for each Wi-Fi network, and that is normal.
      </p>
      <p>
        A MAC address is not a secret, because every device on your local
        network sees it. But there is no need to post it in public.
      </p>
    </>
  );
}
