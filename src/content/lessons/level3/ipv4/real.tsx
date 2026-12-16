import styles from './lesson.module.css';

// Illustrations, not real output: the addresses are private or documentation
// addresses (RFC 1918, RFC 5737) and your adapter names, numbers and extra
// lines will differ. Each block names the system it comes from.
const WINDOWS_IPCONFIG = `C:\\> ipconfig

Windows IP Configuration

Ethernet adapter Ethernet:

   IPv4 Address. . . . . . . . . . . : 192.168.1.23
   Subnet Mask . . . . . . . . . . . : 255.255.255.0
   Default Gateway . . . . . . . . . : 192.168.1.1`;

const MACOS = `% ifconfig en0
en0: flags=8863<UP,BROADCAST,SMART,RUNNING,SIMPLEX,MULTICAST> mtu 1500
	inet 192.168.1.23 netmask 0xffffff00 broadcast 192.168.1.255
	status: active`;

const LINUX = `$ ip addr
1: lo: <LOOPBACK,UP,LOWER_UP> mtu 65536 qdisc noqueue state UNKNOWN group default qlen 1000
    link/loopback 00:00:00:00:00:00 brd 00:00:00:00:00:00
    inet 127.0.0.1/8 scope host lo
       valid_lft forever preferred_lft forever
2: eth0: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 qdisc fq_codel state UP group default qlen 1000
    link/ether 00:00:5e:00:53:1a brd ff:ff:ff:ff:ff:ff
    inet 192.168.1.23/24 brd 192.168.1.255 scope global dynamic eth0
       valid_lft 86123sec preferred_lft 86123sec`;

const WINDOWS_PING = `C:\\> ping 127.0.0.1

Pinging 127.0.0.1 with 32 bytes of data:
Reply from 127.0.0.1: bytes=32 time<1ms TTL=128
Reply from 127.0.0.1: bytes=32 time<1ms TTL=128
Reply from 127.0.0.1: bytes=32 time<1ms TTL=128
Reply from 127.0.0.1: bytes=32 time<1ms TTL=128

Ping statistics for 127.0.0.1:
    Packets: Sent = 4, Received = 4, Lost = 0 (0% loss),
Approximate round trip times in milli-seconds:
    Minimum = 0ms, Maximum = 0ms, Average = 0ms`;

const LINUX_PING = `$ ping -c 4 127.0.0.1
PING 127.0.0.1 (127.0.0.1) 56(84) bytes of data.
64 bytes from 127.0.0.1: icmp_seq=1 ttl=64 time=0.041 ms
64 bytes from 127.0.0.1: icmp_seq=2 ttl=64 time=0.034 ms
64 bytes from 127.0.0.1: icmp_seq=3 ttl=64 time=0.045 ms
64 bytes from 127.0.0.1: icmp_seq=4 ttl=64 time=0.030 ms

--- 127.0.0.1 ping statistics ---
4 packets transmitted, 4 received, 0% packet loss, time 3068ms
rtt min/avg/max/mdev = 0.030/0.038/0.045/0.006 ms`;

