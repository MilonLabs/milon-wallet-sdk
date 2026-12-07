import { describe, expect, it } from 'vitest';

import { WalletEvent, isWalletEventMessage, type WalletEventMessage } from '../src/protocol.js';

const accountChangedEvent: WalletEventMessage = {
  channel: 'milon-wallet',
  version: 1,
  target: 'dapp',
  kind: 'event',
  event: 'ACCOUNT_CHANGED',
  data: { address: '0x1', name: 'Primary' },
};

const colorModeChangedEvent: WalletEventMessage = {
  channel: 'milon-wallet',
  version: 1,
  target: 'dapp',
  kind: 'event',
  event: 'COLOR_MODE_CHANGED',
  data: { colorMode: 'dark' },
};

const openEvent: WalletEventMessage = {
  channel: 'milon-wallet',
  version: 1,
  target: 'dapp',
  kind: 'event',
  event: 'OPEN',
  data: {},
};

const storageAccessChangedEvent: WalletEventMessage = {
  channel: 'milon-wallet',
  version: 1,
  target: 'dapp',
  kind: 'event',
  event: 'STORAGE_ACCESS_CHANGED',
  data: { storageAccess: 'granted' },
};

describe('wallet protocol guards', () => {
  it('exports every protocol event value from WalletEvent', () => {
    expect(WalletEvent).toEqual({
      OPEN: 'OPEN',
      CLOSE: 'CLOSE',
      ACCOUNT_CHANGED: 'ACCOUNT_CHANGED',
      NETWORK_CHANGED: 'NETWORK_CHANGED',
      COLOR_MODE_CHANGED: 'COLOR_MODE_CHANGED',
      STORAGE_ACCESS_CHANGED: 'STORAGE_ACCESS_CHANGED',
    });
  });

  it('accepts protocol events and rejects malformed ones', () => {
    expect(isWalletEventMessage(accountChangedEvent)).toBe(true);
    expect(isWalletEventMessage(openEvent)).toBe(true);
    expect(isWalletEventMessage(colorModeChangedEvent)).toBe(true);
    expect(isWalletEventMessage(storageAccessChangedEvent)).toBe(true);
    expect(isWalletEventMessage({ ...openEvent, target: 'wallet' })).toBe(false);
    expect(isWalletEventMessage({ ...openEvent, data: { unexpected: true } })).toBe(false);
    expect(isWalletEventMessage({ ...accountChangedEvent, event: 'UNKNOWN' })).toBe(false);
    expect(isWalletEventMessage({ ...accountChangedEvent, data: undefined })).toBe(false);
    expect(isWalletEventMessage({ ...accountChangedEvent, data: { address: '0x1' } })).toBe(true);
    expect(
      isWalletEventMessage({
        ...accountChangedEvent,
        event: 'NETWORK_CHANGED',
        data: { network: 'unknown' },
      }),
    ).toBe(false);
    expect(
      isWalletEventMessage({
        ...accountChangedEvent,
        event: 'DISCONNECTED',
        data: { reason: 'account_removed' },
      }),
    ).toBe(false);
    expect(
      isWalletEventMessage({
        ...colorModeChangedEvent,
        data: { colorMode: 'system' },
      }),
    ).toBe(false);
    expect(
      isWalletEventMessage({
        ...colorModeChangedEvent,
        data: { colorMode: 'dark', extra: true },
      }),
    ).toBe(false);
    expect(
      isWalletEventMessage({
        ...storageAccessChangedEvent,
        data: { storageAccess: 'granted', extra: true },
      }),
    ).toBe(false);
    expect(
      isWalletEventMessage({
        ...storageAccessChangedEvent,
        data: { storageAccess: 'prompt' },
      }),
    ).toBe(false);
  });
});
