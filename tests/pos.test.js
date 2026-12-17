import { expect, it } from 'vitest';
import { menu, salesTotal } from '../src/kajkopay/payments/pos.js';
import { makeRequest, parseRequest } from '../src/kajkopay/payments/request.js';
import { AssetRegistry } from '../src/kajkopay/assets/registry.js';
import config from '../public/config.json';
import { Keypair } from '@stellar/stellar-sdk';

it('sums the current sales without floating-point rounding', () => {
  expect(salesTotal([])).toBe('0');
  expect(salesTotal(['10','0.1','0.2','0.0000001'].map(amount => ({ amount })))).toBe('10.3000001');
});

it('preserves order identity and exact price across the checkout fragment', () => {
  const registry = new AssetRegistry(config);
  const to = Keypair.random().publicKey();
  const ids = new Set();
  for (const { price } of [...menu, ...menu]) {
    const order = makeRequest(to, registry.get('tPLN'), price);
    const uri = new URLSearchParams('checkout=' + encodeURIComponent(order.uri)).get('checkout');
    expect(parseRequest(uri, registry)).toEqual({ to, amount: price, dst: 'tPLN', memo: order.memo });
    ids.add(order.memo);
  }
  expect(ids.size).toBe(menu.length * 2);
});
