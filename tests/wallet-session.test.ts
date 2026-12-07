import { describe, expect, it, vi } from 'vitest';
import { MilonDAppProvider, announceWallet, createTransportWalletConnector } from '@milonlabs/milon-dapp-sdk';
import { createWebWalletConnector } from '../src/web-wallet-connector.js';
import type { WalletRequestMessage } from '@milonlabs/milon-dapp-sdk/protocol';
import { FakeWallet } from './fake-wallet.js';

const envelope = {
  channel: 'milon-wallet',
  version: 1,
  target: 'dapp',
} as const;
const info = {
  network: { name: 'devnet', chainId: '900000001' },
  capabilities: {
    methods: ['CONNECT', 'GET_ACCOUNT', 'SIGN_AND_SUBMIT_TRANSACTION'],
    networks: ['devnet'],
  },
};
const account = { address: '123abc', name: 'Primary' } as const;

function createAppWallet() {
  const sent: WalletRequestMessage[] = [];
  let receive: (message: unknown) => void = () => undefined;
  let disconnect: (error?: Error) => void = () => undefined;
  const unsubscribe = vi.fn();
  const close = vi.fn();
  const open = vi.fn(() => ({
    send(message: WalletRequestMessage) {
      sent.push(message);
    },
    subscribe(onMessage: typeof receive, onClose: typeof disconnect) {
      receive = onMessage;
      disconnect = onClose;
      return unsubscribe;
    },
    close,
  }));
  return {
    connector: createTransportWalletConnector({ id: 'milon-app', name: 'Milon App', open }),
    open,
    sent,
    unsubscribe,
    close,
    disconnect: (error: Error) => disconnect(error),
    emit(message: unknown) {
      receive(message);
    },
    respond(result: unknown) {
      receive({ ...envelope, kind: 'response', requestId: sent.at(-1)!.requestId, result });
    },
  };
}

describe('MilonDAppProvider', () => {
  it('uses the same session API for the selected web wallet and App wallet', async () => {
    const app = createAppWallet();
    const withdrawWeb = announceWallet(
      createWebWalletConnector({ walletUrl: 'https://wallet.example' }),
    );
    const sdk = new MilonDAppProvider({
      app: { title: 'Demo' },
      networks: ['devnet'],
    });
    const withdrawApp = announceWallet(app.connector);
    expect(sdk.getWallets()).toEqual([
      { id: 'milon-web', name: 'Milon Web Wallet' },
      { id: 'milon-app', name: 'Milon App' },
    ]);
    expect(app.open).not.toHaveBeenCalled();
    expect(document.querySelector('iframe')).toBeNull();

    const web = sdk.selectWallet('milon-web');
    const iframe = document.querySelector('iframe')!;
    const webWallet = new FakeWallet(window, iframe.contentWindow!, 'https://wallet.example');
    iframe.contentWindow!.postMessage = (message: WalletRequestMessage) =>
      webWallet.receive(message);
    iframe.dispatchEvent(new Event('load'));
    await Promise.resolve();
    const init = webWallet.requests[0]!;
    expect(init.params).not.toHaveProperty('networks');
    webWallet.respond(init.requestId, { ...info, account, storageAccess: 'granted' });
    await expect(web.init()).resolves.toEqual({
      ...info,
      account,
      capabilities: {
        ...info.capabilities,
        extensions: ['OPEN', 'UPDATE_THEME'],
      },
    });

    const webConnect = web.request('CONNECT');
    await vi.waitFor(() => expect(webWallet.requests.at(-1)?.method).toBe('GET_ACCOUNT'));
    webWallet.respond(webWallet.requests.at(-1)!.requestId, account);
    await expect(webConnect).resolves.toEqual(account);

    const pendingWebRequest = web.request('SIGN_AND_SUBMIT_TRANSACTION', {
      serializedTransactionHex: '00',
    });
    const closed = expect(pendingWebRequest).rejects.toThrow('Wallet session closed.');
    await vi.waitFor(() => expect(webWallet.requests).toHaveLength(3));
    webWallet.respond(webWallet.requests.at(-1)!.requestId, account);
    await vi.waitFor(() =>
      expect(webWallet.requests.at(-1)?.method).toBe('SIGN_AND_SUBMIT_TRANSACTION'),
    );

    const mobile = sdk.selectWallet('milon-app');
    await closed;
    expect(document.querySelector('iframe')).toBeNull();
    const mobileConnect = mobile.request('CONNECT');
    expect(app.sent[0]?.params).toEqual({ app: { title: 'Demo' } });
    app.respond({ ...info, account: null });
    await vi.waitFor(() => expect(app.sent.at(-1)?.method).toBe('CONNECT'));
    expect(app.sent[1]).not.toHaveProperty('params');
    app.respond(account);
    await expect(mobileConnect).resolves.toEqual(account);

    const confirmed = { status: 'confirmed', txHash: '123abc' };
    const mobileSubmit = mobile.request('SIGN_AND_SUBMIT_TRANSACTION', {
      serializedTransactionHex: '00',
    });
    await vi.waitFor(() => expect(app.sent.at(-1)?.method).toBe('SIGN_AND_SUBMIT_TRANSACTION'));
    app.respond(confirmed);
    await expect(mobileSubmit).resolves.toEqual(confirmed);

    sdk.destroy();
    withdrawApp();
    withdrawWeb();
    expect(app.unsubscribe).toHaveBeenCalledOnce();
    expect(app.close).toHaveBeenCalledOnce();
  });
});
