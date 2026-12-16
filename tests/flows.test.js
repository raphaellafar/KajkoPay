import { describe, it, expect } from 'vitest';
import { Asset, Keypair, Account, TransactionBuilder, Networks, Operation } from '@stellar/stellar-sdk';
import { AssetRegistry } from '../src/kajkopay/assets/registry.js';
import { computeBalances } from '../src/kajkopay/balances/balances.js';
import { describeTx } from '../src/kajkopay/tx/pipeline.js';
import { preparePayment, validateAddress } from '../src/kajkopay/payments/payments.js';
import { getQuote, preparePathPayment } from '../src/kajkopay/exchange/exchange.js';
import { groupByTransaction } from '../src/kajkopay/history/history.js';

const iPLN = Keypair.random().publicKey(), iUSD = Keypair.random().publicKey();
const registry = new AssetRegistry({ assets: [
  { type: 'native' }, { type: 'credit', code: 'tPLN', issuer: iPLN }, { type: 'credit', code: 'tUSD', issuer: iUSD }], pools: [{ assets: ['tPLN', 'tUSD'] }] });
const PLN = registry.get('tPLN'), USD = registry.get('tUSD');
const me = Keypair.random().publicKey(), other = Keypair.random().publicKey();
const RES = 5_000_000n;
const acct = (extra = [], sub = 0) => ({ subentry_count: sub, balances: [
  { asset_type: 'native', balance: '10.0000000', selling_liabilities: '0.0000000' }, ...extra] });
const tl = (code, issuer, bal) => ({ asset_type: 'credit_alphanum4', asset_code: code, asset_issuer: issuer, balance: bal, limit: '922337203685.4775807', is_authorized: true, selling_liabilities: '0.0000000' });

