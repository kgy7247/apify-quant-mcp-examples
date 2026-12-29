# No-code templates — Google Sheets + n8n

Copy-paste templates for non-developers, marketers and investors. Each one pairs a **Google Sheets
Apps Script** (paste it in `Extensions → Apps Script`, press a menu button) with an importable
**n8n workflow** and a step-by-step README. No code, no browser, no server — all six templates go
through a marketplace gateway (RapidAPI or API.market) with your key: every `/v1/*` route on the
hub is gateway-only since the 2026-12-29 guard expansion (Smart Data API v1.8.4), so the sample
paths answer HTTP 401 `gateway_secret_required` without the gateway secret (see below).

| Template | What it does | Files | Sample path (gateway-only) |
| --- | --- | --- | --- |
| 🛍️ **[Shopify Store Spy](shopify-spy/README.md)** | Type Shopify domains → product counts, new products in 30 days, price range, discounts, sold-out %, installed apps & pixels, PII-filtered business emails | [Apps Script](shopify-spy/google-sheets-apps-script.gs) · [n8n](shopify-spy/n8n-shopify-spy-workflow.json) · [README](shopify-spy/README.md) | [`/v1/shopify-spy/sample`](https://hub.celldc.top/apps/smart-data-api/v1/shopify-spy/sample) (fixed store `www.tentree.com`, 5 products; gateway-only — 401 `gateway_secret_required` without the gateway secret) |
| 📊 **[ATS Job Signals](ats-job-signals/README.md)** | Type company job boards (Greenhouse / Lever / Ashby) → openings, new roles in 7 / 30 days, postings per day, remote %, top department, hiring velocity `surge` / `active` / `steady` | [Apps Script](ats-job-signals/google-sheets-apps-script.gs) · [n8n](ats-job-signals/n8n-ats-signals-workflow.json) · [README](ats-job-signals/README.md) | [`/v1/ats-jobs/sample`](https://hub.celldc.top/apps/smart-data-api/v1/ats-jobs/sample) (fixed company `greenhouse:stripe`, 5 jobs; gateway-only — 401 `gateway_secret_required` without the gateway secret) |
| 📈 **[US Market, SEC & Macro Feed](sec-macro-feed/README.md)** | Three tabs refreshed in one click: SEC Form 4 insider trades & cluster buys, 13F institutional flows with conviction scores, macro calendar with the trading-pause guard | [Apps Script](sec-macro-feed/google-sheets-apps-script.gs) · [n8n](sec-macro-feed/n8n-sec-macro-workflow.json) · [README](sec-macro-feed/README.md) | [`/v1/sec-form4`](https://hub.celldc.top/apps/smart-data-api/v1/sec-form4?maxFilings=60&minTransactionUsd=50000&transactionCodes=P,S) · [`/v1/sec-13f`](https://hub.celldc.top/apps/smart-data-api/v1/sec-13f?maxResults=10&sortBy=conviction) · [`/v1/macro-calendar`](https://hub.celldc.top/apps/smart-data-api/v1/macro-calendar?currencies=USD,EUR&windowDays=2&pastDays=1&maxEvents=10) (light sample calls through your gateway with your key; no fixed sample route; gateway-only — 401 `gateway_secret_required` without the gateway secret) |
| 🧩 **[B2B Domain Enrichment & Tech-Stack Spy](domain-enrich/README.md)** | Type company domains → mail provider (MX) & gateways, SPF / DMARC / DKIM, DNS provider, CAA, tech stack, SaaS signals (TXT tokens + CNAME subdomains), TLS issuer / expiry / days left, social links, PII-filtered role emails | [Apps Script](domain-enrich/google-sheets-apps-script.gs) · [n8n](domain-enrich/n8n-domain-enrich-workflow.json) · [README](domain-enrich/README.md) | [`/v1/domain-enrich/sample`](https://hub.celldc.top/apps/smart-data-api/v1/domain-enrich/sample) (fixed domain `linear.app`; gateway-only — 401 `gateway_secret_required` without the gateway secret) |
| 🔔 **[SaaS Pricing & Changelog Monitor](saas-monitor/README.md)** | Type competitor SaaS domains → auto-discovered pricing page, plan tiers & prices, billing hints, `pricingHash`, changelog RSS/Atom latest entries & `changelogHash`, `/llms.txt`; change detection against the stored hashes + Changes log & Slack alert | [Apps Script](saas-monitor/google-sheets-apps-script.gs) · [n8n](saas-monitor/n8n-saas-monitor-workflow.json) · [README](saas-monitor/README.md) | [`/v1/saas-monitor/sample`](https://hub.celldc.top/apps/smart-data-api/v1/saas-monitor/sample) (fixed domain `linear.app`; gateway-only — 401 `gateway_secret_required` without the gateway secret) |
| 📖 **[AI Agent Web Reader & llms.txt Parser](web-reader/README.md)** | Type public page URLs → noise-removed LLM-ready Markdown, structured metadata, JSON-LD schema.org items, `/llms.txt` probe, content links & count; JSON_LD / Links helper tabs + optional Slack summary | [Apps Script](web-reader/google-sheets-apps-script.gs) · [n8n](web-reader/n8n-web-reader-workflow.json) · [README](web-reader/README.md) | [`/v1/web-reader/sample`](https://hub.celldc.top/apps/smart-data-api/v1/web-reader/sample) (fixed page `https://apify.com/`, 3 JSON-LD items, llms.txt present; gateway-only — 401 `gateway_secret_required` without the gateway secret) |

All six APIs are served from the same API hub — `https://hub.celldc.top/apps/smart-data-api`
(OpenAPI: `/openapi.json`) — and sold on **RapidAPI** and **API.market** (free plans give you 100
calls/month). Since the 2026-12-29 guard expansion (Smart Data API v1.8.4) every `/v1/*` route —
paid routes and `/sample` paths alike — is **gateway-only**: a direct call to `hub.celldc.top`
answers **HTTP 401 `gateway_secret_required`**. Pick one marketplace per template; the Apps Script
has a **Marketplace** dropdown (RapidAPI or API.market) and the n8n workflow explains the
API.market edits in its sticky note.

> **Gateway-only since the 2026-12-29 guard expansion (Smart Data API v1.8.4):** every `/v1/*`
> route on `hub.celldc.top` (paid routes and `/sample` paths — domain-enrich has been gateway-only
> since 2026-12-28) requires the gateway secret header (`x-api-market-gateway-secret`, or
> RapidAPI's `X-RapidAPI-Proxy-Secret`) and answers **HTTP 401 `gateway_secret_required`** without
> it. Use the API.market or RapidAPI gateway URL with your marketplace key, or the keyless x402
> pay-per-call alias (e.g. `/x402/domain-enrich` ($0.01) — full list below). The Apps Script sample
> tests and the n8n workflows go through your chosen gateway with your key.

## Get an API key (free tier)

| Template / API | RapidAPI (Public / Live) | API.market | Key header |
| --- | --- | --- | --- |
| Shopify Store Spy | [Shopify Store Spy & E-commerce Intelligence API](https://rapidapi.com/%EA%B9%80%EA%B1%B4%EC%97%BD/api/shopify-store-spy-e-commerce-intelligence-api) · free 100 req/month | [smart-data-api store](https://api.market/store/smart-data-api) · product slug `shopify-store-spy-api` | `x-rapidapi-key` / `x-api-market-key` |
| ATS Job Signals | [ATS Job Signals & Hiring Feed API](https://rapidapi.com/%EA%B9%80%EA%B1%B4%EC%97%BD/api/ats-job-signals-hiring-feed-api) · free 100 req/month | [smart-data-api store](https://api.market/store/smart-data-api) · product slug `ats-job-signals-api` · **Live** | `x-rapidapi-key` / `x-api-market-key` |
| US Market, SEC & Macro Feed | [US Market, SEC & Macro Feed API](https://rapidapi.com/%EA%B9%80%EA%B1%B4%EC%97%BD/api/us-market-sec-macro-feed-api) · free 100 req/month | [US Market, SEC & Macro Feed API](https://api.market/store/smart-data-api/smart-data-api) · **Live** · listing slug `smart-data-api` | `x-rapidapi-key` / `x-api-market-key` |
| B2B Domain Enrichment & Tech-Stack Spy | [B2B Domain Enrichment & Tech-Stack Spy API](https://rapidapi.com/%EA%B9%80%EA%B1%B4%EC%97%BD/api/b2b-domain-enrichment-tech-stack-spy-api1) · **Public** · free 100 req/month | [smart-data-api store](https://api.market/store/smart-data-api) · product slug `b2b-domain-enrich-api` (listing in review — the product page opens once approved) | `x-rapidapi-key` / `x-api-market-key` (hub Direct is gateway-only) |
| SaaS Pricing & Changelog Monitor | [SaaS Pricing & Changelog Monitor API](https://rapidapi.com/%EA%B9%80%EA%B1%B4%EC%97%BD/api/saas-pricing-changelog-monitor-api) · free 100 req/month | [smart-data-api store](https://api.market/store/smart-data-api) · product slug `saas-monitor-api` · **Live** | `x-rapidapi-key` / `x-api-market-key` |
| AI Agent Web Reader & llms.txt Parser | [AI Agent Web Reader & llms.txt Parser API](https://rapidapi.com/%EA%B9%80%EA%B1%B4%EC%97%BD/api/ai-agent-web-reader-llms-txt-parser-api) · **Public** · free 100 req/month | [smart-data-api store](https://api.market/store/smart-data-api) · product slug `web-reader-api` · **Live** | `x-rapidapi-key` / `x-api-market-key` |

Once you have a key: paste it into the sheet's **Settings!B2** (or menu → 🔑 Save API key
privately…) and pick `RapidAPI` / `API.market` in **Settings!B3** (every `/v1/*` route on the hub
is gateway-only since Smart Data API v1.8.4, so the Apps Script dropdown offers only RapidAPI and
API.market; a sheet still set to `Direct` shows a clear gateway-only error without making the
call). In n8n, create a **Header Auth** credential with the header name above.

## Sample paths (gateway-only)

Fixed sample paths — check the output shape before subscribing by calling them through your
marketplace gateway with your key (`…/v1/<path>/sample` + `x-api-market-key` or `x-rapidapi-key`;
a normal gateway request that may count against your plan). A direct call to `hub.celldc.top`
answers **HTTP 401 `gateway_secret_required`** since the 2026-12-29 guard expansion:

```bash
# → 401 gateway_secret_required without the gateway secret (gateway-only since v1.8.4)
curl -s 'https://hub.celldc.top/apps/smart-data-api/v1/shopify-spy/sample'   # Shopify Store Spy — www.tentree.com, 5 products
curl -s 'https://hub.celldc.top/apps/smart-data-api/v1/ats-jobs/sample'     # ATS Job Signals — greenhouse:stripe, 5 jobs
curl -s 'https://hub.celldc.top/apps/smart-data-api/v1/domain-enrich/sample' # B2B Domain Enrichment — linear.app (gateway-only since 2026-12-28)
curl -s 'https://hub.celldc.top/apps/smart-data-api/v1/saas-monitor/sample'  # SaaS Pricing & Changelog Monitor — linear.app
curl -s 'https://hub.celldc.top/apps/smart-data-api/v1/web-reader/sample'    # AI Agent Web Reader — https://apify.com/, Markdown + 3 JSON-LD items + llms.txt
```

The SEC & Macro Feed has no fixed sample route — the Apps Script's 🧪 Sample test (3 light calls)
calls these three routes through your gateway with your key (3 gateway requests that may count
against your plan); a direct hub call answers 401 `gateway_secret_required`:

```bash
# → 401 gateway_secret_required without the gateway secret (gateway-only since v1.8.4)
curl -s 'https://hub.celldc.top/apps/smart-data-api/v1/sec-form4?maxFilings=60&minTransactionUsd=50000&transactionCodes=P,S'
curl -s 'https://hub.celldc.top/apps/smart-data-api/v1/sec-13f?maxResults=10&sortBy=conviction'
curl -s 'https://hub.celldc.top/apps/smart-data-api/v1/macro-calendar?currencies=USD,EUR&windowDays=2&pastDays=1&maxEvents=10'
```

No key yet? Pay per call with the keyless x402 aliases listed under **More** below.

Captured real rows (offline, for the schema): [`samples/`](../samples).

## More

- Root README: [apify-quant-mcp-examples](../README.md) — Python examples, n8n workflows, MCP
  setup and the full API / Actor list.
- x402 pay-per-call aliases — 14 in all (USDC on Base): the template endpoints `/x402/shopify-spy`
  ($0.01), `/x402/ats-jobs` ($0.01), `/x402/domain-enrich` ($0.01), `/x402/saas-monitor` ($0.01),
  `/x402/web-reader` ($0.01), `/x402/sec-13f` ($0.01), `/x402/sec-form4` ($0.005),
  `/x402/macro-calendar` ($0.003), plus `/x402/congress-trades` ($0.005), `/x402/package-verdict`
  ($0.005), `/x402/github-velocity` ($0.003), `/x402/liquidation-clusters` ($0.01),
  `/x402/hyperliquid-whales` ($0.01), `/x402/dexscreener-rug` ($0.005) — discovery
  at `https://hub.celldc.top/apps/smart-data-api/.well-known/x402`.

Nothing in these folders stores a secret: keys live in your own Google Sheet / Apps Script
Properties or in an n8n credential.

## Packed bundle (optional, $12)

Want everything in one download? The **6 No-Code Automation Templates bundle** packs the six Apps
Scripts, the six n8n workflows and the six READMEs together with a **START_HERE** guide (3-step
setup, endpoint cheat sheet, marketplace and x402 links), a ready-to-paste AI customization
prompt and a customization checklist:

- **[6 No-Code Automation Templates — n8n + Google Sheets bundle · $12](https://kgycraft.gumroad.com/l/nocode-automation-templates-bundle)**

The template files in this folder stay free on GitHub under the MIT license — the bundle is an
optional convenience pack with the consolidated start guide and extras.
