import styles from './lesson.module.css';

// Illustrations, not real output: your adapter name, addresses and extra lines
// differ. The MAC address is from the range reserved for documentation
// (00-00-5E-00-53-00 to 00-00-5E-00-53-FF, RFC 7042), so it is not a real
// adapter. The IP address is a private address.
const WINDOWS = `C:\\> ipconfig /all

Wireless LAN adapter Wi-Fi:

   Description . . . . . . . . . . . : Wi-Fi adapter
   Physical Address. . . . . . . . . : 00-00-5E-00-53-10
   DHCP Enabled. . . . . . . . . . . : Yes
   IPv4 Address. . . . . . . . . . . : 192.168.1.23(Preferred)
   Subnet Mask . . . . . . . . . . . : 255.255.255.0
   Default Gateway . . . . . . . . . : 192.168.1.1`;

const MACOS = `$ ifconfig en0
en0: flags=8863<UP,BROADCAST,SMART,RUNNING,SIMPLEX,MULTICAST> mtu 1500
	ether 00:00:5e:00:53:10
	inet6 fe80::1c2b:3d4e:5f60:7182%en0 prefixlen 64 secured scopeid 0xb
	inet 192.168.1.23 netmask 0xffffff00 broadcast 192.168.1.255
	media: autoselect
	status: active`;

const LINUX = `$ ip link
1: lo: <LOOPBACK,UP,LOWER_UP> mtu 65536 qdisc noqueue state UNKNOWN mode DEFAULT group default qlen 1000
    link/loopback 00:00:00:00:00:00 brd 00:00:00:00:00:00
2: wlp3s0: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 qdisc noqueue state UP mode DORMANT group default qlen 1000
    link/ether 00:00:5e:00:53:10 brd ff:ff:ff:ff:ff:ff`;

const code = (text: string) => <code className={styles.command}>{text}</code>;

/** "On your own computer": find your layer 2 and layer 3 addresses, then look at layer 7. */
export function RealComputer() {
  return (
    <>
      <p>
        Only do this on your own device and network. You will read two kinds of
        address from your own computer and look at the web requests your browser
        makes. The commands only show information. They change nothing.
      </p>

      <h3>Step 1: find your layer 2 and layer 3 addresses</h3>
      <p>
        Your adapter has a <strong>MAC address</strong> (layer 2) and a network
        has given your computer an <strong>IP address</strong> (layer 3). Open a
        terminal (Command Prompt on Windows, Terminal on macOS or Linux) and run
        the command for your system.
      </p>
      <ul>
        <li>
          <strong>Windows:</strong> {code('ipconfig /all')}. Find your active
          adapter, usually <strong>Wireless LAN adapter Wi-Fi</strong> or{' '}
          <strong>Ethernet adapter Ethernet</strong>. Read{' '}
          <strong>Physical Address</strong> and <strong>IPv4 Address</strong>.
          Skip adapters with no IPv4 Address, such as virtual or Bluetooth ones.
        </li>
        <li>
          <strong>macOS:</strong> {code('ifconfig en0')}. On many Macs{' '}
          {code('en0')} is the Wi-Fi adapter, and on some it is the Ethernet
          port. Read the <strong>ether</strong> line and the{' '}
          <strong>inet</strong> line. If en0 shows{' '}
          <strong>status: inactive</strong>, try {code('ifconfig en1')}.
        </li>
        <li>
          <strong>Linux:</strong> {code('ip link')}. Find your adapter (a name
          such as {code('wlp3s0')} for Wi-Fi or {code('enp2s0')} for Ethernet)
          and read the <strong>link/ether</strong> line. {code('ip link')} does
          not show IP addresses, so open your desktop&rsquo;s network settings
          and read the IPv4 address of your connection. If your system has{' '}
          {code('ifconfig')} installed, it lists every adapter, so find yours
          and read its <strong>ether</strong> and <strong>inet</strong> lines.
          With neither a desktop nor {code('ifconfig')}, skip the IP address for
          now; Level 3 covers other ways.
        </li>
      </ul>
      <p>Windows (an illustration, trimmed to the lines that matter):</p>
      <pre className={styles.output}>{WINDOWS}</pre>
      <p>macOS (an illustration, trimmed):</p>
      <pre className={styles.output}>{MACOS}</pre>
      <p>Linux (an illustration):</p>
      <pre className={styles.output}>{LINUX}</pre>

      <h3>What the lines mean</h3>
      <ul>
        <li>
          <strong>Physical Address, ether and link/ether</strong> are three
          names for the same thing: your adapter&rsquo;s MAC address. It is six
          pairs of hexadecimal digits. It works at layer 2 and names your
          adapter on this local network only.
        </li>
        <li>
          <strong>IPv4 Address and inet</strong> are your IP address. It works
          at layer 3, and it can change when you join another network.
        </li>
        <li>
          <strong>Windows</strong> writes the MAC address with hyphens and
          capital letters, such as 00-00-5E-00-53-10.{' '}
          <strong>macOS and Linux</strong> use colons and small letters, such as
          00:00:5e:00:53:10. It is the same kind of address in a different
          style.
        </li>
        <li>
          <strong>On Linux, lo is not a real adapter.</strong> It is the
          loopback interface, which only talks to your own computer, and its
          address is all zeros. Skip it. On a real adapter, <strong>brd</strong>{' '}
          is the broadcast address, ff:ff:ff:ff:ff:ff.
        </li>
        <li>
          <strong>The addresses above are made up.</strong> The MAC address is
          from a range reserved for examples.{' '}
        </li>{' '}
        <li>
          {' '}
          <strong>The other lines</strong> (subnet mask, gateway, inet6, mtu and
          so on) are covered in Level 3.{' '}
        </li>
      </ul>
      <p>
        Your own MAC address may differ from the one printed on your device.
        Many phones and recent laptops use a random, &ldquo;private&rdquo; MAC
        address for each Wi-Fi network, so that networks cannot recognise the
        device by one fixed address. The address you see for your current
        network is the one that network sees. A MAC address is not secret, but
        there is no reason to post yours in public.
      </p>

      <h3>Step 2: see layer 7 in your browser</h3>
      <p>
        In your browser, open <strong>example.com</strong>. Then open the
        developer tools: press <strong>F12</strong> (Windows and Linux) or{' '}
        <strong>Command + Option + I</strong> (macOS; in Safari, first turn on
        its developer features in Settings), and choose the{' '}
        <strong>Network</strong> tab. Reload the page.
      </p>
      <ul>
        <li>
          Each row is one <strong>request</strong>: the browser asking a server
          for a file. Each request is an application layer (layer 7) message.
        </li>
        <li>
          Click a row and open <strong>Headers</strong>. You see the request and
          response headers, such as the request method and the status code.
          Those belong to HTTP.
        </li>
        <li>
          You do not see the TCP, IP or Ethernet headers. Your operating system
          adds those below the browser, as the layers did in the simulation.
        </li>
        <li>
          If you right-click the column headings and tick{' '}
          <strong>Protocol</strong>, a value such as <strong>h2</strong> means
          HTTP/2 over TCP and <strong>h3</strong> means HTTP/3 over QUIC, which
          runs on UDP. The details vary by browser.
        </li>
      </ul>
      <p>
        Close the tools when you are done. You have now seen layers 2, 3 and 7
        of your own computer.
      </p>
    </>
  );
}
