// The boxes drawn in one row of the encapsulation diagram. Pure, no React.
import type { LayerSize } from '@/netcore/encapsulation';

export type Cell = {
  key: string;
  /** Long name, used in the text under the drawing. */
  name: string;
  /** Short label for the box: wide drawing (with the byte count added). */
  short: string;
  /** Shorter still, for the phone drawing (no byte count). */
  tiny: string;
  bytes: number;
  kind: 'header' | 'data' | 'padding' | 'trailer';
};

/**
 * The cells of the row for layer `index` (0 application, 1 transport,
 * 2 internet, 3 link): the headers of the layers at or below it, outermost
 * first, then the data, then padding and the trailer on the link row. An index
 * outside 0 to 3 gives no cells.
 */
export function cellsOf(layers: readonly LayerSize[], index: number): Cell[] {
  const app = layers[0];
  const transport = layers[1];
  const net = layers[2];
  const link = layers[3];
  if (
    app === undefined ||
    transport === undefined ||
    net === undefined ||
    link === undefined ||
    !Number.isInteger(index) ||
    index < 0 ||
    index > 3
  ) {
    return [];
  }
  const tName = transport.pdu === 'segment' ? 'TCP' : 'UDP';
  const cells: Cell[] = [];
  if (index >= 3) {
    cells.push({
      key: 'eth',
      name: 'Ethernet header',
      short: 'Eth',
      tiny: 'Eth',
      bytes: link.headerBytes,
      kind: 'header',
    });
  }
  if (index >= 2) {
    cells.push({
      key: 'ip',
      name: 'IPv4 header',
      short: 'IPv4',
      tiny: 'IP',
      bytes: net.headerBytes,
      kind: 'header',
    });
  }
  if (index >= 1) {
    cells.push({
      key: 'transport',
      name: `${tName} header`,
      short: tName,
      tiny: tName,
      bytes: transport.headerBytes,
      kind: 'header',
    });
  }
  cells.push({
    key: 'data',
    name: 'data',
    short: 'Data',
    tiny: 'Data',
    bytes: app.totalBytes,
    kind: 'data',
  });
  if (index === 3) {
    if (link.paddingBytes > 0) {
      cells.push({
        key: 'pad',
        name: 'padding',
        short: 'Pad',
        tiny: 'Pad',
        bytes: link.paddingBytes,
        kind: 'padding',
      });
    }
    cells.push({
      key: 'fcs',
      name: 'check value (FCS)',
      short: 'FCS',
      tiny: 'FCS',
      bytes: link.trailerBytes,
      kind: 'trailer',
    });
  }
  return cells;
}
