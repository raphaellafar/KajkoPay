import { keypairFromMnemonic, generateMnemonic24, isValidMnemonic, normalizeMnemonic } from './derive.js';
import { encryptVault, decryptVault } from './vault.js';
import { kvGet, kvSet, kvDel } from './storage.js';
import { AUTO_LOCK_MS, NETWORK_PASSPHRASE } from '../config.js';

const KEY = 'vault';

/**
 * WalletService: generate, restore, unlock, lock, getPublicKey, signApprovedTx.
 * The Keypair lives only in this closure; UI code never receives a secret.
 */
export function createWallet({ iterations, autoLockMs = AUTO_LOCK_MS, onLock } = {}) {
  let keypair = null; let timer = null;
  const approved = new Set(); // XDRs the user has explicitly confirmed

  const touch = () => {
    clearTimeout(timer);
    if (keypair && autoLockMs) timer = setTimeout(lock, autoLockMs);
  };
  function lock() {
    keypair = null; approved.clear(); clearTimeout(timer);
    onLock?.();
  }
  async function install(mnemonic, password) {
    const kp = await keypairFromMnemonic(mnemonic);
    const vault = await encryptVault({ mnemonic: normalizeMnemonic(mnemonic) }, password, kp.publicKey(), iterations);
    await kvSet(KEY, vault);
    keypair = kp; touch();
    return kp.publicKey();
  }
  return {
    async startDemo() {
      if (keypair) throw new Error("already unlocked");
      keypair = await keypairFromMnemonic(generateMnemonic24());
      touch();
      return keypair.publicKey();
    },
    generate: () => generateMnemonic24(),
    isValidMnemonic,
    /** Persist a new/recovered wallet encrypted by `password` and leave it unlocked. */
    create: install,
    restore: install,
    async exists() { return !!(await kvGet(KEY)); },
    async getStoredPublicKey() { return (await kvGet(KEY))?.publicKey ?? null; },
    async unlock(password) {
      const vault = await kvGet(KEY);
      if (!vault) throw new Error('no-wallet');
      const { mnemonic } = await decryptVault(vault, password);
      keypair = await keypairFromMnemonic(mnemonic); touch();
      return keypair.publicKey();
    },
    lock,
    isUnlocked: () => keypair !== null,
    getPublicKey: () => keypair?.publicKey() ?? null,
    /** Called by the confirmation layer only after the user approved this exact XDR. */
    approve(xdr) { approved.add(xdr); },
    /** Signs only an approved, Testnet, unmodified transaction. */
    signApprovedTx(tx) {
      if (!keypair) throw new Error('locked');
      const xdr = tx.toXDR();
      if (!approved.has(xdr)) throw new Error('tx-not-approved');
      if (tx.networkPassphrase !== NETWORK_PASSPHRASE) throw new Error('wrong-network');
      tx.sign(keypair); touch();
      approved.delete(xdr);
      return tx;
    },
    /** Dangerous but required by spec: deletes the local vault after backup warning. */
    async wipe() { lock(); await kvDel(KEY); },
  };
}
