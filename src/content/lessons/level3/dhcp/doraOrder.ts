// The order of the four DHCP messages of a new client (RFC 2131 section 3.1).
// logic.test.ts pins this list to the messages `doraSteps` takes from the engine.
export const DORA_MESSAGES = ['discover', 'offer', 'request', 'ack'] as const;
