import { MilonDAppProvider } from '@milonlabs/milon-dapp-sdk'
import { createWebWalletConnector } from '@milonlabs/milon-wallet-sdk'

const connectButton = document.querySelector('#connect-button')
const walletSelect = document.querySelector('#wallet-select')
const result = document.querySelector('#result')
const useLocalWallet = new URLSearchParams(window.location.search).has('local')

const sdk = new MilonDAppProvider({
  networks: ['devnet'],
  app: { title: 'Milon Connect Demo' },
  ...(useLocalWallet && {
    wallets: [createWebWalletConnector({ walletUrl: 'https://localhost:5173' })],
  }),
})

let connecting = false
const stopDiscovery = sdk.subscribeWallets((wallets) => {
  const selected = walletSelect.value
  walletSelect.replaceChildren(...wallets.map(({ id, name }) => new Option(name, id)))
  if (wallets.some(({ id }) => id === selected)) walletSelect.value = selected
  connectButton.disabled = connecting || wallets.length === 0
  walletSelect.disabled = connecting || wallets.length === 0
})

connectButton.addEventListener('click', async () => {
  connecting = true
  connectButton.disabled = true
  walletSelect.disabled = true
  result.textContent = 'Waiting for wallet approval...'

  try {
    const session = sdk.selectWallet(walletSelect.value)
    const account = await session.request('CONNECT')
    result.textContent = JSON.stringify(account, null, 2)
  } catch (error) {
    result.textContent = error instanceof Error ? error.message : 'Connection failed.'
  } finally {
    connecting = false
    connectButton.disabled = walletSelect.options.length === 0
    walletSelect.disabled = walletSelect.options.length === 0
  }
})

window.addEventListener('beforeunload', () => {
  stopDiscovery()
  sdk.destroy()
})
