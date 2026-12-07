# Milon Web Wallet SDK

`@milonlabs/milon-wallet-sdk` integrates Milon Web Wallet, including its iframe, storage access, and window lifecycle. The standalone `@milonlabs/milon-dapp-sdk` package handles wallet discovery and sessions.

## Installation

Install both packages for standard multi-wallet DApp integration (or install only `@milonlabs/milon-wallet-sdk` if you connect directly via `MilonWalletProvider`).

```bash
pnpm add @milonlabs/milon-dapp-sdk @milonlabs/milon-wallet-sdk
```

The SDK ships as ECMAScript modules (ESM) with TypeScript declarations. The web wallet connector uses the browser DOM when selected.

To develop from source before release, see [Build from source](#build-from-source).

## Discover the web wallet automatically

Import `MilonDAppProvider` from `@milonlabs/milon-dapp-sdk` and import `@milonlabs/milon-wallet-sdk` in the browser to announce Milon Web Wallet. Either package can be imported first, and the web wallet package can also load after the provider starts. Render the `subscribeWallets()` list and call `selectWallet(id).request('CONNECT')` when the user chooses a wallet. The connector loads `https://wallet.milonlabs.com/` after selection.

```ts
import '@milonlabs/milon-wallet-sdk';
import { MilonDAppProvider } from '@milonlabs/milon-dapp-sdk';

const sdk = new MilonDAppProvider({
  app: { title: 'Example DApp' },
  networks: ['devnet'],
});

sdk.subscribeWallets(renderWalletOptions);

function connectToWallet(walletId: string) {
  return sdk.selectWallet(walletId).request('CONNECT');
}
```

The optional `networks` and `chainIds` filters apply locally to signing. Check `sdk.supportsNetwork(network)` after initialization and each network change. To set startup preferences for the embedded wallet, supply `networks` directly to `createWebWalletConnector`.

Call `sdk.destroy()` on page unload.

Importing `@milonlabs/milon-wallet-sdk` also augments `@milonlabs/milon-dapp-sdk` session types with web wallet extensions. After `await session.init()`, check `capabilities.extensions` (which advertises `['OPEN', 'UPDATE_THEME']`) to call `session.request('OPEN')` or `session.request('UPDATE_THEME', { colorMode })`, and listen for `OPEN`, `CLOSE`, `COLOR_MODE_CHANGED`, and `STORAGE_ACCESS_CHANGED` in `session.subscribe(...)`.

### Custom wallet deployment

Any browser import from `@milonlabs/milon-wallet-sdk`—including named imports such as `import { createWebWalletConnector } from '@milonlabs/milon-wallet-sdk'`—still announces the default `milon-web` wallet (`https://wallet.milonlabs.com/`).

To replace the default endpoint with a custom or local deployment, pass `createWebWalletConnector({ walletUrl })` in the provider's `wallets` array and keep the default `id` (`'milon-web'`). `MilonDAppProvider` prioritizes explicit `wallets` entries over discovered announcements with the same ID. If you specify a different `id`, both the custom connector and the default `milon-web` wallet will appear in the wallet list.

```ts
import { MilonDAppProvider } from '@milonlabs/milon-dapp-sdk';
import { createWebWalletConnector } from '@milonlabs/milon-wallet-sdk';

const sdk = new MilonDAppProvider({
  app: { title: 'Example DApp' },
  wallets: [
    createWebWalletConnector({
      walletUrl: 'https://wallet.example/',
    }),
  ],
});
```

[Common DApp protocol](https://github.com/MilonLabs/milon-dapp-sdk/blob/main/docs/dapp-protocol.md)

## Web wallet provider (direct integration)

> **When to use this:** Most DApps should use `MilonDAppProvider` (above) for multi-wallet discovery and a unified session API. Use `MilonWalletProvider` directly only when you target Milon Web Wallet exclusively and need direct control over its iframe window, theme, or `updateNetworks()`.

Add a connect button and a status area to your page.

```html
<button id="connect-wallet" type="button">Connect wallet</button>
<output id="wallet-status" aria-live="polite"></output>
```

Create the provider in your frontend entry point and initiate the connection when the user clicks the button. The current wallet code enables Devnet. Set `walletUrl` to your wallet deployment's HTTPS URL.

```ts
import { MilonWalletProvider } from '@milonlabs/milon-wallet-sdk';

const connectButton = document.querySelector<HTMLButtonElement>('#connect-wallet');
const walletStatus = document.querySelector<HTMLOutputElement>('#wallet-status');

if (!connectButton || !walletStatus) {
  throw new Error('Wallet controls are missing.');
}

const provider = new MilonWalletProvider({
  walletUrl: 'https://wallet.example/',
  networks: ['devnet'],
  app: { title: 'Example DApp' },
});

connectButton.addEventListener('click', async () => {
  connectButton.disabled = true;
  walletStatus.value = 'Waiting for wallet...';

  try {
    const { address } = await provider.connect();
    walletStatus.value = `Connected: ${address}`;
  } catch (error) {
    walletStatus.value = error instanceof Error ? error.message : 'Connection failed.';
  } finally {
    connectButton.disabled = false;
  }
});
```

`connect()` reuses an account that has already authorized the current origin, which consists of the scheme, host, and port. On the first connection, the user selects an account and confirms in the wallet. Call `provider.destroy()` when the page or component is torn down to remove the wallet window and listeners and reject pending requests.

## Configuration

The constructor accepts a `MilonWalletProviderConfig` object.

| Field | Description |
| --- | --- |
| `walletUrl` | Required. An absolute HTTPS URL for the wallet, without embedded credentials. The SDK sends messages to this URL's origin. |
| `app.title` | Required, 1–100 characters after trimming. |
| `app.icon` | Optional HTTPS icon URL. |
| `networks` | Optional, non-empty list of web wallet network preferences. Omit it to use wallet defaults. |
| `rpc`, `indexer`, `prover` | Optional endpoints for the node, indexer, and prover used by the current DApp session. The SDK checks that each value is a string and passes it to the wallet. |
| `colorMode` | Optional. Set `light` or `dark` as the wallet's initial theme. |
| `container` | Optional. The parent `HTMLElement` for the wallet window. Defaults to `document.body`. |

If you omit `app.icon`, the SDK takes the app icon from the page's first usable `<link rel="icon">` and falls back to `/favicon.ico` on the same site. The wallet displays the icon and identifies requests by the DApp's actual origin.

## Connection and lifecycle

Initialization returns `network: { name, chainId }`, `account`, `capabilities` and `storageAccess`. The supported network list in `capabilities.networks` is optional.

| Method | Returns | Purpose |
| --- | --- | --- |
| `init()` | `Promise<InitResult>` | Wait for the initial handshake to complete. |
| `getStatus()` | `ProviderStatus` | Read the current `ready` and `storageAccess` values. |
| `getAccount()` | `Promise<ConnectedAccount \| null>` | Look up the current account. Returns `null` when the DApp is disconnected. |
| `getPublicKeys()` | `Promise<PublicKeyInfo[]>` | Look up the connected account's public keys. Rejects with `NOT_CONNECTED` when the DApp is disconnected. |
| `connect()` | `Promise<ConnectedAccount>` | Get an authorized account or open the wallet's connection confirmation screen. |
| `disconnect()` | `Promise<DisconnectResult>` | Revoke the current DApp's wallet connection and return `{ disconnected: true }`. |
| `open()` | `Promise<InitResult>` | Open the wallet window. Use this for a dedicated **Open wallet** button. |
| `close()` | `void` | Hide the wallet window while keeping the connection available. |
| `destroy()` | `void` | Remove the wallet window and listeners and reject pending requests. Create a new provider to use the wallet again. |

`ConnectedAccount` contains `{ address, name? }`. `PublicKeyInfo` contains `{ curve, publicKeyHex }`, with the public key encoded as lowercase hexadecimal without a `0x` prefix. Read `provider.config` for the normalized configuration and `provider.pendingRequestCount` for the number of wallet requests awaiting a response.

### Storage access

`storageAccess` is `unknown` before initialization and either `granted` or `required` after the handshake. Even when `provider.ready` is `true`, the wallet may still need storage permission. When access is `required`, methods such as `open()` and `connect()` open a permission popup. Trigger these calls from a user's click. The SDK resumes the original request once the wallet obtains access.

### Wallet window

On desktop, users can drag the wallet by its title bar, and the position is saved for the current site. At viewport widths of 640px or less, the wallet appears as a full-width bottom panel. For interactive requests, the window appears when the wallet has prepared the confirmation screen. The wallet may keep the result screen open after a request succeeds.

Use `close()` to hide the window. When the user clicks the SDK window's close button, pending requests reject with a `User closed wallet.` error. The SDK waits for wallet responses without a timeout.

## Networks and theme

| Method | Returns | Purpose |
| --- | --- | --- |
| `updateNetworks(networks)` | `Promise<void>` | Change the allowed network list. Keep the current network in the list. |
| `switchNetwork(network)` | `Promise<SwitchNetworkResult>` | Ask the wallet to switch the current session's network. The wallet handles the switch and any required confirmation, then returns the active network. |
| `updateTheme(colorMode)` | `Promise<UpdateThemeResult>` | Request a theme update. Use the returned `colorMode` as the effective theme, since the wallet can apply a saved user preference. |

```ts
await provider.updateNetworks(['devnet']);
const { network } = await provider.switchNetwork('devnet');
const { colorMode } = await provider.updateTheme('dark');
```

## Message signing and login

`signMessage` requires `purpose` (`'message'` for general signing or `'login'` for authentication). `purpose` controls `nonce` validation and the wallet's confirmation prompt; it is **not** encoded into `fullMessage`.

- `purpose: 'message'`: `nonce` is optional (may be omitted or empty).
- `purpose: 'login'`: `nonce` is required and must contain at least one non-whitespace character. Include the sign-in intent directly in `message`.

Both return `SignMessageResult`.

```ts
const signedMessage = await provider.signMessage({
  purpose: 'message',
  message: 'Hello from Example DApp',
});
```

For login, obtain a short-lived, single-use challenge from your server. Pass its `message` and `nonce` to the following function from the login button's click handler.

```ts
async function signLoginChallenge(message: string, nonce: string) {
  await provider.connect();
  return provider.signMessage({ purpose: 'login', message, nonce });
}
```

Send the signature result to your server. Verify the signature against the original `fullMessage` returned by the wallet. Check the origin, network, message, and nonce encoded in that text, and confirm that the signing key belongs to the account being authenticated. Consume the challenge before creating an application session.

- `message` must be a non-empty string of at most 4,096 bytes in UTF-8.
- For ordinary messages, `nonce` is optional. When provided, it must be a string of at most 256 bytes in UTF-8. An empty string is passed through as provided.
- The result contains `address`, `curve`, `publicKeyHex`, `signatureHex`, `message`, `nonce`, and `fullMessage`, the exact text that was signed. See the [message signing protocol](https://github.com/MilonLabs/milon-dapp-sdk/blob/main/docs/dapp-protocol.md#message-signing) for its format.

## Transaction signing and submission

See the [Milon JavaScript SDK guide](https://github.com/MilonLabs/milon-sdk-js#readme) for instructions on building and serializing Devnet transactions.

After connecting the wallet, pass the DApp's serialized transaction as a non-empty, even-length hexadecimal string. The string can have a `0x` prefix. The wallet parses the transaction and shows the confirmation screen.

| Method | Returns | Purpose |
| --- | --- | --- |
| `signTransaction(serializedTransactionHex, options?)` | `Promise<SignTransactionResult>` | Get the signed `serializedTransactionHex`. |
| `signAndSubmitTransaction(serializedTransactionHex, options?)` | `Promise<SignAndSubmitTransactionResult>` | Wait for on-chain confirmation of execution (`confirmed`) or proposal creation (`proposed`). |

```ts
async function submitTransaction(serializedTransactionHex: string) {
  const result = await provider.signAndSubmitTransaction(serializedTransactionHex);
  if (result.status === 'proposed') {
    // Save these values together with the original chain ID.
    const { accountAddress, proposalHash, txHash } = result;
    console.log('Proposal created', accountAddress, proposalHash, txHash);
  }
  return result;
}
```

The web wallet waits for confirmation. When signing weight falls short, it can ask the user to create a proposal. For `proposed`, `txHash` identifies the creation transaction. Query GetVote on the original chain with the multisig account address and proposal hash. Voting can authorize execution. Check the execution receipt before reporting success.

Both methods accept `SignTransactionOptions`.

| Field | Description |
| --- | --- |
| `authBit` | An unsigned 64-bit authorization bitmap, expressed as a decimal string or a hexadecimal string with a `0x` prefix. |
| `instructionIndexes` | The transaction instruction indexes to authorize, expressed as an array of integers from `0` through `61`. |
| `includePayer` | Whether to include authorization for the gas payer. |
| `publicKeyHex` | Optional signing public key. The wallet finds the matching key in the connected account or selects available signers when this field is omitted. |

The SDK converts `instructionIndexes` and `includePayer` into a single `authBit` before transmission. An explicit `authBit` takes precedence. Omit all three to authorize every instruction and the payer by default.

## Events

Use `on(event, listener)` to subscribe to events. Call the returned function to unsubscribe, or pass the same callback to `off(event, listener)`.

```ts
import { WalletEvent } from '@milonlabs/milon-wallet-sdk';

const unsubscribe = provider.on(WalletEvent.ACCOUNT_CHANGED, (account) => {
  console.log(account?.address ?? 'Wallet disconnected.');
});

// Call when the subscriber unmounts.
unsubscribe();
```

| Event | Callback data |
| --- | --- |
| `ProviderEvent.INIT` | `InitResult`. If initialization has finished, new subscribers immediately receive the latest result. |
| `WalletEvent.OPEN`, `WalletEvent.CLOSE` | `{}`. The wallet signals that the window should show or hide. |
| `WalletEvent.ACCOUNT_CHANGED` | The authorized account, or `null` when access ends. The session stays open. |
| `WalletEvent.NETWORK_CHANGED` | `{ network: WalletNetwork }`. |
| `WalletEvent.COLOR_MODE_CHANGED` | `{ colorMode: 'light' \| 'dark' }`. |
| `WalletEvent.STORAGE_ACCESS_CHANGED` | `{ storageAccess: 'granted' \| 'required' }`. |

Import configuration, event, parameter, and result types from `@milonlabs/milon-wallet-sdk`.

## Error handling

Wallet protocol errors are thrown as `WalletError`. Use its `code` to handle specific errors. Local failures such as invalid input, a closed window, or a blocked popup are reported as `Error` or `TypeError`.

```ts
import { WalletError } from '@milonlabs/milon-wallet-sdk';

async function connectWallet() {
  try {
    return await provider.connect();
  } catch (error) {
    if (error instanceof WalletError && error.code === 'USER_REJECTED') {
      return null;
    }
    throw error;
  }
}
```

| Error or symptom | What to do |
| --- | --- |
| `USER_REJECTED` or `User closed wallet.` | End the current operation and re-enable the button. |
| `Wallet not connected.` or `NOT_CONNECTED` | Ask the user to connect with `connect()`, then retry the original operation. |
| `Storage access popup was blocked.` | Allow popups for the current site and retry from a user's click. |
| `init()` keeps waiting | Check the wallet URL and network connectivity. If the DApp uses a Content Security Policy (CSP) to restrict frames, confirm that its frame policy, such as `frame-src`, permits the wallet's origin. |

| Error code | What to do |
| --- | --- |
| `USER_REJECTED` | End the operation and re-enable the button. |
| `NOT_CONNECTED` | Ask the user to connect their wallet. |
| `WALLET_LOCKED` | Ask the user to unlock the wallet before retrying. |
| `INVALID_TRANSACTION` | Validate or rebuild the transaction before retrying. |
| `TRANSACTION_NETWORK_MISMATCH` | Build the transaction for Devnet and check that the wallet is on Devnet. |
| `SUBMIT_FAILED` | If the submission outcome is unclear, check on-chain before retrying. |

See the full list of [wallet protocol error codes](https://github.com/MilonLabs/milon-dapp-sdk/blob/main/src/protocol.ts).

## Security boundaries

- The SDK sends `postMessage` messages to the configured HTTPS wallet origin. It checks the origin, iframe window, protocol identifiers, and message format of incoming responses and events.
- The wallet manages accounts and signing keys, handles user authorization, and parses and displays transactions. DApps integrate through the SDK's public parameters and results.
- The browser and wallet deployment determine embedding and storage access policies. Configure a wallet URL that you trust.

## Build from source

The project uses Node.js 20+ (verified on Node.js 24) and pnpm.

```bash
pnpm install
pnpm check
pnpm test
pnpm build
```

If `@milonlabs/milon-dapp-sdk` is not yet published or you are developing both SDKs side by side, clone and build it first, then link it locally:

```bash
git clone https://github.com/MilonLabs/milon-dapp-sdk.git ../milon-dapp-sdk
pnpm --dir ../milon-dapp-sdk install
pnpm --dir ../milon-dapp-sdk build
pnpm link ../milon-dapp-sdk
```

You can also run `pnpm pack` in each repository and install the generated `.tgz` archives in your DApp.

### Further reading

- [DApp protocol](https://github.com/MilonLabs/milon-dapp-sdk/blob/main/docs/dapp-protocol.md)
- [Local connection demo](./examples/connect-demo/README.md)

This package uses the [Apache License 2.0](./LICENSE).
