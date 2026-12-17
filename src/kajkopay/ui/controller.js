import { advanceTip } from '../payments/tip.js';
import { menu } from '../payments/pos.js';
import { makeRequest, parseRequest, findReceipt } from '../payments/request.js';
import { activateDemo, demoOrder } from '../payments/demo.js';
import { readQR } from './scan.js';
import { validateDestination } from '../payments/payments.js';
import qrcode from 'qrcode-generator';
import { loadPublicConfig, FRIENDBOT, validateHorizonUrl, DEFAULT_HORIZON } from '../config.js';
import { AssetRegistry } from '../assets/registry.js';
import { createNetwork } from '../network/adapter.js';
import { createWallet } from '../wallet/wallet.js';
import { createPipeline } from '../tx/pipeline.js';
import { computeBalances } from '../balances/balances.js';
import { preparePayment, createTrustlineOps, PaymentError } from '../payments/payments.js';
import { getQuote, preparePathPayment, isQuoteExpired } from '../exchange/exchange.js';
import { getPoolState, prepareDeposit, prepareWithdraw, prepareCloseShareTrustline, estimateDeposit } from '../liquidity/liquidity.js';
import { loadHistory } from '../history/history.js';
import { mulBpsDown, toStroops, fromStroops, isValidAmount } from '../amounts.js';
import { initLang, setLang, t } from '../i18n/index.js';

/** All state and side effects. Views only read `S` and dispatch actions. */
export const S = {
  ready: false, view: 'start', startMode: 'choose', lang: null, busy: false, error: null, notice: null,
  hasVault: false, unlockedKey: null, balances: null, reserve: 5_000_000n, pool: null, history: null,
  sales: [], mnemonic: null, confirmIdx: [], form: {}, quote: null, confirm: null, result: null, horizon: DEFAULT_HORIZON,
};
let registry, network, wallet, pipeline, render = () => {};
export const getRegistry = () => registry;
export const setRenderer = (fn) => { render = fn; };

const errCode = (e) => {
  if (e instanceof PaymentError) return e.code;
  if (['locked', 'inactive', 'wrong-network', 'bad-password-or-corrupt', 'unsupported', 'tx-not-approved'].includes(e?.message)) return e.message;
  if (e?.code && typeof e.code === 'string' && e.name === 'VaultError') return e.code;
  return 'network';
};
const fail = (e) => { console.warn(e?.message ?? e); S.error = { code: errCode(e), detail: e?.message }; };

export async function init() {
  initLang();
  S.horizon = localStorage.getItem('amberpay.horizon') ?? DEFAULT_HORIZON;
  const config = await loadPublicConfig();
  registry = new AssetRegistry(config);
  wallet = createWallet({ onLock: () => { stopRequest();
    Object.assign(S, { sales: [], customer: null, demo: false, form: {}, result: null, history: null, pool: null, lpEst: null, mnemonic: null, notice: null, view: 'start', startMode: 'choose', balances: null, quote: null, confirm: null, unlockedKey: null }); render(); } });
  setupNetwork(S.horizon);
  S.hasVault = await wallet.exists();
  S.unlockedKey = null; S.storedKey = await wallet.getStoredPublicKey();
  if (location.hash.startsWith('#checkout=')) {
    const uri = new URLSearchParams(location.hash.slice(1)).get('checkout');
    history.replaceState(null, '', location.pathname + location.search);
    try { S.customer = parseRequest(uri, registry); } catch (e) { fail(e); }
  }
  S.ready = true; render();
}
function setupNetwork(url) {
  network = createNetwork(url);
  pipeline = createPipeline({ network, wallet, registry });
}

async function guard(fn) {
  if (S.busy || S.confirm) return;
  S.error = null; S.notice = null; S.busy = true; render();
  try { await fn(); } catch (e) { S.notice = null; fail(e); } finally { S.busy = false; render(); }
}

