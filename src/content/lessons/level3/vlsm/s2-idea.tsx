import { Term } from '@/content/components/Term';
import { subnetInfo } from '@/netcore/cidr';
import styles from './lesson.module.css';

const PREFIXES = [25, 26, 27, 28, 29, 30] as const;

/** Section 2: the VLSM idea. */
export function TheIdea() {
  return (
    <>
      <p>
        <Term id="vlsm">VLSM</Term> stands for variable-length subnet masking.
        The idea is small: each subnet gets the prefix that fits its own need,
        instead of one prefix for all of them. A big LAN gets a short prefix
        such as /25. A link between two routers gets a long one such as /30.
      </p>
      <p>
        The word &ldquo;variable&rdquo; is about the mask, not the address. An
        address is always 32 bits. What varies from subnet to subnet is how many
        of those bits name the network.
      </p>
      <p>
        Each piece you cut out is an{' '}
        <Term id="address-block">address block</Term>: a run of addresses that
        starts at a network address and whose size is a power of two. Here are
        the blocks this lesson uses most. Every number comes from the same
        subnet maths as lesson 3.2.
      </p>
      <div data-prose="">
        <table className={styles.table}>
          <caption>Block sizes from /25 to /30</caption>
          <thead>
            <tr>
              <th scope="col">Prefix</th>
              <th scope="col">Addresses in the block</th>
              <th scope="col">Usable hosts</th>
            </tr>
          </thead>
          <tbody>
            {PREFIXES.map((p) => {
              const info = subnetInfo(`10.0.0.0/${String(p)}`);
              return (
                <tr key={p}>
                  <th scope="row">/{p}</th>
                  <td data-label="Addresses in the block">
                    {info?.totalAddresses}
                  </td>
                  <td data-label="Usable hosts">{info?.usableHosts}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <h3>Where the idea comes from</h3>
      <p>
        Allowing different masks inside one network is old. RFC 1009, written in
        1987, says that a particular subnetted network may use more than one
        subnet mask. The classless addressing you met in lesson 3.2 made
        prefixes of any length normal, so planning with VLSM is now everyday
        work.
      </p>
      <p>
        One condition: the routers must be told each subnet&apos;s prefix
        length, not only its address. A routing method that carries the prefix
        is called classless. Level 4 covers how routers share routes; for now,
        remember that VLSM needs it.
      </p>
    </>
  );
}
