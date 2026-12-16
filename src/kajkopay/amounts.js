// Exact decimal arithmetic on stroops (1 unit = 10^7 stroops). Never use floats for money.
const SCALE = 7;
const ONE = 10_000_000n;
const MAX = 9223372036854775807n;
const RE = /^\d+(\.\d{1,7})?$/;

export function isValidAmount(s) {
  return typeof s === 'string' && RE.test(s) && toStroops(s) <= MAX;
}
export function toStroops(s) {
  if (typeof s !== 'string' || !RE.test(s)) throw new Error(`Invalid amount: ${s}`);
  const [i, f = ''] = s.split('.');
  return BigInt(i) * ONE + BigInt(f.padEnd(SCALE, '0'));
}
export function fromStroops(v) {
  const neg = v < 0n; const a = neg ? -v : v;
  const i = a / ONE; const f = (a % ONE).toString().padStart(SCALE, '0');
  return `${neg ? '-' : ''}${i}.${f}`;
}
/** Trim trailing zeros for display. */
export function trim(s) {
  return s.includes('.') ? s.replace(/0+$/, '').replace(/\.$/, '') : s;
}
export const add = (a, b) => fromStroops(toStroops(a) + toStroops(b));
export const sub = (a, b) => fromStroops(toStroops(a) - toStroops(b));
export const cmp = (a, b) => { const x = toStroops(a), y = toStroops(b); return x < y ? -1 : x > y ? 1 : 0; };
/** amount * (10000 + bps) / 10000, rounded up (for sendMax). */
export function mulBpsUp(a, bps) {
  const v = toStroops(a) * BigInt(10000 + bps);
  return fromStroops((v + 9999n) / 10000n);
}
/** amount * (10000 - bps) / 10000, rounded down (for destMin). */
export function mulBpsDown(a, bps) {
  return fromStroops((toStroops(a) * BigInt(10000 - bps)) / 10000n);
}
/** Ratio a/b as decimal string with 7 digits (b != 0). */
export function ratio(a, b) {
  const y = toStroops(b);
  if (y === 0n) return null;
  return fromStroops((toStroops(a) * ONE) / y);
}
/** a*b/c in stroops, rounded down. */
export function mulDiv(a, b, c) {
  const z = toStroops(c);
  if (z === 0n) return '0.0000000';
  return fromStroops((toStroops(a) * toStroops(b)) / z);
}
