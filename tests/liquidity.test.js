import { describe, it, expect } from 'vitest';
import { Asset, Keypair, LiquidityPoolAsset, getLiquidityPoolId, Operation } from '@stellar/stellar-sdk';
import { poolIdFor, orderAssets, normalizePool, estimateDeposit, estimateWithdraw, prepareDeposit, prepareWithdraw, prepareCloseShareTrustline } from '../src/kajkopay/liquidity/liquidity.js';
import { canonical } from '../src/kajkopay/assets/registry.js';

const dec = (o) => Operation.fromXDRObject(o);
const issuerA = Keypair.random().publicKey();
const issuerB = Keypair.random().publicKey();
const PLN = new Asset('tPLN', issuerA);
const USD = new Asset('tUSD', issuerB);
const horizonPool = (a, b, ra, rb, total) => ({ reserves: [{ asset: canonical(a), amount: ra }, { asset: canonical(b), amount: rb }], total_shares: total });
const balances = (poolShares = []) => ({
  poolShares, native: { available: '100.0000000' },
  assets: [PLN, USD].map((asset) => ({ asset, hasTrustline: true, available: '100000.0000000', balance: '100000.0000000' })),
});

describe('pool', () => {
  it('pool id is order independent and matches SDK', () => {
    expect(poolIdFor(PLN, USD)).toBe(poolIdFor(USD, PLN));
    const [a, b] = orderAssets(PLN, USD);
    expect(poolIdFor(PLN, USD)).toBe(getLiquidityPoolId('constant_product', { assetA: a, assetB: b, fee: 30 })
      .reduce((s, b) => s + b.toString(16).padStart(2, '0'), ''));
  });
  it('empty pool: first deposit sets ratio', () => {
    const [a, b] = orderAssets(PLN, USD);
    const st = normalizePool(PLN, USD, null);
    expect(st.empty).toBe(true); expect(st.sharePct).toBe('0');
    const est = estimateDeposit(st, '40000', '10000');
    expect(est.initial).toBe(true);
    const { operations } = prepareDeposit({ state: st, balances: balances(), maxA: '40000', maxB: '10000' });
    expect(operations.map((o) => dec(o).type)).toEqual(['changeTrust', 'liquidityPoolDeposit']);
    expect(dec(operations[0]).line).toBeInstanceOf(LiquidityPoolAsset);
    expect(a).toBeTruthy(); expect(b).toBeTruthy();
  });
  it('existing pool: uses the binding side and computes shares', () => {
    const [a, b] = orderAssets(PLN, USD);
    const st = normalizePool(PLN, USD, horizonPool(a, b, '1000.0000000', '500.0000000', '707.1067811'), '0.0000000');
    const est = estimateDeposit(st, '100', '1000');
    expect(est.amountA).toBe('100.0000000'); expect(est.amountB).toBe('50.0000000');
    const est2 = estimateDeposit(st, '1000', '10');
    expect(est2.amountB).toBe('10.0000000'); expect(est2.amountA).toBe('20.0000000');
  });
  it('skips share trustline when it exists; withdraw estimates proportional payout', () => {
    const [a, b] = orderAssets(PLN, USD);
    const id = poolIdFor(PLN, USD);
    const st = normalizePool(PLN, USD, horizonPool(a, b, '1000.0000000', '500.0000000', '100.0000000'), '10.0000000');
    expect(st.sharePct).toBe('10.00');
    const dep = prepareDeposit({ state: st, balances: balances([{ poolId: id, balance: '10.0000000' }]), maxA: '10', maxB: '5' });
    expect(dep.operations.map((o) => dec(o).type)).toEqual(['liquidityPoolDeposit']);
    const w = prepareWithdraw({ state: st, shares: '5.0000000' });
    expect(w.estimate).toEqual({ amountA: '50.0000000', amountB: '25.0000000' });
    expect(dec(w.operations[0]).minAmountA).toBe('49.5000000');
    expect(() => estimateWithdraw(st, '11')).toThrow('insufficient-shares');
  });
  it('close-trustline only when shares are zero', () => {
    const st = normalizePool(PLN, USD, null);
    const id = st.id;
    expect(() => prepareCloseShareTrustline(st, balances([{ poolId: id, balance: '1.0000000' }]))).toThrow('shares-not-empty');
    expect(dec(prepareCloseShareTrustline(st, balances([{ poolId: id, balance: '0.0000000' }]))[0]).limit).toBe('0.0000000');
  });
});
