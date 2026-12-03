# @templr/mercadopago

Recurring subscriptions with Mercado Pago, agnostic to any business logic. It knows nothing about the plans, accounts or database of the app that uses it.

## Security

- Card data never reaches the backend. The browser tokenizes the card with Mercado Pago's own code (MercadoPago.js, Secure Fields or Card Payment Brick), and only the card token is sent to `subscriptions.create` or `subscriptions.changeCard`.
- Every write sends an `X-Idempotency-Key`. Pass your own `idempotencyKey` when retrying an operation, so Mercado Pago applies it once.
- Webhooks are verified with the `x-signature` header and the webhook secret. Notifications older than `signatureToleranceSeconds` (300 by default) are rejected.
- The notification body is never trusted: the resource is fetched again from Mercado Pago before an event is returned.
- Credentials are never written into error messages.

## Usage

```ts
import { createMercadoPago } from '@templr/mercadopago';

const created = createMercadoPago({ accessToken, webhookSecret });
if (!created.ok) throw created.error;
const mercadoPago = created.data;

// 1. A plan: how much and how often.
const plan = await mercadoPago.plans.create({
	amount: 9.99,
	backUrl: 'https://example.com/billing',
	currency: 'USD', // must be accepted in the seller's country; otherwise PEN in Peru
	frequency: 1,
	frequencyType: 'months',
	title: 'Pro',
});

// 2. A subscription, with the card token created in the browser.
const subscription = await mercadoPago.subscriptions.create(
	{ cardTokenId, externalReference: 'account_123', payerEmail: 'jane@example.com', planId },
	{ idempotencyKey: `subscribe-account_123-${planId}` }
);

// 3. Pause, resume, cancel (final) or change the card.
await mercadoPago.subscriptions.cancel(subscriptionId);
```

Every operation returns `{ ok: true, data } | { ok: false, error }`; nothing is thrown. `error.code` is machine-readable (`validation_error`, `bad_request`, `unauthorized`, `not_found`, `rate_limited`, `provider_error`, `timeout`, `network_error`, `unexpected_response`, `invalid_signature`, `invalid_notification`, `invalid_configuration`).

## Webhooks

Configure the webhook URL in "Your integrations" with the topics **Payments** and **Plans and Subscriptions**, and copy its secret key.

```ts
export async function POST(request: Request) {
	const event = await mercadoPago.webhooks.handle(request);
	if (!event.ok) {
		const status = event.error.code === 'invalid_signature' ? 401 : event.error.code === 'invalid_notification' ? 400 : 500;
		return new Response(null, { status });
	}
	if (await alreadyProcessed(event.data.id)) return new Response(null, { status: 200 });
	// handle event.data by its type...
	return new Response(null, { status: 200 });
}
```

Mercado Pago waits 22 seconds for a 200 response. Without it, it retries every 15 minutes and then less often. It may also deliver the same notification more than once, so store `event.id` and skip the events you already processed.

| Event                                                               | Meaning                                                   |
| ------------------------------------------------------------------- | --------------------------------------------------------- |
| `subscription.pending` / `authorized` / `paused` / `cancelled`      | The confirmed status of a subscription.                   |
| `invoice.scheduled`                                                 | A charge is waiting for its debit date.                   |
| `invoice.paid`                                                      | The period was charged.                                   |
| `invoice.pending`                                                   | The payment is not resolved yet.                          |
| `invoice.retrying`                                                  | The charge was rejected and Mercado Pago will retry it.   |
| `invoice.failed`                                                    | The charge was rejected after the last retry.             |
| `invoice.cancelled`                                                 | The charge will not be made.                              |
| `payment.approved` / `rejected` / `refunded` / `charged_back` / ... | The confirmed status of a payment.                        |
| `plan.updated`                                                      | A plan was created or changed.                            |
| `ignored`                                                           | A topic this package does not handle. Answer it with 200. |

## Failed charges

When a charge is rejected (insufficient funds, expired card...), the invoice goes to `recycling` and Mercado Pago retries it up to 4 times within a 10-day window (`invoice.retrying`). If the fourth retry fails, the invoice is `processed` with a rejected payment (`invoice.failed`). After 3 failed invoices, Mercado Pago cancels the subscription automatically (`subscription.cancelled`) and emails the seller. A failed invoice does not stop the next ones.

## Plan changes

There is no proration and no plan change operation. To move to another plan, cancel the current subscription and create a new one. Changing a plan's title or amount with `plans.update` also changes its existing subscriptions.

## Testing

Use test credentials and test users of Mercado Pago. Tests of this package use a fake `fetch`; pass one with `createMercadoPago(config, { fetch })`.
