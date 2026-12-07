import { isWebWalletResult } from '../src/protocol.js';
import { describe, expect, it, vi } from 'vitest';

import { WalletRpcClient } from '@milonlabs/milon-dapp-sdk/rpc';
import { subscribeIframeMessages } from '../src/iframe-controller.js';
import {
  isWalletEventMessage,
  type WalletEventMessage,
  type WalletRequestMessage,
  type WebWalletProtocol,
} from '../src/protocol.js';
import { createInitializedProvider } from './provider-test-utils.js';

const walletOrigin = 'https://wallet.example';
const walletWindow = window;
const attackerWindow = {} as Window;
const subscribe = (listener: (message: unknown) => void) =>
  subscribeIframeMessages(walletOrigin, () => walletWindow, listener);

function messageEvent(options: {
  origin: string;
  source: MessageEventSource | null;
  data: unknown;
}): MessageEvent<unknown> {
  return new MessageEvent('message', options);
}

describe('wallet message security', () => {
  it.each([
    ['wrong origin', 'https://attacker.test', walletWindow],
    ['wrong source', walletOrigin, attackerWindow],
  ] as const)('ignores %s', (_, origin, source) => {
    const sent: WalletRequestMessage[] = [];
    const onEvent = vi.fn();
    const client = new WalletRpcClient<WebWalletProtocol>({
      isEvent: isWalletEventMessage,
      isResult: isWebWalletResult,
      send: (message) => {
        sent.push(message);
      },
      subscribe,
      onEvent,
    });
    const request = client.request('GET_ACCOUNT');
    const response = {
      channel: 'milon-wallet' as const,
      version: 1 as const,
      target: 'dapp' as const,
      kind: 'response' as const,
      requestId: sent[0]!.requestId,
      result: { address: '0x1' },
    };

    window.dispatchEvent(messageEvent({ origin, source, data: response }));
    expect(client.pendingRequestCount).toBe(1);
    client.destroy();
    void request.catch(() => undefined);
    expect(onEvent).not.toHaveBeenCalled();
  });

  it('dispatches only valid events from the wallet frame', () => {
    const onEvent = vi.fn();
    const client = new WalletRpcClient<WebWalletProtocol>({
      isEvent: isWalletEventMessage,
      isResult: isWebWalletResult,
      send: () => undefined,
      subscribe,
      onEvent,
    });
    const event: WalletEventMessage = {
      channel: 'milon-wallet',
      version: 1,
      target: 'dapp',
      kind: 'event',
      event: 'NETWORK_CHANGED',
      data: { network: { name: 'testnet', chainId: '2' } },
    };

    window.dispatchEvent(messageEvent({ origin: walletOrigin, source: walletWindow, data: event }));
    window.dispatchEvent(
      messageEvent({
        origin: walletOrigin,
        source: walletWindow,
        data: { ...event, version: 2 },
      }),
    );

    expect(onEvent).toHaveBeenCalledTimes(1);
    expect(onEvent).toHaveBeenCalledWith(event);
    client.destroy();
  });

  it('removes its window listener on destroy', () => {
    const removeEventListener = vi.spyOn(window, 'removeEventListener');
    const client = new WalletRpcClient<WebWalletProtocol>({
      isEvent: isWalletEventMessage,
      isResult: isWebWalletResult,
      send: () => undefined,
      subscribe,
    });

    client.destroy();
    expect(removeEventListener).toHaveBeenCalledWith('message', expect.any(Function));
  });

  it('ignores malformed protocol envelopes without settling a request', () => {
    const sent: WalletRequestMessage[] = [];
    const client = new WalletRpcClient<WebWalletProtocol>({
      isEvent: isWalletEventMessage,
      isResult: isWebWalletResult,
      send: (message) => {
        sent.push(message);
      },
      subscribe,
    });
    const request = client.request('GET_ACCOUNT');
    void request.catch(() => undefined);
    const valid = {
      channel: 'milon-wallet',
      version: 1,
      target: 'dapp',
      kind: 'response',
      requestId: sent[0]!.requestId,
      result: { address: '0x1' },
    };

    for (const data of [
      { ...valid, channel: 'attacker' },
      { ...valid, version: 2 },
      { ...valid, kind: 'event' },
      { ...valid, requestId: '' },
    ]) {
      window.dispatchEvent(messageEvent({ origin: walletOrigin, source: walletWindow, data }));
    }

    expect(client.pendingRequestCount).toBe(1);
    client.destroy();
  });

  it('always sends with the parsed wallet origin', async () => {
    const { provider, targetOrigins } = await createInitializedProvider();
    const request = provider.getAccount();
    await Promise.resolve();
    const assertion = expect(request).rejects.toThrow('Wallet session closed.');

    expect(targetOrigins).toEqual(['https://wallet.example', 'https://wallet.example']);
    expect(targetOrigins).not.toContain('*');
    provider.destroy();
    await assertion;
  });
});
