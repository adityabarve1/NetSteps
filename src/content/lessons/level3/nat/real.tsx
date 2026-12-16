import styles from './lesson.module.css';

// Illustrations, not real captures: the home addresses are private (RFC 1918)
// and every other address is a documentation address (RFC 5737). Your adapter
// names, numbers, times and extra lines will differ, and the samples are
// trimmed. Each block names the system it comes from.
export const WINDOWS_IPCONFIG = `C:\\> ipconfig

Windows IP Configuration

Ethernet adapter Ethernet:

   IPv4 Address. . . . . . . . . . . : 192.168.1.23
   Subnet Mask . . . . . . . . . . . : 255.255.255.0
   Default Gateway . . . . . . . . . : 192.168.1.1`;

export const MACOS_IFCONFIG = `% ifconfig en0
en0: flags=8863<UP,BROADCAST,SMART,RUNNING,SIMPLEX,MULTICAST> mtu 1500
	inet 192.168.1.23 netmask 0xffffff00 broadcast 192.168.1.255
	status: active`;

export const LINUX_IP_ADDR = `$ ip addr
2: eth0: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 qdisc fq_codel state UP group default qlen 1000
    link/ether 00:00:5e:00:53:1a brd ff:ff:ff:ff:ff:ff
    inet 192.168.1.23/24 brd 192.168.1.255 scope global dynamic eth0
       valid_lft 86123sec preferred_lft 86123sec`;

export const WINDOWS_TRACERT = `C:\\> tracert example.com

Tracing route to example.com [203.0.113.80]
over a maximum of 30 hops:

  1     2 ms     1 ms     2 ms  192.168.1.1
  2    11 ms    10 ms    11 ms  198.51.100.1`;

export const UNIX_TRACEROUTE = `$ traceroute example.com
traceroute to example.com (203.0.113.80), 30 hops max, 60 byte packets
 1  192.168.1.1 (192.168.1.1)  1.912 ms  1.874 ms  1.851 ms
 2  198.51.100.1 (198.51.100.1)  10.402 ms  10.377 ms  10.351 ms`;

/** "On your own computer": compare the inside address with the outside one. */
export function RealComputer() {
  return (
    <>
      <p>
        Only do this on your own device and network. You will compare the
        private address of your own computer with the public address the
        internet sees, and look at the first hop of a path. The commands only
        show settings and send a few ordinary packets. They change nothing.
      </p>

      <h3>Step 1: find your inside address</h3>
      <p>
        <strong>Windows.</strong> Open Command Prompt and type{' '}
        <span className={styles.command}>ipconfig</span>. Something like this
        (an illustration, trimmed):
      </p>
      <pre className={styles.output}>{WINDOWS_IPCONFIG}</pre>
      <p>
        <strong>macOS.</strong> Open Terminal and type{' '}
        <span className={styles.command}>ifconfig en0</span>. On many Macs en0
        is the Wi-Fi adapter. Something like this (an illustration, trimmed):
      </p>
      <pre className={styles.output}>{MACOS_IFCONFIG}</pre>
      <p>
        <strong>Linux.</strong> Open a terminal and type{' '}
        <span className={styles.command}>ip addr</span>. Something like this (an
        illustration, trimmed):
      </p>
      <pre className={styles.output}>{LINUX_IP_ADDR}</pre>
      <p>
        In all three samples the inside address is 192.168.1.23. It is in
        192.168.0.0/16, so it is private, and the Default Gateway is your
        router.
      </p>

      <h3>Step 2: find the address the internet sees</h3>
      <p>
        Open any web page that shows &ldquo;your public IP address&rdquo;. It
        shows the address that servers see when you connect. At home it is
        almost never the same as your inside address. Your router swapped one
        for the other: that is NAT. All devices in your home show the same
        public address on that page.
      </p>
      <p>
        A public address shows your internet provider and roughly your region.
        Blank it out before you share a screenshot.
      </p>

      <h3>Step 3: look at the first hop of a path</h3>
      <p>
        <strong>Windows:</strong> type{' '}
        <span className={styles.command}>tracert example.com</span>.{' '}
        <strong>macOS and Linux:</strong> type{' '}
        <span className={styles.command}>traceroute example.com</span>. The name
        example.com is reserved for examples (RFC 2606). Something like this,
        with documentation addresses (an illustration):
      </p>
      <pre className={styles.output}>{WINDOWS_TRACERT}</pre>
      <pre className={styles.output}>{UNIX_TRACEROUTE}</pre>
      <p>
        Stop it with Ctrl+C after the first lines if you wish. Lesson 3.8
        explains how to read the rest.
      </p>

      <h3>What the lines mean</h3>
      <ul>
        <li>
          <strong>Hop 1 is your router&rsquo;s inside address.</strong> It is
          the same as your Default Gateway from step 1 (192.168.1.1 in the
          sample). The packet has not been translated yet when it leaves your
          computer; the router does that as it passes the packet on.
        </li>
        <li>
          <strong>Hop 2 is on the provider&rsquo;s side.</strong> It is usually
          your provider&rsquo;s router. Its address may be public, private, or
          in the 100.64.0.0/10 block that providers use for NAT. The addresses
          in the samples are for illustration only.
        </li>
        <li>
          <strong>The two addresses from steps 1 and 2 differ.</strong> That
          difference is your router at work.
        </li>
      </ul>

      <h3>Optional: your router&rsquo;s own status page</h3>
      <p>
        If you already know how to open your own router&rsquo;s status page,
        look for its WAN or Internet address. Do not guess passwords, and do not
        change any setting. Compare that address with step 2. If it starts with
        100.64 to 100.127, your provider shares one public address between many
        customers (CGNAT, section 7). If it is different from the address in
        step 2, there is at least one more NAT in the way.
      </p>
    </>
  );
}
