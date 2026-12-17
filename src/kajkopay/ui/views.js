import { menu, salesTotal } from '../payments/pos.js';
import { esc, short } from './dom.js';
import { t, getLang, LANGS } from '../i18n/index.js';
import { S, getRegistry, getPublicKey, qrSvg } from './controller.js';
import { trim } from '../amounts.js';
import { explorerTx, explorerAccount } from '../config.js';

const a = (action, extra = '') => `data-action="${action}" ${extra}`;
const btn = (label, action, cls = '', extra = '') => `<button class="btn ${cls}" ${a(action, extra)} ${S.busy ? 'disabled' : ''}>${esc(label)}</button>`;
const field = (name, label, { type = 'text', ph = '', ac = 'off' } = {}) =>
  `<label class="fld"><span>${esc(label)}</span><input name="${name}" type="${type}" value="${esc(S.form[name])}" placeholder="${esc(ph)}" autocomplete="${ac}" autocapitalize="off" spellcheck="false"></label>`;
const symOptions = (sel, only) => getRegistry().list().filter((x) => !only || only.includes(x.symbol))
  .map((x) => `<option value="${x.symbol}" ${sel === x.symbol ? 'selected' : ''}>${x.symbol}</option>`).join('');
const select = (name, label, sel) => `<label class="fld"><span>${esc(label)}</span><select name="${name}">${symOptions(sel)}</select></label>`;
const money = (v) => esc(trim(v ?? '0'));

function errorBox() {
  const e = S.error; if (!e) return '';
  const msg = e.code === 'custom' ? t(e.text) : t(`err.${e.code}`);
  return `<div class="alert err" role="alert">${esc(msg)}</div>`;
}
const noticeBox = () => (S.notice ? `<div class="alert ok">${esc(t(S.notice))}</div>` : '');

export function render() {
  if (!S.ready) return '<p class="muted center">…</p>';
  const unlocked = !!S.unlockedKey;
  const registry = getRegistry();
  const body = !unlocked ? startView() : ({ pos: posView, wallet: walletView, send: sendView, receive: receiveView, swap: swapView, liquidity: liquidityView, history: historyView, settings: settingsView }[S.view] ?? walletView)();
  const nav = unlocked ? `<nav class="tabs">${['wallet', 'pos', 'send', 'receive', 'swap', 'liquidity', 'history', 'settings'].map((v) =>
    `<button class="tab ${S.view === v ? 'on' : ''}" ${a('nav', `data-view="${v}"`)}>${esc(t(`nav.${v}`))}</button>`).join('')}</nav>` : '';
  return `<header class="top"><div class="brand">Kajko<b>Pay</b></div><div class="badge">${esc(t('testnet'))}</div>
    <div class="langs">${LANGS.map((l) => `<button class="lang ${getLang() === l ? 'on' : ''}" ${a('lang', `data-lang="${l}"`)}>${l.toUpperCase()}</button>`).join('')}</div></header>
    ${registry.ready ? '' : `<div class="alert err">${esc(t('notReady'))}</div>`}
    ${nav}<main ${S.busy || S.confirm || S.result ? 'inert' : ''}>${errorBox()}${noticeBox()}
    ${S.demo ? `<div class="alert warn">${esc(t('demo.temp'))} ${btn(t('demo.exit'), 'lock', 'small')}
    ${S.view === 'wallet' && !S.busy && !S.balances?.assets.some(x => x.hasTrustline) ? btn(t('demo.retry'), 'retryDemo') : ''}</div>` : ''}
    ${body}</main>${S.confirm ? confirmModal() : ''}${S.result ? resultModal() : ''}
    ${S.busy ? '<div class="busy" aria-live="polite">…</div>' : ''}`;
}

