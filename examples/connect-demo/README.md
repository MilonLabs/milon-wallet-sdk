# Milon Web Wallet Connect Demo

1. [Clone the DApp SDK](../../README.md#build-from-source) into `milon-dapp-sdk` beside `milon-wallet-sdk`. In each SDK repository, run `pnpm install`. Run `pnpm build` in the common SDK first, then in the web wallet SDK.
2. In `milon-wallet-sdk`, run `python -m http.server 5174 --directory ..`. Open `http://localhost:5174/milon-wallet-sdk/examples/connect-demo/`, then select Milon Web Wallet.

The DApp imports `MilonDAppProvider` from `@milonlabs/milon-dapp-sdk`. Importing `@milonlabs/milon-wallet-sdk` announces the official web wallet. For a local wallet, run `pnpm dev --host localhost --port 5173` in the wallet repository, accept the local HTTPS certificate, then append `?local` to the demo URL.

The [web provider demo](./web-provider.html) uses the hosted Devnet wallet. It demonstrates opening and closing the wallet, connecting and disconnecting, signing a message, and requesting a login signature. The login example only demonstrates signing. A production login requires a server-issued challenge and verification.
