import styles from './lesson.module.css';

type Myth = { myth: string; fact: string };

const MYTHS: Myth[] = [
  {
    myth: 'Every layer adds a header and a trailer.',
    fact: 'Every layer in this lesson adds a header. Only Ethernet adds a trailer, the 4-byte check value at the end of the frame. The IP, TCP and UDP checksums sit inside their headers.',
  },
  {
    myth: 'The MTU of 1500 bytes is the size of the frame.',
    fact: 'The MTU is the largest payload a frame can carry, which is the IPv4 packet. The Ethernet header and check value come on top, so the largest standard frame is 1518 bytes.',
  },
  {
    myth: 'An Ethernet frame can be any size, down to one byte.',
    fact: 'A frame is at least 64 bytes. If the packet is too short, the sender adds padding, and the receiver drops it.',
  },
  {
    myth: 'The program on the receiving computer sees all the headers.',
    fact: 'Each layer removes its own header and passes the rest up. The program gets only the message, the same bytes the other program sent.',
  },
  {
    myth: 'A switch or a router passes a frame on exactly as it came.',
    fact: 'An ordinary switch does. A router does not: it removes the frame, reads the IP header and builds a new frame, with new MAC addresses, for the next link.',
  },
  {
    myth: 'Headers are waste, and a faster network would not need them.',
    fact: 'Headers do real jobs: they say where the data goes, what it is and how to check it. The cost shows up mainly with tiny messages, where overhead is a large share of the frame.',
  },
];

/** Myth and Fact cards. */
export function CommonMistakes() {
  return (
    <ul className={styles.myths}>
      {MYTHS.map((m) => (
        <li key={m.myth}>
          <p>
            <span className={styles.label}>Myth:</span> {m.myth}
          </p>
          <p>
            <span className={styles.label}>Fact:</span> {m.fact}
          </p>
        </li>
      ))}
    </ul>
  );
}

/** Go deeper: encapsulation is not encryption. */
export function NotEncryptionDeeper() {
  return (
    <>
      <p>
        Wrapping data in headers does not hide it. The Ethernet, IP and TCP or
        UDP headers are plain bytes, and any device that handles the frame can
        read them. They have to be readable, because switches and routers use
        them to decide where to send the frame.
      </p>
      <p>
        Encryption is a separate job. When you use HTTPS, the web message inside
        is encrypted, so devices on the way cannot read it. The lower headers
        stay readable, so the addresses and port numbers are still visible. A
        later level on security covers what that means.
      </p>
    </>
  );
}