export async function refresh() {
  const pk = wallet.getPublicKey(); if (!pk) return;
  const [account, reserve] = await Promise.all([network.getAccount(pk), network.getReserve().catch(() => S.reserve)]);
  if (wallet.getPublicKey() !== pk) return;
  S.reserve = reserve;
  S.balances = computeBalances(account, registry, reserve);
  const pair = registry.pools()[0];
  S.pool = pair && S.balances.active ? await getPoolState(network, pair.assets[0], pair.assets[1], S.balances).catch(() => null) : null;
}
async function enter() {
  S.unlockedKey = wallet.getPublicKey(); S.view = 'wallet'; S.hasVault = true;
  await network.verifyNetwork().catch(fail);
  await refresh();
}

const form = () => S.form;
let revision = 0;
export function setField(name, value) {
  if (S.form[name] === value) return false;
  if (name === 'amount') delete S.form.item;
  S.form[name] = value;
  revision++;
  const redraw = !!S.quote;
  S.quote = null;
  if (['lpA', 'lpB'].includes(name)) S.lpEst = null;
  return redraw;
}

export function checkedQuote(f, q, registry, view) {
  const mode = view === 'swap' && f.mode === 'strictSend' ? 'strictSend' : 'strictReceive';
  if (!q || isQuoteExpired(q) || q.mode !== mode || !q.source.equals(registry.get(f.src))
    || !q.destination.equals(registry.get(f.dst)) || (mode === 'strictSend' ? q.sendAmount : q.destAmount) !== f.amount)
    throw new PaymentError('quote-expired');
  return q;
}

let timer;
function stopRequest() {
  clearTimeout(timer);
  S.request = null;
}
async function watch(request) {
  if (S.request !== request) return;
  try {
    const hash = await findReceipt(network, request);
    if (S.request !== request) return;
    request.offline = false;
    if (hash) {
      request.hash = hash;
      if (request.pos) S.sales.unshift({ hash, amount: request.amount, item: request.item, time: Date.now() });
      render();
      await refresh().catch(() => {});
      return;
    }
  } catch {
    request.offline = true;
  }
  if (S.request === request) {
    render();
    timer = setTimeout(() => watch(request), 5000);
  }
}
function importRequest(uri) {
  const fields = parseRequest(uri.trim(), registry);
  S.form = { ...fields, src: fields.dst, imported: true };
  S.quote = null;
  revision++;
}
async function setupDemo() {
  const pk = wallet.getPublicKey();
  S.notice = 'demo.funding'; render();
  await activateDemo(network, pk);
  await refresh();
  if (pk !== wallet.getPublicKey()) return;
  S.notice = null;
  const order = await demoOrder(network, registry, pk, S.demoCurrency);
  await startTx(order.operations, { expiresAt: order.expiresAt });
  if (S.confirm) S.confirm.setup = true;
}


