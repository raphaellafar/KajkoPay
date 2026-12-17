# KajkoPay — One coffee, two currencies

A visitor walks into a Warsaw café with a dollar balance. The cashier wants exactly the price on the menu. Who handles the exchange?

KajkoPay turns a browser into a point of sale. The cashier taps Cappuccino and shows a QR code. The customer checks the recipient and a maximum spend in their own asset. One locally signed Stellar path payment handles conversion and delivery together. If the route cannot deliver the full amount within the limit, the payment fails.

## Try it in two tabs

[Walkthrough](KajkoPay.mp4) · [Demo instructions](../README.md#try-a-cross-currency-payment) · [Inspect the payment](https://stellar.expert/explorer/testnet/tx/044d004d2a065d37262471381ec3c6c9920d71fb081a60a14a3ab279bb1009dc)

In our Testnet run, the customer spent 2.5230033 tUSD plus the XLM network fee. The register received exactly 10 tPLN. The cashier could match the sale by its unique memo even when two coffees had the same price.

A second visitor [paid in tEUR](https://stellar.expert/explorer/testnet/tx/5979d5bc67034ed773774ea5432975c4253b033b04fd305ef05997cec8db5fb9). Stellar routed through XLM and tUSD to deliver the same 10 tPLN without a direct euro-to-zloty pool.

## A passkey for the tip

After checkout the visitor can tip the same merchant using a WebAuthn passkey. An ephemeral fee payer deploys and funds a Soroban smart account with one test XLM. The visitor signs the tip without managing a second seed phrase. [Verify the tip](https://stellar.expert/explorer/testnet/tx/c6556971d94c0c665d69af7f0e17e7a196880a0e145467f6edc67a5bed2cf589).

## Why Stellar

SEP-7 carries the order. Horizon finds a route through available liquidity. Strict Receive fixes the destination amount and caps the customer's spend. The register checks the successful transaction, memo, destination, amount and asset including issuer. No merchant backend holds keys or processes the exchange.

## Scope and next steps

The café is a demonstration. Test tokens have no redemption value. Session receipts are temporary and a QR can be paid twice. Before a pilot, we would add persistent reconciliation and duplicate-payment alerts, test onboarding with merchants and evaluate regulated issuance and redemption partners.