// ---------------------------------------------------------------- start
function startView() {
  const m = S.startMode;
  const demo = `<section class="card hero"><div class="cafe">KAJKOPAY · STELLAR TESTNET</div>
    <h1>${S.customer ? money(S.customer.amount)+' '+esc(S.customer.dst) : t('pos.pitch')}</h1>
    ${S.customer ? `<p class="mono small">${esc(S.customer.to)}</p><p>${t('pos.verify')}</p>` : '<div class="flow">tUSD → ☕ → 10 tPLN</div>'}
    <p>${esc(t(S.customer ? 'demo.choose' : 'demo.detail'))}</p>
    ${S.customer ? ['tUSD', 'tEUR'].filter(code => getRegistry().get(code)).map(code =>
      btn(t('pos.buyer') + ' · ' + code, 'demo', 'primary', 'data-currency="' + code + '"')).join('')
      : btn(t('pos.start'), 'demo', 'primary')}</section>`;
  if (S.hasVault && m === 'choose') {
    return `${demo}<section class="card"><h1>${esc(t('start.title'))}</h1><p class="muted">${esc(short(S.storedKey ?? ''))}</p>
      <form data-submit="unlock">${field('pw', t('start.password'), { type: 'password', ac: 'current-password' })}${btn(t('start.unlock'), 'unlock', 'primary')}</form>
      <p><button class="link" ${a('startMode', 'data-mode="restore"')}>${esc(t('start.restore'))}</button> · <button class="link danger" ${a('startMode', 'data-mode="wipe"')}>${esc(t('start.wipe'))}</button></p></section>`;
  }
  if (m === 'wipe') return wipeCard();
  if (m === 'create') {
    const words = S.mnemonic.split(' ');
    return `<section class="card"><h1>${esc(t('create.title'))}</h1><div class="alert warn">${esc(t('create.warn'))}</div>
      <ol class="words">${words.map((w) => `<li><span>${esc(w)}</span></li>`).join('')}</ol>${btn(t('create.saved'), 'startMode', 'primary', 'data-mode="confirm"')}</section>`;
  }
  if (m === 'confirm') {
    return `<section class="card"><h1>${esc(t('create.confirmTitle'))}</h1><p>${esc(t('create.confirmLead'))}</p><form data-submit="createConfirm">
      ${S.confirmIdx.map((i) => field(`w${i}`, `#${i + 1}`)).join('')}${btn('→', 'createConfirm', 'primary')}</form></section>`;
  }
  if (m === 'password') {
    return `<section class="card"><h1>${esc(t('create.setPassword'))}</h1><p class="muted">${esc(t('create.passwordHint'))}</p><form data-submit="createFinish">
      ${field('pw', t('start.password'), { type: 'password', ac: 'new-password' })}${field('pw2', t('create.repeat'), { type: 'password', ac: 'new-password' })}
      ${btn(S.busy ? t('create.working') : t('create.finish'), 'createFinish', 'primary')}</form></section>`;
  }
  if (m === 'restore') {
    return `<section class="card"><h1>${esc(t('restore.title'))}</h1><form data-submit="restore">
      <label class="fld"><span>${esc(t('restore.phrase'))}</span><textarea name="phrase" rows="4" autocomplete="off" autocapitalize="off" spellcheck="false">${esc(S.form.phrase)}</textarea></label>
      ${field('pw', t('start.password'), { type: 'password', ac: 'new-password' })}${field('pw2', t('create.repeat'), { type: 'password', ac: 'new-password' })}
      ${btn(t('restore.go'), 'restore', 'primary')}</form><p><button class="link" ${a('startMode', 'data-mode="choose"')}>←</button></p></section>`;
  }
  return `${demo}<section class="card center"><h1>${esc(t('start.title'))}</h1><p>${esc(t('start.lead'))}</p>
    ${btn(t('start.create'), 'startMode', 'primary', 'data-mode="create"')} ${btn(t('start.restore'), 'startMode', '', 'data-mode="restore"')}</section>`;
}
function wipeCard() {
  return `<section class="card"><h1>${esc(t('settings.wipe'))}</h1><div class="alert warn">${esc(t('settings.wipeWarn'))}</div><form data-submit="wipe">
    ${field('confirmWord', '')}${btn(t('settings.wipe'), 'wipe', 'danger')}</form>${S.view === 'start' ? `<p><button class="link" ${a('startMode', 'data-mode="choose"')}>←</button></p>` : ''}</section>`;
}

