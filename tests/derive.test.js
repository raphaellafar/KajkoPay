import { describe, it, expect } from 'vitest';
import { keypairFromMnemonic, generateMnemonic24, isValidMnemonic } from '../src/kajkopay/wallet/derive.js';

// SEP-0005 test vectors
describe('SEP-0005', () => {
  it('12-word vector, account 0', async () => {
    const kp = await keypairFromMnemonic('illness spike retreat truth genius clock brain pass fit cave bargain toe');
    expect(kp.publicKey()).toBe('GDRXE2BQUC3AZNPVFSCEZ76NJ3WWL25FYFK6RGZGIEKWE4SOOHSUJUJ6');
    expect(kp.secret()).toBe('SBGWSG6BTNCKCOB3DIFBGCVMUPQFYPA2G4O34RMTB343OYPXU5DJDVMN');
  });
  it('24-word vector, account 0', async () => {
    const kp = await keypairFromMnemonic('bench hurt jump file august wise shallow faculty impulse spring exact slush thunder author capable act festival slice deposit sauce coconut afford frown better');
    expect(kp.publicKey()).toBe('GC3MMSXBWHL6CPOAVERSJITX7BH76YU252WGLUOM5CJX3E7UCYZBTPJQ');
  });
  it('generates a valid 24-word mnemonic', () => {
    const m = generateMnemonic24();
    expect(m.split(' ')).toHaveLength(24);
    expect(isValidMnemonic(m)).toBe(true);
  });
  it('rejects a 24-word mnemonic with an invalid checksum', async () => {
    // For 256 zero bits, the final BIP-39 word must be "art".
    const prefix = 'abandon '.repeat(23);
    expect(isValidMnemonic(prefix + 'art')).toBe(true);
    const invalid = prefix + 'abandon';
    expect(isValidMnemonic(invalid)).toBe(false);
    await expect(keypairFromMnemonic(invalid)).rejects.toThrow('Invalid mnemonic');
  });
});
