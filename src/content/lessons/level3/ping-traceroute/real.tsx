import styles from './lesson.module.css';

// Illustrations, not real captures. The addresses are private (RFC 1918) for
// your own router, or documentation addresses (RFC 5737) for the far end, and
// `example.com` is the reserved name of RFC 2606. Your times, names and extra
// rows will differ. Each block names the system it comes from.
export const WINDOWS_PING_ROUTER = `C:\\> ping -n 4 192.168.1.1

Pinging 192.168.1.1 with 32 bytes of data:
Reply from 192.168.1.1: bytes=32 time=2ms TTL=64
Reply from 192.168.1.1: bytes=32 time=1ms TTL=64
Reply from 192.168.1.1: bytes=32 time=2ms TTL=64
Reply from 192.168.1.1: bytes=32 time=1ms TTL=64

Ping statistics for 192.168.1.1:
    Packets: Sent = 4, Received = 4, Lost = 0 (0% loss),`;

export const LINUX_PING_ROUTER = `$ ping -c 4 192.168.1.1
PING 192.168.1.1 (192.168.1.1) 56(84) bytes of data.
64 bytes from 192.168.1.1: icmp_seq=1 ttl=64 time=1.84 ms
64 bytes from 192.168.1.1: icmp_seq=2 ttl=64 time=1.52 ms
64 bytes from 192.168.1.1: icmp_seq=3 ttl=64 time=1.61 ms
64 bytes from 192.168.1.1: icmp_seq=4 ttl=64 time=1.70 ms

--- 192.168.1.1 ping statistics ---
4 packets transmitted, 4 received, 0% packet loss, time 3004ms`;

export const WINDOWS_TTL_ONE = `C:\\> ping -n 1 -i 1 example.com

Pinging example.com [203.0.113.80] with 32 bytes of data:
Reply from 192.168.1.1: TTL expired in transit.`;

export const LINUX_TTL_ONE = `$ ping -c 1 -t 1 example.com
PING example.com (203.0.113.80) 56(84) bytes of data.
From 192.168.1.1 icmp_seq=1 Time to live exceeded`;

export const WINDOWS_TRACERT = `C:\\> tracert /d example.com

Tracing route to example.com [203.0.113.80]
over a maximum of 30 hops:

  1     2 ms     1 ms     2 ms  192.168.1.1
  2     9 ms     8 ms     9 ms  198.51.100.1
  3     *        *        *     Request timed out.
  4    14 ms    13 ms    14 ms  203.0.113.80

Trace complete.`;

export const LINUX_TRACEROUTE = `$ traceroute example.com
traceroute to example.com (203.0.113.80), 30 hops max, 60 byte packets
 1  192.168.1.1  1.912 ms  1.855 ms  1.829 ms
 2  198.51.100.1  9.304 ms  9.288 ms  9.270 ms
 3  * * *
 4  203.0.113.80  14.100 ms  14.081 ms  14.062 ms`;

export const NSLOOKUP_SAMPLE = `$ nslookup example.com
Server:         192.168.1.1
Address:        192.168.1.1#53

Non-authoritative answer:
Name:   example.com
Address: 203.0.113.80`;