// ---------------------------------------------------------------- wallet
function walletView() {
  const b = S.balances; const pk = getPublicKey();
  if (!b) return '<p class="muted center">…</p>';
  if (!b.active) {
    return `<section class="card"><h1>${esc(t('wallet.title'))}</h1><p class="mono addr">${esc(pk)}</p><div class="alert warn">${esc(t('wallet.inactive'))}</div>
      ${btn(t('wallet.activate'), 'activate', 'primary')}</section>`;
  }
  const n = b.native;
  const rows = b.assets.map((x) => `<li class="bal"><div><b>${esc(x.symbol)}</b>${x.hasTrustline ? '' : `<div class="muted small">${esc(t('wallet.noTl'))}</div>`}</div>
    <div class="amt">${x.hasTrustline ? money(x.balance) : btn(t('wallet.addTl', { sym: x.symbol }), 'addTrustline', 'small', `data-sym="${x.symbol}"`)}</div></li>`).join('');
  return `<section class="card"><h1>${esc(t('wallet.title'))}</h1>
    <ul class="bals"><li class="bal"><div><b>XLM</b><div class="muted small">${esc(t('wallet.reserve'))}: ${money(n.reserve)} · ${esc(t('wallet.xlmTotal'))}: ${money(n.total)}</div></div>
    <div class="amt">${money(n.available)}<div class="muted small">${esc(t('wallet.xlmAvail'))}</div></div></li>${rows}</ul>
    ${n.shortfall ? `<div class="alert warn">${esc(t('wallet.lowXlm'))}</div>` : ''}
    <p class="muted small">${esc(t('wallet.tlHint'))}</p>
    <p class="mono addr small"><a href="${esc(explorerAccount(pk))}" target="_blank" rel="noopener noreferrer">${esc(pk)}</a></p>
    <div class="row">${btn(t('nav.send'), 'nav', 'primary', 'data-view="send"')}${btn(t('nav.receive'), 'nav', '', 'data-view="receive"')}${btn(t('nav.swap'), 'nav', '', 'data-view="swap"')}${btn(t('wallet.refresh'), 'refresh', 'ghost')}</div></section>`;
}

// ---------------------------------------------------------------- send
function quoteBox() {
  const q = S.quote; if (!q) return '';
  const reg = getRegistry(); const sym = (x) => reg.symbolOf(x) ?? x.getCode();
  const route = q.path.length ? q.path.map(sym).join(' → ') : t('swap.direct');
  return `<div class="quote"><div>${esc(t(q.mode === 'strictReceive' ? 'tx.sendsMax' : 'tx.sends'))}: <b>${money(q.mode === 'strictReceive' ? q.sendMax : q.sendAmount)} ${esc(sym(q.source))}</b></div>
    <div>${esc(t(q.mode === 'strictReceive' ? 'tx.receives' : 'tx.minReceive'))}: <b>${money(q.mode === 'strictReceive' ? q.destAmount : q.destMin)} ${esc(sym(q.destination))}</b></div>
    <div class="muted small">${esc(t('swap.rate'))}: ${money(q.rate)} · ${esc(t('swap.route'))}: ${esc(route)} · ${esc(t('swap.slippage'))} · ${esc(t('swap.expires'))}</div></div>`;
}
function sendView() {
  const f = S.form;
  const syms = getRegistry().list().map((x) => x.symbol);
  f.src ??= syms.find((x) => x !== 'XLM') ?? 'XLM'; f.dst ??= f.src;
  const isSame = f.src === f.dst;
  const request = f.imported
    ? `<section class="card"><h2>${esc(t('pay.title'))}</h2><p class="mono">${esc(f.to)}</p><b>${money(f.amount)} ${esc(f.dst)}</b>
       <p>${esc(t('pay.verify'))}</p>${btn(t('tx.cancel'), 'nav', 'ghost', 'data-view="send"')}</section>`
    : `<section class="card"><h2>${esc(t('pay.open'))}</h2>
       <label class="fld">${esc(t('pay.photo'))}<input type="file" accept="image/*"></label>
       ${field('uri', t('pay.uri'), { ph: 'web+stellar:pay?…' })}${btn(t('pay.open'), 'paste')}</section>`;
  return `${request}<section class="card"><h1>${esc(t('send.title'))}</h1><p class="muted small">${esc(isSame ? t('send.sameAsset') : t('send.fx'))}</p><form data-submit="${isSame ? 'sendReview' : (S.quote ? 'sendReview' : 'quote')}">
    ${f.imported ? select('src', t('send.sendIn'), f.src) : `
      ${field('to', t('send.to'), { ph: 'G…' })}<div class="row2">${select('src', t('send.sendIn'), f.src)}${select('dst', t('send.recvIn'), f.dst)}</div>
      ${field('amount', t('tx.receives') + ' (' + f.dst + ')', { ph: '0.00' })}`}
    ${isSame ? btn(t('send.review'), 'sendReview', 'primary') : `${btn(t('send.quote'), 'quote')}${S.quote ? btn(t('send.review'), 'sendReview', 'primary') : ''}`}</form>${isSame ? '' : quoteBox()}</section>`;
}

