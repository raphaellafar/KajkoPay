import { describe, it, expect } from 'vitest';
import * as A from '../src/kajkopay/amounts.js';

describe('amounts', () => {
  it('validates 7-decimal strings', () => {
    expect(A.isValidAmount('1.1234567')).toBe(true);
    expect(A.isValidAmount('1.12345678')).toBe(false);
    expect(A.isValidAmount('-1')).toBe(false);
    expect(A.isValidAmount('1e3')).toBe(false);
    expect(A.isValidAmount('922337203685.4775808')).toBe(false);
  });
  it('is exact where floats are not', () => {
    expect(A.add('0.1000000', '0.2000000')).toBe('0.3000000');
    expect(A.sub('1.0000000', '0.0000001')).toBe('0.9999999');
  });
  it('slippage rounds against the user', () => {
    expect(A.mulBpsUp('10.0000000', 100)).toBe('10.1000000');
    expect(A.mulBpsDown('10.0000000', 100)).toBe('9.9000000');
    expect(A.mulBpsUp('0.0000001', 100)).toBe('0.0000002');
    expect(A.mulBpsDown('0.0000001', 100)).toBe('0.0000000');
  });
  it('ratio and trim', () => {
    expect(A.ratio('40000', '10000'.replace(/$/, ''))).toBe('4.0000000');
    expect(A.ratio('1.0000000', '0.0000000')).toBeNull();
    expect(A.trim('1.2300000')).toBe('1.23');
    expect(A.trim('5.0000000')).toBe('5');
  });
});

import { STRINGS } from '../src/kajkopay/i18n/strings.js';
describe('i18n', () => {
  const flat = (o, p = '') => Object.entries(o).flatMap(([k, v]) => (typeof v === 'object' ? flat(v, `${p}${k}.`) : [`${p}${k}`]));
  it('PL and EN have identical keys', () => {
    expect(flat(STRINGS.pl).sort()).toEqual(flat(STRINGS.en).sort());
  });
});
