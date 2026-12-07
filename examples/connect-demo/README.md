# Milon Web Wallet Connect Demo

1. Install dependencies and build the SDK (`pnpm install && pnpm build`). If developing against a local `milon-dapp-sdk` checkout, follow [Build from source](../../README.md#build-from-source) so `node_modules/@milonlabs/milon-dapp-sdk/dist` is available.
2. In `milon-wallet-sdk`, run `python -m http.server 5174`. Open `http://localhost:5174/examples/connect-demo/`, then select Milon Web Wallet.

The DApp imports `MilonDAppProvider` from `@milonlabs/milon-dapp-sdk`. Importing `@milonlabs/milon-wallet-sdk` announces the official web wallet. For a local wallet, run `pnpm dev --host localhost --port 5173` in the wallet repository, accept the local HTTPS certificate, then append `?local` to the demo URL.

The [web provider demo](./web-provider.html) uses the hosted Devnet wallet. It demonstrates opening and closing the wallet, connecting and disconnecting, signing a message, and requesting a login signature. The login example only demonstrates signing. A production login requires a server-issued challenge and verification.
