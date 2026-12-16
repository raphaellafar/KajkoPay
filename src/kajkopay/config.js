import { Networks } from '@stellar/stellar-sdk';

// KajkoPay is Testnet-only (ADR-05). There is deliberately no mainnet switch.
export const NETWORK_PASSPHRASE = Networks.TESTNET;
export const DEFAULT_HORIZON = 'https://horizon-testnet.stellar.org';
export const FRIENDBOT = 'https://friendbot.stellar.org';
export const POOL_FEE_BPS = 30;
export const TX_TIMEOUT_SEC = 120;
export const QUOTE_TTL_MS = 60_000;
export const DEFAULT_SLIPPAGE_BPS = 100; // 1%
export const AUTO_LOCK_MS = 5 * 60_000;
export const explorerTx = (hash) => `https://stellar.expert/explorer/testnet/tx/${hash}`;
export const explorerAccount = (pk) => `https://stellar.expert/explorer/testnet/account/${pk}`;

const ALLOWED_HORIZON = /^https:\/\/[^\s/]+(\/.*)?$/;
export function validateHorizonUrl(url) {
  if (!ALLOWED_HORIZON.test(url) && !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?/.test(url)) {
    throw new Error('Invalid Horizon URL');
  }
  return url.replace(/\/$/, '');
}

/** Loads public config (config.json): no secrets, only public issuer addresses. */
export async function loadPublicConfig(base = import.meta.env?.BASE_URL ?? './') {
  const res = await fetch(`${base}config.json`, { cache: 'no-cache' });
  if (!res.ok) throw new Error('config.json unavailable');
  return res.json();
}
