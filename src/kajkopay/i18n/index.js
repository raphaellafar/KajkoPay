import { STRINGS } from './strings.js';

let lang = 'pl';
export const LANGS = Object.keys(STRINGS);
export function initLang() {
  const saved = localStorage.getItem('amberpay.lang');
  lang = saved && STRINGS[saved] ? saved : (navigator.language ?? 'pl').startsWith('en') ? 'en' : 'pl';
  document.documentElement.lang = lang;
}
export const getLang = () => lang;
export function setLang(l) {
  if (!STRINGS[l]) return;
  lang = l; localStorage.setItem('amberpay.lang', l); document.documentElement.lang = l;
}
/** t('wallet.title', {sym:'tPLN'}) — missing keys fall back to EN, then the key. */
export function t(key, params = {}) {
  const get = (L) => key.split('.').reduce((o, k) => o?.[k], STRINGS[L]);
  const s = get(lang) ?? get('en') ?? key;
  return typeof s === 'string' ? s.replace(/\{(\w+)\}/g, (_, k) => params[k] ?? '') : key;
}
