import { Term } from '@/content/components/Term';
import styles from './lesson.module.css';

/** Section 7: carrier-grade NAT, double NAT and IPv6. */
export function CgnatAndIpv6() {
  return (
    <>
      <p>
        Providers ran short of public addresses too. Some of them now put a
        second NAT in their own network. This is{' '}
        <Term id="cgnat">carrier-grade NAT</Term>, CGNAT, and one public address
        is shared by many customers.
      </p>
      <p>
        The address a provider gives to your home router, on its outside side,
        is then not a public one. RFC 6598 (April 2012) reserved a block for
        this: <span className={styles.mono}>100.64.0.0/10</span>, called Shared
        Address Space, which goes from 100.64.0.0 to 100.127.255.255. It is not
        a private RFC 1918 range, and it is not public either.
      </p>
      <p>
        A packet from your PC then crosses two translations, called double NAT:
      </p>
      <ol>
        <li>
          Your router: 192.168.1.10 becomes an address such as 100.64.12.9.
        </li>
        <li>
          The provider&rsquo;s NAT: 100.64.12.9 becomes one of its public
          addresses, shared with others.
        </li>
      </ol>
      <p>
        Under CGNAT, port forwarding on your own router cannot make your home
        reachable by itself, because the outer translation is not yours to edit.
        Many customers share one address, so fewer outside ports are available
        to each of them.
      </p>
      <h3>NAT and IPv6</h3>
      <p>
        Lesson 3.4 showed that IPv6 has 2<sup>128</sup> addresses, so every
        device can have its own public address. NAT is not needed to save
        addresses. That does not mean IPv6 networks have no protection: as
        section 4 said, filtering is the part that protects, and an IPv6 network
        should still have a firewall that drops unwanted incoming packets.
      </p>
    </>
  );
}

/** Go deeper: how to tell whether you are behind CGNAT. */
export function CgnatCheckDeeper() {
  return (
    <>
      <p>
        There is no single reliable test, but two signs together are strong.
        First, find the outside (WAN) address on your router&rsquo;s own status
        page. If it starts with 100.64 to 100.127, your provider uses shared
        address space. Second, compare that address with the one a web page
        reports as &ldquo;your public address&rdquo;. If they differ, there is
        at least one more NAT between your router and the internet.
      </p>
      <p>
        If the router&rsquo;s outside address is an ordinary public address that
        matches the web page, your router is the only NAT. A home router may
        also show a private address on its outside side when it sits behind
        another router, which is double NAT without CGNAT.
      </p>
    </>
  );
}
