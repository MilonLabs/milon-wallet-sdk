import { describe, expect, it } from 'vitest';

import { WalletError } from '@milonlabs/milon-dapp-sdk';
import type { WalletRpcError } from '../src/protocol.js';
import { createInitializedProvider, type ProviderHarness } from './provider-test-utils.js';

const notInitializedError: WalletRpcError = {
  code: 'NOT_INITIALIZED',
  message: 'Wallet is not initialized.',
};

function fail(harness: ProviderHarness, index: number, error: WalletRpcError): void {
  const request = harness.sent[index]!;
  harness.iframe.ownerDocument!.defaultView!.dispatchEvent(
    new MessageEvent('message', {
      origin: 'https://wallet.example',
      source: harness.iframe.contentWindow,
      data: {
        channel: 'milon-wallet',
        version: 1,
        target: 'dapp',
        kind: 'response',
        requestId: request.requestId,
        error,
      },
    }),
  );
}

function methods(harness: ProviderHarness): string[] {
  return harness.sent.map((message) => message.method);
}

async function flushPromises(): Promise<void> {
  await Promise.resolve();
  await Promise.resolve();
}

describe('session termination', () => {
  it('ends the session when the initialized iframe reloads', async () => {
    const { provider, iframe, sent } = await createInitializedProvider();
    const reasons: string[] = [];
    provider.onClose((reason) => reasons.push(reason));
    iframe.dispatchEvent(new Event('load'));
    expect(reasons).toEqual(['TRANSPORT_ERROR']);
    expect(provider.ready).toBe(false);
    expect(sent.map((message) => message.method)).toEqual(['INIT']);
    await expect(provider.init()).rejects.toMatchObject({ code: 'SESSION_CLOSED' });
  });

  it('closes once and never replays a request', async () => {
    const harness = await createInitializedProvider();
    const reasons: string[] = [];
    harness.provider.onClose((reason) => reasons.push(reason));
    const request = harness.provider.getAccount();
    await flushPromises();
    fail(harness, 1, notInitializedError);
    await expect(request).rejects.toBeInstanceOf(WalletError);
    await expect(harness.provider.init()).rejects.toMatchObject({ code: 'SESSION_CLOSED' });
    harness.provider.destroy();
    expect(reasons).toEqual(['NOT_INITIALIZED']);
    expect(methods(harness)).toEqual(['INIT', 'GET_ACCOUNT']);
  });
});
