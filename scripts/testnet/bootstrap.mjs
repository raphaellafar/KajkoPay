#!/usr/bin/env node
// KajkoPay Testnet operator CLI (spec §6.3). Local only, no service. Deposits and minting are additive.
//
//   node scripts/testnet/bootstrap.mjs init                       create/fund issuers + distributor, write public/config.json
//   node scripts/testnet/bootstrap.mjs mint --pln 100000 --usd 25000   explicit issuance to the distributor
//   node scripts/testnet/bootstrap.mjs fund <G...> --pln 1000 --usd 250   send test assets to a tester
//   node scripts/testnet/bootstrap.mjs pool --pln 40000 --usd 10000       (re)create the tPLN/tUSD pool from the distributor
//   node scripts/testnet/bootstrap.mjs status
//
// Secrets are kept only in the local operator file (git-ignored, mode 600) and never printed.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  Asset, Horizon, Keypair, Networks, Operation, TransactionBuilder, BASE_FEE,
  LiquidityPoolAsset, getLiquidityPoolId, StrKey,
} from '@stellar/stellar-sdk';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
// Reuse existing issuers when upgrading a local installation.
const legacyState = path.join(root, '.amberpay-operator.json');
const defaultState = path.join(root, '.kajkopay-operator.json');
const STATE = process.env.KAJKOPAY_OPERATOR_STATE ?? process.env.AMBERPAY_OPERATOR_STATE ??
  (fs.existsSync(defaultState) || !fs.existsSync(legacyState) ? defaultState : legacyState);
const CONFIG = process.env.KAJKOPAY_CONFIG ?? process.env.AMBERPAY_CONFIG ?? path.join(root, 'public/config.json');
const HORIZON = process.env.KAJKOPAY_HORIZON ?? process.env.AMBERPAY_HORIZON ?? 'https://horizon-testnet.stellar.org';
const FRIENDBOT = process.env.KAJKOPAY_FRIENDBOT ?? process.env.AMBERPAY_FRIENDBOT ?? 'https://friendbot.stellar.org';
const server = new Horizon.Server(HORIZON);

const log = (...a) => console.log(...a);
const die = (m) => { console.error(`error: ${m}`); process.exit(1); };
const flag = (name) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : undefined; };
const amountOk = (s) => /^\d+(\.\d{1,7})?$/.test(s ?? '') && Number(s) > 0;

function loadState() {
  if (fs.existsSync(STATE)) return JSON.parse(fs.readFileSync(STATE, 'utf8'));
  const s = { issuerPLN: Keypair.random().secret(), issuerUSD: Keypair.random().secret(), distributor: Keypair.random().secret() };
  fs.writeFileSync(STATE, JSON.stringify(s, null, 2), { mode: 0o600 });
  return s;
}
const kp = (secret) => Keypair.fromSecret(secret);

async function exists(pk) {
  try { await server.loadAccount(pk); return true; } catch (e) { if (e?.response?.status === 404) return false; throw e; }
}
async function friendbot(pk) {
  if (await exists(pk)) return false;
  const r = await fetch(`${FRIENDBOT}?addr=${encodeURIComponent(pk)}`);
  if (!r.ok) die(`Friendbot failed for ${pk}: HTTP ${r.status}`);
  return true;
}
async function send(signer, ops) {
  const acc = await server.loadAccount(signer.publicKey());
  const fees = await server.feeStats();
  const fee = Math.max(Number(BASE_FEE), Math.min(1000000, Number(fees.fee_charged.p95)));
  const b = new TransactionBuilder(acc, { fee: String(fee), networkPassphrase: Networks.TESTNET });
  ops.forEach((o) => b.addOperation(o));
  const tx = b.setTimeout(60).build();
  tx.sign(signer);
  log(`  submitting ${Buffer.from(tx.hash()).toString('hex')}`);
  const res = await server.submitTransaction(tx);
  log(`  confirmed in ledger ${res.ledger}`);
  return res;
}
const hasTrust = (acc, a) => acc.balances.some((b) => b.asset_code === a.getCode() && b.asset_issuer === a.getIssuer());
const bal = (acc, a) => acc.balances.find((b) => b.asset_code === a.getCode() && b.asset_issuer === a.getIssuer())?.balance ?? '0';

