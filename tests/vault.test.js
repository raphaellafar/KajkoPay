import 'fake-indexeddb/auto';
import { describe, it, expect } from 'vitest';
import { encryptVault, decryptVault } from '../src/kajkopay/wallet/vault.js';
import { createWallet } from '../src/kajkopay/wallet/wallet.js';
import { generateMnemonic24 } from '../src/kajkopay/wallet/derive.js';

const IT = 1000; // fast for tests; production default is 600k
describe('vault', () => {
  it('round-trips and rejects wrong password', async () => {
    const v = await encryptVault({ mnemonic: 'x y z' }, 'pw-one', 'GABC', IT);
    expect(await decryptVault(v, 'pw-one')).toEqual({ mnemonic: 'x y z' });
    await expect(decryptVault(v, 'pw-two')).rejects.toThrow();
  });
  it('detects tampering of ciphertext and authenticated metadata', async () => {
    const v = await encryptVault({ a: 1 }, 'pw', 'GABC', IT);
    await expect(decryptVault({ ...v, publicKey: 'GXYZ' }, 'pw')).rejects.toThrow();
    const ct = v.ciphertext.slice(0, -4) + (v.ciphertext.endsWith('AAAA') ? 'BBBB' : 'AAAA');
    await expect(decryptVault({ ...v, ciphertext: ct }, 'pw')).rejects.toThrow();
  });
  it('uses a fresh salt and IV each time; no plaintext in container', async () => {
    const a = await encryptVault({ mnemonic: 'secret words' }, 'pw', 'G', IT);
    const b = await encryptVault({ mnemonic: 'secret words' }, 'pw', 'G', IT);
    expect(a.iv).not.toBe(b.iv); expect(a.salt).not.toBe(b.salt);
    expect(JSON.stringify(a)).not.toContain('secret');
  });
  it('rejects unknown versions', async () => {
    const v = await encryptVault({}, 'pw', 'G', IT);
    await expect(decryptVault({ ...v, version: 99 }, 'pw')).rejects.toThrow('unsupported');
  });
});

describe('wallet service', () => {
  it('create -> lock -> unlock gives same address; wrong password fails', async () => {
    const w = createWallet({ iterations: IT, autoLockMs: 0 });
    const pk = await w.create(generateMnemonic24(), 'hunter2hunter2');
    expect(w.isUnlocked()).toBe(true);
    w.lock();
    expect(w.getPublicKey()).toBeNull();
    await expect(w.unlock('nope')).rejects.toThrow();
    expect(await w.unlock('hunter2hunter2')).toBe(pk);
  });
  it('signs only approved transactions', async () => {
    const { TransactionBuilder, Account, Operation, Asset, Networks } = await import('@stellar/stellar-sdk');
    const w = createWallet({ iterations: IT, autoLockMs: 0 });
    const pk = await w.create(generateMnemonic24(), 'pw-pw-pw-pw');
    const tx = new TransactionBuilder(new Account(pk, '1'), { fee: '100', networkPassphrase: Networks.TESTNET })
      .addOperation(Operation.payment({ destination: pk, asset: Asset.native(), amount: '1' })).setTimeout(60).build();
    expect(() => w.signApprovedTx(tx)).toThrow('tx-not-approved');
    w.approve(tx.toXDR());
    expect(w.signApprovedTx(tx).signatures).toHaveLength(1);
  });
  it('refuses a non-testnet transaction', async () => {
    const { TransactionBuilder, Account, Operation, Asset, Networks } = await import('@stellar/stellar-sdk');
    const w = createWallet({ iterations: IT, autoLockMs: 0 });
    const pk = await w.create(generateMnemonic24(), 'pw-pw-pw-pw');
    const tx = new TransactionBuilder(new Account(pk, '1'), { fee: '100', networkPassphrase: Networks.PUBLIC })
      .addOperation(Operation.payment({ destination: pk, asset: Asset.native(), amount: '1' })).setTimeout(60).build();
    w.approve(tx.toXDR());
    expect(() => w.signApprovedTx(tx)).toThrow('wrong-network');
  });
});
