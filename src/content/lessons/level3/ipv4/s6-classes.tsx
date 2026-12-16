import { Term } from '@/content/components/Term';
import { subnetInfo } from '@/netcore/cidr';
import { CLASS_ROWS } from './blocks';
import styles from './lesson.module.css';

const fmt = (n: number) => n.toLocaleString('en-US');
const hostsOf = (prefix: number) =>
  subnetInfo(`10.0.0.0/${String(prefix)}`)?.usableHosts ?? 0;

/** Section 6: the old classes, as history. */
export function ClassesAsHistory() {
  return (
    <>
      <p>
        When IPv4 was new, the network part of an address had a fixed length
        that was read from the first bits of the address. This was{' '}
        <Term id="classful-addressing">classful addressing</Term>. RFC 791
        (1981) defined three sizes for ordinary networks. Later documents added
        two more kinds for special use.
      </p>
      <div data-prose="">
        <table className={styles.table}>
          <caption>The historical classes</caption>
          <thead>
            <tr>
              <th scope="col">Class</th>
              <th scope="col">First number</th>
              <th scope="col">Default mask</th>
              <th scope="col">Usable hosts per network</th>
            </tr>
          </thead>
          <tbody>
            {CLASS_ROWS.map((r) => (
              <tr key={r.cls}>
                <th scope="row">Class {r.cls}</th>
                <td data-label="First number">{r.first}</td>
                <td data-label="Default mask">
                  {r.mask} (/{r.prefix})
                </td>
                <td data-label="Usable hosts per network">
                  {fmt(hostsOf(r.prefix))}
                </td>
              </tr>
            ))}
            <tr>
              <th scope="row">Class D</th>
              <td data-label="First number">224 to 239</td>
              <td data-label="Default mask">Not used</td>
              <td data-label="Usable hosts per network">Multicast</td>
            </tr>
            <tr>
              <th scope="row">Class E</th>
              <td data-label="First number">240 to 255</td>
              <td data-label="Default mask">Not used</td>
              <td data-label="Usable hosts per network">Reserved</td>
            </tr>
          </tbody>
        </table>
      </div>

      <h3>Why the classes were dropped</h3>
      <p>
        The three sizes were far apart. An organisation with 1,000 computers was
        too big for a class C, which holds {fmt(hostsOf(24))} hosts, so it
        received a class B. A class B holds {fmt(hostsOf(16))} hosts, and the
        other {fmt(hostsOf(16) - 1000)} addresses were mostly left unused.
        Multiply that by thousands of organisations and the address space
        drained quickly.
      </p>
      <p>
        In the early 1990s the fix was CIDR: the network part may now be any
        length, written after a slash. It was first described in RFC 1519 in
        1993 and is now defined in RFC 4632. Today routers and operating systems
        do not use classes at all, and a mask has to be stated every time.
        Lesson 3.2 covers it.
      </p>
      <p>
        People still say &ldquo;a class C network&rdquo; to mean a network with
        a /24 mask. That is a habit of speech and not how routing works.
      </p>
    </>
  );
}

/** Go deeper: how the first bits chose the class. */
export function ClassBitsDeeper() {
  return (
    <>
      <p>
        The class was decided by the first bits of the address. A class A
        address starts with 0. Class B starts with 10, class C with 110, class D
        with 1110 and class E with 1111. Reading the first octet in binary is
        why the boundaries fall at 128, 192, 224 and 240: they are the numbers
        in the table of octets with leading 1s in section 3.
      </p>
      <p>
        In class A the first numbers 0 and 127 were never used for ordinary
        hosts, because 0.0.0.0/8 and 127.0.0.0/8 are the special blocks of
        section 5.
      </p>
    </>
  );
}