// ---------------------------------------------------------------- receive
function posView() {
  if (S.request) return receiveView();
  return `<section class="card">
    <div class="cafe">WARSAW COFFEE · POS</div>
    <h1>${t('pos.pick')}</h1>
    <div class="menu">${menu.map(({ name, price }, index) =>
      `<button class="btn" ${a('coffee', 'data-index="'+index+'"')}>${name}<strong>${price} tPLN</strong></button>`).join('')}</div>
    <form data-submit="request">
      <label class="fld"><span>${t('tx.amount')} · tPLN</span><input inputmode="decimal" name="amount" placeholder="0.00" value="${esc(S.form.amount)}"></label>
      ${btn(t('pay.create'), 'request', 'primary')}
    </form></section>
    <section class="card"><div class="sale"><b>${t('pos.sales')} (${S.sales.length})</b><strong>${salesTotal(S.sales)} tPLN</strong></div>
    <p class="muted small">${t('pos.note')}</p>
    ${S.sales.map(s => `<div class="sale"><a target="_blank" rel="noopener noreferrer" href="${esc(explorerTx(s.hash))}">${esc(s.item || t('pos.order'))} · ${new Date(s.time).toLocaleTimeString()}</a><b>${money(s.amount)} tPLN</b></div>`).join('')}</section>`;
}
function receiveView() {
  const pk = getPublicKey(); const b = S.balances;
  const ready = b?.active ? b.assets.map((x) => `<li>${esc(x.symbol)}: ${x.hasTrustline ? `✔ ${esc(t('receive.yes'))}` : `✖ ${esc(t('receive.no'))}`}</li>`).join('') : '';
  const r = S.request;
  if (r) return `<section class="card center">
    ${r.pos ? `<div class="cafe">WARSAW COFFEE · ${esc(r.item || t('pos.order'))}</div>` : ''}
    <h1>${money(r.amount)} ${esc(getRegistry().symbolOf(r.asset))}</h1>
    ${r.hash ? `<div class="alert ok">${esc(t('pay.paid'))}</div><a target="_blank" rel="noopener noreferrer" href="${esc(explorerTx(r.hash))}">${esc(t('history.explorer'))}</a>`
      : `<div class="qr request">${qrSvg(r.uri)}</div>
         <p role="status">${esc(t(r.offline ? 'pay.offline' : 'pay.wait'))}</p>
         ${r.pos && S.demo ? `<a class="btn primary checkout" target="_blank" rel="noopener noreferrer" href="#checkout=${encodeURIComponent(r.uri)}">${t('pos.pay')} ↗</a>` : ''}
         ${btn(t('pay.copy'), 'copyRequest', 'primary')}<details><summary>SEP-7</summary><p class="mono small">${esc(r.uri)}</p></details>`}
    <p class="mono small">${esc(r.memo)}</p>${btn(t(r.pos && r.hash ? 'pos.next' : 'tx.close'), 'stopRequest')}</section>`;
  S.form.currency ??= b?.assets.find(x => x.authorized)?.symbol ?? 'XLM';
  return `${b?.active ? `<section class="card"><h1>${esc(t('pay.title'))}</h1><form data-submit="request">
    <div class="row2">${field('amount', t('tx.amount'), { ph: '100' })}${select('currency', t('tx.asset'), S.form.currency)}</div>
    ${btn(t('pay.create'), 'request', 'primary')}</form></section>` : ''}
    <section class="card center"><h1>${esc(t('receive.title'))}</h1><p class="muted">${esc(t('receive.lead'))}</p>
    <div class="qr" role="img" aria-label="QR">${qrSvg(pk)}</div><p class="mono addr small">${esc(pk)}</p>${btn(t('receive.copy'), 'copy', 'primary')}
    <h3>${esc(t('receive.ready'))}</h3><ul class="plain">${ready}</ul></section>`;
}

