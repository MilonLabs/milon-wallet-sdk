import { announceWallet } from '@milonlabs/milon-dapp-sdk';
import { createWebWalletConnector } from './web-wallet-connector.js';

if (typeof window !== 'undefined') {
  announceWallet(createWebWalletConnector({ walletUrl: 'https://wallet.milonlabs.com/' }));
}
