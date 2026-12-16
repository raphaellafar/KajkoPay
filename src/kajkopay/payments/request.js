import { NETWORK_PASSPHRASE } from '../config.js';
import { isValidAmount, toStroops, trim } from '../amounts.js';
import { toHex } from '../hex.js';
import { PaymentError, validateAddress } from './payments.js';

const prefix = 'web+stellar:pay?';
const allowed = new Set(['destination', 'amount', 'asset_code', 'asset_issuer', 'network_passphrase', 'memo', 'memo_type']);
const invalid = () => { throw new PaymentError('bad-request'); };

export function makeRequest(to, asset, amount) {
  validateAddress(to);
  if (!isValidAmount(amount) || !toStroops(amount)) throw new PaymentError('invalid-amount');
  const memo = 'KP-' + toHex(crypto.getRandomValues(new Uint8Array(10)));
  const params = new URLSearchParams({ destination: to, amount: trim(amount), network_passphrase: NETWORK_PASSPHRASE, memo, memo_type: 'MEMO_TEXT' });
  if (!asset.isNative()) {
    params.set('asset_code', asset.getCode());
    params.set('asset_issuer', asset.getIssuer());
  }
  return { to, amount: trim(amount), asset, memo, uri: prefix + params.toString().replaceAll('+', '%20') };
}

// Only unsigned, fixed-amount Testnet pay requests. Never follow callbacks or sign arbitrary XDR.
export function parseRequest(uri, registry) {
  if (!uri.startsWith(prefix) || uri.length > 1024 || uri.includes('#')) invalid();
  const p = new URLSearchParams(uri.slice(prefix.length));
  for (const key of p.keys()) if (!allowed.has(key) || p.getAll(key).length !== 1) invalid();
  const amount = p.get('amount'), memo = p.get('memo');
  if (p.get('network_passphrase') !== NETWORK_PASSPHRASE || !isValidAmount(amount) || !toStroops(amount)) invalid();
  if (memo !== null ? (!/^(?:KP|AP)-[0-9a-f]{20}$/.test(memo) || p.get('memo_type') !== 'MEMO_TEXT') : p.has('memo_type')) invalid();
  const dst = p.get('asset_code') ?? 'XLM';
  const asset = registry.get(dst);
  if (!asset || (asset.isNative() ? p.has('asset_issuer') : p.get('asset_issuer') !== asset.getIssuer())) invalid();
  return { to: validateAddress(p.get('destination')), amount, dst, memo };
}

export async function findReceipt(network, request) {
  const ops = await network.listOperations(request.to);
  for (const op of ops) {
    if (!['payment', 'path_payment_strict_receive', 'path_payment_strict_send'].includes(op.type)
      || op.transaction_successful === false || op.to !== request.to || op.from === request.to
      || toStroops(op.amount) !== toStroops(request.amount)) continue;
    const asset = request.asset;
    if (asset.isNative() ? op.asset_type !== 'native' :
      op.asset_code !== asset.getCode() || op.asset_issuer !== asset.getIssuer()) continue;
    const tx = await network.getTransaction(op.transaction_hash);
    if (tx?.successful && tx.memo_type === 'text' && tx.memo === request.memo) return op.transaction_hash;
  }
  return null;
}
