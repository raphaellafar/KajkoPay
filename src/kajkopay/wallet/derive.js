import { Keypair } from '@stellar/stellar-sdk';
import { hmac } from '@noble/hashes/hmac.js';
import { sha512 } from '@noble/hashes/sha2.js';
import { generateMnemonic, mnemonicToSeed, validateMnemonic } from '@scure/bip39';
import { wordlist } from '@scure/bip39/wordlists/english.js';

const enc = new TextEncoder();

/** 24 words (256 bits CSPRNG entropy). English BIP-39 wordlist regardless of UI language. */
export const generateMnemonic24 = () => generateMnemonic(wordlist, 256);

export function normalizeMnemonic(m) {
  return m.trim().toLowerCase().split(/\s+/).join(' ');
}
export function isValidMnemonic(m) {
  const n = normalizeMnemonic(m);
  return validateMnemonic(n, wordlist);
}

// SLIP-0010 ed25519 derivation (hardened only) — as required by SEP-0005.
function slip10(seed, path) {
  let I = hmac(sha512, enc.encode('ed25519 seed'), seed);
  let key = I.slice(0, 32); let chain = I.slice(32);
  for (const idx of path) {
    const data = new Uint8Array(37);
    data[0] = 0; data.set(key, 1);
    new DataView(data.buffer).setUint32(33, (idx | 0x80000000) >>> 0, false);
    I = hmac(sha512, chain, data);
    key = I.slice(0, 32); chain = I.slice(32);
  }
  return key;
}

/** SEP-0005: m/44'/148'/index' ; the first account is index 0. */
export async function keypairFromMnemonic(mnemonic, index = 0) {
  const n = normalizeMnemonic(mnemonic);
  if (!validateMnemonic(n, wordlist)) throw new Error('Invalid mnemonic');
  const seed = await mnemonicToSeed(n); // no BIP-39 passphrase in MVP
  const raw = slip10(seed, [44, 148, index]);
  return Keypair.fromRawEd25519Seed(raw);
}