// ---------------------------------------------------------------- swap
function swapView() {
  const f = S.form; const syms = getRegistry().list().map((x) => x.symbol).filter((s) => s !== 'XLM');
  f.src ??= syms[0]; f.dst ??= syms[1] ?? syms[0]; f.mode ??= 'strictReceive';
  return `<section class="card"><h1>${esc(t('swap.title'))}</h1><form data-submit="quote">
    <div class="row2">${select('src', t('swap.from'), f.src)}${select('dst', t('swap.to'), f.dst)}</div>
    <label class="fld"><span>${esc(t('swap.amount'))}</span><select name="mode"><option value="strictReceive" ${f.mode === 'strictReceive' ? 'selected' : ''}>${esc(t('swap.receiveExact'))}</option><option value="strictSend" ${f.mode === 'strictSend' ? 'selected' : ''}>${esc(t('swap.sendExact'))}</option></select></label>
    ${field('amount', t('swap.amount'), { ph: '0.00' })}${btn(t('swap.quote'), 'quote')}</form>${quoteBox()}
    ${S.quote ? btn(t('swap.go'), 'swapReview', 'primary') : ''}</section>`;
}

// ---------------------------------------------------------------- liquidity
function liquidityView() {
  const p = S.pool; const reg = getRegistry();
  if (!p) return `<section class="card"><h1>${esc(t('lp.title'))}</h1><p class="muted">${esc(t('lp.lead'))}</p><p>…</p></section>`;
  const sA = reg.symbolOf(p.assetA), sB = reg.symbolOf(p.assetB);
  const est = S.lpEst;
  const hasShares = BigInt(p.myShares.replace('.', '')) > 0n;
  const info = p.exists && !p.empty
    ? `<dl class="kv"><dt>${esc(t('lp.reserves'))}</dt><dd>${money(p.reserveA)} ${esc(sA)} / ${money(p.reserveB)} ${esc(sB)}</dd>
       <dt>${esc(t('lp.price'))}</dt><dd>1 ${esc(sA)} = ${money(p.price)} ${esc(sB)}</dd><dt>${esc(t('lp.total'))}</dt><dd>${money(p.totalShares)}</dd>
       <dt>${esc(t('lp.mine'))}</dt><dd>${money(p.myShares)} (${esc(p.sharePct)}%)</dd><dt>${esc(t('lp.worth'))}</dt><dd>${money(p.myA)} ${esc(sA)} + ${money(p.myB)} ${esc(sB)}</dd></dl>`
    : `<div class="alert warn">${esc(t('lp.none'))}</div>`;
  const estBox = est ? `<div class="quote">${esc(t('lp.est'))}: ${money(est.amountA)} ${esc(sA)} + ${money(est.amountB)} ${esc(sB)}${est.shares ? ` → ${money(est.shares)} ${esc(t('history.shares'))}` : ''}
    ${est.initial ? `<div class="muted small">${esc(t('lp.initial', { r: money(est.price) }))}</div>` : ''}</div>` : '';
  return `<section class="card"><h1>${esc(t('lp.title'))}</h1><p class="muted">${esc(t('lp.lead'))}</p>${info}
    <h3>${esc(t('lp.add'))}</h3><form data-submit="lpDeposit"><div class="row2">${field('lpA', t('lp.maxA', { sym: sA }))}${field('lpB', t('lp.maxA', { sym: sB }))}</div>
    ${estBox}<div class="row">${btn(t('lp.est'), 'lpEstimate')}${btn(t('lp.add'), 'lpDeposit', 'primary')}</div></form>
    ${hasShares ? `<h3>${esc(t('lp.withdraw'))}</h3><form data-submit="lpWithdraw"><label class="fld"><span>${esc(t('lp.percent'))}</span><select name="lpPct">${[25, 50, 75, 100].map((x) => `<option value="${x}" ${String(S.form.lpPct ?? 100) === String(x) ? 'selected' : ''}>${x}%</option>`).join('')}</select></label>${btn(t('lp.withdraw'), 'lpWithdraw', 'primary')}</form>` : ''}
    ${S.balances.poolShares.some((s) => s.poolId === p.id && s.balance === '0.0000000') ? btn(t('lp.closeTl'), 'lpClose', 'ghost') : ''}
    <p class="muted small">${esc(t('lp.fee'))}</p><p class="muted small">${esc(t('lp.risk'))}</p></section>`;
}

