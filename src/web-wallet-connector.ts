import type { MilonWalletProviderConfig } from './config.js';
import type {
  InitResult,
  StorageAccessStatusResult,
  UpdateThemeParams,
  UpdateThemeResult,
  WalletMethodResults,
} from './protocol.js';
import { MilonWalletProvider } from './provider.js';
import { normalizeSessionRequest } from '@milonlabs/milon-dapp-sdk/protocol';
import { WalletError } from '@milonlabs/milon-dapp-sdk';
import type {
  WalletSessionMethod,
  WalletSessionRequest,
  WalletConnector,
  WalletExtensionResult,
} from '@milonlabs/milon-dapp-sdk';

export type WebWalletConnectorConfig = Pick<
  MilonWalletProviderConfig,
  'walletUrl' | 'networks' | 'container' | 'colorMode' | 'rpc' | 'indexer' | 'prover'
> & { id?: string; name?: string; icon?: string };

export const WEB_WALLET_EXTENSIONS = ['OPEN', 'UPDATE_THEME'] as const;

declare module '@milonlabs/milon-dapp-sdk' {
  interface WalletExtensionParams {
    OPEN: never;
    UPDATE_THEME: UpdateThemeParams;
  }

  interface WalletExtensionResults {
    OPEN: InitResult;
    UPDATE_THEME: UpdateThemeResult;
  }

  interface WalletExtensionEvents {
    OPEN: object;
    CLOSE: object;
    COLOR_MODE_CHANGED: UpdateThemeResult;
    STORAGE_ACCESS_CHANGED: StorageAccessStatusResult;
  }
}

export function createWebWalletConnector(config: WebWalletConnectorConfig): WalletConnector {
  const { id = 'milon-web', name = 'Milon Web Wallet', icon, ...walletConfig } = config;
  return {
    id,
    name,
    ...(icon ? { icon } : {}),
    createSession(initParams) {
      const provider = new MilonWalletProvider({ ...walletConfig, ...initParams });

      function request<Request extends WalletSessionRequest>(
        ...request: Request
      ): Promise<
        Request[0] extends WalletSessionMethod
          ? WalletMethodResults[Request[0]]
          : WalletExtensionResult<Request[0]>
      >;
      async function request(...args: WalletSessionRequest): Promise<unknown> {
        const [rawMethod, rawParams] = args;
        if (rawMethod === 'OPEN') {
          return provider.open();
        }
        if (rawMethod === 'UPDATE_THEME') {
          const colorMode = (rawParams as UpdateThemeParams | undefined)?.colorMode;
          return provider.updateTheme(colorMode as UpdateThemeParams['colorMode']);
        }

        const [method, params] = normalizeSessionRequest(args as never);
        const info = await provider.init();
        if (!info.capabilities.methods.includes(method)) {
          throw new WalletError({
            code: 'UNSUPPORTED_CAPABILITY',
            message: 'Wallet does not support this method.',
          });
        }
        switch (method) {
          case 'GET_ACCOUNT':
            return provider.getAccount();
          case 'GET_PUBLIC_KEYS':
            return provider.getPublicKeys();
          case 'CONNECT':
            return provider.connect();
          case 'DISCONNECT':
            return provider.disconnect();
          case 'SWITCH_NETWORK':
            return provider.switchNetwork(params.network);
          case 'SIGN_MESSAGE':
            return provider.signMessage(params);
          case 'SIGN_TRANSACTION': {
            const { serializedTransactionHex, ...options } = params;
            return provider.signTransaction(serializedTransactionHex, options);
          }
          case 'SIGN_AND_SUBMIT_TRANSACTION': {
            const { serializedTransactionHex, ...options } = params;
            return provider.signAndSubmitTransaction(serializedTransactionHex, options);
          }
          default:
            throw new Error('Unsupported wallet method.');
        }
      }

      return {
        async init() {
          const { network, account, capabilities } = await provider.init();
          return {
            network,
            account,
            capabilities: {
              ...capabilities,
              extensions: [...WEB_WALLET_EXTENSIONS],
            },
          };
        },
        request,
        subscribe(listener) {
          const stopCloseSession = provider.onClose((reason) =>
            listener({ type: 'SESSION_CLOSED', reason }),
          );
          const stopAccount = provider.on('ACCOUNT_CHANGED', (data) => {
            listener({ type: 'ACCOUNT_CHANGED', account: data });
          });
          const stopNetwork = provider.on('NETWORK_CHANGED', (data) => {
            listener({ type: 'NETWORK_CHANGED', network: data.network });
          });
          const stopOpen = provider.on('OPEN', () => {
            listener({ type: 'OPEN' });
          });
          const stopHide = provider.on('CLOSE', () => {
            listener({ type: 'CLOSE' });
          });
          const stopTheme = provider.on('COLOR_MODE_CHANGED', (data) => {
            listener({ type: 'COLOR_MODE_CHANGED', colorMode: data.colorMode });
          });
          const stopStorageAccess = provider.on('STORAGE_ACCESS_CHANGED', (data) => {
            listener({ type: 'STORAGE_ACCESS_CHANGED', storageAccess: data.storageAccess });
          });
          return () => {
            stopCloseSession();
            stopAccount();
            stopNetwork();
            stopOpen();
            stopHide();
            stopTheme();
            stopStorageAccess();
          };
        },
        close: () => provider.destroy(),
      };
    },
  };
}