/** "On your own computer": find your own IPv4 address and read it. */
export function RealComputer() {
  return (
    <>
      <p>
        Only do this on your own device and network. You will look up the IPv4
        address of your own computer. The commands only show settings. They
        change nothing and send nothing to other computers, except that the ping
        in step 4 talks to your own machine.
      </p>

      <h3>Step 1: show your IPv4 address</h3>
      <p>
        <strong>Windows.</strong> Open Command Prompt and type{' '}
        <span className={styles.command}>ipconfig</span>. Look for the line
        called IPv4 Address under your adapter. Something like this (an
        illustration, trimmed):
      </p>
      <pre className={styles.output}>{WINDOWS_IPCONFIG}</pre>
      <p>
        <strong>macOS.</strong> Open Terminal and type{' '}
        <span className={styles.command}>ifconfig en0</span>. On many Macs en0
        is the Wi-Fi adapter. If there is no inet line, your Mac may use another
        adapter, so check Settings, then Network. Something like this (an
        illustration, trimmed):
      </p>
      <pre className={styles.output}>{MACOS}</pre>
      <p>
        <strong>Linux.</strong> Open a terminal and type{' '}
        <span className={styles.command}>ip addr</span>. Something like this (an
        illustration):
      </p>
      <pre className={styles.output}>{LINUX}</pre>
      <p>
        macOS has no <span className={styles.command}>ip</span> command in its
        usual setup, which is why it uses ifconfig. Newer Windows versions also
        print IPv6 lines, which this lesson does not need.
      </p>

      <h3>What the lines mean</h3>
      <ul>
        <li>
          <strong>IPv4 Address, inet and the inet line of eth0</strong> are the
          address of that adapter. In the samples it is 192.168.1.23, which is
          in 192.168.0.0/16, so it is private.
        </li>
        <li>
          <strong>Windows Subnet Mask 255.255.255.0</strong> is the same as
          Linux /24 and macOS 0xffffff00. They are three ways to write a mask,
          which lesson 3.2 explains.
        </li>
        <li>
          <strong>Default Gateway</strong> is the router that carries packets to
          other networks.
        </li>
        <li>
          <strong>lo and 127.0.0.1/8</strong> on Linux is the loopback adapter,
          your computer talking to itself.
        </li>
        <li>
          <strong>scope global dynamic</strong> on Linux means the address came
          from DHCP, and valid_lft is how long it is valid in seconds.
        </li>
      </ul>

      <h3>Step 2: write the 32 bits, then decide private or public</h3>
      <p>
        Take the four numbers of your address and write each one as 8 bits, as
        in section 3. Then check them against the blocks in section 5. Most home
        and office computers have a private address. If yours starts with
        169.254, no DHCP server answered. If it starts with 100.64 to 100.127,
        you are probably behind your provider&rsquo;s own NAT.
      </p>

      <h3>Step 3: compare with the address the internet sees</h3>
      <p>
        Open any web page that shows &ldquo;your public IP address&rdquo;. It
        shows the address that servers see when you connect, for example
        203.0.113.45 (a documentation address, used here as an illustration). At
        home it is almost never the same as the private address in step 1. Your
        router swaps one for the other, which lesson 3.6 explains. If you can
        open your router&rsquo;s status page, find its WAN or Internet address.
        When that address is in the 100.64 to 100.127 range, your provider
        shares one public address among many customers, and the address in the
        web page belongs to the provider.
      </p>
      <p>
        A public address shows your internet provider and roughly your region.
        Blank it out before you share a screenshot.
      </p>

      <h3>Step 4: ping your own computer</h3>
      <p>
        <strong>Windows.</strong> Type{' '}
        <span className={styles.command}>ping 127.0.0.1</span>. It sends four
        packets and stops. Something like this (an illustration):
      </p>
      <pre className={styles.output}>{WINDOWS_PING}</pre>
      <p>
        <strong>macOS and Linux.</strong> Type{' '}
        <span className={styles.command}>ping -c 4 127.0.0.1</span>. The flag -c
        4 makes it stop after four packets. Something like this on Linux (an
        illustration):
      </p>
      <pre className={styles.output}>{LINUX_PING}</pre>
      <ul>
        <li>
          <strong>The time is tiny</strong> because the packets never leave your
          computer. Loopback works even with the cable unplugged, so a reply
          shows that the network software works, not that the cable does.
        </li>
        <li>
          <strong>TTL is 128 on Windows and 64 on Linux.</strong> Each system
          starts packets with its own value. Lesson 3.8 shows what the number is
          for.
        </li>
        <li>
          <strong>macOS</strong> prints lines like the Linux ones, but it counts
          icmp_seq from 0 and ends with a round-trip line that has stddev in
          place of mdev.
        </li>
      </ul>
    </>
  );
}
