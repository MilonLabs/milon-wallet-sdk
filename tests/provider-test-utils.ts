import { MilonWalletProvider } from '../src/provider.js';
import type { StorageAccessStatus, WalletRequestMessage } from '../src/protocol.js';

export interface ProviderHarness {
  provider: MilonWalletProvider;
  iframe: HTMLIFrameElement;
  sent: WalletRequestMessage[];
  targetOrigins: string[];
  respond(result: unknown, index?: number): void;
  emit(event: string, data: unknown): void;
}

export async function createInitializedProvider(
  storageAccess?: StorageAccessStatus,
): Promise<ProviderHarness> {
  const provider = new MilonWalletProvider({
    walletUrl: 'https://wallet.example/iframe',
    networks: ['testnet'],
    app: { title: 'Demo dapp' },
  });
  const init = provider.init();
  const iframe = document.querySelector('iframe') as HTMLIFrameElement;
  const sent: WalletRequestMessage[] = [];
  const targetOrigins: string[] = [];
  iframe.contentWindow!.postMessage = ((message: WalletRequestMessage, targetOrigin: string) => {
    sent.push(message);
    targetOrigins.push(targetOrigin);
  }) as Window['postMessage'];
  iframe.dispatchEvent(new Event('load'));
  await Promise.resolve();

  const respond = (result: unknown, index = sent.length - 1) => {
    window.dispatchEvent(
      new MessageEvent('message', {
        origin: 'https://wallet.example',
        source: iframe.contentWindow,
        data: {
          channel: 'milon-wallet',
          version: 1,
          target: 'dapp',
          kind: 'response',
          requestId: sent[index]!.requestId,
          result,
        },
      }),
    );
  };
  const emit = (event: string, data: unknown) => {
    window.dispatchEvent(
      new MessageEvent('message', {
        origin: 'https://wallet.example',
        source: iframe.contentWindow,
        data: {
          channel: 'milon-wallet',
          version: 1,
          target: 'dapp',
          kind: 'event',
          event,
          data,
        },
      }),
    );
  };

  respond({ ...initInfo, storageAccess: storageAccess ?? 'granted' }, 0);
  await init;
  return { provider, iframe, sent, targetOrigins, respond, emit };
}

export const initInfo = {
  network: { name: 'testnet', chainId: '2' },
  capabilities: {
    methods: [
      'CONNECT',
      'GET_ACCOUNT',
      'DISCONNECT',
      'GET_PUBLIC_KEYS',
      'SWITCH_NETWORK',
      'SIGN_MESSAGE',
      'SIGN_TRANSACTION',
      'SIGN_AND_SUBMIT_TRANSACTION',
    ],
    networks: ['testnet', 'mainnet'],
  },
  account: null,
  storageAccess: 'granted',
} as const;
