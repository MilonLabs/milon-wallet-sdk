import { describe, expect, it } from 'vitest';

import { WalletError } from '@milonlabs/milon-dapp-sdk';
import type { SignAndSubmitTransactionResult } from '../src/index.js';
import { createInitializedProvider } from './provider-test-utils.js';

const proposed = {
  status: 'proposed',
  txHash: '123abc',
  accountAddress: '123def',
  proposalHash: 'ab'.repeat(32),
} satisfies SignAndSubmitTransactionResult;

describe('signAndSubmitTransaction', () => {
  it('returns the wallet submission hash without retrying', async () => {
    const { provider, iframe, sent, respond, emit } = await createInitializedProvider();

    const request = provider.signAndSubmitTransaction('00', {
      instructionIndexes: [0],
      includePayer: true,
    });
    await Promise.resolve();
    expect(sent.at(-1)?.method).toBe('GET_ACCOUNT');
    respond({ address: '0x1', name: 'Primary' });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(sent.at(-1)).toMatchObject({
      method: 'SIGN_AND_SUBMIT_TRANSACTION',
      params: {
        serializedTransactionHex: '00',
        authBit: '0x8000000000000001',
      },
    });
    expect(sent.at(-1)?.params).not.toHaveProperty('instructionIndexes');
    expect(sent.at(-1)?.params).not.toHaveProperty('includePayer');
    expect(iframe.style.display).toBe('none');
    emit('OPEN', {});
    expect(iframe.style.display).toBe('block');
    respond({ status: 'confirmed', txHash: 'abc123' });
    await expect(request).resolves.toEqual({
      status: 'confirmed',
      txHash: 'abc123',
    });
    expect(iframe.style.display).toBe('block');
    expect(sent.filter((message) => message.method === 'SIGN_AND_SUBMIT_TRANSACTION')).toHaveLength(1);
    expect(sent.filter((message) => message.method === 'OPEN')).toHaveLength(0);
    expect(sent.filter((message) => message.method === 'CLOSE')).toHaveLength(0);
    provider.destroy();
  });

  it('returns a created proposal through the public Provider', async () => {
    const { provider, respond } = await createInitializedProvider();
    const request = provider.signAndSubmitTransaction('00');

    await Promise.resolve();
    respond({ address: '0x1', name: 'Primary' });
    await new Promise((resolve) => setTimeout(resolve, 0));
    respond(proposed);

    const result = await request;
    expect(result).toEqual(proposed);
    expect(provider.pendingRequestCount).toBe(0);
    provider.destroy();
  });

  it.each([
    { status: 'submitted', txHash: '123abc' },
    { ...proposed, status: 'confirming' },
    { ...proposed, proposalHash: 'aa' },
    { ...proposed, txHash: '0' },
  ])('rejects an invalid submission result and settles the pending request', async (result) => {
    const { provider, respond } = await createInitializedProvider();
    const request = provider.signAndSubmitTransaction('00');

    await Promise.resolve();
    respond({ address: '0x1', name: 'Primary' });
    await new Promise((resolve) => setTimeout(resolve, 0));
    const failure = expect(request).rejects.toThrow('Invalid wallet response.');
    respond(result);

    await failure;
    expect(provider.pendingRequestCount).toBe(0);
    provider.destroy();
  });

  it('rejects an invalid authBit before checking the account', async () => {
    const { provider, sent } = await createInitializedProvider();

    await expect(
      provider.signAndSubmitTransaction('00', { authBit: '0x10000000000000000' }),
    ).rejects.toThrow('Invalid authBit.');
    expect(sent.map((message) => message.method)).toEqual(['INIT']);
    provider.destroy();
  });

  it('rejects before opening the wallet when no account is connected', async () => {
    const { provider, sent, respond } = await createInitializedProvider();
    const request = provider.signAndSubmitTransaction('00', {
      instructionIndexes: [0],
      includePayer: false,
    });

    await Promise.resolve();
    respond(null);

    await expect(request).rejects.toThrow('Wallet not connected.');
    expect(sent.map((message) => message.method)).toEqual(['INIT', 'GET_ACCOUNT']);
    provider.destroy();
  });

  it('preserves JSSDK details on a submission failure', async () => {
    const { provider, iframe, sent, respond } = await createInitializedProvider();
    const request = provider.signAndSubmitTransaction('00');

    await Promise.resolve();
    respond({ address: '0x1', name: 'Primary' });
    await new Promise((resolve) => setTimeout(resolve, 0));

    const walletRequest = sent.at(-1)!;
    iframe.ownerDocument!.defaultView!.dispatchEvent(
      new MessageEvent('message', {
        origin: 'https://wallet.example',
        source: iframe.contentWindow,
        data: {
          channel: 'milon-wallet',
          version: 1,
          target: 'dapp',
          kind: 'response',
          requestId: walletRequest.requestId,
          error: {
            code: 'SUBMIT_FAILED',
            message: 'Transaction submission failed.',
            details: {
              source: 'jssdk',
              code: 6,
              message: 'Account not found.',
            },
          },
        },
      }),
    );

    await expect(request).rejects.toMatchObject({
      code: 'SUBMIT_FAILED',
      message: 'Transaction submission failed.',
      details: {
        source: 'jssdk',
        code: 6,
        message: 'Account not found.',
      },
    } satisfies Partial<WalletError>);
    provider.destroy();
  });

  it('keeps provider details separate from the error message', () => {
    const error = new WalletError({
      code: 'SUBMIT_FAILED',
      message: 'Transaction submission failed.',
      details: {
        source: 'jssdk',
        message: 'tx stamp out of window',
      },
    });

    expect(error.message).toBe('Transaction submission failed.');
  });
});
