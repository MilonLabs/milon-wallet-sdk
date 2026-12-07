import { expect, it, vi } from 'vitest';
import { MilonDAppProvider } from '@milonlabs/milon-dapp-sdk';

const config = { app: { title: 'Demo' }, networks: ['devnet'] } as const;
const webWallet = [{ id: 'milon-web', name: 'Milon Web Wallet' }];

it('discovers the web wallet when imported after the provider starts and loads it on selection', async () => {
  const existingProvider = new MilonDAppProvider(config);
  const onWalletsChanged = vi.fn();
  existingProvider.subscribeWallets(onWalletsChanged);
  try {
    expect(onWalletsChanged).toHaveBeenLastCalledWith([]);

    const webSdk = await import('../src/index.js');
    expect(webSdk).not.toHaveProperty('MilonDAppProvider');
    expect(onWalletsChanged).toHaveBeenLastCalledWith(webWallet);
    expect(document.querySelector('iframe')).toBeNull();

    expect(existingProvider.getWallets()).toEqual(webWallet);
    existingProvider.selectWallet('milon-web');
    expect(document.querySelector('iframe')?.src).toBe('https://wallet.milonlabs.com/');
  } finally {
    existingProvider.destroy();
  }
});

it('uses an explicitly configured web wallet endpoint for a custom deployment', async () => {
  const { createWebWalletConnector } = await import('../src/index.js');
  const provider = new MilonDAppProvider({
    ...config,
    wallets: [createWebWalletConnector({ walletUrl: 'https://custom-wallet.example/' })],
  });
  try {
    expect(provider.getWallets()).toEqual(webWallet);
    provider.selectWallet('milon-web');
    expect(document.querySelector('iframe')?.src).toBe('https://custom-wallet.example/');
  } finally {
    provider.destroy();
  }
});
