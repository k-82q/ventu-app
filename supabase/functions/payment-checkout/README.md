# OBS-55 · Webpay Plus

The function defaults to Transbank's integration environment. Configure these
secrets in the Edge Function environment; none belongs in the client:

- `WEBPAY_COMMERCE_CODE`: Transbank commerce code.
- `WEBPAY_API_KEY`: Transbank API key/secret.
- `WEBPAY_RETURN_URL`: server-owned return URL registered with Transbank.
- `WEBPAY_ENVIRONMENT`: `integration` (default) or `production`.

`POST` without `action` creates the checkout and returns Webpay's `url` and
`token`. `action: "commit"` confirms the stored token; `action: "status"`
queries it. PostgreSQL reserves the deterministic `buy_order` before the
network call. If a timeout happens before the response is persisted, retries
return `PAYMENT_RECONCILIATION_REQUIRED`; they never create another order.

This repository does not expose a browser `WEBPAY_RETURN_URL` handler. The
App/Web return screen must forward Transbank's `token_ws` as `token` to this
function with the persisted `paymentId`, first using `action: "commit"` and
then `action: "status"` only when reconciliation is needed. The backend
associates the token with the payment and rejects mismatches; the redirect is
not itself a payment confirmation. Aborted or expired returns must be treated
as non-authorized and reconciled through the same backend operations. No
Transbank HMAC webhook is assumed here; the existing signed payment webhook
remains a separate provider-event path.