// ---------------------------------------------------------------- history
function historyView() {
  const h = S.history;
  if (!h) return '<p class="muted center">…</p>';
  const line = (o) => {
    const base = t(`history.${o.kind}`);
    if (o.kind === 'received' || o.kind === 'sent') return `${base} ${money(o.amount)} ${esc(o.asset)} · ${esc(short(o.counterparty))}`;
    if (o.kind === 'swap') return `${base} ${money(o.sourceAmount)} ${esc(o.sourceAsset)} → ${money(o.amount)} ${esc(o.asset)}`;
    if (o.kind === 'lp-deposit' || o.kind === 'lp-withdraw') return `${base}: ${(o.reserves ?? []).map((r) => `${money(r.amount)} ${esc(String(r.asset).split(':')[0])}`).join(' + ')} · ${money(o.shares)} ${esc(t('history.shares'))}`;
    if (o.kind === 'trustline') return `${base} ${esc(o.asset)}`;
    if (o.kind === 'activated' || o.kind === 'created') return `${base} ${money(o.amount)} XLM`;
    return base;
  };
  return `<section class="card"><h1>${esc(t('history.title'))}</h1>${h.length ? `<ul class="hist">${h.map((tx) => `<li>
    ${tx.operations.map((o) => `<div class="${esc(o.kind)}">${line(o)}</div>`).join('')}
    <div class="muted small">${esc(new Date(tx.time).toLocaleString(getLang()))} · <a href="${esc(explorerTx(tx.hash))}" target="_blank" rel="noopener noreferrer">${esc(t('history.explorer'))}</a>
    · <details class="inl"><summary>${esc(t('history.fullHash'))}</summary><span class="mono">${esc(tx.hash)}</span></details></div></li>`).join('')}</ul>` : `<p class="muted">${esc(t('history.empty'))}</p>`}</section>`;
}

// ---------------------------------------------------------------- settings
function settingsView() {
  if (S.demo) return btn(t('demo.exit'), 'lock');
  S.form.horizon ??= S.horizon;
  return `<section class="card"><h1>${esc(t('settings.title'))}</h1>
    <h3>${esc(t('settings.endpoint'))}</h3><form data-submit="saveEndpoint">${field('horizon', '')}${btn(t('settings.save'), 'saveEndpoint')}</form>
    <h3>${esc(t('settings.lock'))}</h3>${btn(t('settings.lock'), 'lock')}
    <h3>${esc(t('settings.about'))}</h3><p class="muted">${esc(t('settings.aboutText'))}</p>
    <hr>${wipeCard().replace(/^<section class="card">/, '<div>').replace(/<\/section>$/, '</div>')}</section>`;
}

