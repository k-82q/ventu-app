# OBS-55 · Webpay Plus

The function defaults to Transbank's integration environment. Configure these
secrets in the Edge Function environment; none belongs in the client:

- `WEBPAY_COMMERCE_CODE`: Transbank commerce code.
- `WEBPAY_API_KEY`: Transbank API key/secret.
- `WEBPAY_RETURN_URL`: must point to the `webpay-return` function below, not
  directly to a client deep link — Transbank POSTs here, and a deep link
  scheme cannot receive an external POST.
- `WEBPAY_ENVIRONMENT`: `integration` (default) or `production`.

`POST` without `action` creates the checkout and returns Webpay's `url` and
`token`. `action: "commit"` confirms the stored token; `action: "status"`
queries it. PostgreSQL reserves the deterministic `buy_order` before the
network call. If a timeout happens before the response is persisted, retries
return `PAYMENT_RECONCILIATION_REQUIRED`; they never create another order.

See `../webpay-return/README.md` for how Transbank's server-to-server POST
return reaches the app. The client forwards the token it gets from that
redirect as `token` to this function, with the `paymentId` it already holds
from starting the checkout — first `action: "commit"`, then `action:
"status"` only if reconciliation is needed. The backend associates the token
with the payment and rejects mismatches; the redirect is not itself a payment
confirmation. Aborted or expired returns must be treated as non-authorized
and reconciled through the same backend operations. No Transbank HMAC webhook
is assumed here; the existing signed payment webhook remains a separate
provider-event path.
