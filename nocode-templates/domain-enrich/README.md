# B2B Domain Enrichment & Tech-Stack Spy — no-code templates (Google Sheets + n8n)

Two copy-paste templates that call the **B2B Domain Enrichment & Tech-Stack Spy API**
(`GET /v1/domain-enrich`) and turn a list of company domains into a B2B lead-enrichment sheet:

- **`google-sheets-apps-script.gs`** — Google Sheets. Type domains in column A, press a menu
  button, and the sheet fills with mail provider (MX), mail security gateway, SPF / DMARC / DKIM,
  DNS provider, CAA, detected tech stack, **SaaS signals** (DNS TXT verification tokens, SPF
  includes, DKIM selectors and subdomain CNAMEs), TLS issuer / expiry / days left, HTTP status,
  site title, social links, **PII-filtered role-based business emails** and robots / sitemap
  checks. Includes a **sample test mode** that calls your marketplace gateway's
  `/v1/domain-enrich/sample` path with your key (the hub is gateway-only — see below) and an
  optional **Signals** sheet with one row per SaaS signal.
- **`n8n-domain-enrich-workflow.json`** — n8n. **Manual / Schedule / Webhook** trigger → HTTP
  Request → Clean fields (flatten, one item per domain) → **Google Sheets** row per domain +
  optional **Slack** digest. Import and run.

No code, no browser, no server. It reads **public, keyless signals only** — DNS records, the TLS
certificate on port 443 and the public homepage / `robots.txt` / `sitemap.xml`. No login, cookie
or API key is used.

