import { expect, test } from 'vitest';
import { Account, Keypair, Operation } from '@stellar/stellar-sdk';
import config from '../public/config.json';
import { AssetRegistry } from '../src/kajkopay/assets/registry.js';
import { makeRequest, parseRequest, findReceipt } from '../src/kajkopay/payments/request.js';
import { demoOrder } from '../src/kajkopay/payments/demo.js';
import { createPipeline } from '../src/kajkopay/tx/pipeline.js';
import { createWallet } from '../src/kajkopay/wallet/wallet.js';
import { checkedQuote, setField, S } from '../src/kajkopay/ui/controller.js';

const registry = new AssetRegistry(config);
const to = Keypair.random().publicKey();
const pln = registry.get('tPLN');
const request = makeRequest(to, pln, '10.00');

test.each(['XLM', 'tPLN', 'tUSD', 'tEUR'])('request round-trip %s', dst => {
  const r = makeRequest(to, registry.get(dst), '10.00');
  expect(parseRequest(r.uri, registry)).toEqual({ to, dst, amount: '10', memo: r.memo });
});

test('rejects duplicate fields, unknown issuers, callbacks and wrong networks', () => {
  for (const uri of [request.uri + '&amount=2', request.uri + '&callback=url:foo',
    request.uri.replace(pln.getIssuer(), to), request.uri.replace('Test', 'Public'),
    request.uri.replace('amount=10', 'amount=0'), request.uri.replace('pay?', 'tx?')])
    expect(() => parseRequest(uri, registry)).toThrow();
});

test('only matches a successful incoming payment for this memo and issuer', async () => {
  const op = { type: 'path_payment_strict_receive', to, asset_code: 'tPLN', asset_issuer: pln.getIssuer(), amount: '10.0000000', transaction_hash: 'hash' };
  const tx = { successful: true, memo_type: 'text', memo: request.memo };
  const network = { listOperations: async () => [op], getTransaction: async () => tx };
  expect(await findReceipt(network, request)).toBe('hash');
  tx.memo = 'other';
  expect(await findReceipt(network, request)).toBeNull();
  tx.memo = request.memo; op.asset_issuer = to;
  expect(await findReceipt(network, request)).toBeNull();
});

test('demo uses an ephemeral wallet and binds the transaction to quote expiry', async () => {
  const wallet = createWallet({ autoLockMs: 0 });
  const pk = await wallet.startDemo();
  const network = {
    isVerified: () => true, getAccount: async () => new Account(pk, '5'), getFeeStats: async () => ({}),
    getPathsReceive: async () => [{ source_amount: '2.5', destination_amount: '10', path: [] }],
  };
  const order = await demoOrder(network, registry, pk);
  const prepared = await createPipeline({ network, wallet, registry }).prepare(order.operations, { expiresAt: order.expiresAt });
  expect(prepared.operations.map(o => o.type)).toEqual(['changeTrust','changeTrust','pathPaymentStrictReceive','pathPaymentStrictReceive']);
  expect(prepared.expiresAt).toBe(Math.floor(order.expiresAt / 1000) * 1000);
  expect(() => wallet.signApprovedTx(prepared.tx)).toThrow('tx-not-approved');
  network.getPathsReceive = async () => [{ source_amount: '60', destination_amount: '10', path: [] }];
  await expect(demoOrder(network, registry, pk)).rejects.toThrow('demo-price');
  wallet.lock();
  expect(wallet.getPublicKey()).toBeNull();
});

test('edits invalidate quotes and send cannot inherit strict send from swap', () => {
  const f = { amount: '10', src: 'tPLN', dst: 'tUSD', mode: 'strictSend' };
  const q = { mode: f.mode, source: pln, destination: registry.get(f.dst), sendAmount: '10', expiresAt: Date.now()+10000 };
  expect(checkedQuote(f, q, registry, 'swap')).toBe(q);
  expect(() => checkedQuote(f, q, registry, 'send')).toThrow('quote-expired');
  S.form = f; S.quote = q;
  setField('amount', '100');
  expect(S.quote).toBeNull();
  expect(() => checkedQuote(f, q, registry, 'swap')).toThrow('quote-expired');
});

test('euro setup buys tEUR and delivers tPLN through XLM and tUSD', async () => {
  const calls = [];
  const network = {
    getPathsReceive: async ([source], destination) => {
      calls.push([source.getCode(), destination.getCode()]);
      const path = source.isNative() ? [] : [
        { asset_type: 'native' },
        { asset_code: 'tUSD', asset_issuer: registry.get('tUSD').getIssuer() },
      ];
      return [{ source_amount: '2.5', destination_amount: '10', path }];
    },
  };
  const order = await demoOrder(network, registry, to, 'tEUR');
  expect(calls).toEqual([['XLM', 'tEUR'], ['tEUR', 'tPLN']]);
  expect(order.operations).toHaveLength(4);
  expect(Operation.fromXDRObject(order.operations[3]).path).toHaveLength(2);
});
