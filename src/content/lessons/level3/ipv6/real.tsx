import styles from './lesson.module.css';

// Illustrations, not real output: the addresses use the documentation prefix
// 2001:db8::/32 (RFC 3849) and the MAC address is from the documentation
// range 00:00:5e:00:53:xx (RFC 7042). Your adapter names, numbers and extra
// lines will differ. Each block names the system it comes from. The
// identifier 0200:5eff:fe00:531a in the Linux sample is the EUI-64 identifier
// of the MAC address 00:00:5e:00:53:1a (pinned in real.test.tsx).
export const WINDOWS_IPCONFIG = `C:\\> ipconfig

Windows IP Configuration

Ethernet adapter Ethernet:

   IPv6 Address. . . . . . . . . . . : 2001:db8:1:1::23
   Temporary IPv6 Address. . . . . . : 2001:db8:1:1:c8a3:77d2:9b1e:5f40
   Link-local IPv6 Address . . . . . : fe80::a1b2:c3d4:e5f6:1234%12
   IPv4 Address. . . . . . . . . . . : 192.168.1.23
   Subnet Mask . . . . . . . . . . . : 255.255.255.0
   Default Gateway . . . . . . . . . : fe80::1%12
                                       192.168.1.1`;

export const MACOS_IFCONFIG = `% ifconfig en0
en0: flags=8863<UP,BROADCAST,SMART,RUNNING,SIMPLEX,MULTICAST> mtu 1500
	ether 00:00:5e:00:53:1a
	inet6 fe80::1c2b:3d4e:5f60:7182%en0 prefixlen 64 scopeid 0xb
	inet6 2001:db8:1:1:1c2b:3d4e:5f60:7182 prefixlen 64 autoconf
	inet6 2001:db8:1:1:a0b1:c2d3:e4f5:617 prefixlen 64 autoconf temporary
	inet 192.168.1.23 netmask 0xffffff00 broadcast 192.168.1.255
	status: active`;

export const LINUX_IP_ADDR = `$ ip addr
2: eth0: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 qdisc fq_codel state UP group default qlen 1000
    link/ether 00:00:5e:00:53:1a brd ff:ff:ff:ff:ff:ff
    inet 192.168.1.23/24 brd 192.168.1.255 scope global dynamic eth0
       valid_lft 86123sec preferred_lft 86123sec
    inet6 2001:db8:1:1:c8a3:77d2:9b1e:5f40/64 scope global temporary dynamic
       valid_lft 86000sec preferred_lft 14000sec
    inet6 2001:db8:1:1:200:5eff:fe00:531a/64 scope global dynamic mngtmpaddr
       valid_lft 86000sec preferred_lft 14000sec
    inet6 fe80::200:5eff:fe00:531a/64 scope link
       valid_lft forever preferred_lft forever`;

export const WINDOWS_PING = `C:\\> ping ::1

Pinging ::1 with 32 bytes of data:
Reply from ::1: time<1ms
Reply from ::1: time<1ms
Reply from ::1: time<1ms
Reply from ::1: time<1ms

Ping statistics for ::1:
    Packets: Sent = 4, Received = 4, Lost = 0 (0% loss),
Approximate round trip times in milli-seconds:
    Minimum = 0ms, Maximum = 0ms, Average = 0ms`;

export const LINUX_PING = `$ ping -6 -c 4 ::1
PING ::1(::1) 56 data bytes
64 bytes from ::1: icmp_seq=1 ttl=64 time=0.041 ms
64 bytes from ::1: icmp_seq=2 ttl=64 time=0.034 ms
64 bytes from ::1: icmp_seq=3 ttl=64 time=0.045 ms
64 bytes from ::1: icmp_seq=4 ttl=64 time=0.030 ms

--- ::1 ping statistics ---
4 packets transmitted, 4 received, 0% packet loss, time 3068ms
rtt min/avg/max/mdev = 0.030/0.038/0.045/0.006 ms`;

