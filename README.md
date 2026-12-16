# KajkoPay

[Open the live Testnet demo](https://raphaellafar.github.io/KajkoPay/) · [Payment walkthrough](#try-a-cross-currency-payment)

Open-source, self-custodial payment wallet on **Stellar Testnet** (PWA, PL/EN) — hackathon
*Stellar Hacks: Full Orbit* (<https://dorahacks.io/hackathon/stellar-hacks-full-orbit/detail>).
Full specification: [README.pl.md](README.pl.md) (Polish).

> **Testnet only.** `tPLN` / `tUSD` are test assets with no value. The wallet is not audited.
> Never use real funds. There is no mainnet switch.

## Try a cross-currency payment

A merchant asks for **10 tPLN**. A customer pays in **tUSD**. Stellar converts and delivers the exact requested amount in one operation. Anyone with the two test assets can contribute to the public liquidity pool.

Run `npm ci && npm run dev` with Node 22.22 or later. Open the local URL in two tabs.
This is a live Testnet client. The configured assets need active XLM → tUSD and tUSD → tPLN routes. For a fresh market, complete the one-time setup below first.

1. In each tab choose **Try interactive demo**. Friendbot activates a new in-memory account. Review and sign the setup transaction in each tab, one at a time. If prices move, retry with a fresh quote.
2. Setup creates two trustlines, buys 10 tUSD with test XLM, then spends part of those dollars to buy 10 tPLN. The demo rejects quotes above 50 XLM or 5 tUSD respectively. These are demo limits, not market prices.
3. In the merchant tab, select **Receive**, enter 10, choose tPLN and show the payment QR. Keep this screen open. Copy the request for a same-device demo.
4. In the customer tab, select **Send** and choose a QR photo or paste the URI and open it. Check the recipient, choose tUSD, get a quote, review the maximum cost and sign.
5. The merchant checks the last 50 operations every five seconds for the matching destination, asset, amount and unique memo. Open the transaction link to verify settlement. Closing the request stops monitoring. It does not revoke the URI.
6. Try **Liquidity** to add or withdraw liquidity in the shared tPLN/tUSD pool.

Demo keys disappear on reload, exit or automatic lock (five minutes since key creation or last signature). Existing encrypted wallets are untouched. For persistent access, use **Create wallet** instead. Never use a real recovery phrase.

### Verified on Stellar Testnet · 16 December 2026

Two independent browser sessions completed this flow with the public issuer configuration. The payer imported a QR image, selected tUSD and signed. The merchant screen detected the matching payment.

| Step | Evidence |
| --- | --- |
| Demo liquidity at 0.4 test XLM per tUSD | [SDEX offer](https://stellar.expert/explorer/testnet/tx/87d8ab5384a9b7b80adf867901cf2bfe18c1a66ff4897a267b6ffdcb876c0468) |
| Account setup and funding | [Merchant](https://stellar.expert/explorer/testnet/tx/7fac1bf7ce86f02255a09676ec860c456bd6ad5728258501f3c6b53bc06d3068) · [Customer](https://stellar.expert/explorer/testnet/tx/7655db5c2acb2b79fe4e7a5b602005ffa200bcea12918d2cf023ee73ca2c7542) |
| 2.5126664 tUSD → exactly 10 tPLN | [Strict Receive payment](https://stellar.expert/explorer/testnet/tx/a062a2f3ef7d9b05eb7cb4a98833516d943e3147328dc4ed35020842b98f0547) · [Horizon effects showing `liquidity_pool_trade`](https://horizon-testnet.stellar.org/transactions/a062a2f3ef7d9b05eb7cb4a98833516d943e3147328dc4ed35020842b98f0547/effects) |

[Testnet transaction evidence and reset instructions (Polish)](docs/DEMO.md)

## What works

| Area | Implementation |
|---|---|
| Wallet | 24-word BIP-39 phrase, SEP-0005 key (`m/44'/148'/0'`), backup quiz, recovery, lock/unlock/delete |
| Vault | PBKDF2-SHA256 (600k) → AES-256-GCM via Web Crypto, random salt/IV, authenticated metadata, IndexedDB |
| Signing | Local only; a transaction is signed only after the user approved that exact XDR; Testnet passphrase enforced |
| Balances | XLM available vs. reserve (sponsoring-aware), trustlines for the registered assets |
| Payments | Same-asset `payment`, QR/address, fixed-amount SEP-7 requests, destination checks (active, trustline, limit) |
| FX | Real Horizon path search; `pathPaymentStrictReceive` / `StrictSend`, 1 % tolerance, 60 s quote validity; own swap and FX payment to another account |
| Liquidity | Native Stellar AMM (tPLN/tUSD): create/seed pool, add, withdraw, close share trustline |
| History | Payments, path payments, LP deposits/withdrawals grouped by tx hash + explorer links |
| Delivery | Static build, relative base (GitHub Pages), service-worker shell cache, manifest |
| Backend | **None.** Browser → Horizon/Friendbot directly |

## Run

```bash
npm ci
npm test                 # unit tests (SEP-0005 vectors, vault, amounts, pools, flows)
npm run dev              # http://localhost:5173
npm run build            # static files in dist/ — host anywhere (HTTPS)
```

### Testnet bootstrap (operator, local only)

```bash
npm run bootstrap -- init                       # issuers + distributor via Friendbot, writes public/config.json
npm run bootstrap -- mint --pln 100000 --usd 25000   # explicit issuance (never automatic)
npm run bootstrap -- pool --pln 40000 --usd 10000    # example 4:1 seed liquidity, not a market price
npm run bootstrap -- demo-offer --usd 4000      # sell test dollars for 0.4 test XLM each on Stellar
npm run bootstrap -- fund G... --pln 1000 --usd 250  # feed a tester (needs their trustlines)
npm run bootstrap -- status
```

`.amberpay-operator.json` is reused on upgrades if the new file is absent. New issuer/distributor secrets live only in `.kajkopay-operator.json` (git-ignored, mode 600) and are
never printed or written to `public/config.json`. Issuer flags are left at 0 (no auth-required,
no clawback, no freeze). After a Testnet reset run `init`, `mint`, `pool` and `demo-offer` again. The offer is finite. Check its remaining amount before a demo. An XLM/tUSD pool is optional and is not required for this setup. Minting and depositing are additive. Check balances before repeating them.
**Commit `public/config.json` after `init`** so the deployed app knows the issuer addresses.

```bash
npm run test:integration   # live Testnet E2E: pool, FX payment, withdraw (uses fresh accounts)
```

## Layout

```
src/kajkopay/{wallet,network,assets,balances,payments,exchange,liquidity,history,tx,i18n,ui}
scripts/testnet/   operator CLI          tests/   unit + integration
```

## Known limits / not done

- KajkoPay is not a fork of StellarTerm and contains none of its code; StellarTerm is only a functional reference (see `NOTICE`, README.pl.md §4).
- No Fee Bump / sponsored reserves, no EUR, no fiat, no mainnet (by decision).
- Only unsigned Testnet SEP-7 pay requests with a fixed amount, G address and registered asset are supported. Optional memo must be an KajkoPay request ID. No muxed addresses, general memos, callbacks or transaction URIs.
- CSP allows `connect-src https:` so a custom Testnet Horizon can be configured; tighten when hosting.
- KDF cost (600k PBKDF2) not yet benchmarked on phones; no browser E2E suite in CI.

License: Apache-2.0.
