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

## Architecture

The demo combines a customer chat, a ticket API, Gemini Decisions and rules that keep safety and human review in the workflow.

```mermaid
flowchart TD
    A[Customer chat] --> B[Local masking and encoding]
    B --> C[Support ticket API]
    C --> D[Gemini Decision 2]
    C --> E[Safety and escalation rules]
    D --> E
    H[(Fictional service records)] --> B
    E --> F{Escalation level}
    F -->|L0| G[Automated guidance]
    F -->|L1| I[Service desk]
    F -->|L2| J[Specialist or manager]
    F -->|L3| K[Product safety]
    G --> L[Immediate customer response]
    I & J & K --> L
    I & J & K --> M[Staff queue and team flags]
    C --> N[(Ticket summaries)]
```

### Privacy and routing

The browser keeps a staff copy and references in session storage. It masks recognised sensitive values and sends only routing codes and filtered words to the server. The server validates and filters the context again before sending it to Gemini. The model evaluates one primary-team choice and independent checks for additional teams. Rules apply safety overrides and handle model failures.

```mermaid
flowchart LR
    subgraph Device[Customer device]
        A[Customer message] --> B[Mask sensitive values]
        B --> C[Local staff copy and references]
        B --> D[Encode intent and filter context]
    end
    subgraph Backend[Hosted backend]
        D --> E[Validate and filter again]
        E --> F[Gemini Decisions]
        F --> G[Primary team and secondary checks]
        G --> H[Safety and escalation rules]
        H --> I[Ticket summary and response]
    end
    I --> J[Chat and session-scoped queue]
```

The API accepts encoded routing data. See [TICKETS.md](TICKETS.md) for the request format, model thresholds and privacy boundary.

## Operating costs

The only measured usage cost in the current demo is Gemini classification. Hosting, staff time and any future integrations add costs that depend on the account and deployment. **The complete monthly cost cannot be calculated from the available billing data.**

| Component | Cost and assumption |
|---|---|
| Gemini Decision 2 | [Google's paid-tier rate](https://aistudio.google.com/docs/pricing#gemini-decision-2) is $0.10 per million input tokens. Shared input is counted once, question instructions also count, and output is billed as zero tokens. |
| ChatGPT Sites hosting | Traffic and database storage consume a plan-dependent hosting allowance. A Site with a database has a monthly base fee plus storage usage. Check the [Sites pricing and usage documentation](https://learn.chatgpt.com/docs/sites) and account billing for the applicable allowance and overages. |
| Staff | Human review and follow-up depend on ticket volume, handling time and wages. No staff cost was supplied. |
| Email, notifications and service-system integration | Not connected in this demo. Provider charges and implementation costs would need separate estimates. |
| Development, maintenance and monitoring | Depend on the team's time and tooling. Building and editing the Site also uses the applicable ChatGPT or Codex allowance. |

### Example at the supplied inbox volume

The 24-email fictional replay used **11,993 reported input tokens**, or about **500 tokens per request**. At 1,800 emails a week, using 52 weeks divided by 12 months gives **7,800 requests per month**. Assuming one successful model call per request at the same average size:

```text
7,800 × (11,993 ÷ 24) × $0.10 ÷ 1,000,000 ≈ $0.39 per month
```

That is an **AI classification estimate**, not the cost of the whole operation. It excludes hosting, staff, taxes, failed or repeated calls, and future integrations. The replay is small and actual request sizes and model usage will vary. The queue's displayed cost uses reported input tokens and can show zero when usage is unavailable, so use provider billing for actual charges. Prices checked 21 December 2026.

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
