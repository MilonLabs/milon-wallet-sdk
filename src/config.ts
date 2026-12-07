import { normalizeNetworks } from '@milonlabs/milon-dapp-sdk/protocol';
import type { NetworkServiceConfig, WalletColorMode, WalletNetworkName } from './protocol.js';

export { normalizeNetworks };

export type { NetworkServiceConfig, WalletColorMode, WalletNetworkName } from './protocol.js';

export interface MilonWalletProviderConfig extends NetworkServiceConfig {
  walletUrl: string;
  networks?: readonly WalletNetworkName[];
  app: {
    title: string;
    icon?: string;
  };
  colorMode?: WalletColorMode;
  container?: HTMLElement;
}

export interface ParsedProviderConfig
  extends Omit<MilonWalletProviderConfig, 'networks' | 'app'>, NetworkServiceConfig {
  app: {
    title: string;
    icon?: string;
  };
  walletOrigin: string;
  networks?: WalletNetworkName[];
}

export function parseProviderConfig(config: MilonWalletProviderConfig): ParsedProviderConfig {
  const walletUrl = parseUrl(config.walletUrl, 'walletUrl');
  if (walletUrl.username || walletUrl.password) {
    throw new Error('walletUrl must not include credentials.');
  }
  if (walletUrl.protocol !== 'https:') {
    throw new Error('walletUrl must use HTTPS.');
  }

  const networks = config.networks === undefined ? undefined : normalizeNetworks(config.networks);
  const services = parseNetworkServices(config);
  const title = config.app.title.trim();
  if (!title || title.length > 100) {
    throw new Error('app.title must be between 1 and 100 characters.');
  }
  const icon = config.app.icon === undefined ? getDappIconUrl() : resolveIconUrl(config.app.icon);
  if ((config.app.icon !== undefined && !icon) || (icon && icon.length > 512))
    throw new TypeError('Invalid app icon URL.');
  if (
    config.colorMode !== undefined &&
    config.colorMode !== 'light' &&
    config.colorMode !== 'dark'
  ) {
    throw new Error('colorMode must be "light" or "dark".');
  }

  if (
    config.container !== undefined &&
    (typeof HTMLElement === 'undefined' || !(config.container instanceof HTMLElement))
  ) {
    throw new Error('container must be an HTMLElement.');
  }

  return {
    walletUrl: walletUrl.toString(),
    walletOrigin: walletUrl.origin,
    ...(networks ? { networks } : {}),
    ...services,
    app: {
      title,
      ...(icon ? { icon } : {}),
    },
    ...(config.colorMode === undefined ? {} : { colorMode: config.colorMode }),
    ...(config.container === undefined ? {} : { container: config.container }),
  };
}

export function parseNetworkServices(config: NetworkServiceConfig): NetworkServiceConfig {
  const services: NetworkServiceConfig = {};
  for (const field of ['rpc', 'indexer', 'prover'] as const) {
    const value = config[field];
    if (value !== undefined) {
      if (typeof value !== 'string') {
        throw new TypeError(field + ' must be a string.');
      }
      services[field] = value;
    }
  }
  return services;
}

function parseUrl(value: string, fieldName: string): URL {
  try {
    return new URL(value);
  } catch {
    throw new Error(fieldName + ' must be a valid URL.');
  }
}

function getDappIconUrl(): string | undefined {
  const documentLinks = globalThis.document?.querySelectorAll('link') ?? [];
  for (const link of documentLinks) {
    const rel = link.getAttribute('rel')?.trim().toLowerCase().split(/\s+/) ?? [];
    if (!rel.includes('icon')) {
      continue;
    }

    const href = link.getAttribute('href')?.trim();
    const iconUrl = href === undefined ? undefined : resolveIconUrl(href);
    if (iconUrl) {
      return iconUrl;
    }
  }

  return resolveIconUrl('/favicon.ico');
}

function resolveIconUrl(href: string, baseUrl = globalThis.location?.href): string | undefined {
  if (!baseUrl) {
    return undefined;
  }

  try {
    const url = new URL(href, baseUrl);
    return url.protocol === 'https:' ? url.toString() : undefined;
  } catch {
    return undefined;
  }
}
