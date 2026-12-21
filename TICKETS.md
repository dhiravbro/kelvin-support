# Kelvin support demo

Use fictional text only. Use the encoder on the device where the message originates. The Gemini key belongs in the hosted server secret GEMINI_API_KEY only. Use Node 24 or a modern browser module. The public demo accepts same-origin browser requests and HTTP clients.

```js
import {encodeRequest} from './lib/decision-preview.mjs'
const payload = encodeRequest('The technician demanded ₹500 extra in cash. Order KH-77821.')
const response = await fetch('https://kelvin-care-desk-72k.nativebarge10.chatgpt.site/api/tickets', {
  method: 'POST',
  headers: {'Content-Type':'application/json'},
  body: JSON.stringify(payload)
})
if (!response.ok) throw new Error('Could not create ticket')
console.log(await response.json())
```

The device masks common identifiers, then keeps up to 120 approved words and typed placeholders. The server validates that vocabulary, reapplies masking and filtering, then sends only the filtered context and fixed questions to Google. The context still discloses aspects of the complaint. Names that are also ordinary words could survive. Never use live customer data. Chat and the same-tab staff queue retain ordinary customer details and conceal recognized sensitive values. The hosted ticket database keeps routing summaries without the transcript. Incoming HTTP metadata and cookies still reach the host. Do not send raw text even for testing.

Use encodeTicket from lib/triage.mjs to omit context and skip Gemini. Retain the response session cookie for GET /api/tickets and PATCH /api/tickets with the returned id as the only field. GET lists the latest 100 tickets in that session. Ticket cleanup runs on new submissions after 24 hours. Staff review and team flags are simulated in the same browser. No external alerts or account actions are executed.

Gemini Decision 2 returns a primary prediction and independent checks. Confidence describes the model prediction, not certainty in the final owner. A result below 70% keeps a human involved. Secondary checks at 75% flag teams. Potential safety issues at 50% or higher override ordinary routing. Local safety, repeat and specialist rules apply even during a model outage. The demo uses a four-second timeout and falls back to rules after 40 reserved calls per UTC minute across the site. This is a per-minute throttle, not a billing cap. Estimated USD cost uses reported input tokens at $0.10 per million. Missing usage or failed responses show zero recorded cost and may not reflect actual charges.

Run node test.mjs for offline tests.

## Tracking references

The local staff copy keeps names, phone numbers, email, addresses, amounts and references. Pattern matching hides common Aadhaar, PAN, passport, account, payment card and credential formats. Unusual formats can evade detection. The staff queue supports search by name, message text, the generated K- ticket ID and linked SR service numbers, KH order numbers and numeric invoice references. The app saves the staff copy and linked references in this tab’s session storage, keyed by generated ticket ID. If browser storage is unavailable the links last only until reload. Existing sample service references can also be recovered from the fictional record code. This is a session-specific demo, so another staff device cannot retrieve the local links. The API accepts only the encoded request. Direct integrations should associate their own references with the returned id locally.
