/** Normalises Horizon operations, grouped by transaction hash (spec §6 HistoryService). */
export function normalizeOperation(op, me, registry) {
  const sym = (type, code, issuer) => registry.symbolOfParts(type, code, issuer) ?? `${code}*`;
  const symb = (o, prefix = '') => sym(o[`${prefix}asset_type`], o[`${prefix}asset_code`], o[`${prefix}asset_issuer`]);
  const base = { id: op.id, hash: op.transaction_hash, time: op.created_at, type: op.type };
  switch (op.type) {
    case 'payment':
      return { ...base, kind: op.to === me ? 'received' : 'sent', amount: op.amount, asset: symb(op), counterparty: op.to === me ? op.from : op.to };
    case 'create_account':
      return { ...base, kind: op.account === me ? 'activated' : 'created', amount: op.starting_balance, asset: 'XLM', counterparty: op.funder === me ? op.account : op.funder };
    case 'path_payment_strict_receive':
    case 'path_payment_strict_send':
      return { ...base, kind: op.from === me && op.to === me ? 'swap' : op.to === me ? 'received' : 'sent',
        amount: op.amount, asset: symb(op), sourceAmount: op.source_amount, sourceAsset: symb(op, 'source_'),
        counterparty: op.to === me ? op.from : op.to };
    case 'liquidity_pool_deposit':
      return { ...base, kind: 'lp-deposit', reserves: op.reserves_deposited, shares: op.shares_received, poolId: op.liquidity_pool_id };
    case 'liquidity_pool_withdraw':
      return { ...base, kind: 'lp-withdraw', reserves: op.reserves_received, shares: op.shares, poolId: op.liquidity_pool_id };
    case 'change_trust':
      return { ...base, kind: 'trustline', asset: op.asset_code ?? 'pool', limit: op.limit };
    default:
      return { ...base, kind: 'other' };
  }
}
export function groupByTransaction(ops, me, registry) {
  const map = new Map();
  for (const op of ops) {
    const n = normalizeOperation(op, me, registry);
    if (!map.has(n.hash)) map.set(n.hash, { hash: n.hash, time: n.time, operations: [] });
    map.get(n.hash).operations.push(n);
  }
  return [...map.values()];
}
export async function loadHistory(network, me, registry) {
  return groupByTransaction(await network.listOperations(me), me, registry);
}
