import { TransactionBuilder, BASE_FEE, Memo } from '@stellar/stellar-sdk';
import { toHex } from '../hex.js';
import { NETWORK_PASSPHRASE, TX_TIMEOUT_SEC } from '../config.js';

/** Human-readable operation summary DERIVED FROM THE TRANSACTION ITSELF, so what the user
 *  confirms is what is signed. */
export function describeTx(tx, registry) {
  const sym = (a) => registry.symbolOf(a) ?? `${a.code ?? ''}:${(a.issuer ?? '').slice(0, 6)}…`;
  const label = (a) => (a.isNative() ? 'XLM' : sym(a));
  return tx.operations.map((op) => {
    switch (op.type) {
      case 'payment':
        return { type: op.type, text: `payment`, amount: op.amount, asset: label(op.asset), to: op.destination };
      case 'pathPaymentStrictReceive':
        return { type: op.type, to: op.destination, destAmount: op.destAmount, destAsset: label(op.destAsset),
          sendMax: op.sendMax, sendAsset: label(op.sendAsset), path: op.path.map(label) };
      case 'pathPaymentStrictSend':
        return { type: op.type, to: op.destination, sendAmount: op.sendAmount, sendAsset: label(op.sendAsset),
          destMin: op.destMin, destAsset: label(op.destAsset), path: op.path.map(label) };
      case 'changeTrust':
        return { type: op.type, line: op.line.assetA ? `pool ${label(op.line.assetA)}/${label(op.line.assetB)}` : label(op.line), limit: op.limit };
      case 'liquidityPoolDeposit':
        return { type: op.type, poolId: op.liquidityPoolId, maxA: op.maxAmountA, maxB: op.maxAmountB, minPrice: op.minPrice, maxPrice: op.maxPrice };
      case 'liquidityPoolWithdraw':
        return { type: op.type, poolId: op.liquidityPoolId, shares: op.amount, minA: op.minAmountA, minB: op.minAmountB };
      case 'createAccount':
        return { type: op.type, to: op.destination, amount: op.startingBalance };
      default:
        return { type: op.type };
    }
  });
}

/**
 * Common transaction cycle (spec §7.3): prepare -> confirm -> sign locally -> submit -> track.
 * One in-flight signing/submission per account (serialised queue) to avoid sequence collisions.
 */
export function createPipeline({ network, wallet, registry }) {
  let queue = Promise.resolve();
  const serial = (fn) => { const p = queue.then(fn, fn); queue = p.catch(() => {}); return p; };

  async function prepare(operations, { memo, expiresAt } = {}) {
    if (!network.isVerified()) await network.verifyNetwork();
    const pk = wallet.getPublicKey();
    if (!pk) throw new Error('locked');
    const [account, fees] = await Promise.all([network.getAccount(pk), network.getFeeStats()]);
    if (!account) throw new Error('inactive');
    // Fee: network-suggested p70 (>= base fee) per operation, shown to the user before signing.
    const per = Math.max(Number(BASE_FEE), Number(fees?.fee_charged?.p70 ?? BASE_FEE));
    const b = new TransactionBuilder(account, {
      fee: String(per), networkPassphrase: NETWORK_PASSPHRASE,
    });
    for (const op of operations) b.addOperation(op);
    if (memo) b.addMemo(Memo.text(memo));
    if (expiresAt) b.setTimebounds(0, Math.floor(expiresAt / 1000));
    else b.setTimeout(TX_TIMEOUT_SEC);
    const tx = b.build();
    return {
      tx, memo, xdr: tx.toXDR(), hash: toHex(tx.hash()),
      feeXlm: (Number(tx.fee) / 1e7).toFixed(7),
      operations: describeTx(tx, registry),
      expiresAt: Number(tx.timeBounds?.maxTime ?? 0) * 1000,
    };
  }

  /** `prepared` must be the object returned by prepare(); user confirmation precedes this call. */
  function confirmAndSend(prepared) {
    return serial(async () => {
      wallet.approve(prepared.xdr);
      const tx = wallet.signApprovedTx(prepared.tx);
      const hash = prepared.hash;
      try {
        const res = await network.submit(tx);
        return { state: 'confirmed', hash, ledger: res.ledger, result: res };
      } catch (e) {
        const codes = e?.response?.data?.extras?.result_codes;
        if (codes) return { state: 'failed', hash, codes, error: e };
        // timeout / network error: outcome unknown — check by hash, never rebuild automatically.
        return resolveUnknown(hash, e);
      }
    });
  }

  async function resolveUnknown(hash, error) {
    for (let i = 0; i < 6; i++) {
      await new Promise((r) => setTimeout(r, 2500));
      try {
        const t = await network.getTransaction(hash);
        if (t) return { state: t.successful ? 'confirmed' : 'failed', hash, ledger: t.ledger_attr ?? t.ledger };
      } catch { /* keep polling */ }
    }
    return { state: 'unknown', hash, error };
  }
  return { prepare, confirmAndSend, checkHash: resolveUnknown };
}
