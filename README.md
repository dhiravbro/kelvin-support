# Kelvin Support

A support triage demo that gives customers an immediate response and helps a small team see who should handle each request. Kelvin uses fictional appliance-service data and combines Gemini Decision 2 with rule-based safety and escalation checks.

[Try the live demo](https://kelvin-care-desk-72k.nativebarge10.chatgpt.site/) · [Watch the 40-second product walkthrough](docs/kelvin-demo.mp4)

## A day in the support queue

A customer can ask about a refund, technician visit or appliance issue in the chat. Kelvin immediately acknowledges the request and creates a ticket. The staff queue shows the owner, urgency, additional teams and routing reason. Staff can find a request by name or reference and mark it resolved after follow-up.

- **Immediate replies** give customers a useful first response while a person reviews consequential requests.
- **Safety-first escalation** prioritises possible appliance hazards and provides immediate safety guidance.
- **Multi-team triage** assigns one owner and flags other relevant divisions for review.
- **Searchable context** keeps customer names, contact details and references visible in the demo staff view.
- **Privacy filtering** masks common sensitive identifiers on the device and filters the text again before Gemini receives it.
- **Resilient routing** falls back to deterministic rules when Gemini is unavailable or the demo call limit is reached.

## How it works

```mermaid
flowchart LR
    A[Customer chat] --> B[Local sensitive-data masking and filtering]
    B --> C[Ticket API]
    C --> D[Gemini Decision 2]
    C --> E[Safety and escalation rules]
    D --> E
    E --> F[Immediate response]
    E --> G[Staff queue]
```

The API accepts encoded routing data. See [TICKETS.md](TICKETS.md) for the request format, model thresholds and privacy boundary.

## Run locally

Use Node.js 24 and npm. From the repository root, install dependencies and build the Worker, then apply the local database migrations.

```sh
npm ci
npm run build
for migration in drizzle/*.sql; do
  node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file "$migration"
done
npm run dev
```

Open the local URL printed by the development server. Run `node test.mjs` for the offline checks. Without a configured `GEMINI_API_KEY`, routing uses the rules fallback. Configure a key only in your deployment platform's server-side secret store. Never commit a key or put it in a browser bundle.

## Demo boundaries

Use fictional information only. The queue is a demonstration scoped to the current browser session. Staff copies and references live in that tab's session storage, so they do not provide a shared staff inbox. Team alerts are displayed in the queue and are not sent externally. The service records are a historical fictional snapshot, and no live bookings, refunds or technician dispatches are performed. Pattern-based masking can miss sensitive data, and the filtered context and network metadata still reach the hosting provider.
