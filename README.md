# KajkoPay · Cross-currency point of sale

[Watch the 60-second walkthrough with English narration](docs/KajkoPay.mp4) · [English captions](docs/KajkoPay.en.srt) · [Hackathon pitch](docs/PITCH.md)

[Open the live Testnet demo](https://raphaellafar.github.io/KajkoPay/) · [Payment walkthrough](#try-a-cross-currency-payment)

Open-source, self-custodial payment wallet on **Stellar Testnet** (PWA, PL/EN) — hackathon
*Stellar Hacks: Full Orbit* (<https://dorahacks.io/hackathon/stellar-hacks-full-orbit/detail>).
Full specification: [README.pl.md](README.pl.md) (Polish).

> **Testnet only.** `tPLN` / `tUSD` / `tEUR` are test assets with no value. The wallet is not audited.
> Never use real funds. There is no mainnet switch.

## Try a cross-currency payment

A merchant asks for **10 tPLN**. A customer pays in **tUSD** or **tEUR**. Stellar converts and delivers the exact requested amount in one operation. Anyone with the two test assets can contribute to the public liquidity pool.

1. Choose **Open demo register**. Review and sign the Testnet setup. Friendbot activates the wallet. Setup creates trustlines and trades XLM for 10 tUSD, then some tUSD for 10 tPLN.
2. Tap **Cappuccino**. Keep the register open. Choose **Pay in a second tab** and **Start customer demo · tUSD** or **Start customer demo · tEUR**. Review and sign setup for this independent wallet.
3. Check the recipient and amount. Get a quote in the selected currency, review the spending limit and sign the payment. On another device you can instead use Send and import a QR image.
4. Return to POS. Check the explorer link and choose **New order** to see session sales. Only matched orders observed while the register is open count. Locking clears sales. Closing a request stops polling but does not revoke the QR or prevent duplicate transfers.

[Verified POS payment on 17 December 2026](https://horizon-testnet.stellar.org/transactions/8e2e9dd0bc7038f5cb183c6bfa1909d2881ba0405dff96a8e263316c00a8948e/operations) · 2.5195506 tUSD → exactly 10 tPLN in a two-tab Chromium test of the local build.

[Verified euro checkout](https://horizon-testnet.stellar.org/transactions/5979d5bc67034ed773774ea5432975c4253b033b04fd305ef05997cec8db5fb9/operations) · 2.1222292 tEUR → XLM → tUSD → 10 tPLN. The tUSD issuer also issues tEUR. The [test offers](https://stellar.expert/explorer/testnet/tx/0aa6aaf9d38050c3d7eba1e03a0a7022e9fa2c4388f5f1fbd039289b5c5386f9) sell tEUR for 0.5 XLM each and XLM for 2.1 tEUR each. These are artificial prices and liquidity is finite. The tUSD demo works independently.

### Optional passkey tip

After a confirmed demo payment from a request, keep the customer receipt open. Choose **Prepare sponsor**, **Create passkey and fund account**, then verify the destination and **Sign tip of 1 XLM**. Use HTTPS or localhost. This flow uses [Smart Account Kit](https://github.com/stellar/smart-account-kit) and the OpenZeppelin v0.8.0 smart account on Soroban Testnet. A disposable Friendbot account deploys the contract, funds it with exactly one test XLM and pays the fees. Only the tip uses WebAuthn. The original cross-currency payment is independent.

Closing the receipt discards the in-memory session. The contract remains on-chain and the passkey may remain in your credential manager. No recovery flow is provided for this demo. The integration is unaudited.

Production preview tested with Chromium and a virtual authenticator on 17 December 2026. [Coffee payment](https://stellar.expert/explorer/testnet/tx/044d004d2a065d37262471381ec3c6c9920d71fb081a60a14a3ab279bb1009dc) and [smart account tip](https://stellar.expert/explorer/testnet/tx/c6556971d94c0c665d69af7f0e17e7a196880a0e145467f6edc67a5bed2cf589) reached the same merchant.

Demo keys disappear on reload, exit or automatic lock (five minutes since key creation or last signature). Existing encrypted wallets are untouched. For persistent access, use **Create wallet** instead. Never use a real recovery phrase.

### Verified on Stellar Testnet · 16 December 2026

Two independent Chromium sessions completed this flow on [GitHub Pages](https://raphaellafar.github.io/KajkoPay/) after the [successful deployment of `1384dac`](https://github.com/raphaellafar/KajkoPay/actions/runs/49827440462). The payer imported a QR image, selected tUSD and signed. The merchant screen detected the matching payment.

| Step | Evidence |
| --- | --- |
| Demo liquidity at 0.4 test XLM per tUSD | [SDEX offer](https://stellar.expert/explorer/testnet/tx/87d8ab5384a9b7b80adf867901cf2bfe18c1a66ff4897a267b6ffdcb876c0468) |
| Public demo setup | [Merchant](https://stellar.expert/explorer/testnet/tx/08df596f0531ffd0fb0630e1ca94e592d7764663d6a3945e4dfdc81bacfd65af) · [Customer](https://stellar.expert/explorer/testnet/tx/5f5feda1ed34e5923a95d406c668df799500a044a62c93cbb1c299178b2fed4d) |
| Public QR payment — 2.5161050 tUSD → exactly 10 tPLN | [Strict Receive payment](https://stellar.expert/explorer/testnet/tx/397214ff1230fa792c2e61e25ade47c784e87833a5709437f9bad5d897bf464f) · [Horizon effects showing `liquidity_pool_trade`](https://horizon-testnet.stellar.org/transactions/397214ff1230fa792c2e61e25ade47c784e87833a5709437f9bad5d897bf464f/effects) |
| Earlier local browser test — 2.5126664 tUSD → 10 tPLN | [Payment](https://stellar.expert/explorer/testnet/tx/a062a2f3ef7d9b05eb7cb4a98833516d943e3147328dc4ed35020842b98f0547) |

[Testnet transaction evidence and reset instructions (Polish)](docs/DEMO.md)

## What works

| Area | Implementation |
|---|---|
| Wallet | 24-word BIP-39 phrase, SEP-0005 key (`m/44'/148'/0'`), backup quiz, recovery, lock/unlock/delete |
| Vault | PBKDF2-SHA256 (600k) → AES-256-GCM via Web Crypto, random salt/IV, authenticated metadata, IndexedDB |
| Classic signing | Local only; a transaction is signed only after the user approved that exact XDR; Testnet passphrase enforced |
| Balances | XLM available vs. reserve (sponsoring-aware), trustlines for the registered assets |
| Payments | Same-asset `payment`, QR/address, fixed-amount SEP-7 requests, destination checks (active, trustline, limit) |
| FX | Real Horizon path search; `pathPaymentStrictReceive` / `StrictSend`, 1 % tolerance, 60 s quote validity; own swap and FX payment to another account |
| Liquidity | Native Stellar AMM (tPLN/tUSD): create/seed pool, add, withdraw, close share trustline |
| History | Payments, path payments, LP deposits/withdrawals grouped by tx hash + explorer links |
| Delivery | Static build, relative base (GitHub Pages), service-worker shell cache, manifest |
| Backend | **None.** Browser → Horizon, Friendbot and Stellar RPC directly |

## Run

Use Node.js 22.22 and npm. On pushes to `main`, [GitHub Actions](.github/workflows/pages.yml) runs the unit tests, builds the static site and deploys `dist/` to GitHub Pages. The live browser test was run separately.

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
npm run bootstrap -- euro-market --eur 500 --xlm 250  # optional two-sided tEUR/XLM market
npm run bootstrap -- demo-offer --usd 4000      # sell test dollars for 0.4 test XLM each on Stellar
npm run bootstrap -- fund G... --pln 1000 --usd 250  # feed a tester (needs their trustlines)
npm run bootstrap -- status
```

`.amberpay-operator.json` is reused on upgrades if the new file is absent. New issuer/distributor secrets live only in `.kajkopay-operator.json` (git-ignored, mode 600) and are
never printed or written to `public/config.json`. Issuer flags are left at 0 (no auth-required,
no clawback, no freeze). After a Testnet reset run `init`, `mint`, `pool`, `demo-offer` and `euro-market` again. The offer is finite. Check its remaining amount before a demo. An XLM/tUSD pool is optional and is not required for this setup. Minting and depositing are additive. Check balances before repeating them.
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
- No Fee Bump / sponsored reserves, no fiat, no mainnet (by decision).
- Only unsigned Testnet SEP-7 pay requests with a fixed amount, G address and registered asset are supported. Optional memo must be a KajkoPay request ID. No muxed addresses, general memos, callbacks or transaction URIs.
- CSP allows `connect-src https:` so a custom Testnet Horizon can be configured; tighten when hosting.
- KDF cost (600k PBKDF2) not yet benchmarked on phones; no browser E2E suite in CI.

License: Apache-2.0.