function assets(st) {
  return { PLN: new Asset('tPLN', kp(st.issuerPLN).publicKey()), USD: new Asset('tUSD', kp(st.issuerUSD).publicKey()) };
}

async function init() {
  const st = loadState();
  const { PLN, USD } = assets(st);
  const dist = kp(st.distributor);
  for (const [n, k] of [['issuer tPLN', kp(st.issuerPLN)], ['issuer tUSD', kp(st.issuerUSD)], ['distributor', dist]]) {
    log(`${n}: ${k.publicKey()} ${(await friendbot(k.publicKey())) ? '(funded)' : '(exists)'}`);
  }
  const acc = await server.loadAccount(dist.publicKey());
  const ops = [PLN, USD].filter((a) => !hasTrust(acc, a)).map((asset) => Operation.changeTrust({ asset }));
  if (ops.length) { log('distributor trustlines'); await send(dist, ops); } else log('distributor trustlines: ok');
  // Issuer flags are intentionally left at 0: no AUTH_REQUIRED, no clawback, no freezing (open market).
  const cfg = JSON.parse(fs.readFileSync(CONFIG, 'utf8'));
  cfg.assets = [
    { type: 'native', symbol: 'XLM' },
    { type: 'credit', code: 'tPLN', issuer: PLN.getIssuer() },
    { type: 'credit', code: 'tUSD', issuer: USD.getIssuer() },
    { type: 'credit', code: 'tEUR', issuer: USD.getIssuer() },
  ];
  fs.writeFileSync(CONFIG, `${JSON.stringify(cfg, null, 2)}\n`);
  log(`wrote ${path.relative(root, CONFIG)} (public addresses only)`);
}

async function mint() {
  const pln = flag('pln'), usd = flag('usd');
  if (!amountOk(pln) && !amountOk(usd)) die('mint requires an explicit --pln and/or --usd amount');
  const st = loadState(); const { PLN, USD } = assets(st); const dist = kp(st.distributor);
  if (amountOk(pln)) { log(`mint ${pln} tPLN`); await send(kp(st.issuerPLN), [Operation.payment({ destination: dist.publicKey(), asset: PLN, amount: pln })]); }
  if (amountOk(usd)) { log(`mint ${usd} tUSD`); await send(kp(st.issuerUSD), [Operation.payment({ destination: dist.publicKey(), asset: USD, amount: usd })]); }
}

async function fund() {
  const to = process.argv[3];
  if (!StrKey.isValidEd25519PublicKey(to ?? '')) die('usage: fund <G-address> [--pln N] [--usd N]');
  const st = loadState(); const { PLN, USD } = assets(st); const dist = kp(st.distributor);
  if (await friendbot(to)) log('activated recipient via Friendbot');
  const acc = await server.loadAccount(to);
  const ops = [];
  for (const [a, v] of [[PLN, flag('pln')], [USD, flag('usd')]]) {
    if (!amountOk(v)) continue;
    if (!hasTrust(acc, a)) { log(`skip ${a.getCode()}: recipient has no trustline (create it in KajkoPay first)`); continue; }
    ops.push(Operation.payment({ destination: to, asset: a, amount: v }));
  }
  if (!ops.length) die('nothing to send');
  await send(dist, ops);
}