// ---------------------------------------------------------------- modals
function opLines(o) {
  const k = (name, v) => `<div class="kvl"><span>${esc(t(`tx.${name}`))}</span><b>${v}</b></div>`;
  const mono = (v) => `<span class="mono">${esc(v)}</span>`;
  switch (o.type) {
    case 'payment': return k('amount', `${money(o.amount)} ${esc(o.asset)}`) + k('to', mono(o.to));
    case 'pathPaymentStrictReceive': return k('receives', `${money(o.destAmount)} ${esc(o.destAsset)}`) + k('sendsMax', `${money(o.sendMax)} ${esc(o.sendAsset)}`) + k('to', mono(o.to)) + (o.path.length ? k('via', esc(o.path.join(' → '))) : '');
    case 'pathPaymentStrictSend': return k('sends', `${money(o.sendAmount)} ${esc(o.sendAsset)}`) + k('minReceive', `${money(o.destMin)} ${esc(o.destAsset)}`) + k('to', mono(o.to)) + (o.path.length ? k('via', esc(o.path.join(' → '))) : '');
    case 'changeTrust': return k('asset', esc(o.line)) + k('limit', o.limit === '0.0000000' ? '0 (remove)' : money(o.limit));
    case 'liquidityPoolDeposit': return k('maxA', money(o.maxA)) + k('maxB', money(o.maxB)) + k('priceBounds', `${esc(o.minPrice?.n !== undefined ? `${o.minPrice.n}/${o.minPrice.d}` : o.minPrice)} – ${esc(o.maxPrice?.n !== undefined ? `${o.maxPrice.n}/${o.maxPrice.d}` : o.maxPrice)}`);
    case 'liquidityPoolWithdraw': return k('shares', money(o.shares)) + k('minA', money(o.minA)) + k('minB', money(o.minB));
    default: return '';
  }
}
function confirmModal() {
  const p = S.confirm.prepared;
  return `<div class="modal"><div class="sheet"><h2>${esc(t('tx.review'))}</h2><div class="badge inline">${esc(t('testnet'))}</div>
    ${p.memo ? `<p class="mono">Memo · ${esc(p.memo)}</p>` : ''}
    ${p.operations.map((o) => `<div class="op"><h4>${esc(t(`tx.${o.type}`))}</h4>${opLines(o)}</div>`).join('')}
    <div class="kvl"><span>${esc(t('tx.fee'))}</span><b>${money(p.feeXlm)} XLM</b></div>
    <div class="kvl"><span>${esc(t('tx.expires'))}</span><b>${esc(new Date(p.expiresAt).toLocaleTimeString(getLang()))}</b></div>
    <div class="row">${btn(S.confirm.sending ? t('tx.sending') : t('tx.sign'), 'txSign', 'primary')}${btn(t('tx.cancel'), 'txCancel', 'ghost')}</div></div></div>`;
}
function tipView(tip) {
  if (!tip) return '';
  const supported = window.isSecureContext && window.PublicKeyCredential;
  const action = supported && ['start', 'create', 'sign'].includes(tip.stage);
  return `<hr><h3>${t('tip.title')}</h3>
    <p class="small">${t('tip.info')}</p>
    <p class="mono small">${esc(tip.to)}</p>
    ${tip.wallet ? `<p class="small mono">Smart Account · ${esc(tip.wallet.contractId)}</p>` : ''}
    <div role="status">${!supported ? t('tip.unsupported') : tip.pending ? t('tip.wait')
      : action ? btn(t('tip.' + tip.stage), 'tip', 'primary') : t('tip.' + tip.stage)}</div>
    ${tip.hash ? `<a target="_blank" rel="noopener noreferrer" href="${esc(explorerTx(tip.hash))}">${t('history.explorer')}</a>` : ''}`;
}

function resultModal() {
  const r = S.result;
  const codes = r.codes ? `<div class="muted small">${esc(t('tx.codes'))}: <span class="mono">${esc(JSON.stringify(r.codes))}</span></div>` : '';
  return `<div class="modal"><div class="sheet"><h2 class="${r.state}">${esc(t(`tx.${r.state}`))}</h2>${r.state === 'unknown' ? `<div class="alert warn">${esc(t('tx.unknown'))}</div>` : ''}${codes}
    <p>${esc(t('tx.hash'))}: <a class="mono" href="${esc(explorerTx(r.hash))}" target="_blank" rel="noopener noreferrer">${esc(short(r.hash, 10))}</a></p>${tipView(r.tip)}${r.tip?.pending ? '' : btn(t('tx.close'), 'txClose')}</div></div>`;
}