/** "On your own computer": find your own IPv6 addresses and read them. */
export function RealComputer() {
  return (
    <>
      <p>
        Only do this on your own device and network. You will look up the IPv6
        addresses of your own computer. The commands only show settings. They
        change nothing and send nothing to other computers, except that the ping
        in step 3 talks to your own machine.
      </p>

      <h3>Step 1: show your IPv6 addresses</h3>
      <p>
        <strong>Windows.</strong> Open Command Prompt and type{' '}
        <span className={styles.command}>ipconfig</span>. Look under your
        adapter for the lines that start with IPv6. Something like this (an
        illustration, trimmed):
      </p>
      <pre className={styles.output}>{WINDOWS_IPCONFIG}</pre>
      <p>
        <strong>macOS.</strong> Open Terminal and type{' '}
        <span className={styles.command}>ifconfig en0</span>. On many Macs en0
        is the Wi-Fi adapter. Look for the inet6 lines. Something like this (an
        illustration, trimmed):
      </p>
      <pre className={styles.output}>{MACOS_IFCONFIG}</pre>
      <p>
        <strong>Linux.</strong> Open a terminal and type{' '}
        <span className={styles.command}>ip addr</span>. Look for the inet6
        lines. Something like this (an illustration, trimmed):
      </p>
      <pre className={styles.output}>{LINUX_IP_ADDR}</pre>
      <p>
        macOS has no <span className={styles.command}>ip</span> command in its
        usual setup, which is why it uses ifconfig.
      </p>

      <h3>What the lines mean</h3>
      <ul>
        <li>
          <strong>fe80:: addresses</strong> are link-local. Every IPv6 interface
          has one. The part after the % sign, such as %12 or %en0, names the
          adapter. It is not part of the address, which is why the try-it panel
          rejects it. Leave it out when you type the address there.
        </li>
        <li>
          <strong>Addresses that start with 2 or 3</strong> are global unicast.
          The samples use the documentation prefix 2001:db8::/32. Yours will
          start with the prefix of your own network. That is the first 64 bits,
          taken from the larger block your provider gave you.
        </li>
        <li>
          <strong>Temporary</strong> marks an address with a random identifier
          that changes over time (RFC 8981). The other global address is the
          stable one.
        </li>
        <li>
          <strong>The Linux sample</strong> has an identifier with ff:fe in the
          middle: 200:5eff:fe00:531a. That is EUI-64 from the MAC address
          00:00:5e:00:53:1a. The Windows and macOS samples use random-looking
          identifiers instead. Which kind you see depends on your system and its
          settings.
        </li>
        <li>
          <strong>valid_lft</strong> on Linux is how long the address stays
          valid, in seconds. <strong>prefixlen 64</strong> and{' '}
          <strong>/64</strong> are the prefix length.
        </li>
        <li>
          <strong>If there is only a link-local address</strong>, your network
          does not give out IPv6 addresses, or the router has IPv6 turned off.
          That is common and not a fault.
        </li>
      </ul>

      <h3>Step 2: classify and shorten</h3>
      <p>
        Copy one of your addresses without the % part. Look at its first bits
        and decide its type with the table in section 3. Paste it into the
        try-it panel to see its short form and its prefix. Shortening an address
        that is already short changes nothing, so try writing the full form
        first and shortening it by hand.
      </p>

      <h3>Step 3: ping your own computer</h3>
      <p>
        <strong>Windows.</strong> Type{' '}
        <span className={styles.command}>ping ::1</span>. The address ::1 is the
        IPv6 loopback address. Something like this (an illustration):
      </p>
      <pre className={styles.output}>{WINDOWS_PING}</pre>
      <p>
        <strong>Linux.</strong> Type{' '}
        <span className={styles.command}>ping -6 -c 4 ::1</span>. The flag -c 4
        stops it after four packets. Something like this (an illustration):
      </p>
      <pre className={styles.output}>{LINUX_PING}</pre>
      <p>
        <strong>macOS.</strong> The IPv6 version of ping is{' '}
        <span className={styles.command}>ping6 -c 4 ::1</span>. Its output is
        similar to the Linux one.
      </p>
      <ul>
        <li>
          <strong>The time is tiny</strong> because the packets never leave your
          computer. A reply shows that the IPv6 software works, not that your
          cable or Wi-Fi does.
        </li>
        <li>
          <strong>ttl=64</strong> in the Linux sample is the hop limit of the
          reply. Windows does not print it for IPv6.
        </li>
      </ul>

      <h3>A note on privacy</h3>
      <p>
        A global IPv6 address shows your internet provider and roughly your
        region, and a stable identifier can tell sites that the same device is
        visiting again. A MAC-based identifier also shows the maker of your
        adapter. Blank out your addresses before you share a screenshot.
      </p>
    </>
  );
}
