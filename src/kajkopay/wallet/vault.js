// Versioned encrypted container: PBKDF2-SHA256 -> AES-256-GCM (Web Crypto, no custom crypto).
// The password is never used directly as the AES key; salt and IV are random per encryption.
const VERSION = 1;
const DEFAULT_ITER = 600_000;
const b64 = (u8) => btoa(String.fromCharCode(...u8));
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const enc = new TextEncoder();

async function deriveKey(password, salt, iterations) {
  const base = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
    base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
const aad = (meta) => enc.encode(JSON.stringify(meta));

export async function encryptVault(secret, password, publicKey, iterations = DEFAULT_ITER) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const meta = { version: VERSION, kdf: 'PBKDF2-SHA256', iterations, cipher: 'AES-GCM', publicKey };
  const key = await deriveKey(password, salt, iterations);
  const ct = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: aad(meta) }, key, enc.encode(JSON.stringify(secret)));
  return { ...meta, salt: b64(salt), iv: b64(iv), ciphertext: b64(new Uint8Array(ct)) };
}

export async function decryptVault(vault, password) {
  if (!vault || vault.version !== VERSION) throw new VaultError('unsupported');
  const { salt, iv, ciphertext, ...meta } = vault;
  try {
    const key = await deriveKey(password, unb64(salt), meta.iterations);
    const pt = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: unb64(iv), additionalData: aad(meta) }, key, unb64(ciphertext));
    return JSON.parse(new TextDecoder().decode(pt));
  } catch {
    throw new VaultError('bad-password-or-corrupt'); // GCM cannot tell the two apart
  }
}
export class VaultError extends Error {
  constructor(code) { super(code); this.code = code; }
}
