# KORA commerce and launch plan

This is the working plan for turning the current storefront into an operating store. Launch market: India. Payment provider: Razorpay, starting in test mode. Demo catalog content and prices are not launch decisions. Checkout and payment collection must remain disabled until the prerequisites below are complete.

## 1. Product and operations decisions

- Confirm launch countries, seller/business details, currency, shipping coverage and fulfilment partners.
- For each style confirm the SKU, fit, fabric, product photography, description, variants, available stock, cost, selling price, supplier and quality inspection criteria.
- Confirm the made-to-measure measurement method, feasible ranges, supplier, price, quote expiry, lead times, approval workflow and alteration/return policy. Keep customer measurements private and define a retention period.
- Record the tax treatment, shipping charges and any thresholds with the business’s accountant and shipping provider. Never infer a rate from the customer's browser.

## 2. Catalog, inventory and administration

- Store products and variants in MongoDB. Product variants must have stable IDs, validated prices in the currency's smallest unit, stock counts and publish status. Keep supplier and inspection details private to administrators.
- Protect administrator access with explicitly provisioned account IDs, and record changes to prices, stock, discounts and order status.
- Maintain stock using atomic reservation, release and sale operations, including concurrent checkout, abandoned payments, cancellations and refunds. Define a reconciliation process for physical stock.
- Move the storefront and shopping bag to the same published product and variant records. Existing frontend catalog content is still demo data until that is done.

## 3. Checkout, payment and discounts

- Collect and validate customer and delivery details, check coverage, and calculate prices, shipping, tax and discounts on the server. Snapshot the calculated amounts and product details on the order.
- Create an order and payment attempt using a unique idempotency key. Reserve stock for a defined period; don't mark an order paid from a browser callback alone.
- Integrate the selected payment provider in test mode. Verify provider signatures and captured status on the server, persist webhook events, handle duplicate/out-of-order delivery, and reconcile unresolved attempts before fulfilment.
- Validate KORA20 on the server, including configured dates, first successful order, per-customer and total redemption limits. Define exactly when usage is reserved, redeemed and restored on cancellation/refund. Present the offer as redeemable only when it is configured and working.
- Process full or partial refunds through the provider with idempotency and a durable audit trail. Define how failures and pending refunds are reconciled.

## 4. Orders and fulfilment

- Save orders and payment attempts separately. Customer order views must be scoped to the signed-in account.
- Define allowed transitions for payment, fulfilment, cancellation, return and exchange independently. Capture tracking carrier, tracking reference and history; do not conflate a refund request with a completed refund.
- Provide a protected administration view for stock, orders, tracking, cancellations, returns, exchanges, custom requests and discounts. Preserve audit history and prevent duplicate operations.

## 5. Communications and policies

- Configure and verify a KORA support inbox and sender domain with a chosen email provider. Send transactional emails using a durable outbox and retry handling; customer notifications must reflect confirmed order and payment states.
- Newsletter requests are stored as pending in MongoDB. Connect a provider, implement confirmation and unsubscribe handling, and only then send marketing email.
- Publish the actual shipping, returns, privacy and terms pages after the business confirms the policies. Remove placeholder links rather than presenting them as completed policies.

## 6. Deployment and launch review

- Provision production hosting, a separate MongoDB database, domain/DNS, TLS, secrets, Google OAuth, email and payment credentials. Restrict administrative access and configure backups, restore drills, monitoring, alerts and log retention.
- Set up a staging environment with separate database and payment test credentials. Review payment success/failure, duplicate callbacks, webhook retry, stock contention, cancellation, refunds, delivery, notifications and mobile accessibility.
- Complete a manual end-to-end purchase review with approved real catalog data and policies before enabling payment collection or advertising an offer.

## Work completed in this iteration

- Newsletter signup requests are persisted as pending records; email confirmation and delivery are still to be connected.
- The support link is configurable and is only shown when an address has been provided.
- Custom quotes require an account, retain measurements in MongoDB, and use explicitly configured pricing and lead times. Quotes cannot be created while those values are unconfirmed.
- The welcome offer appears on the homepage as coming soon; checkout and discount validation are still needed before it can be redeemed.
- A restricted administration setup stores product, per-size stock, quality/supplier information and discount rules, and shows account-owned custom quotes. These records are not yet connected to the public storefront or discount redemption.
- A checkout estimate checks configured PIN-code coverage, product stock, prices, a flat shipping charge and one explicitly configured tax rate. It does not reserve stock, apply discounts, collect delivery addresses, create orders or accept payments. Confirm the tax model with the business's accountant before using it.
- Razorpay test-mode API and signature helpers are present, but no checkout, webhook endpoint, payment confirmation or refund processing is connected yet. Live keys are not accepted by the helper.

## Decisions and access required

The owner needs to confirm the email provider, verified domain and support address, products and stock, tax and shipping rules, discounts and policies. Live deployment also requires access to hosting, DNS, database, email, Google and Razorpay accounts. Use test credentials first; never put secrets in the repository. To grant a store administrator access, configure `ADMIN_USER_IDS` in the API environment with the MongoDB IDs of explicitly selected users; there are no default administrators.
