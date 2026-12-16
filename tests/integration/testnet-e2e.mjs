// Live Testnet scenario using the real KajkoPay modules (spec §13/§14). Not part of `npm test`.
//   npm run test:integration
import assert from 'node:assert/strict';
import { Asset, Keypair, Operation, TransactionBuilder, Networks, BASE_FEE, Horizon } from '@stellar/stellar-sdk';
import { AssetRegistry } from '../../src/kajkopay/assets/registry.js';
import { createNetwork } from '../../src/kajkopay/network/adapter.js';
import { createPipeline } from '../../src/kajkopay/tx/pipeline.js';
import { computeBalances } from '../../src/kajkopay/balances/balances.js';
import { preparePayment, createTrustlineOps } from '../../src/kajkopay/payments/payments.js';
import { getQuote, preparePathPayment } from '../../src/kajkopay/exchange/exchange.js';
import { getPoolState, prepareDeposit, prepareWithdraw } from '../../src/kajkopay/liquidity/liquidity.js';
import { loadHistory } from '../../src/kajkopay/history/history.js';

const net = createNetwork();
const server = net.server;
const hashes = [];
const friend = async (pk) => { const r = await fetch(`https://friendbot.stellar.org?addr=${pk}`); assert.ok(r.ok, 'friendbot'); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// minimal wallet with the same surface as createWallet()
const mkWallet = (kp) => { const ok = new Set(); return {
  getPublicKey: () => kp.publicKey(), approve: (x) => ok.add(x),
  signApprovedTx: (tx) => { assert.ok(ok.has(tx.toXDR())); tx.sign(kp); return tx; } }; };

const issuerP = Keypair.random(), issuerU = Keypair.random(), dist = Keypair.random();
const A = Keypair.random(), B = Keypair.random();
await net.verifyNetwork();
console.log('funding accounts via Friendbot…');
for (const k of [issuerP, issuerU, dist, A, B]) await friend(k.publicKey());
await sleep(2000);

const registry = new AssetRegistry({ assets: [{ type: 'native' },
  { type: 'credit', code: 'tPLN', issuer: issuerP.publicKey() }, { type: 'credit', code: 'tUSD', issuer: issuerU.publicKey() }],
  pools: [{ assets: ['tPLN', 'tUSD'], feeBps: 30 }] });
const PLN = registry.get('tPLN'), USD = registry.get('tUSD');
const ctx = (kp) => ({ kp, pipe: createPipeline({ network: net, wallet: mkWallet(kp), registry }) });
const run = async (c, ops, label) => {
  const p = await c.pipe.prepare(ops); const r = await c.pipe.confirmAndSend(p);
  assert.equal(r.state, 'confirmed', `${label}: ${JSON.stringify(r.codes)}`);
  hashes.push([label, r.hash]); console.log(`  ✔ ${label} ${r.hash}`); return r;
};
const bal = async (kp) => computeBalances(await net.getAccount(kp.publicKey()), registry, await net.getReserve());
const [cD, cA, cB] = [ctx(dist), ctx(A), ctx(B)];

// operator-style setup (what scripts/testnet/bootstrap.mjs does)
await run(cD, createTrustlineOps([PLN, USD]), 'distributor trustlines');
for (const [iss, asset] of [[issuerP, PLN], [issuerU, USD]]) {
  const acc = await net.getAccount(iss.publicKey());
  const tx = new TransactionBuilder(acc, { fee: BASE_FEE, networkPassphrase: Networks.TESTNET })
    .addOperation(Operation.payment({ destination: dist.publicKey(), asset, amount: '100000' })).setTimeout(60).build();
  tx.sign(iss); await server.submitTransaction(tx);
}
await run(cA, createTrustlineOps([PLN, USD]), 'A trustlines');
await run(cB, createTrustlineOps([PLN, USD]), 'B trustlines');
for (const k of [A, B]) {
  await run(cD, [Operation.payment({ destination: k.publicKey(), asset: PLN, amount: '20000' }), Operation.payment({ destination: k.publicKey(), asset: USD, amount: '5000' })], `fund ${k.publicKey().slice(0, 5)}`);
}

// 1. A initialises the pool (4:1)
let bA = await bal(A); let st = await getPoolState(net, PLN, USD, bA);
assert.equal(st.empty, true);
let dep = prepareDeposit({ state: st, balances: bA, maxA: st.assetA.equals(PLN) ? '8000' : '2000', maxB: st.assetA.equals(PLN) ? '2000' : '8000' });
await run(cA, dep.operations, 'A initialises pool');
// 2. B adds liquidity to the same public pool
let bB = await bal(B); st = await getPoolState(net, PLN, USD, bB);
assert.equal(st.empty, false);
dep = prepareDeposit({ state: st, balances: bB, maxA: st.assetA.equals(PLN) ? '4000' : '1000', maxB: st.assetA.equals(PLN) ? '1000' : '4000' });
await run(cB, dep.operations, 'B adds liquidity');
bB = await bal(B); st = await getPoolState(net, PLN, USD, bB);
console.log('  pool', st.reserveA, st.reserveB, 'B share', st.sharePct, '%');
assert.ok(Number(st.myShares) > 0);

// 3. same-currency transfer
bA = await bal(A);
await run(cA, await preparePayment({ network: net, balances: bA, from: A.publicKey(), destination: B.publicKey(), asset: PLN, amount: '100' }), 'A→B 100 tPLN');
// 4. swap on own account (strict receive) and FX payment to B (strict send)
bA = await bal(A);
let q = await getQuote({ network: net, source: PLN, destination: USD, amount: '10', mode: 'strictReceive' });
console.log('  quote strictReceive:', q.sendAmount, 'tPLN →', q.destAmount, 'tUSD max', q.sendMax);
const usdBefore = Number(bA.assets.find((x) => x.symbol === 'tUSD').balance);
await run(cA, await preparePathPayment({ network: net, balances: bA, quote: q, from: A.publicKey() }), 'A swap tPLN→tUSD');
bA = await bal(A);
assert.ok(Number(bA.assets.find((x) => x.symbol === 'tUSD').balance) - usdBefore >= 9.999999, 'received exact destination amount');
q = await getQuote({ network: net, source: PLN, destination: USD, amount: '40', mode: 'strictSend' });
console.log('  quote strictSend  :', q.sendAmount, 'tPLN →', q.destAmount, 'tUSD min', q.destMin);
const bBefore = await bal(B);
await run(cA, await preparePathPayment({ network: net, balances: bA, quote: q, from: A.publicKey(), destination: B.publicKey() }), 'A pays B 40 tPLN→tUSD');
const bAfter = await bal(B);
assert.ok(Number(bAfter.assets.find((x) => x.symbol === 'tUSD').balance) >= Number(bBefore.assets.find((x) => x.symbol === 'tUSD').balance) + Number(q.destMin) - 1e-7);

// 5. B withdraws half
bB = await bal(B); st = await getPoolState(net, PLN, USD, bB);
const half = (Number(st.myShares) / 2).toFixed(7);
const w = prepareWithdraw({ state: st, shares: half });
await run(cB, w.operations, 'B withdraws 50%');
const stAfter = await getPoolState(net, PLN, USD, await bal(B));
assert.ok(Number(stAfter.myShares) < Number(st.myShares));
// 6. history
await sleep(1500);
const hist = await loadHistory(net, B.publicKey(), registry);
console.log('  history kinds (B):', hist.flatMap((t) => t.operations.map((o) => o.kind)).join(', '));
assert.ok(hist.some((t) => t.operations.some((o) => o.kind === 'lp-withdraw')));
console.log('\nALL OK. Transactions:'); for (const [l, h] of hashes) console.log(` ${l.padEnd(28)} https://stellar.expert/explorer/testnet/tx/${h}`);
