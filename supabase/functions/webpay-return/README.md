# OBS-56 · webpay-return

Bridges Transbank's server-to-server POST return to the mobile deep link.
Webpay Plus does not redirect the browser with a `GET`; it POSTs `token_ws`
(or `TBK_TOKEN` when the user aborts, or nothing at all on a timeout before
any token exists) to the `return_url` given at checkout creation. A deep
link scheme (`ventuapp://...`) cannot receive that external POST — only the
phone's own in-app browser can invoke it. This function receives the POST
and answers with a `302` to the app's scheme, which
`WebBrowser.openAuthSessionAsync` on the client does intercept.

Deploy public (`--no-verify-jwt`): Transbank calls this with no Supabase
session. It never confirms a payment — it only forwards whatever token it
received. The client must still call `payment-checkout` with
`action: "commit"` using its own JWT; the backend is the only authority that
validates the token against the payment it persisted.

## Secrets

- `WEBPAY_APP_RETURN_URL`: the app's deep link target, e.g.
  `ventuapp://pago/retorno`.

## Wiring

`payment-checkout`'s `WEBPAY_RETURN_URL` must point to this function's own
deployed URL (`.../functions/v1/webpay-return`), not to the deep link
directly.
