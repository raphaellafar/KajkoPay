import { Operation } from '@stellar/stellar-sdk';
import { FRIENDBOT } from '../config.js';
import { toStroops } from '../amounts.js';
import { createTrustlineOps, PaymentError } from './payments.js';
import { getQuote } from '../exchange/exchange.js';

export async function activateDemo(network, address) {
  await network.verifyNetwork();
  if (await network.getAccount(address)) return;
  const response = await fetch(FRIENDBOT + '?addr=' + address);
  if (!response.ok && response.status !== 400) throw new Error('friendbot');
  for (let i = 0; i < 10; i++) {
    if (await network.getAccount(address)) return;
    await new Promise(resolve => setTimeout(resolve, 1000));
  }
  throw new Error('friendbot');
}

// One atomic setup. Both trustlines exist by the time the payments execute.
export async function demoOrder(network, registry, address, currency = 'tUSD') {
  const funding = registry.get(currency), pln = registry.get('tPLN');
  const quotes = await Promise.all([registry.get('XLM'), funding].map((source, i) =>
    getQuote({ network, source, destination: i ? pln : funding, amount: '10', mode: 'strictReceive' })));
  if (toStroops(quotes[0].sendMax) > toStroops('50') || toStroops(quotes[1].sendMax) > toStroops('5'))
    throw new PaymentError('demo-price');
  const payments = quotes.map(q => Operation.pathPaymentStrictReceive({
    destination: address, sendAsset: q.source, destAsset: q.destination,
    sendMax: q.sendMax, destAmount: q.destAmount, path: q.path,
  }));
  return { operations: [...createTrustlineOps([funding, pln]), ...payments], expiresAt: Math.min(...quotes.map(q => q.expiresAt)) };
}
