// @vitest-environment node
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import * as layers from './layers';
import * as logic from './logic';
import * as steps from './steps';

// layers.ts and steps.ts only exist to keep logic.ts small. logic.ts must
// hand out the very same values, and neither helper may import React.
describe('layers.ts and steps.ts (helpers of logic.ts)', () => {
  it('logic.ts re-exports the same tables and functions', () => {
    expect(logic.OSI_LAYERS).toBe(layers.OSI_LAYERS);
    expect(logic.TCPIP_LAYERS).toBe(layers.TCPIP_LAYERS);
    expect(logic.osiToTcpIp).toBe(layers.osiToTcpIp);
    expect(logic.layerJourney).toBe(steps.layerJourney);
  });

  it.each(['layers.ts', 'steps.ts', 'logic.ts'])(
    '%s does not import React',
    (file) => {
      const text = readFileSync(join(__dirname, file), 'utf8');
      expect(text).not.toMatch(/from 'react/);
    },
  );
});
