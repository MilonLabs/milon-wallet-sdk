import { initInfo } from './provider-test-utils.js';
import { describe, expect, it } from 'vitest';

import { MilonWalletProvider } from '../src/provider.js';
import type { WalletRequestMessage } from '../src/protocol.js';
import { FakeWallet } from './fake-wallet.js';

describe('provider RPC lifecycle', () => {
  it('accepts a missing network list and filters unfamiliar methods before exposing INIT', async () => {
    const provider = new MilonWalletProvider({
      walletUrl: 'https://wallet.example/iframe',
      app: { title: 'Demo dapp' },
    });
    const init = provider.init();
    const iframe = document.querySelector('iframe') as HTMLIFrameElement;
    const wallet = new FakeWallet(window, iframe.contentWindow!, 'https://wallet.example');
    iframe.contentWindow!.postMessage = ((message: WalletRequestMessage) => {
      wallet.receive(message);
    }) as Window['postMessage'];
    iframe.dispatchEvent(new Event('load'));
    await Promise.resolve();
    wallet.respond(wallet.requests[0]!.requestId, {
      ...initInfo,
      capabilities: { methods: ['GET_ACCOUNT', 'FUTURE_METHOD'] },
    });
    expect((await init).capabilities).toEqual({ methods: ['GET_ACCOUNT'] });
    provider.destroy();
  });

  it('matches 100 concurrent requests with reversed responses', async () => {
    const provider = new MilonWalletProvider({
      walletUrl: 'https://wallet.example/iframe',
      networks: ['testnet'],
      app: { title: 'Demo dapp' },
    });
    const init = provider.init();
    const iframe = document.querySelector('iframe') as HTMLIFrameElement;
    const wallet = new FakeWallet(window, iframe.contentWindow!, 'https://wallet.example');
    iframe.contentWindow!.postMessage = ((message: WalletRequestMessage) => {
      wallet.receive(message);
    }) as Window['postMessage'];
    iframe.dispatchEvent(new Event('load'));
    await Promise.resolve();
    wallet.respond(wallet.requests[0]!.requestId, { ...initInfo });
    await init;

    const requests = Array.from({ length: 100 }, () => provider.getAccount());
    await Promise.resolve();
    await Promise.resolve();
    const rpcRequests = wallet.requests.slice(1);
    expect(rpcRequests).toHaveLength(100);

    for (const request of [...rpcRequests].reverse()) {
      wallet.respond(request.requestId, {
        address: request.requestId,
        name: 'Primary',
      });
    }

    await expect(Promise.all(requests)).resolves.toEqual(
      rpcRequests.map((request) => ({
        address: request.requestId,
        name: 'Primary',
      })),
    );
    expect(provider.pendingRequestCount).toBe(0);
    provider.destroy();
  });
});