/** "On your own computer": ping, ping with a TTL flag, traceroute and nslookup. */
export function RealComputer() {
  return (
    <>
      <p>
        Only do this on your own device and network. The commands below only
        send a few small test messages to your own router and to{' '}
        <code className={styles.command}>example.com</code>, a name reserved for
        examples. Do not add other options, do not repeat them in a loop, and do
        not point them at anyone else&rsquo;s computer or server.
      </p>

      <h3>Step 1: ping your own router</h3>
      <p>
        Find your router&rsquo;s address: it is your default gateway. On Windows
        it is in <span className={styles.command}>ipconfig</span>, on Linux in{' '}
        <span className={styles.command}>ip route</span>, on macOS in{' '}
        <span className={styles.command}>netstat -rn</span>. Use it in place of
        192.168.1.1. <strong>Windows</strong> (Command Prompt), an illustration:
      </p>
      <pre className={styles.output}>{WINDOWS_PING_ROUTER}</pre>
      <p>
        <strong>Linux or macOS</strong> (Terminal): the option for four packets
        is <span className={styles.command}>-c 4</span>. The sample is from
        Linux; macOS prints a similar list.
      </p>
      <pre className={styles.output}>{LINUX_PING_ROUTER}</pre>
      <ul>
        <li>
          <strong>time</strong> is the round-trip time. A router one cable or
          one Wi-Fi hop away answers in a few milliseconds.
        </li>
        <li>
          <strong>TTL</strong> is the value the reply had when it reached you.
          Your router started it at 64 here, and no router lowered it because
          the router is the first device on the way. Other devices start at
          other values.
        </li>
        <li>
          <strong>Lost = 0 (0% loss)</strong> on Windows and{' '}
          <strong>0% packet loss</strong> on Linux say that all four requests
          got a reply.
        </li>
      </ul>

      <h3>Step 2: a do-it-yourself traceroute with a small TTL</h3>
      <p>
        Send exactly one ping whose TTL is 1. The first router must drop it and
        report itself. The flag that sets the TTL is different on each system:
      </p>
      <ul>
        <li>
          <strong>Windows:</strong>{' '}
          <span className={styles.command}>ping -n 1 -i 1 example.com</span>.
          Here <span className={styles.command}>-n 1</span> is one request and{' '}
          <span className={styles.command}>-i 1</span> is the TTL.
        </li>
        <li>
          <strong>Linux:</strong>{' '}
          <span className={styles.command}>ping -c 1 -t 1 example.com</span>. On
          Linux <span className={styles.command}>-i</span> is the{' '}
          <em>interval</em> between packets, not the TTL, so do not copy the
          Windows flag.
        </li>
        <li>
          <strong>macOS:</strong>{' '}
          <span className={styles.command}>ping -c 1 -m 1 example.com</span>.
          The TTL flag is <span className={styles.command}>-m</span>.
        </li>
      </ul>
      <p>Windows, an illustration (trimmed):</p>
      <pre className={styles.output}>{WINDOWS_TTL_ONE}</pre>
      <p>Linux, an illustration (trimmed):</p>
      <pre className={styles.output}>{LINUX_TTL_ONE}</pre>
      <p>
        The address in the answer is your first router, usually your home
        router. It is a router answering, not{' '}
        <span className={styles.command}>example.com</span>. Try TTL 2 to meet
        the second router. macOS words the message a little differently and
        prints a few extra lines that decode the packet header; look for the
        router address and the phrase about the time to live.
      </p>

      <h3>Step 3: trace the whole path</h3>
      <p>
        <strong>Windows:</strong>{' '}
        <span className={styles.command}>tracert /d example.com</span> (the{' '}
        <span className={styles.command}>/d</span> option skips looking up names
        for the routers). <strong>Linux and macOS:</strong>{' '}
        <span className={styles.command}>traceroute example.com</span>. Both can
        take up to a minute when some routers stay silent. Press Ctrl+C to stop.
        Windows, an illustration with documentation addresses:
      </p>
      <pre className={styles.output}>{WINDOWS_TRACERT}</pre>
      <p>Linux, an illustration with the names left out:</p>
      <pre className={styles.output}>{LINUX_TRACEROUTE}</pre>
      <ul>
        <li>
          <strong>Row 1</strong> is your own router, the same address as in step
          1.
        </li>
        <li>
          <strong>A row of stars</strong> (row 3) is a router that did not
          answer. The trace goes on, and row 4 answered, so the path works.
          Stars alone do not mean packets are being lost.
        </li>
        <li>
          <strong>The three times</strong> on a row are three probes. Each time
          is the round trip to that router, not the delay to the end of the
          path.
        </li>
        <li>
          <strong>Windows and Linux send different probes.</strong> Windows
          sends ICMP echo requests. Linux sends UDP packets by default, so the
          two can show different stars on the same path.
        </li>
        <li>
          <strong>Your rows will show names</strong> next to the addresses
          (unless you skip lookups), and the addresses are your internet
          provider&rsquo;s, not the documentation addresses of the sample.
        </li>
      </ul>

      <h3>Step 4: turn a name into an address</h3>
      <p>
        On every system, <span className={styles.command}>nslookup</span> asks
        the name service for the address of a name. Type{' '}
        <span className={styles.command}>nslookup example.com</span>. The layout
        differs a little between Windows, macOS and Linux. An illustration
        (Linux style):
      </p>
      <pre className={styles.output}>{NSLOOKUP_SAMPLE}</pre>
      <p>
        The first lines name the server that answered, usually your router. The
        last lines are the answer. The practice terminal does not have this
        command, because the system behind it, the Domain Name System, is the
        subject of Level 6.
      </p>

      <h3>A note on privacy</h3>
      <p>
        A traceroute shows the addresses of your router and of routers at your
        internet provider. Reading them is fine. Before you share a screenshot,
        blank out your own addresses and your provider&rsquo;s.
      </p>
    </>
  );
}
