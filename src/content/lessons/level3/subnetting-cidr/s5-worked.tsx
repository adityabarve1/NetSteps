import { Term } from '@/content/components/Term';
import { splitSubnet, subnetInfo } from '@/netcore/cidr';
import styles from './lesson.module.css';
import { subnetQuestion } from './logic';

const SPLIT_PARENT = '192.168.1.0/24';

/** Section 5: worked subnetting with the block-size method and a split. */
export function WorkedSubnetting() {
  const q = subnetQuestion('192.168.10.77/26');
  const big = subnetQuestion('172.16.45.200/20');
  const blocks = splitSubnet(SPLIT_PARENT, 26) ?? [];
  return (
    <>
      <h3>Finding the subnet of an address</h3>
      <p>
        You can find the network address by writing everything in binary, as in
        section 1. A faster way works on the numbers. It needs the{' '}
        <Term id="block-size">block size</Term>: the step from one subnet to the
        next in the number where the mask changes. Take 192.168.10.77/26.
      </p>
      <ol className={styles.steps}>
        <li>
          Write the mask: {q?.info.mask}. The mask changes in number{' '}
          {q?.interestingOctet}, where it is 192. The numbers before it are 255
          and keep their octets whole.
        </li>
        <li>
          The block size is 256 minus that mask number: 256 &minus; 192 ={' '}
          {q?.magicNumber}.
        </li>
        <li>
          List the multiples of {q?.magicNumber} in that number: 0, 64, 128,
          192. Each one starts a subnet.
        </li>
        <li>
          The address has 77 in that number. It lies between 64 and 127, so the
          subnet starts at 64. The network address is {q?.info.network}.
        </li>
        <li>
          The next subnet starts at 128, so this one ends one address before:
          the broadcast address is {q?.info.broadcast}. The usable hosts run
          from {q?.info.firstHost} to {q?.info.lastHost}, which is{' '}
          {q?.info.usableHosts} hosts.
        </li>
      </ol>
      <p>
        The same steps work for a larger network. Take 172.16.45.200/20. The
        mask is {big?.info.mask}, so it changes in number{' '}
        {big?.interestingOctet} and the block size is 256 &minus; 240 ={' '}
        {big?.magicNumber}. The multiples of {big?.magicNumber} are 0, 16, 32,
        48 and so on, and 45 lies between 32 and 47. The network address is{' '}
        {big?.info.network}, the broadcast address is {big?.info.broadcast} and
        the usable hosts run from {big?.info.firstHost} to {big?.info.lastHost}.
      </p>

      <h3>Splitting one network into four</h3>
      <p>
        Suppose you own {SPLIT_PARENT} and want four separate subnets, one for
        each department. Borrow bits from the host part. Two borrowed bits make
        2 to the power 2 = 4 subnets, and the prefix grows from 24 to 26. Each
        subnet keeps 6 host bits.
      </p>
      <div data-prose="">
        <table className={styles.table}>
          <caption>{SPLIT_PARENT} split into four /26 subnets</caption>
          <thead>
            <tr>
              <th scope="col">Subnet</th>
              <th scope="col">Network address</th>
              <th scope="col">Usable hosts from</th>
              <th scope="col">to</th>
              <th scope="col">Broadcast address</th>
            </tr>
          </thead>
          <tbody>
            {blocks.map((b, i) => {
              const info = subnetInfo(b);
              return (
                <tr key={b}>
                  <th scope="row">{i + 1}</th>
                  <td data-label="Network address">{info?.cidr}</td>
                  <td data-label="Usable hosts from">{info?.firstHost}</td>
                  <td data-label="to">{info?.lastHost}</td>
                  <td data-label="Broadcast address">{info?.broadcast}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p>
        Each subnet has {subnetInfo(blocks[0] ?? '')?.usableHosts} usable hosts,
        so the four together hold{' '}
        {4 * (subnetInfo(blocks[0] ?? '')?.usableHosts ?? 0)} instead of the 254
        of the whole network. The missing hosts are the two special addresses
        that every extra subnet uses up. Splitting costs a few addresses, and it
        buys separate networks.
      </p>
    </>
  );
}

/** Go deeper: counting subnets and hosts for any split. */
export function SplitFormulaDeeper() {
  const rows = [25, 26, 27, 28].map((p) => ({
    prefix: p,
    subnets: splitSubnet(SPLIT_PARENT, p)?.length ?? 0,
    hosts: subnetInfo(`192.168.1.0/${String(p)}`)?.usableHosts ?? 0,
  }));
  return (
    <>
      <p>
        If you move the prefix from P to N, you borrow N &minus; P bits. That
        gives 2 to the power (N &minus; P) subnets, and each keeps 32 &minus; N
        host bits, so 2 to the power (32 &minus; N), minus 2, usable hosts.
        Subnets and hosts pull against each other: one more borrowed bit doubles
        the subnets and halves the hosts.
      </p>
      <div data-prose="">
        <table className={styles.table}>
          <caption>Splitting {SPLIT_PARENT} further</caption>
          <thead>
            <tr>
              <th scope="col">New prefix</th>
              <th scope="col">Subnets</th>
              <th scope="col">Usable hosts in each</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.prefix}>
                <th scope="row">/{r.prefix}</th>
                <td data-label="Subnets">{r.subnets}</td>
                <td data-label="Usable hosts in each">{r.hosts}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        Every subnet here is the same size. Lesson 3.3 shows how to give each
        subnet the size it really needs.
      </p>
    </>
  );
}