async function pool(native = false) {
  const pln = flag('pln') ?? '40000', usd = flag('usd') ?? '10000';
  if (!amountOk(pln) || !amountOk(usd)) die('invalid amounts');
  const st = loadState(); const { PLN, USD } = assets(st); const dist = kp(st.distributor);
  const xlm = flag('xlm');
  if (native && (!amountOk(xlm) || !amountOk(flag('usd')))) die('demo-pool requires --xlm N --usd N');
  const [A, B] = native ? [Asset.native(), USD] : Asset.compare(PLN, USD) <= 0 ? [PLN, USD] : [USD, PLN];
  const lp = new LiquidityPoolAsset(A, B, 30);
  const id = Array.from(getLiquidityPoolId('constant_product', { assetA: A, assetB: B, fee: 30 }), (b) => b.toString(16).padStart(2, '0')).join('');
  const acc = await server.loadAccount(dist.publicKey());
  const maxA = native ? xlm : A.equals(PLN) ? pln : usd, maxB = A.equals(PLN) ? usd : pln;
  if (native && Number(acc.balances.find(b => b.asset_type === 'native').balance) < Number(xlm) + 10)
    die('insufficient XLM for demo liquidity and reserve');
  if ((!native && bal(acc, PLN) < Number(pln)) || bal(acc, USD) < Number(usd)) die('distributor balance too low; run `mint` first');
  const existing = await server.liquidityPools().liquidityPoolId(id).call().catch(() => null);
  const canon = (x) => x.isNative() ? 'native' : `${x.getCode()}:${x.getIssuer()}`;
  const live = existing && Number(existing.total_shares) > 0;
  const p = live
    ? Number(existing.reserves.find((r) => r.asset === canon(A)).amount) / Number(existing.reserves.find((r) => r.asset === canon(B)).amount)
    : Number(maxA) / Number(maxB);
  const tol = live ? 0.01 : 0.001; // price window A-per-B
  const ops = [];
  if (!acc.balances.some((b) => b.liquidity_pool_id === id)) ops.push(Operation.changeTrust({ asset: lp }));
  ops.push(Operation.liquidityPoolDeposit({
    liquidityPoolId: id, maxAmountA: maxA, maxAmountB: maxB,
    minPrice: (p * (1 - tol)).toFixed(7), maxPrice: (p * (1 + tol)).toFixed(7),
  }));
  log(`pool ${id} (${existing ? 'adding to existing' : 'initialising'})`);
  await send(dist, ops);
}

// Alternative source of demo liquidity when the native XLM/tUSD pool is empty.
async function demoOffer() {
  const amount = flag('usd');
  if (!amountOk(amount)) die('demo-offer requires --usd N');
  const st = loadState();
  const dist = kp(st.distributor);
  const { USD } = assets(st);
  const offers = await server.offers().forAccount(dist.publicKey()).limit(200).call();
  if (offers.records.some(o => o.selling.asset_code === USD.code && o.selling.asset_issuer === USD.issuer
    && o.buying.asset_type === 'native')) die('existing demo offer, check outstanding balance');
  await send(dist, [Operation.manageSellOffer({
    selling: USD, buying: Asset.native(), amount, price: '0.4', offerId: '0',
  })]);
}

// A separate two-sided test market. The shared issuer needs no trustline for its own tEUR.
async function euroMarket() {
  const eur = flag('eur'), xlm = flag('xlm');
  if (!amountOk(eur) || !amountOk(xlm)) die('euro-market requires --eur N --xlm N');
  const issuer = kp(loadState().issuerUSD);
  const asset = new Asset('tEUR', issuer.publicKey());
  const offers = await server.offers().forAccount(issuer.publicKey()).limit(200).call();
  if (offers.records.some(o => [o.selling, o.buying].some(a => a.asset_code === 'tEUR')))
    die('existing tEUR offers, check outstanding balances');
  await send(issuer, [
    Operation.manageSellOffer({ selling: asset, buying: Asset.native(), amount: eur, price: '0.5', offerId: '0' }),
    Operation.manageSellOffer({ selling: Asset.native(), buying: asset, amount: xlm, price: '2.1', offerId: '0' }),
  ]);
}

async function status() {
  const st = loadState(); const { PLN, USD } = assets(st);
  const acc = await server.loadAccount(kp(st.distributor).publicKey()).catch(() => null);
  log('tPLN issuer :', PLN.getIssuer()); log('tUSD issuer :', USD.getIssuer());
  log('distributor :', kp(st.distributor).publicKey());
  if (acc) log(`balances    : ${bal(acc, PLN)} tPLN, ${bal(acc, USD)} tUSD`); else log('distributor not on network (Testnet reset?) -> run init');
}

const cmd = process.argv[2];
const cmds = { 'euro-market': euroMarket, init, mint, fund, pool, 'demo-offer': demoOffer, 'demo-pool': () => pool(true), status };
if (!cmds[cmd]) die(`usage: ${Object.keys(cmds).join(' | ')}`);
cmds[cmd]().catch((e) => die(e?.response?.data?.extras?.result_codes ? JSON.stringify(e.response.data.extras.result_codes) : e.message));
