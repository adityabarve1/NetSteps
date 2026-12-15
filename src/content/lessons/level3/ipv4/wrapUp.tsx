import styles from './lesson.module.css';

/** "Why it matters": where IPv4 addresses show up in real life. */
export function WhyItMatters() {
  return (
    <>
      <p>
        You meet IPv4 addresses whenever something goes wrong, and often when it
        goes right. Knowing how to read one saves time.
      </p>
      <ul>
        <li>
          <strong>Troubleshooting a device that cannot get online.</strong> An
          address that starts with 169.254 says no DHCP server answered. An
          address in the wrong range says the device joined the wrong network.
        </li>
        <li>
          <strong>Setting up a home or office network.</strong> Router screens
          ask for ranges such as 192.168.1.0. Knowing the private blocks lets
          you pick one that does not clash with the network at your workplace.
        </li>
        <li>
          <strong>Building in the cloud.</strong> A cloud network is created by
          choosing a private block for it, so the same private ranges appear in
          that work too.
        </li>
        <li>
          <strong>Reading error messages and logs.</strong> Logs, server
          settings and support pages quote addresses. You can tell at a glance
          whether one is private, public or special.
        </li>
        <li>
          <strong>Understanding why IPv6 exists.</strong> The shortage of IPv4
          addresses is the reason NAT is everywhere and the reason a newer
          protocol was made.
        </li>
      </ul>
    </>
  );
}

type Entry = { term: string; what: string; example: string };

const ENTRIES: Entry[] = [
  {
    term: 'IPv4 address',
    what: '32 bits, written as four numbers with dots',
    example: '192.168.1.10',
  },
  {
    term: 'Octet',
    what: '8 bits, a number from 0 to 255',
    example: '11000000 is 192',
  },
  {
    term: 'Binary to decimal',
    what: 'Add the place values that are set',
    example: '00001010 = 8 + 2 = 10',
  },
  {
    term: 'Address space',
    what: '2 to the power 32 addresses in all',
    example: '4,294,967,296',
  },
  {
    term: 'Private blocks',
    what: 'RFC 1918: for your own networks, not routed on the internet',
    example: '172.31.255.255 private, 172.32.0.1 public',
  },
  {
    term: 'Loopback',
    what: 'The whole 127.0.0.0/8 block means this computer',
    example: 'ping 127.0.0.1',
  },
  {
    term: 'Link-local',
    what: '169.254.0.0/16, chosen by the device when DHCP fails',
    example: '169.254.37.8',
  },
  {
    term: 'Shared address space',
    what: '100.64.0.0/10, used by providers for their own NAT',
    example: '100.64.0.1',
  },
  {
    term: 'Documentation',
    what: 'Three blocks for examples, never for real networks',
    example: '203.0.113.9',
  },
  {
    term: 'Classes',
    what: 'History: A, B and C fixed sizes, replaced by CIDR',
    example: 'First number 192 to 223 was class C',
  },
];

/** The cheat sheet: a table the learner can keep. */
export function CheatSheet() {
  return (
    <div data-prose="">
      <table className={styles.table}>
        <caption>Cheat sheet: IPv4 addresses</caption>
        <thead>
          <tr>
            <th scope="col">Term</th>
            <th scope="col">What it is</th>
            <th scope="col">Example</th>
          </tr>
        </thead>
        <tbody>
          {ENTRIES.map((e) => (
            <tr key={e.term}>
              <th scope="row">{e.term}</th>
              <td data-label="What it is">{e.what}</td>
              <td data-label="Example">{e.example}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
