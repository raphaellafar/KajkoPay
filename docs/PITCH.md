# KajkoPay — One coffee, two currencies

A visitor walks into a Warsaw café with a dollar balance. The cashier wants exactly the price on the menu. Who handles the exchange?

KajkoPay turns a browser into a point of sale. The cashier taps Cappuccino and shows a QR code. The customer checks the recipient and a maximum spend in their own asset. One locally signed Stellar path payment handles conversion and delivery together. If the route cannot deliver the full amount within the limit, the payment fails.

## Try it in two tabs

[Walkthrough](KajkoPay.mp4) · [Demo instructions](../README.md#try-a-cross-currency-payment) · [Inspect the payment](https://stellar.expert/explorer/testnet/tx/8e2e9dd0bc7038f5cb183c6bfa1909d2881ba0405dff96a8e263316c00a8948e)

In our Testnet run, the customer spent 2.5195506 tUSD plus the XLM network fee. The register received exactly 10 tPLN. The cashier could match the sale by its unique memo even when two coffees had the same price.

## Why Stellar

SEP-7 carries the order. Horizon finds a route through available liquidity. Strict Receive fixes the destination amount and caps the customer's spend. The register checks the successful transaction, memo, destination, amount and asset including issuer. No merchant backend holds keys or processes the exchange.

## Scope and next steps

The café is a demonstration. Test tokens have no redemption value. Session receipts are temporary and a QR can be paid twice. Before a pilot, we would add persistent reconciliation and duplicate-payment alerts, test onboarding with merchants and evaluate regulated issuance and redemption partners.
