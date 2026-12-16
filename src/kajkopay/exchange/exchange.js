import { Operation, Asset } from '@stellar/stellar-sdk';
import { QUOTE_TTL_MS, DEFAULT_SLIPPAGE_BPS } from '../config.js';
import { mulBpsUp, mulBpsDown, toStroops, isValidAmount, ratio } from '../amounts.js';
import { PaymentError, validateDestination, checkSenderFunds } from '../payments/payments.js';

const pathAsset = (p) => (p.asset_type === 'native' ? Asset.native() : new Asset(p.asset_code, p.asset_issuer));

/**
 * Real Stellar path search (Horizon). Results come from SDEX and/or AMM; we never assume a
 * specific venue. No path => explicit error, never a simulated success (spec §8.2).
 */
export async function getQuote({ network, source, destination, amount, mode, slippageBps = DEFAULT_SLIPPAGE_BPS, now = Date.now() }) {
  if (!isValidAmount(amount) || toStroops(amount) <= 0n) throw new PaymentError('invalid-amount');
  if (source.equals(destination)) throw new PaymentError('same-asset');
  let records;
  if (mode === 'strictReceive') {
    records = await network.getPathsReceive([source], destination, amount);
    if (!records.length) throw new PaymentError('no-path');
    const best = records.reduce((a, b) => (toStroops(b.source_amount) < toStroops(a.source_amount) ? b : a));
    return {
      source, destination, mode, destAmount: amount, sendAmount: best.source_amount,
      sendMax: mulBpsUp(best.source_amount, slippageBps),
      path: best.path.map(pathAsset), rate: ratio(best.destination_amount, best.source_amount),
      expiresAt: now + QUOTE_TTL_MS, slippageBps,
    };
  }
  records = await network.getPathsSend(source, amount, [destination]);
  if (!records.length) throw new PaymentError('no-path');
  const best = records.reduce((a, b) => (toStroops(b.destination_amount) > toStroops(a.destination_amount) ? b : a));
  return {
    source, destination, mode, sendAmount: amount, destAmount: best.destination_amount,
    destMin: mulBpsDown(best.destination_amount, slippageBps),
    path: best.path.map(pathAsset), rate: ratio(best.destination_amount, best.source_amount),
    expiresAt: now + QUOTE_TTL_MS, slippageBps,
  };
}
export const isQuoteExpired = (q, now = Date.now()) => now >= q.expiresAt;

/** Atomic exchange + delivery in one operation. destination === own account => plain swap. */
export async function preparePathPayment({ network, balances, quote, from, destination = from, now }) {
  if (isQuoteExpired(quote, now)) throw new PaymentError('quote-expired');
  const outlay = quote.mode === 'strictReceive' ? quote.sendMax : quote.sendAmount;
  checkSenderFunds(balances, quote.source, outlay);
  await validateDestination(network, destination, quote.destination, quote.destAmount);
  const common = { sendAsset: quote.source, destAsset: quote.destination, destination, path: quote.path };
  return [quote.mode === 'strictReceive'
    ? Operation.pathPaymentStrictReceive({ ...common, sendMax: quote.sendMax, destAmount: quote.destAmount })
    : Operation.pathPaymentStrictSend({ ...common, sendAmount: quote.sendAmount, destMin: quote.destMin })];
}
