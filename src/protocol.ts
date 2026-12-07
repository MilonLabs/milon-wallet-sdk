import {
  isWalletEventMessage as isCoreWalletEventMessage,
  isWalletEventEnvelope,
  type WalletInitParams as CoreWalletInitParams,
  isValidMethodResult,
  type WalletEventData as CoreWalletEventData,
  type WalletEventMessageFor,
  type WalletMethodParams as CoreWalletMethodParams,
  type WalletMethodResults as CoreWalletMethodResults,
  type WalletRequestMessageFor,
  type WalletSessionInfo,
  type WalletNetworkName,
  type WalletRpcErrorCode as CoreWalletRpcErrorCode,
} from '@milonlabs/milon-dapp-sdk/protocol';

export * from '@milonlabs/milon-dapp-sdk/protocol';

export const STORAGE_ACCESS_RESULT_MESSAGE = 'MIL0N_STORAGE_ACCESS_RESULT' as const;

export type WalletColorMode = 'light' | 'dark';
export type StorageAccessStatus = 'granted' | 'required';

export interface StorageAccessStatusResult {
  storageAccess: StorageAccessStatus;
}

export interface NetworkServiceConfig {
  rpc?: string;
  indexer?: string;
  prover?: string;
}

export type WalletRpcErrorCode = CoreWalletRpcErrorCode | 'DEVELOPER_MODE_REQUIRED';

export interface UpdateNetworksParams {
  networks: WalletNetworkName[];
}

export interface WalletInitParams extends CoreWalletInitParams, NetworkServiceConfig {
  networks?: WalletNetworkName[];
  colorMode?: WalletColorMode;
}

export interface InitResult extends WalletSessionInfo, StorageAccessStatusResult {}

export interface UpdateThemeParams {
  colorMode: WalletColorMode;
}

export interface UpdateThemeResult {
  colorMode: WalletColorMode;
}

export interface WalletMethodParams extends CoreWalletMethodParams {
  UPDATE_NETWORKS: UpdateNetworksParams;
  INIT: WalletInitParams;
  OPEN: never;
  CLOSE: never;
  RETRY_STORAGE_ACCESS: never;
  UPDATE_THEME: UpdateThemeParams;
}

export interface WalletMethodResults extends CoreWalletMethodResults {
  UPDATE_NETWORKS: Record<string, never>;
  INIT: InitResult;
  OPEN: Record<string, never>;
  CLOSE: Record<string, never>;
  RETRY_STORAGE_ACCESS: StorageAccessStatusResult;
  UPDATE_THEME: UpdateThemeResult;
}

export type WalletRpcMethod = keyof WalletMethodParams;

export type WalletRequestMessage<Method extends WalletRpcMethod = WalletRpcMethod> =
  WalletRequestMessageFor<WalletMethodParams, Method>;

export const WalletEvent = {
  ACCOUNT_CHANGED: 'ACCOUNT_CHANGED',
  NETWORK_CHANGED: 'NETWORK_CHANGED',
  OPEN: 'OPEN',
  CLOSE: 'CLOSE',
  COLOR_MODE_CHANGED: 'COLOR_MODE_CHANGED',
  STORAGE_ACCESS_CHANGED: 'STORAGE_ACCESS_CHANGED',
} as const;

export interface WalletEventData extends CoreWalletEventData {
  OPEN: Record<string, never>;
  CLOSE: Record<string, never>;
  COLOR_MODE_CHANGED: UpdateThemeResult;
  STORAGE_ACCESS_CHANGED: StorageAccessStatusResult;
}

export type WalletEventName = keyof WalletEventData;

export type WalletEventMessage<Name extends WalletEventName = WalletEventName> =
  WalletEventMessageFor<WalletEventData, Name>;

export type WebWalletProtocol = {
  params: WalletMethodParams;
  results: WalletMethodResults;
  event: WalletEventMessage;
};

export function isWalletEventMessage(value: unknown): value is WalletEventMessage {
  if (isCoreWalletEventMessage(value)) return true;
  if (!isWalletEventEnvelope(value)) return false;

  const { event, data } = value;
  if (typeof data !== 'object' || data === null || Array.isArray(data)) return false;

  switch (event) {
    case 'OPEN':
    case 'CLOSE':
      return Object.keys(data).length === 0;
    case 'COLOR_MODE_CHANGED':
      return (
        Reflect.ownKeys(data).length === 1 &&
        'colorMode' in data &&
        (data.colorMode === 'light' || data.colorMode === 'dark')
      );
    case 'STORAGE_ACCESS_CHANGED':
      return (
        Reflect.ownKeys(data).length === 1 &&
        'storageAccess' in data &&
        (data.storageAccess === 'granted' || data.storageAccess === 'required')
      );
    default:
      return false;
  }
}

export function isWebWalletResult(method: WalletRpcMethod, value: unknown): boolean {
  switch (method) {
    case 'INIT':
    case 'RETRY_STORAGE_ACCESS':
      return (
        (method !== 'INIT' || isValidMethodResult(method, value)) &&
        typeof value === 'object' &&
        value !== null &&
        'storageAccess' in value &&
        (value.storageAccess === 'required' || value.storageAccess === 'granted')
      );
    case 'UPDATE_NETWORKS':
    case 'OPEN':
    case 'CLOSE':
      return (
        typeof value === 'object' &&
        value !== null &&
        !Array.isArray(value) &&
        Object.keys(value).length === 0
      );
    case 'UPDATE_THEME':
      return (
        typeof value === 'object' &&
        value !== null &&
        'colorMode' in value &&
        (value.colorMode === 'light' || value.colorMode === 'dark')
      );
    default:
      return isValidMethodResult(method, value);
  }
}
