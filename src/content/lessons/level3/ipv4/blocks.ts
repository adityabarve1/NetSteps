// The IPv4 special-purpose blocks shown in lesson 3.1. index.parts.test.tsx
// pins every row against classifyIPv4 in src/netcore/cidr.ts.
export type Block = {
  range: string;
  first: string;
  rfc: string;
  job: string;
};

export const SPECIAL_BLOCKS: Block[] = [
  {
    range: '0.0.0.0/8',
    first: '0.0.0.0',
    rfc: 'RFC 1122',
    job: 'This network: "no address yet" or "any address"',
  },
  {
    range: '10.0.0.0/8',
    first: '10.0.0.0',
    rfc: 'RFC 1918',
    job: 'Private networks',
  },
  {
    range: '100.64.0.0/10',
    first: '100.64.0.0',
    rfc: 'RFC 6598',
    job: 'Shared address space for provider NAT',
  },
  {
    range: '127.0.0.0/8',
    first: '127.0.0.0',
    rfc: 'RFC 1122',
    job: 'Loopback: this computer',
  },
  {
    range: '169.254.0.0/16',
    first: '169.254.0.0',
    rfc: 'RFC 3927',
    job: 'Link-local: a self-chosen address',
  },
  {
    range: '172.16.0.0/12',
    first: '172.16.0.0',
    rfc: 'RFC 1918',
    job: 'Private networks',
  },
  {
    range: '192.0.0.0/24',
    first: '192.0.0.0',
    rfc: 'RFC 6890',
    job: 'Assigned to protocols by the IETF',
  },
  {
    range: '192.0.2.0/24',
    first: '192.0.2.0',
    rfc: 'RFC 5737',
    job: 'Documentation and examples',
  },
  {
    range: '192.168.0.0/16',
    first: '192.168.0.0',
    rfc: 'RFC 1918',
    job: 'Private networks',
  },
  {
    range: '198.18.0.0/15',
    first: '198.18.0.0',
    rfc: 'RFC 2544',
    job: 'Testing network equipment',
  },
  {
    range: '198.51.100.0/24',
    first: '198.51.100.0',
    rfc: 'RFC 5737',
    job: 'Documentation and examples',
  },
  {
    range: '203.0.113.0/24',
    first: '203.0.113.0',
    rfc: 'RFC 5737',
    job: 'Documentation and examples',
  },
  {
    range: '224.0.0.0/4',
    first: '224.0.0.0',
    rfc: 'RFC 5771',
    job: 'Multicast',
  },
  {
    range: '240.0.0.0/4',
    first: '240.0.0.0',
    rfc: 'RFC 1112',
    job: 'Reserved for future use',
  },
  {
    range: '255.255.255.255/32',
    first: '255.255.255.255',
    rfc: 'RFC 919',
    job: 'Limited broadcast',
  },
];

/** The three classes that held ordinary hosts, with the prefix each one implied. */
export const CLASS_ROWS = [
  { cls: 'A', first: '0 to 127', bits: '0', mask: '255.0.0.0', prefix: 8 },
  {
    cls: 'B',
    first: '128 to 191',
    bits: '10',
    mask: '255.255.0.0',
    prefix: 16,
  },
  {
    cls: 'C',
    first: '192 to 223',
    bits: '110',
    mask: '255.255.255.0',
    prefix: 24,
  },
] as const;
