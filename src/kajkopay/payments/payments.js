import { Operation, StrKey, Asset } from '@stellar/stellar-sdk';
import { isValidAmount, toStroops } from '../amounts.js';

export class PaymentError extends Error {
  constructor(code, extra = {}) { super(code); this.code = code; Object.assign(this, extra); }
}

export function validateAddress(addr) {
  if (!StrKey.isValidEd25519PublicKey(addr ?? '')) {
    if (StrKey.isValidMed25519PublicKey?.(addr ?? '')) throw new PaymentError('muxed-unsupported');
    throw new PaymentError('invalid-address');
  }
  return addr;
}

/** Checks destination exists and (for credit assets) holds a matching authorized trustline. */
export async function validateDestination(network, dest, asset, amount) {
  validateAddress(dest);
  const acc = await network.getAccount(dest);
  if (!acc) throw new PaymentError('destination-inactive');
  if (asset.isNative()) return acc;
  const tl = acc.balances.find((b) => b.asset_code === asset.getCode() && b.asset_issuer === asset.getIssuer());
  if (!tl) throw new PaymentError('destination-no-trustline');
  if (tl.is_authorized === false) throw new PaymentError('destination-not-authorized');
  if (amount) {
    const room = toStroops(tl.limit) - toStroops(tl.balance) - toStroops(tl.buying_liabilities ?? '0');
    if (room < toStroops(amount)) throw new PaymentError('destination-limit');
  }
  return acc;
}

export function checkSenderFunds(bal, asset, amount, feeStroops = 100_000n) {
  if (!isValidAmount(amount) || toStroops(amount) <= 0n) throw new PaymentError('invalid-amount');
  if (asset.isNative()) {
    if (toStroops(bal.native.available) < toStroops(amount) + feeStroops) throw new PaymentError('insufficient-xlm', { reserve: bal.native.reserve });
  } else {
    const row = bal.assets.find((a) => a.asset.equals(asset));
    if (!row?.hasTrustline) throw new PaymentError('sender-no-trustline');
    if (toStroops(row.available) < toStroops(amount)) throw new PaymentError('insufficient-funds');
    if (toStroops(bal.native.available) < feeStroops) throw new PaymentError('insufficient-xlm', { reserve: bal.native.reserve });
  }
}

/** Same-currency transfer (spec §8.1). Never auto-creates the destination account. */
export async function preparePayment({ network, balances, from, destination, asset, amount }) {
  validateAddress(destination);
  if (destination === from) throw new PaymentError('self-payment');
  checkSenderFunds(balances, asset, amount);
  await validateDestination(network, destination, asset, amount);
  return [Operation.payment({ destination, asset, amount })];
}

export const createTrustlineOps = (assets) => assets.map((asset) => Operation.changeTrust({ asset }));