export const actions = {
  demo: ({ currency } = {}) => guard(async () => {
    if (wallet.isUnlocked()) return;
    S.unlockedKey = await wallet.startDemo();
    S.demoCurrency = S.customer && currency === 'tEUR' ? 'tEUR' : 'tUSD';
    S.demo = true; S.view = 'wallet'; S.form = {};
    await setupDemo();
  }),
  retryDemo: () => guard(setupDemo),
  coffee: ({ index }) => {
    const item = menu[index];
    S.form = { amount: item.price, item: item.name };
    return actions.request();
  },
  request: () => guard(async () => {
    const pos = S.view === 'pos';
    const currency = pos ? 'tPLN' : form().currency;
    const amount = form().amount?.trim().replace(',', '.');
    const request = makeRequest(wallet.getPublicKey(), registry.get(currency), amount);
    await validateDestination(network, request.to, request.asset, amount);
    if (wallet.getPublicKey() !== request.to) return;
    if (pos) Object.assign(request, { pos, item: form().item });
    S.request = request;
    watch(request);
  }),
  stopRequest: () => { if (S.request?.pos) S.form = {}; stopRequest(); S.notice = null; render(); },
  copyRequest: () => guard(async () => {
    await navigator.clipboard.writeText(S.request.uri);
    S.notice = 'pay.copied';
  }),
  paste: () => guard(async () => importRequest(form().uri ?? '')),
  scan: file => guard(async () => {
    const uri = await readQR(file).catch(() => null);
    if (!uri) throw new PaymentError('bad-request');
    importRequest(uri);
  }),
  nav: (a) => {
    if (S.busy || S.confirm) return;
    stopRequest();
    revision++;
    S.form = {}; S.lpEst = null;
    S.view = a.view; S.error = null; S.notice = null; S.quote = null; if (a.view === 'history') return actions.loadHistory(); if (a.view !== 'start') return guard(refresh); render(); },
  lang: (a) => { setLang(a.lang); render(); },
  startMode: (a) => { S.startMode = a.mode; S.error = null; S.form = {}; if (a.mode === 'create') { S.mnemonic = wallet.generate(); S.confirmIdx = pickIdx(); } render(); },
  createConfirm: () => {
    const words = S.mnemonic.split(' ');
    if (!S.confirmIdx.every((i) => (form()[`w${i}`] ?? '').trim().toLowerCase() === words[i])) { S.error = { code: 'custom', text: 'create.wrongWord' }; return render(); }
    S.error = null; S.startMode = 'password'; render();
  },
  createFinish: () => guard(async () => {
    const { pw, pw2 } = form();
    if (!pw || pw.length < 8 || pw !== pw2) { S.error = { code: 'custom', text: 'create.mismatch' }; return; }
    await wallet.create(S.mnemonic, pw); S.mnemonic = null; S.form = {};
    await enter();
  }),
  restore: () => guard(async () => {
    const { phrase, pw, pw2 } = form();
    if (!phrase || !wallet.isValidMnemonic(phrase)) { S.error = { code: 'custom', text: 'restore.invalid' }; return; }
    if (!pw || pw.length < 8 || pw !== pw2) { S.error = { code: 'custom', text: 'create.mismatch' }; return; }
    await wallet.restore(phrase, pw); S.form = {}; await enter();
  }),
  unlock: () => guard(async () => { await wallet.unlock(form().pw ?? ''); S.form = {}; await enter(); }),
  lock: () => wallet.lock(),
  wipe: () => guard(async () => {
    if ((form().confirmWord ?? '').trim().toUpperCase() !== t('settings.wipeWord')) { S.error = { code: 'custom', text: 'settings.wipeWarn' }; return; }
    if (S.demo) return;
    await wallet.wipe(); S.hasVault = false; S.view = 'start'; S.startMode = 'choose'; S.balances = null; S.form = {};
  }),
  refresh: () => guard(refresh),
  activate: () => guard(async () => {
    const r = await fetch(`${FRIENDBOT}?addr=${encodeURIComponent(wallet.getPublicKey())}`);
    if (!r.ok && r.status !== 400) throw new Error('friendbot');
    await new Promise((r2) => setTimeout(r2, 1500)); await refresh(); S.notice = 'wallet.activated';
  }),
  addTrustline: (a) => guard(async () => { await startTx(createTrustlineOps([registry.get(a.sym)])); }),
  saveEndpoint: () => guard(async () => {
    const url = validateHorizonUrl(form().horizon ?? '');
    const probe = createNetwork(url);
    try { await probe.verifyNetwork(); } catch { S.error = { code: 'custom', text: 'settings.endpointBad' }; return; }
    localStorage.setItem('amberpay.horizon', url); S.horizon = url; setupNetwork(url); S.notice = 'settings.saved'; await refresh().catch(() => {});
  }),
  copy: async () => { await navigator.clipboard?.writeText(wallet.getPublicKey()); S.notice = 'receive.copied'; render(); },

  // ---- send / swap
  quote: () => guard(async () => {
    const f = form(); const src = registry.get(f.src), dst = registry.get(f.dst);
    const id = revision;
    S.quote = null;
    const mode = S.view === 'swap' && f.mode === 'strictSend' ? 'strictSend' : 'strictReceive';
    const quote = await getQuote({ network, source: src, destination: dst, amount: f.amount, mode });
    if (id === revision && f === form()) S.quote = quote;
  }),
  sendReview: () => guard(async () => {
    const f = form(); const me = wallet.getPublicKey(); const src = registry.get(f.src), dst = registry.get(f.dst);
    if (src.equals(dst)) {
      const ops = await preparePayment({ network, balances: S.balances, from: me, destination: (f.to ?? '').trim(), asset: src, amount: f.amount });
      return startTx(ops, { memo: f.memo });
    }
    const quote = checkedQuote(form(), S.quote, registry, S.view);
    const ops = await preparePathPayment({ network, balances: S.balances, quote, from: me, destination: (f.to ?? '').trim() });
    return startTx(ops, { memo: f.memo, expiresAt: quote.expiresAt });
  }),
  swapReview: () => guard(async () => {
    const quote = checkedQuote(form(), S.quote, registry, S.view);
    const me = wallet.getPublicKey();
    return startTx(await preparePathPayment({ network, balances: S.balances, quote, from: me, destination: me }), { expiresAt: quote.expiresAt });
  }),

  // ---- liquidity
  lpEstimate: () => { try { S.lpEst = estimateDeposit(S.pool, form().lpA, form().lpB); S.error = null; } catch (e) { S.lpEst = null; fail(e); } render(); },
  lpDeposit: () => guard(async () => {
    await refresh();
    const { operations } = prepareDeposit({ state: S.pool, balances: S.balances, maxA: form().lpA, maxB: form().lpB });
    return startTx(operations);
  }),
  lpWithdraw: () => guard(async () => {
    await refresh();
    const pct = BigInt(form().lpPct ?? '100');
    const shares = fromStroops((toStroops(S.pool.myShares) * pct) / 100n);
    const { operations } = prepareWithdraw({ state: S.pool, shares });
    return startTx(operations);
  }),
  lpClose: () => guard(async () => startTx(prepareCloseShareTrustline(S.pool, S.balances))),
  loadHistory: () => guard(async () => { S.history = await loadHistory(network, wallet.getPublicKey(), registry); }),

  // ---- tx confirmation
  txCancel: () => { if (S.confirm?.sending) return; S.confirm = null; S.result = null; render(); },
  txSign: async () => {
    if (!S.confirm || S.confirm.sending) return;
    if (Date.now() >= S.confirm.prepared.expiresAt) {
      S.confirm = null; S.quote = null; fail(new PaymentError('quote-expired')); render(); return;
    }
    const { prepared, setup } = S.confirm; S.confirm = { ...S.confirm, sending: true }; render();
    try {
      const result = await pipeline.confirmAndSend(prepared);
      if (!wallet.isUnlocked()) return;
      S.result = result; S.confirm = null;
      if (result.state === 'confirmed' && S.form.imported) {
        if (S.demo && prepared.operations.length === 1 && prepared.operations[0].to) {
          result.tip = { to: prepared.operations[0].to, stage: 'start' };
        }
        S.form = {};
      }
      if (setup && result.state === 'confirmed') {
        S.view = S.customer ? 'send' : 'pos';
        S.form = S.customer ? { ...S.customer, imported: true, src: S.demoCurrency } : {};
        S.customer = null;
      }
      await refresh().catch(() => {}); S.quote = null; S.lpEst = null;
      if (S.view === 'history') S.history = await loadHistory(network, wallet.getPublicKey(), registry).catch(() => S.history);
    } catch (e) { S.confirm = null; fail(e); }
    render();
  },
  tip: async () => {
    const tip = S.result?.tip;
    if (!tip || !S.demo || !wallet.isUnlocked()) return;
    const task = advanceTip(tip, async () => (await import('../payments/passkey.js')).provision());
    render();
    await task;
    render();
  },
  txClose: () => { if (!S.result?.tip?.pending) S.result = null; render(); },
};

async function startTx(operations, options) {
  const prepared = await pipeline.prepare(operations, options);
  if (!wallet.isUnlocked()) return;
  if (Date.now() >= prepared.expiresAt) throw new PaymentError('quote-expired');
  S.confirm = { prepared, sending: false };
}
const pickIdx = () => {
  const s = new Set();
  while (s.size < 3) s.add(crypto.getRandomValues(new Uint32Array(1))[0] % 24);
  return [...s].sort((a, b) => a - b);
};
export const getPublicKey = () => wallet?.getPublicKey();
export const qrSvg = (text) => { const q = qrcode(0, 'M'); q.addData(text); q.make(); return q.createSvgTag({ cellSize: 5, margin: 20, scalable: true }); };
export { mulBpsDown, isValidAmount };
