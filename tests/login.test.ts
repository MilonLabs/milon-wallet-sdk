import { describe, expect, it } from 'vitest';

import { createInitializedProvider } from './provider-test-utils.js';

describe('login', () => {
  it('sends the login purpose with shared sign-message params and returns the signature', async () => {
    const { provider, sent, respond } = await createInitializedProvider();
    const signature = {
      address: '0x1',
      curve: 'ed25519' as const,
      publicKeyHex: 'aa',
      signatureHex: 'bb',
      message: 'hello',
      nonce: 'nonce-1',
      fullMessage: 'milon.wallet.message.v1.example',
    };

    const request = provider.signMessage({ purpose: 'login', message: 'hello', nonce: 'nonce-1' });
    await Promise.resolve();
    expect(sent.at(-1)?.method).toBe('GET_ACCOUNT');
    respond({ address: '0x1', name: 'Primary' });
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(sent.at(-1)).toMatchObject({
      method: 'SIGN_MESSAGE',
      params: { purpose: 'login', message: 'hello', nonce: 'nonce-1' },
    });
    respond(signature);
    await expect(request).resolves.toEqual(signature);
    provider.destroy();
  });

  it('uses the shared message and nonce validation', async () => {
    const { provider } = await createInitializedProvider();

    await expect(provider.signMessage({ purpose: 'login', message: '', nonce: 'n' })).rejects.toThrow(
      'Invalid message.',
    );
    await expect(
      provider.signMessage({ purpose: 'login', message: 'hello', nonce: 'a'.repeat(257) }),
    ).rejects.toThrow('Invalid nonce.');
    provider.destroy();
  });

  it('requires an existing connected account before opening the login request', async () => {
    const { provider, sent, respond } = await createInitializedProvider();
    const request = provider.signMessage({ purpose: 'login', message: 'hello', nonce: 'n' });

    await Promise.resolve();
    respond(null);

    await expect(request).rejects.toThrow('Wallet not connected.');
    expect(sent.map((message) => message.method)).toEqual(['INIT', 'GET_ACCOUNT']);
    provider.destroy();
  });
});
