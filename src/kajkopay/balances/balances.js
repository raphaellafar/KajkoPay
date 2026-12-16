import { toStroops, fromStroops } from '../amounts.js';

/**
 * Minimum balance = (2 + subentries + sponsoring - sponsored) * baseReserve (spec §9).
 * Available XLM excludes reserve and selling liabilities.
 */
export function computeBalances(account, registry, baseReserve) {
  if (!account) return { active: false, native: null, assets: [], poolShares: [] };
  const rows = account.balances ?? account.balances;
  const nativeRow = rows.find((b) => b.asset_type === 'native');
  const total = toStroops(nativeRow.balance);
  const entries = 2n + BigInt(account.subentry_count) + BigInt(account.num_sponsoring ?? 0) - BigInt(account.num_sponsored ?? 0);
  const reserve = entries * baseReserve;
  const liabilities = toStroops(nativeRow.selling_liabilities ?? '0');
  const avail = total - reserve - liabilities;
  const native = {
    total: fromStroops(total), reserve: fromStroops(reserve),
    available: fromStroops(avail < 0n ? 0n : avail), shortfall: avail < 0n,
  };
  const assets = [];
  for (const { symbol, asset } of registry.list()) {
    if (asset.isNative()) continue;
    const row = rows.find((b) => b.asset_code === asset.getCode() && b.asset_issuer === asset.getIssuer());
    assets.push({
      symbol, asset, hasTrustline: !!row,
      balance: row?.balance ?? '0.0000000',
      limit: row?.limit ?? null,
      authorized: row ? row.is_authorized !== false : false,
      available: row ? fromStroops(toStroops(row.balance) - toStroops(row.selling_liabilities ?? '0')) : '0.0000000',
    });
  }
  const poolShares = rows.filter((b) => b.asset_type === 'liquidity_pool_shares')
    .map((b) => ({ poolId: b.liquidity_pool_id, balance: b.balance }));
  return { active: true, native, assets, poolShares };
}

/** XLM required (base reserves) for N additional ledger entries; pool-share trustline costs 2. */
export const reserveForEntries = (n, baseReserve) => fromStroops(BigInt(n) * baseReserve);
export function hasFreeXlmFor(bal, entries, baseReserve, fee = 100_000n) {
  const need = BigInt(entries) * baseReserve + fee;
  return toStroops(bal.native.available) >= need;
}