> The same API is sold on **RapidAPI** and **API.market** (below). A free plan gives you
> **100 calls/month**, and **one call can enrich up to 5 domains** — so 5 domains cost 1 call.
> **Direct hub calls are gateway-only since 2026-12-28:** `/v1/domain-enrich` and
> `/v1/domain-enrich/sample` on `hub.celldc.top` require the gateway secret header
> (`x-api-market-gateway-secret`, or RapidAPI's `X-RapidAPI-Proxy-Secret`); a call without it
> answers **HTTP 401 `gateway_secret_required`**. External callers use the **API.market or RapidAPI
> gateway URL** (with `x-api-market-key` / `x-rapidapi-key`), or the keyless **x402 pay-per-call**
> alias `/x402/domain-enrich` ($0.01 USDC on Base).
> The feature shipped in Smart Data API **v1.6.0**; since **v1.8.3**
> the SPF answer is expanded recursively (RFC 7208 §4.6.4 — `lookupCount`, `lookupLimit: 10`,
> `exceedsLimit`, `expansionStatus`, `expandedIncludes[]`; see [SPF expansion](#spf-expansion-v183)),
> and the live hub reports `version: 1.8.4`; it is also **Apify Actor 15** `kgy7247/domain-enrich` (private queue).

---

## What you get (one row per domain)

Values below are from a real `/v1/domain-enrich/sample` response (2026-12-22 01:36 KST) — live
signals move every day.

| Column | Example (`linear.app`) | Meaning |
| --- | --- | --- |
| Domain | `linear.app` | What you typed in column A (host only — `https://…/path` is trimmed) |
| Status | OK | `OK`, `OK (partial)` or `Error: <code>` (e.g. `dns_lookup_failed`) |
| Mail provider | Google Workspace | Inferred from MX records (Google Workspace, Microsoft 365, Cloudflare Email Routing, Proton, Zoho, Fastmail, Amazon WorkMail, …) |
| Mail gateway | *(empty)* | Email-security gateway from MX (Proofpoint, Mimecast, Barracuda, …) when present |
| SPF | Yes (~all) · 4 providers | SPF record found, its `all` policy and the number of providers in `include:` mechanisms. v1.8.3 adds the recursive lookup expansion (`lookupCount` against `lookupLimit` 10, `exceedsLimit`) inside the same `dns.spf` object — see [SPF expansion](#spf-expansion-v183) |
| DMARC | reject | DMARC policy (`reject` / `quarantine` / `none`), or `No` when no DMARC record exists |
| DKIM | google · Google Workspace | DKIM selectors found (provider + `(CNAME)` when the record is a CNAME) |
| DNS provider | Cloudflare DNS | Nameserver owner (Cloudflare DNS, Amazon Route 53, Vercel DNS, …) |
| CAA | *(empty)* | Certificate Authority Authorization `issue` / `issuewild` values (which CAs may issue certs) |
| Tech stack | Next.js, React, Cloudflare, Google Cloud | Detected from script/link URLs, headers and structural HTML markers (~100 rules) |
| SaaS signals | Microsoft 365, Zoom, Anthropic, Apple, Cursor, DocuSign, … (21) | Unique SaaS names from DNS TXT verification tokens (47 rules; token values are never echoed), SPF includes, DKIM selectors and subdomain CNAMEs |
| SaaS count | 21 | Number of unique SaaS signals (sort on this to find tool-heavy companies) |
| Subdomain CNAMEs | *(empty)* | Probed subdomains (`support`, `help`, `docs`, `status`, `careers`, `blog`, `shop`, `go`) → target or SaaS service (e.g. `go.vercel.com → Marketo (vercel.mktoweb.com)`) |
| TLS issuer | Google Trust Services | Certificate issuer organisation from the live TLS handshake (port 443 only) |
| TLS expires | 2027-02-14 | Certificate `validTo` date (UTC date) — sort ascending to find expiring certificates |
| TLS days left | 54 | Days until expiry (`daysUntilExpiry`) — a great outreach hook when it is low |
| Final URL | https://linear.app/ | Final URL after redirects (max 3, re-validated) |
| HTTP status | 200 | Homepage HTTP status |
| Site title | Linear – Plan, build, and review software | Homepage `<title>` (OG title / description are in the API response) |
| Social links | https://x.com/linear, https://github.com/linear, https://www.youtube.com/@linear | Social / developer profiles linked from the homepage (X, LinkedIn company page, GitHub, YouTube, …) |
| Role emails | *(empty)* | **PII-filtered**: only role-based business emails (`info@`, `hello@`, `support@`, `sales@`, `contact@`, `press@`, `partners@`, `careers@`, …) on the domain itself — e.g. `support@tentree.com` on `www.tentree.com`. Personal-name emails, free webmail, no-reply and third-party addresses are removed and only counted; phone numbers are never extracted |
| Robots / sitemap | robots OK · sitemap 1,079 URLs | `/robots.txt` and `/sitemap.xml` existence and sitemap URL count (`(index)` for a sitemap index) |
| Notes | *(empty)* | Warnings, partial-response notice and a PII-filter line such as `PII filter: removed 1 personal email(s).` |
| Last checked | 2026-12-22 01:45 | When the row was refreshed (your sheet's time zone) |

The Google Sheets template also writes an optional **Signals** sheet (domain, signal name,
category, source `txt` / `spf` / `dkim` / `cname`, evidence such as `TXT MS=ms` — token values are
never echoed).

**Status values**

- `OK` — the API answered within its ~24-second budget and every domain in the call succeeded
- `OK (partial)` — `complete=false`: another domain in the same API call failed, or the time
  budget was reached. Retry later, or call fewer domains per call
- `Error: <code>` — that domain failed (`dns_lookup_failed`, `invalid_domain`, `timeout`, …); the
  message is in **Notes**

---

## 1. Get an API key (2 minutes, free tier)

Pick **RapidAPI** or **API.market** — you can switch any time in **Settings!B3**
(Apps Script) or with the edits in the n8n sticky note. (The Apps Script dropdown offers only
RapidAPI and API.market — the `Direct` option was removed because the hub is gateway-only since
2026-12-28; a sheet still set to `Direct` shows a clear gateway-only error without making the call.)

| | RapidAPI | API.market | Direct (hub) — gateway-only |
| --- | --- | --- | --- |
| Product | [B2B Domain Enrichment & Tech-Stack Spy API](https://rapidapi.com/%EA%B9%80%EA%B1%B4%EC%97%BD/api/b2b-domain-enrichment-tech-stack-spy-api1) | [Smart Data API store](https://api.market/store/smart-data-api) · product slug `b2b-domain-enrich-api` | `https://hub.celldc.top/apps/smart-data-api` |
| Free plan | **BASIC $0** — 100 requests/month | **Free Trial $0** — 100 calls, 7 days | not open — 401 `gateway_secret_required` without the gateway secret |
| Paid plans | PRO $9.99 / 2,500 · ULTRA $29.99 / 15,000 · MEGA $79.99 / 100,000 | Basic $9 / 2,000 · Pro $29 / 15,000 · Mega $79 / 100,000 | — |
| Key header | `x-rapidapi-key` (plus `x-rapidapi-host`) | `x-api-market-key` | `x-api-market-gateway-secret` or `X-RapidAPI-Proxy-Secret` (hub gateways only) |
| Gateway URL | `https://b2b-domain-enrichment-tech-stack-spy-api1.p.rapidapi.com/v1/domain-enrich` | `https://prod.api.market/api/v1/smart-data-api/b2b-domain-enrich-api/v1/domain-enrich` | `https://hub.celldc.top/apps/smart-data-api/v1/domain-enrich` (gateway-only — external callers use RapidAPI, API.market or x402) |

**RapidAPI steps** — open the product page → *Subscribe to Test* → pick **BASIC (free)** →
copy your key from the API playground / *My Apps* (the `x-rapidapi-key` value).

**API.market steps** — open the store → *B2B Domain Enrichment & Tech-Stack Spy API* product →
subscribe (Free Trial or Basic) → copy your key (`x-api-market-key`). *(The API.market product
page goes live once the listing is approved — it is currently **In Review**; the API itself is
already live on RapidAPI and behind the hub gateway.)*

**Direct steps** — **closed to external callers since 2026-12-28.** A direct call to
`https://hub.celldc.top/apps/smart-data-api/v1/domain-enrich` (or `/sample`) without the gateway
secret answers **HTTP 401 `gateway_secret_required`**. Pick **RapidAPI** or **API.market** in
**Settings!B3** instead (the template's `Direct` option only works from inside the gateway).

> Want to see real output before subscribing? The hub's fixed sample endpoint
> (`https://hub.celldc.top/apps/smart-data-api/v1/domain-enrich/sample`, domain `linear.app`,
> **0 calls**) is gateway-only now: it answers 401 `gateway_secret_required` without the gateway
> secret. Call the sample path through your marketplace gateway (the API.market gateway URL with
> `/v1/domain-enrich/sample` + `x-api-market-key`, or the RapidAPI host), or pay per call at
> `https://hub.celldc.top/apps/smart-data-api/x402/domain-enrich`.

---

## 2. Template A — Google Sheets (about 3 minutes)

1. Open a new Google Sheet (**[sheets.new](https://sheets.new)**).
2. **Extensions → Apps Script**. Delete the placeholder code, paste the whole
   [`google-sheets-apps-script.gs`](google-sheets-apps-script.gs), click **Save** (💾).
3. Reload the Google Sheet tab. A new menu **🧩 Domain Enrich** appears next to *Help*.
4. Menu **🧩 Domain Enrich → 1. Set up sheets (first time)**. It creates three tabs:
   **Settings**, **Domains**, **Signals**.
5. *(Preview first? Menu **🧩 Domain Enrich → 🧪 Sample test (fixed linear.app)** calls the selected
   marketplace gateway's `/v1/domain-enrich/sample` path with your key — a normal gateway request
   that may count on your plan. The hub's own sample URL is gateway-only: HTTP 401 `gateway_secret_required`.)*
6. Paste your API key into **Settings!B2** (the yellow cell) and pick **RapidAPI** or **API.market**
   in **Settings!B3** — the **Direct** option no longer works for external callers (gateway-only,
   401 without the gateway secret). *(Optional, safer: menu → 🔑 Save API key privately… — the
   key is kept in this script's Properties, not in the sheet.)*
7. Type company domains in **Domains**, column A — one per row. These forms work:
   - `stripe.com`, `linear.app` — bare hostname
   - `https://www.tentree.com/pricing` — a URL is trimmed to its host (`www.tentree.com`)
   - Do **not** type IP addresses, `localhost` or `.local` / `.internal` names — the API rejects
     them (SSRF guard) and the script marks the row `Error` before calling.

   Put up to 5 domains per API call (see **Domains per API call** in Settings); the script
   batches longer lists automatically.
8. Menu **🧩 Domain Enrich → ▶ Run Domain Enrich**. Results fill columns B–X, the **Signals**
   sheet is replaced with SaaS signal rows, and **Settings!B22** shows the last-run summary
   (domains OK / errors / API calls used / signal rows).

**Optional — a real button on the sheet:** Insert → Drawing → draw a button → *Save* → three-dot
menu → **Assign script** → `runDomainEnrich`. Click the button to run.

### Settings tab (Settings!)

| Cell | Default | What it does |
| --- | --- | --- |
| B2 | *(empty)* | API key — RapidAPI `x-rapidapi-key` or API.market `x-api-market-key` (required — the hub's `Direct` mode is gateway-only now) |
| B3 | RapidAPI | Marketplace dropdown: `RapidAPI` or `API.market` (`Direct` is gateway-only — direct hub calls return 401 `gateway_secret_required`) |
| B4 | 5 | Domains per API call (1–5). 5 domains = 1 call |
| B5 | TRUE | Include DNS & email records (`includeDns`): MX, gateways, SPF/DMARC/DKIM, DNS provider, CAA, SaaS signals |
| B6 | TRUE | Include the TLS certificate (`includeTls`): issuer, expiry, days left |
| B7 | TRUE | Include the homepage (`includeWebsite`): status, redirects, final URL, title / OG meta |
| B8 | TRUE | Include tech-stack detection (`includeTechStack`) |
| B9 | TRUE | Include contacts & social links (`includeContacts`): PII-filtered role emails + social profiles |
| B10 | TRUE | Include `/robots.txt` and `/sitemap.xml` (`includeAssets`) |
| B11 | TRUE | Probe subdomain CNAMEs (`includeSubdomains`) for SaaS services |
| B12 | 50 | `maxSans` (1–200): how many TLS Subject Alternative Names are returned |
| B13 | TRUE | Write one row per SaaS signal to the **Signals** sheet |
| A22 / B22 | — | Last-run summary (domains OK, errors, API calls used, signal rows) |

**Good to know**

- **One API call = up to 5 domains**, so the free 100 calls/month covers up to **500 domains**.
- **Status `OK (partial)`** means the API answered within its ~24-second budget but
  `complete=false` — one domain in the call failed (its own row says `Error: dns_lookup_failed` /
  `invalid_domain`) or the budget was reached. Retry the failed rows later.
- **Invalid input is caught twice**: the script marks IP addresses, `localhost`, `a..b`, `.local`
  and `.internal` hosts as `Error` without spending a call, and the API's own SSRF guard rejects
  them with HTTP 400 `invalid_domain` (codes: `missing_domain`, `invalid_domain`,
  `too_many_domains`).
- **No data from logins or cookies.** Everything comes from public DNS records, the TLS
  certificate on port 443 and the public website (`/`, `/robots.txt`, `/sitemap.xml`).
- **SaaS signals are DNS-only** — TXT verification tokens (e.g. `MS=ms`, `atlassian-domain-verification=`),
  SPF `include:` providers, DKIM selectors and CNAME records of the 8 probed subdomains. Token
  values are never echoed; the **Signals** sheet shows only the provider, category, source and a
  safe prefix such as `TXT MS=ms`.
- **PII filter:** only role-based business emails on the domain itself are kept; personal-name
  emails, free webmail, no-reply and third-party addresses are removed and only counted in
  **Notes** (e.g. `PII filter: removed 1 personal email(s).`). Phone numbers are never extracted.
- **Caching:** responses are cached briefly (`cached`, `cacheAgeSec` in the JSON) so a repeated
  run is fast and cheap.
- **Sharing:** if other people can edit the spreadsheet, don't leave the key in B2 — use
  **🔑 Save API key privately…** and leave B2 empty.
- **Clearing:** menu → *Clear results* empties the result columns and Signals rows but keeps your
  domain list, settings and key.

---

## 3. Template B — n8n workflow (about 3 minutes)

[`n8n-domain-enrich-workflow.json`](n8n-domain-enrich-workflow.json) runs:
**Manual / Schedule (daily 08:00 UTC) / Webhook (`GET /webhook/domain-enrich`) → Config (domains +
options) → HTTP Request (Domain Enrich) → Clean fields (flatten) → Google Sheets (one row per
domain) → Slack digest**.

1. In n8n: **Workflows → Import from File** → choose `n8n-domain-enrich-workflow.json`.
2. **API key credential** — create a **Header Auth** credential named `RapidAPI key`:

   | Field | Value |
   | --- | --- |
   | Name | `x-rapidapi-key` |
   | Value | your RapidAPI key |

   Then pick it in the **Domain Enrich** HTTP Request node (the import leaves a placeholder).
3. **Google Sheets** — in your spreadsheet create a tab named **Domains** and paste this header
   row into row 1:

   ```text
   Domain	Status	Mail provider	Mail gateway	SPF	DMARC	DKIM	DNS provider	CAA	Tech stack	SaaS signals	SaaS count	Subdomain CNAMEs	TLS issuer	TLS expires	TLS days left	Final URL	HTTP status	Site title	Social links	Role emails	Robots / sitemap	Notes	Last checked
   ```

   Open **Save to Google Sheets**, pick the spreadsheet (and your Google Sheets credential), and
   confirm the tab is `Domains`. The node is *Append or Update* matched on **Domain**, so daily
   runs update rows instead of duplicating them.
4. **Domains** — open **Config (edit domains here)** and edit `domains`, comma-separated:
   `linear.app,stripe.com`. One API call reads up to 5 domains; for a longer list, copy the
   Config + HTTP Request nodes with the next 5 domains (or use the Google Sheets template, which
   batches automatically). The same node holds `includeDns`, `includeTls`, `includeWebsite`,
   `includeTechStack`, `includeContacts`, `includeAssets`, `includeSubdomains` and `maxSans`.
5. **Triggers** —
   - **Manual**: press **Execute workflow** to test.
   - **Schedule**: daily 08:00 UTC by default — edit the Schedule Trigger to change it.
   - **Webhook**: `GET https://<your-n8n>/webhook/domain-enrich?domains=stripe.com,linear.app`
     (or `?domain=stripe.com`). A query value overrides the Config `domains` default. The webhook
     acknowledges immediately (`Workflow was started`); the rows and digest are still written.
6. **Slack (optional)** — open **Post digest to Slack**, pick your channel and Slack credential.
   Not using Slack? Right-click the node → **Deactivate** — the Google Sheets node runs before it,
   so rows are still saved.
7. Press **Execute workflow** once, check the Domains sheet and the Slack message, then switch
   the workflow to **Active**.

**Using API.market instead of RapidAPI** — three edits:

1. HTTP Request URL → `https://prod.api.market/api/v1/smart-data-api/b2b-domain-enrich-api/v1/domain-enrich`
2. Header Auth credential: change its header **Name** to `x-api-market-key` and its **Value** to
   your API.market key.
3. Delete the `x-rapidapi-host` header parameter from the HTTP Request node.

**Using the Direct hub** — no longer open to external callers: since 2026-12-28
`/v1/domain-enrich` and `/v1/domain-enrich/sample` on `hub.celldc.top` need the gateway secret
header (`x-api-market-gateway-secret`, or RapidAPI's `X-RapidAPI-Proxy-Secret`); without it the hub
returns **HTTP 401 `gateway_secret_required`**. Use the RapidAPI or API.market gateway URL above, or
the x402 alias `https://hub.celldc.top/apps/smart-data-api/x402/domain-enrich` ($0.01/call).

**Note:** the workflow sends one HTTP request per run (up to 5 domains). The HTTP node is set to
*Never Error* and "Clean fields" converts a failed call (e.g. 401 invalid key, 429 quota, 400
`invalid_domain`) into an `Error` row, so Slack tells you what went wrong instead of silently
posting nothing.

---

## API reference (what the templates call)

Full OpenAPI: `https://hub.celldc.top/apps/smart-data-api/openapi.json`
(per-product spec: `b2b-domain-enrich-api.json` — 3 paths, 4 operations, 12 schemas)

### `GET /v1/domain-enrich` · `POST /v1/domain-enrich`

| Parameter | Type | Default | Description |
| --- | --- | --- | --- |
| `domain` | string / array | — (required) | One domain, or comma-separated / repeated domains, up to **5** per call (e.g. `linear.app`, `stripe.com,linear.app`). `http` inputs are upgraded to HTTPS |
| `domains` | string / array | — | Same as `domain`: comma-separated list of domains (up to 5) |
| `includeDns` | boolean | `true` | Include the DNS & email section (MX, mail provider / gateways, SPF, DMARC, DKIM, TXT tokens, nameservers, CAA, subdomain CNAMEs, SaaS signals) |
| `includeTls` | boolean | `true` | Include the TLS certificate section (issuer, validity, days left, SANs, protocol) |
| `includeWebsite` | boolean | `true` | Fetch the homepage (status, redirects, final URL, meta) |
| `includeTechStack` | boolean | `true` | Detect the tech stack |
| `includeContacts` | boolean | `true` | Extract social links and PII-filtered role-based business emails |
| `includeAssets` | boolean | `true` | Check `/robots.txt` and `/sitemap.xml` |
| `includeSubdomains` | boolean | `true` | Probe CNAME records of common subdomains (`support`, `help`, `docs`, `status`, `careers`, `blog`, `shop`, `go`) |
| `maxSans` | integer | `50` | Maximum SAN entries returned for the TLS certificate (1–200) |
| `expandSpf` | boolean | `true` | Expand SPF `include:` / `redirect=` chains and count the RFC 7208 §4.6.4 lookups against the 10-lookup limit (bounded: 3 s sub-budget, 12 terms). `false` skips the expansion. Alias: `includeSpfExpansion` |

`POST` takes the same options as a JSON body, e.g.
`{"domains":["linear.app","stripe.com"],"includeAssets":true,"includeSubdomains":true,"maxSans":50}`
or a single domain: `{"domain":"linear.app"}`.

**Direct hub calls are gateway-only (since 2026-12-28).** Both `/v1/domain-enrich` and
`/v1/domain-enrich/sample` answer **HTTP 401 `gateway_secret_required`** without the gateway secret
header (`x-api-market-gateway-secret` for API.market, `X-RapidAPI-Proxy-Secret` for RapidAPI) — so
external callers use the API.market or RapidAPI gateway URL above (sample path:
`…/v1/domain-enrich/sample` with your `x-api-market-key`), or the x402 route below:

```bash
curl -s 'https://hub.celldc.top/apps/smart-data-api/v1/domain-enrich/sample'   # → 401 gateway_secret_required without the gateway secret
```

**Metered calls go through your marketplace key (RapidAPI — replace with your key):**

```bash
curl -s 'https://b2b-domain-enrichment-tech-stack-spy-api1.p.rapidapi.com/v1/domain-enrich?domains=linear.app,stripe.com&includeSubdomains=true&maxSans=10' \
  -H 'x-rapidapi-key: YOUR_RAPIDAPI_KEY' \
  -H 'x-rapidapi-host: b2b-domain-enrichment-tech-stack-spy-api1.p.rapidapi.com'
```

**Example (API.market — replace with your key):**

```bash
curl -s 'https://prod.api.market/api/v1/smart-data-api/b2b-domain-enrich-api/v1/domain-enrich?domains=stripe.com&maxSans=10' \
  -H 'x-api-market-key: YOUR_API_MARKET_KEY'
```

**x402 pay-per-call alias:** `GET https://hub.celldc.top/apps/smart-data-api/x402/domain-enrich`
— **$0.01 USDC on Base** (`amount 10000`, `category b2b`), discovery at
`https://hub.celldc.top/apps/smart-data-api/.well-known/x402`.

**Response (trimmed from a real `/v1/domain-enrich/sample` response captured on v1.7.0 — for
multi-domain calls read `results[]`; single-domain calls also mirror the first result at the top
level; the live hub reports `version: "1.8.4"` and adds the SPF expansion fields above):**

```json
{
  "ok": true,
  "endpoint": "domain-enrich",
  "version": "1.7.0",
  "sample": true,
  "complete": true,
  "counts": { "domains": 1, "domainsOk": 1, "domainsFailed": 0, "techSignals": 4, "socialLinks": 3, "businessEmails": 0, "rows": 1 },
  "results": [
    {
      "input": "linear.app",
      "domain": "linear.app",
      "url": "https://linear.app",
      "ok": true,
      "dns": {
        "mailProvider": { "id": "google_workspace", "name": "Google Workspace", "confidence": "high", "evidence": "aspmx.l.google.com" },
        "mailGateways": [],
        "spf": { "found": true, "allPolicy": "~all", "providers": [ { "name": "Google Workspace", "category": "email" }, { "name": "Mailgun", "category": "email" }, { "name": "HubSpot", "category": "marketing" }, { "name": "Amazon SES", "category": "email" } ] },
        "dmarc": { "found": true, "policy": "reject", "pct": 100 },
        "dkim": [ { "selector": "google", "recordType": "TXT", "provider": "Google Workspace" } ],
        "dnsProvider": { "id": "cloudflare", "name": "Cloudflare DNS", "evidence": "tim.ns.cloudflare.com" },
        "caa": [],
        "subdomains": [],
        "saasSignals": [
          { "name": "Microsoft 365", "category": "verification", "source": "txt", "evidence": "TXT MS=ms" },
          { "name": "Anthropic", "category": "verification", "source": "txt", "evidence": "TXT anthropic-domain-verification" },
          { "name": "Slack", "category": "verification", "source": "txt", "evidence": "TXT slack-domain-verification=" }
        ]
      },
      "tls": { "authorized": true, "issuerOrg": "Google Trust Services", "issuerCN": "WE1", "validTo": "2027-02-14T09:50:07.000Z", "daysUntilExpiry": 54, "expired": false, "sanCount": 3, "protocol": "TLSv1.3" },
      "website": { "status": 200, "finalUrl": "https://linear.app/", "server": "cloudflare", "redirects": [], "meta": { "title": "Linear – Plan, build, and review software", "description": "Linear is the product development system for teams and agents…" } },
      "techStack": [
        { "name": "Next.js", "category": "framework", "evidence": "/_next/static/" },
        { "name": "React", "category": "ui_library", "evidence": "implied by Next.js" },
        { "name": "Cloudflare", "category": "cdn", "evidence": "/cdn-cgi/" },
        { "name": "Google Cloud", "category": "hosting", "evidence": "via: 1.1 google" }
      ],
      "techStackNames": ["Next.js", "React", "Cloudflare", "Google Cloud"],
      "assets": { "robotsTxt": { "exists": true, "status": 200, "disallowCount": 2 }, "sitemap": { "exists": true, "status": 200, "urlCount": 1079, "isIndex": false } },
      "socialLinks": [
        { "platform": "x", "handle": "linear", "url": "https://x.com/linear" },
        { "platform": "github", "handle": "linear", "url": "https://github.com/linear" },
        { "platform": "youtube", "handle": "linear", "url": "https://www.youtube.com/@linear" }
      ],
      "contacts": { "businessEmails": [], "piiFilter": { "applied": true, "emailsTotal": 0, "roleEmailsKept": 0, "personalEmailsRemoved": 0, "thirdPartyEmailsSkipped": 0 } },
      "warnings": [],
      "error": null,
      "elapsedMs": 1020
    }
  ],
  "warnings": [],
  "notes": ["Public, keyless signals only: DNS (MX/TXT/DMARC/NS/CAA/DKIM/common CNAMEs), TLS certificate on port 443, the homepage HTML, /robots.txt and /sitemap.xml. No login, cookie or API key is used."],
  "complete": true,
  "cached": false,
  "cacheAgeSec": 0
}
```

### SPF expansion (v1.8.3)

`dns.spf` keeps every earlier key (`found`, `record`, `includes`, `providers`, `allPolicy`) and
since Smart Data API **v1.8.3** also reports how many DNS lookups the record really costs when a
receiver expands it (RFC 7208 §4.6.4 allows at most **10**):

| Field | Example (`github.com`, live 2026-12-28) | Meaning |
| --- | --- | --- |
| `lookupCount` | `10` | Lookup terms after expanding `include:` / `redirect=` (`a`, `mx`, `ptr`, `exists` each count too) |
| `lookupLimit` | `10` | The RFC 7208 limit; `exceedsLimit: true` means receivers will treat the SPF record as a permanent error (`permerror`) |
| `exceedsLimit` | `false` | `lookupCount > lookupLimit` |
| `expansionStatus` | `complete` | `complete` (fully expanded) · `capped` (12-term cap reached) · `partial` (a lookup failed or timed out) · `macro` (macro terms like `%{d}` — not expanded) · `skipped` (`expandSpf=false`) |
| `expandedIncludes[]` | see below | One entry per expanded term: `{ domain, via, depth, lookups, includes[], redirect, status, error, record }` — `via` is `include` or `redirect`, `depth` starts at 1, `status` is `ok` / `error` |

```json
{
  "found": true, "allPolicy": "~all",
  "includes": ["spf.protection.outlook.com", "_netblocks.google.com", "_netblocks2.google.com", "mail.zendesk.com", "_spf.salesforce.com", "servers.mcsv.net", "mktomail.com", "sendgrid.net"],
  "lookupCount": 10, "lookupLimit": 10, "exceedsLimit": false, "expansionStatus": "complete",
  "expandedIncludes": [
    { "domain": "spf.protection.outlook.com", "via": "include", "depth": 1, "lookups": 0, "includes": [], "redirect": null, "status": "ok", "error": null, "record": "v=spf1 ip4:40.92.0.0/15 ip4:40.107.0.0/16 ip4:52.100.0.0/15 … ~all" },
    { "domain": "_netblocks.google.com", "via": "include", "depth": 1, "lookups": 0, "includes": [], "redirect": null, "status": "ok", "error": null, "record": "v=spf1 ip4:74.125.0.0/16 ip4:209.85.128.0/17 ~all" },
    { "domain": "_spf.salesforce.com", "via": "include", "depth": 1, "lookups": 1, "includes": [], "redirect": null, "status": "ok", "error": null, "record": "v=spf1 exists:%{i}._spf.mta.salesforce.com -all" },
    { "domain": "sendgrid.net", "via": "include", "depth": 1, "lookups": 1, "includes": ["ab.sendgrid.net"], "redirect": null, "status": "ok", "error": null, "record": "v=spf1 ip4:167.89.0.0/17 … include:ab.sendgrid.net ~all" },
    { "domain": "ab.sendgrid.net", "via": "include", "depth": 2, "lookups": 0, "includes": [], "redirect": null, "status": "ok", "error": null, "record": "v=spf1 ip4:223.165.113.0/24 … ~all" }
  ]
}
```

The expansion is bounded (3-second sub-budget, 12 terms, memoised lookups, loop and macro guards),
so a hostile or broken SPF chain cannot stall the call. `expandSpf=false` (alias
`includeSpfExpansion=false`) turns it off and returns the pre-1.8.3 `spf` object. The Google Sheets
and n8n templates need no change — the existing SPF column keeps working, and the new fields are
in the raw API response and any custom script).

**Limits & behaviour**

- Up to **5 domains per call**; more targets → HTTP 400 `too_many_domains`.
- Single-domain responses also mirror the result at the top level (`domain`, `dns`, `tls`,
  `website`, `techStack`, `assets`, `socialLinks`, `contacts`); multi-domain responses only fill
  `results[]`.
- **SSRF guard:** HTTPS only (default port), public hostnames only; IP addresses, `localhost` and
  `.local` / `.internal` names are rejected with HTTP 400 `invalid_domain`. Resolved addresses are
  checked against private/loopback/link-local ranges, connections are pinned to the validated
  address, redirects are re-validated (max 3), and response size and time are capped.
- A response is cut at a **~24-second budget**; `complete: false` marks a response cut short or a
  call where one domain failed. A missing domain answers HTTP 200 with `results[].ok: false` and
  `error.code: "dns_lookup_failed"`; the response lists it in `warnings`.
- Responses are cached briefly (`cached`, `cacheAgeSec`).
- **Privacy filter** — only role-based business emails on the domain itself are returned in
  `businessEmails`; personal-name, free-webmail, no-reply and third-party addresses are removed and
  only counted in `contacts.piiFilter`; phone numbers are never extracted. SaaS token values are
  never echoed (`verificationTokens` carries only `provider`, `category`, `recordPrefix`,
  `evidence`).
- HTTP errors: `400 missing_domain` / `invalid_domain` / `too_many_domains`, `401` invalid API key
  (marketplace gateway) or `401 gateway_secret_required` (a headerless direct hub call — use the
  API.market/RapidAPI gateway URL or x402), `429` rate limit / monthly quota, `500` / `503`
  upstream unavailable.
  Per-domain errors appear inside `results[]` (`dns_lookup_failed`, `timeout`, `invalid_domain`, …)
  with `ok: false`.

---

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| `API key rejected (HTTP 401)` | Wrong key or wrong **Marketplace** selected in Settings!B3. RapidAPI keys go with RapidAPI, API.market keys with API.market. `Direct` no longer works for external callers — the hub is gateway-only (`401 gateway_secret_required`). Make sure you subscribed (free plan is enough) |
| `Rate limit or monthly quota reached (HTTP 429)` | You used the plan's monthly calls (free = 100). Wait for the reset or upgrade |
| `Error: invalid_domain` | The API only accepts public hostnames — no IP addresses, `localhost`, `a..b` or `.local` / `.internal` names. Fix the domain in column A |
| `Error: dns_lookup_failed` | The domain does not resolve (typo, or no DNS). Check the spelling; the message is in **Notes** |
| `OK (partial)` | `complete=false` — another domain in the same call failed or the time budget was reached. Retry the failed rows later |
| `Bad request (HTTP 400) too_many_domains` | More than 5 domains in one call — lower **Domains per API call** to 5 or less (the script batches automatically) |
| `Bad request (HTTP 400) missing_domain` | The Domains sheet has no domain in column A (or the n8n Config `domains` value is empty) |
| Google Sheets: menu missing | Reload the spreadsheet tab after saving the script (the menu is added `onOpen`) |
| n8n: Google Sheets node complains about columns | The `Domains` tab is missing the header row, or the tab name isn't `Domains` — paste the header row from step 3 above |
| n8n: Slack error | Pick a Slack credential + channel, or deactivate the **Post digest to Slack** node |
| n8n: webhook returns `Workflow was started` | Expected — the webhook acknowledges immediately; rows land in Google Sheets and the Slack digest is posted |

---

## Files in this folder

| File | What it is |
| --- | --- |
| [`google-sheets-apps-script.gs`](google-sheets-apps-script.gs) | Google Sheets Apps Script (menu: setup, run, sample test, private key, clear) |
| [`n8n-domain-enrich-workflow.json`](n8n-domain-enrich-workflow.json) | Importable n8n workflow (Manual / Schedule / Webhook → Config → HTTP Request → Clean fields → Google Sheets → Slack) |
| [`README.md`](README.md) | This guide |

Nothing secret is stored in these files: the Apps Script reads the key from your own sheet or
Script Properties, and the n8n workflow uses an n8n credential (the hub's `Direct` mode is
gateway-only now, so use the RapidAPI or API.market credential).

## Related

- Repository home: [`apify-quant-mcp-examples`](../../README.md) — Python examples, n8n workflows
  and samples for the other Smart Data API endpoints and Apify Actors.
- API hub: `https://hub.celldc.top/apps/smart-data-api` — OpenAPI at `/openapi.json`, x402
  pay-per-call alias at `/x402/domain-enrich` ($0.01).
- RapidAPI: <https://rapidapi.com/%EA%B9%80%EA%B1%B4%EC%97%BD/api/b2b-domain-enrichment-tech-stack-spy-api1>
- API.market: <https://api.market/store/smart-data-api> (product slug `b2b-domain-enrich-api` — In Review)
- Free sample (gateway-only since 2026-12-28 — 401 `gateway_secret_required` without the gateway secret): `https://hub.celldc.top/apps/smart-data-api/v1/domain-enrich/sample`
- Apify Actor 15 (private queue): `kgy7247/domain-enrich`
- More no-code templates: [`nocode-templates/`](../README.md) — Shopify Store Spy, ATS Job Signals,
  US Market SEC & Macro Feed
