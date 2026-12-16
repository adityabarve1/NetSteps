import { Term } from '@/content/components/Term';
import { subnetInfo } from '@/netcore/cidr';
import { allocateVlsm } from '@/netcore/vlsm';
import { PLAN_EXAMPLE, PLAN_PARENT } from './logic';

/** Section 5: links between routers. */
export function RouterLinks() {
  const slash30 = subnetInfo('192.168.10.240/30');
  const slash31 = subnetInfo('192.168.10.240/31');
  return (
    <>
      <p>
        A cable that joins two routers is a{' '}
        <Term id="point-to-point-link">point-to-point link</Term>: it has
        exactly two ends, so exactly two devices. It needs two addresses, no
        more.
      </p>
      <p>
        The usual choice is a /30. It has {slash30?.totalAddresses} addresses:
        the network address ({slash30?.network}), two usable ones (
        {slash30?.firstHost} and {slash30?.lastHost}) and the broadcast address
        ({slash30?.broadcast}). The two usable addresses go one to each router.
      </p>
      <p>
        That still spends two addresses on the network and broadcast names of a
        link where nobody will ever broadcast. A /31 has only{' '}
        {slash31?.totalAddresses} addresses, {slash31?.firstHost} and{' '}
        {slash31?.lastHost}, and both go to the routers. It is allowed by RFC
        3021, which says the two addresses of a 31-bit prefix on a
        point-to-point link are treated as host addresses. Both ends of the link
        must support it, so check before you use it.
      </p>
      <p>
        The plan in this lesson uses /30 for P1 and P2, because it works
        everywhere and is what most examples show. The Go deeper below shows
        what changes with /31.
      </p>
    </>
  );
}

/** Go deeper: the plan with /31 links. */
export function SlashThirtyOneDeeper() {
  const with30 = allocateVlsm(PLAN_PARENT, PLAN_EXAMPLE);
  const with31 = allocateVlsm(PLAN_PARENT, PLAN_EXAMPLE, {
    allowSlash31: true,
  });
  const p31 = with31.ok
    ? with31.allocations.filter((a) => a.name.startsWith('P'))
    : [];
  return (
    <>
      <p>
        Plan the same six subnets again, but allow /31 for the two links. P1
        becomes {p31[0]?.cidr} and P2 becomes {p31[1]?.cidr}. The free space
        grows from {with30.ok ? with30.freeBlocks.join(' and ') : ''} to{' '}
        {with31.ok ? with31.freeBlocks.join(' and ') : ''}: four more addresses
        stay free.
      </p>
      <p>
        There is a trade. A /31 has no broadcast address, so a device cannot
        send a directed broadcast to that link. RFC 3021 says the limited
        broadcast must be used for all broadcast traffic on such a link, which
        is fine for a cable between two routers.
      </p>
    </>
  );
}
