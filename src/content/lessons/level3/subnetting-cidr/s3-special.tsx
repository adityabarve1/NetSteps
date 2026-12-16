import { Term } from '@/content/components/Term';
import { subnetInfo } from '@/netcore/cidr';
import styles from './lesson.module.css';
import { WORKED_ADDRESS, WORKED_PREFIX } from './logic';

/** Section 3: the special addresses in every subnet. */
export function SpecialAddresses() {
  const info = subnetInfo(`${WORKED_ADDRESS}/${String(WORKED_PREFIX)}`);
  return (
    <>
      <p>
        Not every address in a subnet can be given to a device. Two of them have
        a fixed job. The <Term id="network-address">network address</Term> has
        every host bit set to 0. It names the subnet and is the first address of
        the block. The <Term id="broadcast-address">broadcast address</Term> has
        every host bit set to 1. A packet sent to it goes to every device in the
        subnet, and it is the last address of the block.
      </p>
      <p>
        Everything in between is a{' '}
        <Term id="usable-address">usable address</Term>. Here are the four
        addresses that matter for {WORKED_ADDRESS}/{WORKED_PREFIX}:
      </p>
      <div data-prose="">
        <table className={styles.table}>
          <caption>
            The addresses of the subnet {info?.cidr}, which holds{' '}
            {WORKED_ADDRESS}
          </caption>
          <thead>
            <tr>
              <th scope="col">Address</th>
              <th scope="col">Value</th>
              <th scope="col">Host bits</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Network address</th>
              <td data-label="Value">{info?.network}</td>
              <td data-label="Host bits">all 0</td>
            </tr>
            <tr>
              <th scope="row">First usable host</th>
              <td data-label="Value">{info?.firstHost}</td>
              <td data-label="Host bits">000001</td>
            </tr>
            <tr>
              <th scope="row">Last usable host</th>
              <td data-label="Value">{info?.lastHost}</td>
              <td data-label="Host bits">111110</td>
            </tr>
            <tr>
              <th scope="row">Broadcast address</th>
              <td data-label="Value">{info?.broadcast}</td>
              <td data-label="Host bits">all 1</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>
        With {info?.hostBits} host bits there are 2 to the power{' '}
        {info?.hostBits} = {info?.totalAddresses} addresses. Two are not usable,
        so the subnet holds {info?.usableHosts} hosts. The rule is: usable hosts
        = 2 to the power h, minus 2, where h is the number of host bits.
      </p>

      <h3>Two exceptions: /31 and /32</h3>
      <p>
        The rule gives 0 hosts for a /31 and a nonsense answer for a /32, so
        these two are special. A /32 is one single address: it names one host
        and has no network or broadcast address. A /31 has two addresses and
        both are usable, because a link that joins only two devices has nobody
        to broadcast to. RFC 3021 allows this. All other prefixes from /0 to /30
        follow the 2 to the power h minus 2 rule.
      </p>
    </>
  );
}

/** Go deeper: /31 links and the old subnet-zero rule. */
export function PointToPointDeeper() {
  return (
    <>
      <p>
        RFC 3021 is called &ldquo;Using 31-Bit Prefixes on IPv4 Point-to-Point
        Links&rdquo;. Its aim is to halve the address space spent on links that
        join two devices, such as the link between two routers. With a /30, four
        addresses are used for two devices. With a /31, two addresses are used
        for two devices. Check that your equipment supports it before you use
        it.
      </p>
      <h4>The old subnet-zero rule</h4>
      <p>
        Early guidance, RFC 950 from 1985, said that a subnet whose subnet bits
        were all 0 or all 1 should not be given to a real subnet. For example,
        with a /24 cut into four /26s, the first and the last would have been
        left out. A later memo, RFC 1878, calls that rule obsolete and says
        modern software can use every subnet. This course uses all of them, as
        the four /26 blocks in section 5 do.
      </p>
    </>
  );
}
