import styles from './lesson.module.css';

// Illustrations, not real captures: the home addresses are private (RFC 1918)
// and the dates are made up. Your adapter names, numbers, times and extra
// lines will differ, and the samples are trimmed. Each block names the system
// it comes from.
export const WINDOWS_IPCONFIG_ALL = `C:\\> ipconfig /all

Windows IP Configuration

Ethernet adapter Ethernet:

   Physical Address. . . . . . . . . : 00-00-5E-00-53-1A
   DHCP Enabled. . . . . . . . . . . : Yes
   IPv4 Address. . . . . . . . . . . : 192.168.1.23(Preferred)
   Subnet Mask . . . . . . . . . . . : 255.255.255.0
   Lease Obtained. . . . . . . . . . : Wednesday, December 16, 2026 8:01:12 AM
   Lease Expires . . . . . . . . . . : Thursday, December 17, 2026 8:01:12 AM
   Default Gateway . . . . . . . . . : 192.168.1.1
   DHCP Server . . . . . . . . . . . : 192.168.1.1
   DNS Servers . . . . . . . . . . . : 192.168.1.1`;

export const MACOS_IFCONFIG = `% ifconfig en0
en0: flags=8863<UP,BROADCAST,SMART,RUNNING,SIMPLEX,MULTICAST> mtu 1500
	ether 00:00:5e:00:53:1a
	inet 192.168.1.23 netmask 0xffffff00 broadcast 192.168.1.255
	status: active`;

export const LINUX_IP_ADDR = `$ ip addr
2: eth0: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 qdisc fq_codel state UP group default qlen 1000
    link/ether 00:00:5e:00:53:1a brd ff:ff:ff:ff:ff:ff
    inet 192.168.1.23/24 brd 192.168.1.255 scope global dynamic eth0
       valid_lft 86123sec preferred_lft 86123sec`;

export const LINUX_IP_ROUTE = `$ ip route
default via 192.168.1.1 dev eth0 proto dhcp src 192.168.1.23 metric 100
192.168.1.0/24 dev eth0 proto kernel scope link src 192.168.1.23`;

/** "On your own computer": read the lease your own computer already holds. */
export function RealComputer() {
  return (
    <>
      <p>
        Only do this on your own device and network. You will only read the
        settings your computer already received from DHCP. The commands below
        show information and change nothing. In this lesson, never run commands
        that release, renew or restart your connection on a real computer: your
        computer renews its lease by itself, and the practice terminal in the
        lab is the place to try those.
      </p>

      <h3>Windows</h3>
      <p>
        Open Command Prompt and type{' '}
        <span className={styles.command}>ipconfig /all</span>. Find your
        Ethernet or Wi-Fi adapter. Something like this (an illustration,
        trimmed):
      </p>
      <pre className={styles.output}>{WINDOWS_IPCONFIG_ALL}</pre>

      <h3>macOS</h3>
      <p>
        Open System Settings, choose Network, pick your connection and open its
        Details, then TCP/IP. The menu names change a little between macOS
        versions. Look for <strong>Configure IPv4</strong>: it should say that
        your Mac uses DHCP. Then open Terminal and type{' '}
        <span className={styles.command}>ifconfig en0</span>. On many Macs en0
        is the Wi-Fi adapter. Something like this (an illustration, trimmed):
      </p>
      <pre className={styles.output}>{MACOS_IFCONFIG}</pre>
      <p>
        <span className={styles.command}>ifconfig</span> shows the address but
        not how long the lease is. Use the settings screen to see whether the
        address comes from DHCP.
      </p>

      <h3>Linux</h3>
      <p>
        Open a terminal and type <span className={styles.command}>ip addr</span>
        , then <span className={styles.command}>ip route</span>. Something like
        this (an illustration, trimmed):
      </p>
      <pre className={styles.output}>{LINUX_IP_ADDR}</pre>
      <pre className={styles.output}>{LINUX_IP_ROUTE}</pre>

      <h3>What the lines mean</h3>
      <ul>
        <li>
          <strong>DHCP Enabled: Yes (Windows).</strong> The address was given by
          a server and not typed in by hand. If it says No, you have a fixed
          address and there is no lease.
        </li>
        <li>
          <strong>DHCP Server (Windows).</strong> The address of the server that
          gave the lease. At home it is usually the same as the Default Gateway,
          because the router is the DHCP server.
        </li>
        <li>
          <strong>Lease Obtained and Lease Expires (Windows).</strong> The
          moments the lease started and ends. In the sample they are 24 hours
          apart; your network may use another length. Your computer first asks
          to renew at half of that time.
        </li>
        <li>
          <strong>dynamic and valid_lft (Linux).</strong> The word{' '}
          <em>dynamic</em> means the address came from a lease.{' '}
          <em>valid_lft 86123sec</em> is how many seconds are left before it
          ends. It counts down and goes back up when the lease is renewed.
        </li>
        <li>
          <strong>proto dhcp (Linux, ip route).</strong> The default route was
          installed from the lease. Some systems leave this word out, so its
          absence does not prove the address is fixed.
        </li>
        <li>
          <strong>An address starting 169.254.</strong> Your computer asked and
          no server answered, so it gave itself a link-local address. If you see
          one, check the cable or Wi-Fi and the router.
        </li>
      </ul>
      <p>
        Your public address and addresses can reveal your provider and region.
        Blank them out before you share a screenshot.
      </p>
    </>
  );
}
