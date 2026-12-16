import { Asset, LiquidityPoolAsset, getLiquidityPoolId, Operation } from '@stellar/stellar-sdk';
import { POOL_FEE_BPS, DEFAULT_SLIPPAGE_BPS } from '../config.js';
import { toStroops, fromStroops, mulBpsDown, mulBpsUp, ratio, isValidAmount } from '../amounts.js';
import { PaymentError } from '../payments/payments.js';
import { toHex } from '../hex.js';
import { canonical } from '../assets/registry.js';

/** Order assets per protocol (SDK/CAP-0038), never by display symbol. */
export function orderAssets(x, y) {
  return Asset.compare(x, y) <= 0 ? [x, y] : [y, x];
}
export function poolAssetFor(x, y, feeBps = POOL_FEE_BPS) {
  const [a, b] = orderAssets(x, y);
  return new LiquidityPoolAsset(a, b, feeBps);
}
export function poolIdFor(x, y, feeBps = POOL_FEE_BPS) {
  const [a, b] = orderAssets(x, y);
  return toHex(getLiquidityPoolId('constant_product', { assetA: a, assetB: b, fee: feeBps }));
}

/** Pool state + user's share. `pool` is Horizon's response or null when it does not exist. */
export function normalizePool(x, y, pool, myShares = '0') {
  const [a, b] = orderAssets(x, y);
  const id = poolIdFor(x, y);
  const rA = pool?.reserves?.find((r) => r.asset === canonical(a))?.amount ?? '0.0000000';
  const rB = pool?.reserves?.find((r) => r.asset === canonical(b))?.amount ?? '0.0000000';
  const total = pool?.total_shares ?? '0.0000000';
  const mine = toStroops(myShares); const tot = toStroops(total);
  return {
    id, exists: !!pool, assetA: a, assetB: b, reserveA: rA, reserveB: rB, totalShares: total,
    myShares, empty: tot === 0n,
    price: ratio(rB, rA), // B per A
    sharePct: tot === 0n ? '0' : (Number((mine * 10000n) / tot) / 100).toFixed(2),
    myA: tot === 0n ? '0.0000000' : fromStroops((mine * toStroops(rA)) / tot),
    myB: tot === 0n ? '0.0000000' : fromStroops((mine * toStroops(rB)) / tot),
  };
}

export async function getPoolState(network, x, y, balances) {
  const id = poolIdFor(x, y);
  const pool = await network.getPool(id);
  const mine = balances?.poolShares?.find((s) => s.poolId === id)?.balance ?? '0.0000000';
  return normalizePool(x, y, pool, mine);
}

/** Estimated usage of the deposit maxima. Only an estimate: the protocol decides amounts. */
export function estimateDeposit(state, maxA, maxB) {
  if (!isValidAmount(maxA) || !isValidAmount(maxB) || toStroops(maxA) <= 0n || toStroops(maxB) <= 0n) {
    throw new PaymentError('invalid-amount');
  }
  const mA = toStroops(maxA), mB = toStroops(maxB);
  if (state.empty) {
    return { initial: true, amountA: maxA, amountB: maxB, price: ratio(maxA, maxB), shares: null };
  }
  const rA = toStroops(state.reserveA), rB = toStroops(state.reserveB), T = toStroops(state.totalShares);
  const byA = (mA * rB) / rA; // B needed if we use all of A
  const [uA, uB] = byA <= mB ? [mA, byA] : [(mB * rA) / rB, mB];
  return { initial: false, amountA: fromStroops(uA), amountB: fromStroops(uB), shares: fromStroops((uA * T) / rA), price: ratio(state.reserveA, state.reserveB) };
}

export function estimateWithdraw(state, shares) {
  if (!isValidAmount(shares) || toStroops(shares) <= 0n) throw new PaymentError('invalid-amount');
  const s = toStroops(shares), T = toStroops(state.totalShares);
  if (T === 0n || s > toStroops(state.myShares)) throw new PaymentError('insufficient-shares');
  return { amountA: fromStroops((s * toStroops(state.reserveA)) / T), amountB: fromStroops((s * toStroops(state.reserveB)) / T) };
}

/** deposit = (optional) pool-share trustline + liquidityPoolDeposit with price bounds. */
export function prepareDeposit({ state, balances, maxA, maxB, slippageBps = DEFAULT_SLIPPAGE_BPS }) {
  const est = estimateDeposit(state, maxA, maxB);
  for (const asset of [state.assetA, state.assetB]) {
    const row = balances.assets.find((a) => a.asset.equals(asset));
    if (!row?.hasTrustline) throw new PaymentError('sender-no-trustline');
  }
  const ra = balances.assets.find((a) => a.asset.equals(state.assetA));
  const rb = balances.assets.find((a) => a.asset.equals(state.assetB));
  if (toStroops(ra.available) < toStroops(maxA) || toStroops(rb.available) < toStroops(maxB)) throw new PaymentError('insufficient-funds');
  const ops = [];
  if (!balances.poolShares.some((s) => s.poolId === state.id)) {
    ops.push(Operation.changeTrust({ asset: new LiquidityPoolAsset(state.assetA, state.assetB, POOL_FEE_BPS) }));
  }
  const cur = state.empty ? maxA : state.reserveA;
  const den = state.empty ? maxB : state.reserveB;
  ops.push(Operation.liquidityPoolDeposit({
    liquidityPoolId: state.id, maxAmountA: maxA, maxAmountB: maxB,
    minPrice: ratio(mulBpsDown(cur, state.empty ? 10 : slippageBps), den),
    maxPrice: ratio(mulBpsUp(cur, state.empty ? 10 : slippageBps), den),
  }));
  return { operations: ops, estimate: est };
}

export function prepareWithdraw({ state, shares, slippageBps = DEFAULT_SLIPPAGE_BPS }) {
  const est = estimateWithdraw(state, shares);
  return {
    estimate: est,
    operations: [Operation.liquidityPoolWithdraw({
      liquidityPoolId: state.id, amount: shares,
      minAmountA: mulBpsDown(est.amountA, slippageBps), minAmountB: mulBpsDown(est.amountB, slippageBps),
    })],
  };
}

/** Separate, explicitly confirmed step: recover the 2-reserve pool-share trustline once empty. */
export function prepareCloseShareTrustline(state, balances) {
  const mine = balances.poolShares.find((s) => s.poolId === state.id);
  if (!mine) throw new PaymentError('no-share-trustline');
  if (toStroops(mine.balance) !== 0n) throw new PaymentError('shares-not-empty');
  return [Operation.changeTrust({ asset: new LiquidityPoolAsset(state.assetA, state.assetB, POOL_FEE_BPS), limit: '0' })];
}