describe('registry', () => {
  it('identifies assets by code + full issuer, not ticker', () => {
    expect(registry.isSupported(new Asset('tPLN', iPLN))).toBe(true);
    expect(registry.isSupported(new Asset('tPLN', Keypair.random().publicKey()))).toBe(false);
  });
  it('placeholder issuers leave the registry not ready', () => {
    const r = new AssetRegistry({ assets: [{ type: 'native' }, { type: 'credit', code: 'tPLN', issuer: '<PUBLIC_ISSUER_PLN>' }] });
    expect(r.ready).toBe(false);
  });
});
describe('balances & reserves', () => {
  it('reserve = (2 + subentries) * base reserve', () => {
    const b = computeBalances(acct([tl('tPLN', iPLN, '5.0000000')], 1), registry, RES);
    expect(b.native.reserve).toBe('1.5000000');
    expect(b.native.available).toBe('8.5000000');
    expect(b.assets.find((a) => a.symbol === 'tPLN').hasTrustline).toBe(true);
    expect(b.assets.find((a) => a.symbol === 'tUSD').hasTrustline).toBe(false);
  });
  it('inactive account', () => expect(computeBalances(null, registry, RES).active).toBe(false));
});
describe('payments', () => {
  const bal = computeBalances(acct([tl('tPLN', iPLN, '50.0000000')], 1), registry, RES);
  const net = (dest) => ({ getAccount: async (a) => (a === other ? dest : null) });
  it('rejects bad addresses and self payments', async () => {
    expect(() => validateAddress('nope')).toThrow('invalid-address');
    await expect(preparePayment({ network: net(null), balances: bal, from: me, destination: me, asset: PLN, amount: '1' })).rejects.toThrow('self-payment');
  });
  it('requires an active destination with trustline; never auto-creates', async () => {
    const args = { balances: bal, from: me, destination: other, asset: PLN, amount: '1' };
    await expect(preparePayment({ ...args, network: net(null) })).rejects.toThrow('destination-inactive');
    await expect(preparePayment({ ...args, network: net(acct()) })).rejects.toThrow('destination-no-trustline');
    const ops = await preparePayment({ ...args, network: net(acct([tl('tPLN', iPLN, '0.0000000')])) });
    expect(ops).toHaveLength(1);
  });
  it('blocks overspending and invalid amounts', async () => {
    const n = net(acct([tl('tPLN', iPLN, '0.0000000')]));
    await expect(preparePayment({ network: n, balances: bal, from: me, destination: other, asset: PLN, amount: '51' })).rejects.toThrow('insufficient-funds');
    await expect(preparePayment({ network: n, balances: bal, from: me, destination: other, asset: PLN, amount: '1.12345678' })).rejects.toThrow('invalid-amount');
  });
});
describe('exchange', () => {
  const rec = (src, dst) => ({ source_amount: src, destination_amount: dst, path: [] });
  const bal = computeBalances(acct([tl('tPLN', iPLN, '500.0000000'), tl('tUSD', iUSD, '0.0000000')], 2), registry, RES);
  it('strict receive: picks cheapest path and sets sendMax with slippage', async () => {
    const network = { getPathsReceive: async () => [rec('42.0000000', '10'), rec('40.0000000', '10')] };
    const q = await getQuote({ network, source: PLN, destination: USD, amount: '10.0000000', mode: 'strictReceive', now: 0 });
    expect(q.sendAmount).toBe('40.0000000'); expect(q.sendMax).toBe('40.4000000');
  });
  it('strict send: picks best destination and sets destMin', async () => {
    const network = { getPathsSend: async () => [rec('40', '9.0000000'), rec('40', '10.0000000')] };
    const q = await getQuote({ network, source: PLN, destination: USD, amount: '40.0000000', mode: 'strictSend', now: 0 });
    expect(q.destMin).toBe('9.9000000');
  });
  it('no path is an error, never simulated success', async () => {
    const network = { getPathsReceive: async () => [] };
    await expect(getQuote({ network, source: PLN, destination: USD, amount: '1', mode: 'strictReceive' })).rejects.toThrow('no-path');
  });
  it('expired quote is refused; fresh quote builds an atomic path payment to another account', async () => {
    const network = { getPathsReceive: async () => [rec('40.0000000', '10')], getAccount: async () => acct([tl('tUSD', iUSD, '0.0000000')]) };
    const q = await getQuote({ network, source: PLN, destination: USD, amount: '10', mode: 'strictReceive', now: 1000 });
    await expect(preparePathPayment({ network, balances: bal, quote: q, from: me, destination: other, now: 1000 + 61_000 })).rejects.toThrow('quote-expired');
    const ops = await preparePathPayment({ network, balances: bal, quote: q, from: me, destination: other, now: 2000 });
    const tx = new TransactionBuilder(new Account(me, '1'), { fee: '100', networkPassphrase: Networks.TESTNET }).addOperation(ops[0]).setTimeout(30).build();
    const d = describeTx(tx, registry)[0];
    expect(d).toMatchObject({ type: 'pathPaymentStrictReceive', to: other, destAmount: '10.0000000', destAsset: 'tUSD', sendMax: '40.4000000', sendAsset: 'tPLN' });
  });
});
describe('history', () => {
  it('groups operations by hash and classifies direction', () => {
    const ops = [
      { id: '1', transaction_hash: 'h1', created_at: 't', type: 'payment', from: other, to: me, amount: '5', asset_type: 'credit_alphanum4', asset_code: 'tPLN', asset_issuer: iPLN },
      { id: '2', transaction_hash: 'h2', created_at: 't', type: 'liquidity_pool_deposit', liquidity_pool_id: 'x', reserves_deposited: [], shares_received: '3' },
      { id: '3', transaction_hash: 'h2', created_at: 't', type: 'change_trust', asset_code: 'tUSD', limit: '1' },
    ];
    const g = groupByTransaction(ops, me, registry);
    expect(g).toHaveLength(2);
    expect(g[0].operations[0]).toMatchObject({ kind: 'received', asset: 'tPLN' });
    expect(g[1].operations.map((o) => o.kind)).toEqual(['lp-deposit', 'trustline']);
  });
});
