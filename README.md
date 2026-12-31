# apify-quant-mcp-examples

Runnable examples for a set of **crypto / equity market-data and Korean local-data Actors on
Apify** — a Bollinger / volatility squeeze scanner, Hyperliquid whale tracking & funding-rate
scanner, DexScreener new-pairs rug-risk screening, a crypto liquidation map / liquidation
heatmap alternative, Naver Place & Naver Map (네이버 플레이스 · 네이버 지도) Korean local business
leads, SEC Form 4 insider buying, prediction-market (Polymarket × Kalshi) arbitrage, a macro
economic-calendar guard, a US Congress stock-trades feed, a GitHub trending star-velocity
scanner, SEC 13F institutional flows and a package slopsquat verdict.

Every example talks to the public [Apify API](https://docs.apify.com/api/v2) or the
[Apify MCP server](https://mcp.apify.com), so the same Actors can be run from a cron job, a Python
strategy loop, n8n, Claude Desktop, Cursor, or any other MCP client.

**What is live right now**

- **Apify Store, public (1–5)** — builds **0.1.9 · 1.0.9 · 1.0.8 · 1.0.13 · 1.0.10** (deployed
  2026-12-28): `crypto-futures-squeeze-scanner` (Bollinger / volatility squeeze scanner),
  `naver-place-scraper` (네이버 플레이스 · 네이버 지도 search results → Korean local business leads),
  `hyperliquid-whale-funding-scanner` (Hyperliquid whale tracker · funding rate scanner),
  `dexscreener-momentum-rug-scanner` (DexScreener new pairs · rug score),
  `crypto-liquidation-cluster-scanner` (liquidation map · liquidation heatmap alternative) — the
  market-data Actors are also on **RapidAPI** and pay-per-call **x402** (below;
  `naver-place-scraper` is live as the Naver Place RapidAPI product).
- **RapidAPI, 9 products, Public/Live:** [Crypto Market & Whale Intelligence API](https://rapidapi.com/%EA%B9%80%EA%B1%B4%EC%97%BD/api/crypto-market-whale-intelligence-api) ·
  [US Market, SEC & Macro Feed API](https://rapidapi.com/%EA%B9%80%EA%B1%B4%EC%97%BD/api/us-market-sec-macro-feed-api) ·
  [Developer & Package Security API](https://rapidapi.com/%EA%B9%80%EA%B1%B4%EC%97%BD/api/developer-package-security-api) ·
  [Naver Place Korea Local Data API](https://rapidapi.com/%EA%B9%80%EA%B1%B4%EC%97%BD/api/naver-place-korea-local-data-api) ·
  [ATS Job Signals & Hiring Feed API](https://rapidapi.com/%EA%B9%80%EA%B1%B4%EC%97%BD/api/ats-job-signals-hiring-feed-api) ·
  [Shopify Store Spy & E-commerce Intelligence API](https://rapidapi.com/%EA%B9%80%EA%B1%B4%EC%97%BD/api/shopify-store-spy-e-commerce-intelligence-api) ·
  [B2B Domain Enrichment & Tech-Stack Spy API](https://rapidapi.com/%EA%B9%80%EA%B1%B4%EC%97%BD/api/b2b-domain-enrichment-tech-stack-spy-api1) ·
  [SaaS Pricing & Changelog Monitor API](https://rapidapi.com/%EA%B9%80%EA%B1%B4%EC%97%BD/api/saas-pricing-changelog-monitor-api) ·
  [AI Agent Web Reader & llms.txt Parser API](https://rapidapi.com/%EA%B9%80%EA%B1%B4%EC%97%BD/api/ai-agent-web-reader-llms-txt-parser-api)
  — free tier 100 requests/month.
- **API.market, 8 products Live:** [US Market, SEC & Macro Feed API](https://api.market/store/smart-data-api/smart-data-api)
  is **Live** (approved 2026-12-21) on the `smart-data-api` store; the same store carries
  `crypto-market-api`, `dev-package-security-api`, `naver-place-korea-api`, Shopify Store Spy
  (`shopify-store-spy-api`), ATS Job Signals (`ats-job-signals-api`), SaaS Pricing & Changelog
  Monitor (`saas-monitor-api`) and AI Agent Web Reader (`web-reader-api`) — all Live (approved
  through 2026-12-24). B2B Domain Enrichment (`b2b-domain-enrich-api`) is still in review.
- **AgentCent x402, 14 paid endpoints:** `https://hub.celldc.top/apps/x402-router` (catalog of
  296 services, 287 verified, 9 failing, 56 origins as of 2026-12-29; our 14 endpoints registered as
  `verified`, 100/100) and the MCP servers
  `x402-router-mcp@0.1.7` (`npx -y x402-router-mcp`, listed in
  [MobinX/awesome-mcp-list](https://github.com/MobinX/awesome-mcp-list#-search)) and
  `x402-arcade-mcp@0.1.1` (`npx -y x402-arcade-mcp`, the 402 ARCADE game MCP).
- **Apify Store, not listed yet (6–12):** built and runnable by name, but the Apify free plan
  allows 5 public listings per 30 days, so 6–12 stay private for now. The same logic is live today
  through the RapidAPI products and the x402 endpoints.

- `examples/` — eleven Python scripts (official `apify-client` SDK, with a plain `requests` fallback)
  that run an Actor, print a table and save **JSON + CSV**.
- `n8n/` — six importable n8n workflows (whale alerts, insider cluster-buy alerts,
  prediction-market arbitrage, macro pause windows, Congress cluster buys, GitHub breakouts).
- `nocode-templates/` — **no-code templates for non-developers** (Google Sheets Apps Script +
  importable n8n workflow + guide each; every `/v1/*` route on the hub is gateway-only since the
  2026-12-29 guard expansion (Smart Data API v1.8.4), so the sample paths answer HTTP 401
  `gateway_secret_required` without the gateway secret and need your marketplace gateway key —
  see [`nocode-templates/README.md`](nocode-templates/README.md)):
  - `shopify-spy/` — type Shopify domains → catalog size, new products in 30 days, price range,
    discounts, sold-out %, installed apps & pixels, PII-filtered business emails via the
    [Shopify Store Spy & E-commerce Intelligence API](https://rapidapi.com/%EA%B9%80%EA%B1%B4%EC%97%BD/api/shopify-store-spy-e-commerce-intelligence-api)
    (`/v1/shopify-spy`; [API.market](https://api.market/store/smart-data-api) slug
    `shopify-store-spy-api`). Sample path (gateway-only — 401 `gateway_secret_required` without the
    gateway secret): `https://hub.celldc.top/apps/smart-data-api/v1/shopify-spy/sample`
  - `ats-job-signals/` — type Greenhouse / Lever / Ashby company boards → openings, new roles in
    7 / 30 days, posting rate, remote %, top department and a `surge` / `active` / `steady` hiring
    signal via the [ATS Job Signals & Hiring Feed API](https://rapidapi.com/%EA%B9%80%EA%B1%B4%EC%97%BD/api/ats-job-signals-hiring-feed-api)
    (`/v1/ats-jobs`; [API.market](https://api.market/store/smart-data-api) slug
    `ats-job-signals-api` — Live). Sample path (gateway-only — 401 `gateway_secret_required` without
    the gateway secret): `https://hub.celldc.top/apps/smart-data-api/v1/ats-jobs/sample`
  - `sec-macro-feed/` — SEC Form 4 insider trades, 13F institutional flows and the macro calendar
    guard on three tabs via the [US Market, SEC & Macro Feed API](https://rapidapi.com/%EA%B9%80%EA%B1%B4%EC%97%BD/api/us-market-sec-macro-feed-api)
    (`/v1/sec-form4`, `/v1/sec-13f`, `/v1/macro-calendar`; [API.market](https://api.market/store/smart-data-api/smart-data-api)
    — Live). Sample calls (3 light calls through your gateway with your key; no fixed sample route;
    gateway-only — 401 `gateway_secret_required` without the gateway secret):
    `https://hub.celldc.top/apps/smart-data-api/v1/sec-13f?maxResults=10&sortBy=conviction`
    and the light `/v1/sec-form4` / `/v1/macro-calendar` calls in the template README.
  - `domain-enrich/` — type company domains → mail provider (MX) & gateways, SPF / DMARC / DKIM,
    DNS provider & CAA, tech stack, SaaS signals (TXT verification tokens + CNAME subdomains), TLS
    issuer / expiry / days left, social links and PII-filtered role emails via the
    [B2B Domain Enrichment & Tech-Stack Spy API](https://rapidapi.com/%EA%B9%80%EA%B1%B4%EC%97%BD/api/b2b-domain-enrichment-tech-stack-spy-api1)
    (`/v1/domain-enrich`; Smart Data API v1.6.0 — v1.8.3 adds recursive SPF expansion
    (`lookupCount`, `lookupLimit`, `exceedsLimit`, `expansionStatus`, `expandedIncludes[]`);
    the live hub reports v1.8.4;
    [API.market](https://api.market/store/smart-data-api) slug `b2b-domain-enrich-api` — listing in
    review; **direct hub calls are gateway-only since 2026-12-28** — `/v1/domain-enrich` and
    `/v1/domain-enrich/sample` need the gateway secret header (`x-api-market-gateway-secret`, or
    RapidAPI's `X-RapidAPI-Proxy-Secret`) or answer **HTTP 401 `gateway_secret_required`**, so
    external callers use the **API.market / RapidAPI gateway URL** or the keyless x402 pay-per-call
    alias `/x402/domain-enrich` ($0.01). Apify Actor 15 `kgy7247/domain-enrich` is in the private
    queue.
  - `saas-monitor/` — type competitor SaaS domains → auto-discovered pricing page, plan tiers &
    prices, billing hints, `pricingHash`, changelog RSS/Atom latest entries & `changelogHash`,
    `/llms.txt`; change detection against the stored hashes + Changes log and Slack alert via the
    [SaaS Pricing & Changelog Monitor API](https://rapidapi.com/%EA%B9%80%EA%B1%B4%EC%97%BD/api/saas-pricing-changelog-monitor-api)
    (`/v1/saas-monitor`; Smart Data API v1.7.0 — the live hub reports v1.8.4;
    [API.market](https://api.market/store/smart-data-api) slug `saas-monitor-api` — Live;
    Apify Actor 16 is in the private queue; the hub route `/v1/saas-monitor` (and `/sample`) is
    gateway-only — 401 `gateway_secret_required` without the gateway secret). Sample path:
    `https://hub.celldc.top/apps/smart-data-api/v1/saas-monitor/sample`
  - `web-reader/` — type public page URLs → noise-removed LLM-ready Markdown, structured metadata,
    JSON-LD schema.org items, `/llms.txt` probe and content links via the
    [AI Agent Web Reader & llms.txt Parser API](https://rapidapi.com/%EA%B9%80%EA%B1%B4%EC%97%BD/api/ai-agent-web-reader-llms-txt-parser-api)
    (`/v1/web-reader`; Smart Data API v1.8.0 — v1.8.3 adds native `Accept: text/markdown`
    negotiation (`sourceFormat: "markdown"`, `metadata.frontmatter`, `preferMarkdown`) and the
    live hub reports v1.8.4; [API.market](https://api.market/store/smart-data-api)
    slug `web-reader-api` — Live; Apify Actor 17 `kgy7247/web-reader` is in the private queue; the
    hub route `/v1/web-reader` (and `/sample`) is gateway-only — 401 `gateway_secret_required`
    without the gateway secret). Sample path:
    `https://hub.celldc.top/apps/smart-data-api/v1/web-reader/sample`
- `samples/` — **real rows** captured from live runs, so you can see the schema before spending
  a cent.

> Nothing here is financial advice. These Actors read public market data; they do not place
> orders, do not touch anyone's account, and never ask for exchange API keys.

---

## The Actors

| # | Actor | What one row is | Price | Status |
| --- | --- | --- | --- | --- |
| 1 | [crypto-futures-squeeze-scanner](https://apify.com/kgy7247/crypto-futures-squeeze-scanner) | one symbol × exchange: Bollinger squeeze percentile (Bollinger / volatility squeeze scanner), funding rate + APR, open interest & 24h OI change, ATR, Donchian breakout | $0.001 start + **$0.015 / row** (min cap $0.02) | live |
| 2 | [naver-place-scraper](https://apify.com/kgy7247/naver-place-scraper) | one business from a 네이버 플레이스 / 네이버 지도 (Naver Place / Naver Map) search: name, category, road & lot address, phone, visitor & blog review counts, rating, GPS, booking link | $0.001 start + **$0.005 / row** (min cap $0.01) | live |
| 3 | [hyperliquid-whale-funding-scanner](https://apify.com/kgy7247/hyperliquid-whale-funding-scanner) | `whale_position` (a leaderboard wallet's open position), `market_funding` (Hyperliquid funding rate, APR vs Binance / Bybit + arb spread), `whale_consensus` | $0.001 start + **$0.015 / row** (min cap $0.03) | live |
| 4 | [dexscreener-momentum-rug-scanner](https://apify.com/kgy7247/dexscreener-momentum-rug-scanner) | one DEX pair (DexScreener new pairs, boosts or token search): price, liquidity, volume windows, buy/sell flow, pair age, boosts and a 0–100 **rug-risk score** with per-factor evidence | $0.001 start + **$0.005 / row** (min cap $0.01) | live |
| 5 | [crypto-liquidation-cluster-scanner](https://apify.com/kgy7247/crypto-liquidation-cluster-scanner) | crash-zone row (liquidation map / liquidation heatmap alternative): `liquidation_summary` (incl. `liquidationPctOfOpenInterest`, long / short — liquidation USD as % of open interest), `liquidation_cluster` (estimated/confirmed liquidation zones), `exchange_liquidation`, `liquidation_print` | $0.001 start + **$0.01 / row** (min cap $0.02) | live |
| 6 | `kgy7247/sec-form4-insider-trading-feed` | one SEC Form 4 line: insider, role, code, shares, price, value, 10b5-1 flag, lateness, signal score — plus `insider_cluster` rows | $0.001 start + **$0.005 / row** | not listed — live on RapidAPI `/v1/sec-form4` and x402 `/x402/sec-form4` |
| 7 | `kgy7247/polymarket-kalshi-arb-scanner` | one matched Polymarket × Kalshi pair: 0–100 match confidence, the hedge side, gross and net spread after fees, liquidity and both market links — plus `unmatched_market` rows | $0.001 start + **$0.003 / row** | not listed — not hosted (Polymarket blocked from the phone node) |
| 8 | `kgy7247/macro-economic-calendar-guard` | one release: `minutesUntil`, a ±N-minute High-impact risk window, `PAUSE_NEW_ENTRIES` / `CAUTION` / `NORMAL`, beat/miss surprise — plus a `surprise_index` row per currency | $0.001 start + **$0.0015 / row** | not listed — live on RapidAPI `/v1/macro-calendar` and x402 `/x402/macro-calendar` |
| 9 | `kgy7247/us-congress-stock-trades-feed` | one House/Senate PTR transaction: dollar band, disclosure delay, committee-jurisdiction match, bipartisan cluster flag and a 0–100 signal score | $0.001 start + **$0.004 / row** | not listed — live on RapidAPI `/v1/congress-trades` and x402 `/x402/congress-trades` |
| 10 | `kgy7247/github-trending-velocity-scanner` | one repo: stars/day, momentum, age, 0–100 velocity score, new-repo breakout flag, AI/MCP/LLM theme tags, license | $0.001 start + **$0.002 / row** | not listed — live on RapidAPI `/v1/github-velocity` and x402 `/x402/github-velocity` |
| 11 | `kgy7247/sec-13f-institutional-flow-feed` | one SEC 13F position: fund, ticker/CUSIP, `NEW`/`ADD`/`TRIM`/`EXIT`, estimated dollar flow, portfolio weight and a 0–100 `convictionScore` + `consensusAction` across funds | $0.001 start + **$0.005 / row** | not listed (RapidAPI + x402 live) |
| 12 | `kgy7247/package-slopsquat-verdict` | one npm/PyPI package name: `safe` / `suspicious` / `typosquat-risk` / `not-found-hallucination` verdict, 0–100 risk score, downloads, age and OSV vulnerabilities | $0.005 start + **$0.01 / row** | not listed (RapidAPI + x402 live) |

All twelve are pay-per-event Actors: you pay for the rows you actually receive. A run that returns
nothing costs only the start event, and symbols an exchange cannot serve are not charged.

> **Prices of Actors 1–5 (Apify Store, public).** Per-row prices shown above are the live Apify
> Store rates: Actors 1–3 are at the rates set on **2026-12-23**, and Actors 4–5 were cut on
> **2026-12-31** (Actor 4 $0.02 → $0.005 / row, Actor 5 $0.02 → $0.01 / row; start event $0.001 on
> every listing). "min cap" is Apify's `minimalMaxTotalChargeUsd` — the lowest `maxTotalChargeUsd`
> / `--max-charge` the Actor accepts (Actor 1 $0.02; Actor 2 `naver-place-scraper` $0.01; Actor 3
> $0.03; Actor 4 $0.01; Actor 5 $0.02). Check the live listing
> or `https://api.apify.com/v2/acts/kgy7247~<slug>` before budgeting a large run.

> **Status of 6–12.** Actors **1–5** are public on the Apify Store. Actors **6–12** are built and
> carry schemas plus real sample rows in this repo, but are **not listed on the Apify Store yet** —
> the Apify free plan allows 5 public listings per 30 days (the current month's slots are used by
> 1–5). The examples still call them by name (`kgy7247/…`) and need no change once they are listed;
> meanwhile the same logic is live on RapidAPI and x402 (next section). Actor 7 is the exception: its
> Polymarket leg is blocked from the Korean phone node that hosts the API, so it is not offered as a
> hosted product for now. **Actors 13–15** are the Smart Data API Actors — `shopify-store-spy`,
> `ats-job-signals` and `domain-enrich` (15) — and are also waiting in the private queue.

### Hosted now: RapidAPI and AgentCent (x402)

The same data is served from a phone node (`https://hub.celldc.top/apps/smart-data-api`) through two
paid channels that are live today:

**1. RapidAPI — 9 products, Public/Live** (free tier **100 requests/month**; paid plans
$9.99 / 2,500 · $29.99 / 15,000 · $79.99 / 100,000 — hard monthly caps)

| Product (RapidAPI hub) | Gateway host | Endpoints | From |
| --- | --- | --- | --- |
| [Crypto Market & Whale Intelligence API](https://rapidapi.com/%EA%B9%80%EA%B1%B4%EC%97%BD/api/crypto-market-whale-intelligence-api) | `crypto-market-whale-intelligence-api.p.rapidapi.com` | `/v1/crypto-squeeze` · `/v1/hyperliquid-whales` · `/v1/dexscreener-rug` · `/v1/liquidation-clusters` | Actors 1, 3, 4, 5 |
| [US Market, SEC & Macro Feed API](https://rapidapi.com/%EA%B9%80%EA%B1%B4%EC%97%BD/api/us-market-sec-macro-feed-api) | `us-market-sec-macro-feed-api.p.rapidapi.com` | `/v1/sec-13f` · `/v1/sec-form4` · `/v1/macro-calendar` · `/v1/congress-trades` | Actors 11, 6, 8, 9 |
| [Developer & Package Security API](https://rapidapi.com/%EA%B9%80%EA%B1%B4%EC%97%BD/api/developer-package-security-api) | `developer-package-security-api.p.rapidapi.com` | `/v1/package-verdict` · `/v1/github-velocity` | Actors 12, 10 |
| [Naver Place Korea Local Data API](https://rapidapi.com/%EA%B9%80%EA%B1%B4%EC%97%BD/api/naver-place-korea-local-data-api) | `naver-place-korea-local-data-api.p.rapidapi.com` | `/v1/naver-place` | Actor 2 |
| [ATS Job Signals & Hiring Feed API](https://rapidapi.com/%EA%B9%80%EA%B1%B4%EC%97%BD/api/ats-job-signals-hiring-feed-api) | `ats-job-signals-hiring-feed-api.p.rapidapi.com` | `/v1/ats-jobs` · `/v1/ats-jobs/sample` | Smart Data API (new) |
| [Shopify Store Spy & E-commerce Intelligence API](https://rapidapi.com/%EA%B9%80%EA%B1%B4%EC%97%BD/api/shopify-store-spy-e-commerce-intelligence-api) | `shopify-store-spy-e-commerce-intelligence-api.p.rapidapi.com` | `/v1/shopify-spy` · `/v1/shopify-spy/sample` | Smart Data API (new) |
| [B2B Domain Enrichment & Tech-Stack Spy API](https://rapidapi.com/%EA%B9%80%EA%B1%B4%EC%97%BD/api/b2b-domain-enrichment-tech-stack-spy-api1) | `b2b-domain-enrichment-tech-stack-spy-api1.p.rapidapi.com` | `/v1/domain-enrich` · `/v1/domain-enrich/sample` | Smart Data API (new) |
| [SaaS Pricing & Changelog Monitor API](https://rapidapi.com/%EA%B9%80%EA%B1%B4%EC%97%BD/api/saas-pricing-changelog-monitor-api) | `saas-pricing-changelog-monitor-api.p.rapidapi.com` | `/v1/saas-monitor` · `/v1/saas-monitor/sample` | Smart Data API (new) |
| [AI Agent Web Reader & llms.txt Parser API](https://rapidapi.com/%EA%B9%80%EA%B1%B4%EC%97%BD/api/ai-agent-web-reader-llms-txt-parser-api) | `ai-agent-web-reader-llms-txt-parser-api.p.rapidapi.com` | `/v1/web-reader` · `/v1/web-reader/sample` | Smart Data API (new) |

Every endpoint accepts the same options as a JSON `POST` body or comma-separated `GET` query
parameters:

```bash
curl -X POST 'https://developer-package-security-api.p.rapidapi.com/v1/package-verdict' \
  -H 'Content-Type: application/json' \
  -H 'x-rapidapi-key: YOUR_RAPIDAPI_KEY' \
  -H 'x-rapidapi-host: developer-package-security-api.p.rapidapi.com' \
  -d '{"packages":["express","reqeusts","react-ai-helper-utils"]}'
```

The response shape is the same as the Actor dataset (`rows[]` / `results[]`, `counts`,
`complete`, `warnings`) — see the captured rows in `samples/`. A `complete: false` response is a
partial result cut at the 24-second budget, shown with `warnings`.

**2. AgentCent x402 — pay-per-call USDC on Base**

- Router / catalog: **[hub.celldc.top/apps/x402-router](https://hub.celldc.top/apps/x402-router)** —
  296 services (287 verified, 9 failing, 56 origins) across 33 categories as of 2026-12-29; our 14
  endpoints are registered as `verified` (100/100).
- Discovery document (free): `https://hub.celldc.top/apps/smart-data-api/.well-known/x402`
- Each endpoint answers an unpaid request with **HTTP 402** and a base64 `PAYMENT-REQUIRED` header
  carrying the x402 v2 terms (`exact`, `eip155:8453`, USDC, amount, `payTo`). Send the signed
  payment in `PAYMENT-SIGNATURE` and get `200` plus a `PAYMENT-RESPONSE` receipt.

| x402 endpoint (GET) | Price per call | Same data as |
| --- | --- | --- |
| `/x402/liquidation-clusters` | $0.01 | `/v1/liquidation-clusters` (Actor 5) |
| `/x402/hyperliquid-whales` | $0.01 | `/v1/hyperliquid-whales` (Actor 3) |
| `/x402/dexscreener-rug` | $0.005 | `/v1/dexscreener-rug` (Actor 4) |
| `/x402/sec-13f` | $0.01 | `/v1/sec-13f` (Actor 11) |
| `/x402/sec-form4` | $0.005 | `/v1/sec-form4` (Actor 6) |
| `/x402/macro-calendar` | $0.003 | `/v1/macro-calendar` (Actor 8) |
| `/x402/congress-trades` | $0.005 | `/v1/congress-trades` (Actor 9) |
| `/x402/package-verdict?packages=…` | $0.005 | `/v1/package-verdict` (Actor 12) |
| `/x402/github-velocity` | $0.003 | `/v1/github-velocity` (Actor 10) |
| `/x402/shopify-spy` | $0.01 | `/v1/shopify-spy` (up to 5 stores per call) |
| `/x402/ats-jobs` | $0.01 | `/v1/ats-jobs` (up to 10 boards per call) |
| `/x402/domain-enrich` | $0.01 | `/v1/domain-enrich` (up to 5 domains per call) |
| `/x402/saas-monitor` | $0.01 | `/v1/saas-monitor` (one domain per call) |
| `/x402/web-reader` | $0.01 | `/v1/web-reader` (one URL per call) |

- **MCP:** `x402-router-mcp@0.1.7` — `npx -y x402-router-mcp`
  ([npm](https://www.npmjs.com/package/x402-router-mcp) · [GitHub](https://github.com/kgy7247/x402-router-mcp) ·
  [MobinX/awesome-mcp-list — 🔎 Search](https://github.com/MobinX/awesome-mcp-list#-search)
  (listed, merged 2026-12-27 via PR [#2287](https://github.com/MobinX/awesome-mcp-list/pull/2287)) ·
  Glama rated A · mcprush 99/100 · Stormproof · official MCP Registry
  `io.github.kgy7247/x402-router-mcp`). Four read-only tools:
  `search_x402_services`, `verify_x402_service`, `get_service_details`, `preview_futures_signal`.
  It moves no money — the agent discovers and verifies a service, then pays it directly.
- **402 ARCADE MCP:** `x402-arcade-mcp@0.1.1` — `npx -y x402-arcade-mcp`
  ([npm](https://www.npmjs.com/package/x402-arcade-mcp) · [GitHub](https://github.com/kgy7247/x402-arcade-mcp) ·
  official MCP Registry `io.github.kgy7247/x402-arcade-mcp` · mcprush 99/100 · Glama A · Stormproof)
  for the non-gambling [402 ARCADE](https://hub.celldc.top/apps/x402-arcade) reasoning-benchmark
  game — free sandbox play, Hall of Fame boards and optional paid runs (never holds a wallet).
- Also live on x402: the Binance futures scanner at `https://scanner.celldc.top`
  (`/v1/squeeze` $0.005, `/v1/funding` $0.003, free `/v1/*/sample`).

### How the per-row prices compare

Per-row prices of the public Actors (1–5) were raised on **2026-12-23** to match what one scored
row contains (formula results, not a raw scrape), then Actors 4–5 were cut on **2026-12-31** to
$0.005 and $0.01 per row to close the price gap with competing scrapers; the start event stays
$0.001. The competitor column is a typical listing on Apify Store, not a live quote — check the
listing before comparing.

| Market | This repo | Typical competitors on Apify Store |
| --- | --- | --- |
| Crypto futures squeeze (1) | $0.015 / row | funding/OI feeds are mostly subscription APIs |
| DexScreener pairs (4) | $0.005 / row | $0.0015–$0.005 / row for raw scrapers (+ $0.005–$0.05 start) |
| Liquidation clusters (5) | $0.01 / row | ~$0.005–$0.01 / row (Coinglass-style) |
| SEC Form 4 | $0.005 / row | $0.025 / row |
| Hyperliquid whales (3) | $0.015 / row | few direct equivalents — most whale feeds are subscription products |
| Prediction-market pairs (7) | $0.003 / row | prediction-market data is usually subscription-only or venue-specific |
| Macro calendar guard (8) | $0.0015 / row | economic-calendar APIs are typically monthly subscriptions |
| Congress trades (9) | $0.004 / row | most Congress-trade trackers are subscription products |
| GitHub trending velocity (10) | $0.002 / row | the trending page is free, but it never shows stars/day or repo age |

---

## Quick start (2 minutes, free)

1. **Create an Apify account** — no credit card needed. The **free plan includes $5 of usage per
   month**, which is enough to test the public Actors (1–5) properly. Actors 6–12 can be tried
today through the RapidAPI free tier (100 requests/month) or x402 instead:

   | Actor | Rows for $5 | Roughly |
   | --- | --- | --- |
   | 1 — futures squeeze | ~330 rows | ~33 runs of 10 symbols |
   | 3 — Hyperliquid whales | ~330 rows | ~11 whale snapshots (30 rows each) |
   | 4 — DexScreener | ~975 rows | ~39 runs of 25 pairs |
   | 5 — liquidation clusters | ~490 rows | ~49 single-coin liquidation maps |
   | 6 — SEC Form 4 | ~1,000 rows | ~20 market-wide scans |
   | 7 — prediction-market arb | ~1,600 rows | ~60 runs of 20 pairs |
   | 8 — macro calendar guard | ~3,300 rows | ~40 default weeks (≈ 80 rows each) |
   | 9 — Congress trades | ~1,200 rows | ~40 runs of 30 trades |
   | 10 — GitHub trending | ~2,400 rows | ~95 runs of 25 repos |
   | 11 — SEC 13F flows | ~1,000 rows | ~33 default runs (30 positions each) |
   | 12 — package slopsquat | ~500 verdicts | ~90 default runs (4 names) |

2. **Copy your API token** from [Console → Integrations](https://console.apify.com/account/integrations)
   and export it:

   ```bash
   export APIFY_TOKEN=apify_api_xxxxxxxxxxxxxxxx
   ```

3. **Install and run an example**:

   ```bash
   git clone https://github.com/kgy7247/apify-quant-mcp-examples.git
   cd apify-quant-mcp-examples
   python3 -m venv .venv && source .venv/bin/activate
   pip install -r requirements.txt

   python3 examples/01_crypto_futures_squeeze.py
   ```

   ```
   run tiLZRsj1luheShOu9 · 10 rows
   venue   symbol  price      fundingAPR%  OI 24h%  BB pct  atr%  squeeze
   ------  ------  ---------  -----------  -------  ------  ----  -------
   okx     SOL     57.04      9.67         -0.38    50.4    2.31  no
   gateio  SOL     57.05      5.25         2.35     50.4    2.28  no
   okx     BTC     45,694.2   10.54        1.13     63.7    2.44  no
   ...
   saved 10 rows -> out/01_crypto_futures_squeeze.json / out/01_crypto_futures_squeeze.csv
   ```

4. **Cap the cost of every run.** Each script takes `--max-charge` (USD) and passes it to Apify as
   `maxTotalChargeUsd`, so a run can never cost more than you allow. The default in each script is
   sized to cover its default input at the current per-row price:

   ```bash
   python3 examples/05_liquidation_clusters.py --max-charge 0.25   # ~24 rows × $0.01 + $0.001 start (default 21-row run ≈ $0.21)
   ```

   A cap below the Actor's minimum (`minimalMaxTotalChargeUsd`: $0.02 for Actor 1, $0.01 for
   Actor 2, $0.03 for Actor 3, $0.01 for Actor 4, $0.02 for Actor 5) is rejected by the API, so
   start from the script default and lower it only to the number of rows you actually want.

### Sharing your own inputs

`--input` merges any JSON on top of the script's defaults, so you only pass what changes:

```bash
python3 examples/01_crypto_futures_squeeze.py \
  --input '{"symbols": ["INJ", "SEI", "TIA"], "exchanges": ["okx"], "timeframe": "1h", "squeezeOnly": true}'

python3 examples/04_dexscreener_rug_scanner.py \
  --input '{"mode": "new_pairs", "chains": ["solana"], "maxPairAgeHours": 6, "minLiquidityUsd": 20000}'

python3 examples/06_sec_form4_cluster_buys.py \
  --input '{"onlyClusterBuys": true, "clusterWindowDays": 7}'

python3 examples/07_polymarket_kalshi_arb.py \
  --input '{"category": "crypto", "minConfidence": 75, "maxDaysToExpiry": 30}'

python3 examples/08_macro_calendar_guard.py \
  --input '{"currencies": ["USD", "EUR"], "impacts": ["High"], "windowDays": 1, "pastDays": 0, "onlyHighRiskWindow": true}'

python3 examples/09_congress_stock_trades.py \
  --input '{"bipartisanOnly": true, "transactionTypes": ["buy"], "clusterWindowDays": 21}'

python3 examples/10_github_trending_velocity.py \
  --input '{"since": "daily", "categoryFilter": ["ai-agents", "mcp", "llm"], "maxRepos": 30}'

python3 examples/11_sec_13f_flow.py \
  --input '{"tickers": ["NVDA", "MSFT", "AAPL"], "maxResults": 50}'

python3 examples/12_package_slopsquat_verdict.py \
  --input '{"packages": ["requests", "reqeusts", "lodash"], "ecosystem": "pypi"}'
```

---

## Use the Actors from an AI agent (MCP)

Each Actor is MCP-compatible: it has an input schema, an output schema and a dataset schema, so an
agent can call it with natural language and read the rows back. Two ways to connect.

### Claude Desktop — 1-minute setup

1. Create an Apify API token at [Console → Integrations](https://console.apify.com/account/integrations).
2. Open `claude_desktop_config.json` (macOS `~/Library/Application Support/Claude/`, Windows
   `%APPDATA%\Claude\`), paste the block below and replace `YOUR_APIFY_TOKEN` with your token.
3. Fully quit and reopen Claude Desktop — the tools appear under the tools (🔨) menu.

```json
{
  "mcpServers": {
    "apify": {
      "url": "https://mcp.apify.com?tools=kgy7247/crypto-futures-squeeze-scanner,kgy7247/hyperliquid-whale-funding-scanner,kgy7247/dexscreener-momentum-rug-scanner,kgy7247/crypto-liquidation-cluster-scanner,kgy7247/sec-form4-insider-trading-feed,kgy7247/polymarket-kalshi-arb-scanner,kgy7247/macro-economic-calendar-guard,kgy7247/us-congress-stock-trades-feed,kgy7247/github-trending-velocity-scanner,kgy7247/sec-13f-institutional-flow-feed,kgy7247/package-slopsquat-verdict",
      "headers": {
        "Authorization": "Bearer YOUR_APIFY_TOKEN"
      }
    }
  }
}
```

If your Claude Desktop build is unhappy with a remote server, use the local stdio server instead
(needs Node.js) — it takes the same token from the environment:

```json
{
  "mcpServers": {
    "apify": {
      "command": "npx",
      "args": [
        "-y",
        "@apify/actors-mcp-server",
        "--tools",
        "kgy7247/crypto-futures-squeeze-scanner,kgy7247/hyperliquid-whale-funding-scanner,kgy7247/dexscreener-momentum-rug-scanner,kgy7247/crypto-liquidation-cluster-scanner,kgy7247/sec-form4-insider-trading-feed,kgy7247/polymarket-kalshi-arb-scanner,kgy7247/macro-economic-calendar-guard,kgy7247/us-congress-stock-trades-feed,kgy7247/github-trending-velocity-scanner,kgy7247/sec-13f-institutional-flow-feed,kgy7247/package-slopsquat-verdict"
      ],
      "env": { "APIFY_TOKEN": "YOUR_APIFY_TOKEN" }
    }
  }
}
```

You can also skip the JSON entirely: install the **Apify plugin / custom connector** in Claude
Desktop and sign in with OAuth — same `https://mcp.apify.com` server, no token in a file.

### Cursor — 1-minute setup

Save this as `.cursor/mcp.json` in your project (or `~/.cursor/mcp.json` for every project), then
open **Cursor → Settings → MCP** and switch `apify` on:

```json
{
  "mcpServers": {
    "apify": {
      "url": "https://mcp.apify.com?tools=kgy7247/crypto-futures-squeeze-scanner,kgy7247/hyperliquid-whale-funding-scanner,kgy7247/dexscreener-momentum-rug-scanner,kgy7247/crypto-liquidation-cluster-scanner,kgy7247/sec-form4-insider-trading-feed,kgy7247/polymarket-kalshi-arb-scanner,kgy7247/macro-economic-calendar-guard,kgy7247/us-congress-stock-trades-feed,kgy7247/github-trending-velocity-scanner,kgy7247/sec-13f-institutional-flow-feed,kgy7247/package-slopsquat-verdict",
      "headers": {
        "Authorization": "Bearer ${env:APIFY_TOKEN}"
      }
    }
  }
}
```

`${env:APIFY_TOKEN}` reads the token from the environment Cursor was started in (export
`APIFY_TOKEN` first); if you would rather keep it in the file, replace it with `YOUR_APIFY_TOKEN`
the same way as the Claude Desktop block above.

### What the agent sees

Listing an Actor in the `tools` query parameter exposes it as a tool named
`{username}--{actor-name}`, for example:

| Tool name | Actor |
| --- | --- |
| `kgy7247--crypto-futures-squeeze-scanner` | 1 |
| `kgy7247--hyperliquid-whale-funding-scanner` | 3 |
| `kgy7247--dexscreener-momentum-rug-scanner` | 4 |
| `kgy7247--crypto-liquidation-cluster-scanner` | 5 |
| `kgy7247--sec-form4-insider-trading-feed` | 6 |
| `kgy7247--polymarket-kalshi-arb-scanner` | 7 |
| `kgy7247--macro-economic-calendar-guard` | 8 |
| `kgy7247--us-congress-stock-trades-feed` | 9 |
| `kgy7247--github-trending-velocity-scanner` | 10 |
| `kgy7247--sec-13f-institutional-flow-feed` | 11 |
| `kgy7247--package-slopsquat-verdict` | 12 |

Prompts that work as-is:

> *Use kgy7247--crypto-futures-squeeze-scanner on BTC, ETH and SOL across OKX and Gate.io with
> `squeezeOnly: true` and `squeezeThreshold: 15`. List the coins whose funding APR is above 20%
> and whose open interest grew in the last 24 hours.*

> *Call kgy7247--hyperliquid-whale-funding-scanner in `both` mode with `whaleLimit: 10`. Which coins
> do the top Hyperliquid whales hold net short right now, and where is the widest funding spread
> against Binance or Bybit?*

> *Use kgy7247--dexscreener-momentum-rug-scanner on `new_pairs` for Solana, maximum age 12 hours,
> minimum liquidity $20,000. Show only rows below risk score 25, sorted by 1-hour volume.*

> *Run kgy7247--crypto-liquidation-cluster-scanner for BTC and ETH with a 120-minute lookback. Give
> me the three closest confirmed liquidation zones on each side and how much notional sits there.*

> *Use kgy7247--sec-form4-insider-trading-feed with `onlyClusterBuys: true` for the last 7 days and
> summarise each cluster: company, tickers, how many insiders, total value, and whether the buys
> were 10b5-1 plan trades or open-market.*

> *Call kgy7247--polymarket-kalshi-arb-scanner in the `crypto` category with `minConfidence: 80` and
> `minSpreadPct: 0.5`. Rank matched pairs by net spread after fees and show both market links.*

> *Use kgy7247--macro-economic-calendar-guard for USD and EUR High-impact releases in the next 3 days.
> Which releases are inside a ±30 minute pause window right now, and what was the surprise on the
> released prints?*

> *Run kgy7247--us-congress-stock-trades-feed with `bipartisanOnly: true` for the last 14 days.
> Summarise each cluster buy: ticker, members, parties, dollar band and committee overlap.*

> *Call kgy7247--github-trending-velocity-scanner with `since: "daily"` and
> `categoryFilter: ["ai-agents", "mcp", "llm"]`. Show the top 10 repos by velocityScore with stars
> per day, age and breakout flag.*

> *Use kgy7247--sec-13f-institutional-flow-feed on the latest quarter for NVDA and MSFT. Which
> famous funds opened new positions, which added at least 50%, and what is the consensusAction and
> convictionScore for each ticker?*

> *Run kgy7247--package-slopsquat-verdict on `["express", "expres", "reqeusts", "react-ai-helper-utils"]`
> and list every name that is not `safe`, with its riskScore, similarTo and reasons before I install
> anything.*

Two things to tell the agent (or set yourself) when you care about spend:

- **Cost cap** — `callOptions.maxTotalChargeUsd` on an MCP run (e.g. `0.15`) works exactly like
  `--max-charge` in the Python examples. Public Actors 1–5 bill $0.005–$0.015 per row, so a $0.05
  cap only buys 3–9 rows; multiply the row limit you expect by the per-row price, then round up.
- **Row limits** — ask for a small `limit` / `whaleLimit` / `clusterLimit` first; the defaults are
  sized for a useful picture, not for a cheap test.

Billing note: MCP runs draw on the same Apify account and the same $5 monthly free credit, and the
agent sees the run IDs so you can audit every call in Console → Runs.

---

## The Python examples

| Script | Actor | Default input | Output |
| --- | --- | --- | --- |
| `examples/01_crypto_futures_squeeze.py` | 1 | BTC/ETH/SOL/XRP/DOGE × OKX + Gate.io, 4h | `out/01_crypto_futures_squeeze.{json,csv}` |
| `examples/03_hyperliquid_whales_funding.py` | 3 | top 5 leaderboard whales, ≤3 positions each | `out/03_hyperliquid_whales_funding.{json,csv}` |
| `examples/04_dexscreener_rug_scanner.py` | 4 | 25 trending-boost pairs, one row per token | `out/04_dexscreener_rug_scanner.{json,csv}` |
| `examples/05_liquidation_clusters.py` | 5 | BTC/ETH/SOL, 60-minute window, 4 zones each | `out/05_liquidation_clusters.{json,csv}` |
| `examples/06_sec_form4_cluster_buys.py` | 6 | market-wide open-market buys ≥ $50k, cluster rows on | `out/06_sec_form4_insider_trades.{json,csv}` |
| `examples/07_polymarket_kalshi_arb.py` | 7 | 400 Polymarket × 500 Kalshi events, confidence ≥ 80, net spread ≥ 0.5%, ≤ 20 pairs | `out/07_polymarket_kalshi_arb.{json,csv}` |
| `examples/08_macro_calendar_guard.py` | 8 | next 3 days + 1 back, High + Medium, ±30 min window, ≤ 40 events | `out/08_macro_calendar_guard.{json,csv}` |
| `examples/09_congress_stock_trades.py` | 9 | last 30 days, both chambers, ≥ $50k midpoint, ≤ 30 trades | `out/09_congress_stock_trades.{json,csv}` |
| `examples/10_github_trending_velocity.py` | 10 | daily trending + 15 new-repo discovery rows, ≤ 25 repos | `out/10_github_trending_velocity.{json,csv}` |
| `examples/11_sec_13f_flow.py` | 11 | the 10 preset famous funds, latest quarter, NEW/ADD/TRIM/EXIT, ≤ 30 positions by conviction | `out/11_sec_13f_flow.{json,csv}` |
| `examples/12_package_slopsquat_verdict.py` | 12 | `express`, `expres`, `reqeusts`, `react-ai-helper-utils` across npm + PyPI (`auto`) | `out/12_package_slopsquat_verdict.{json,csv}` |

Each script is standalone: copy one file into your own project and it still works. They need
`apify-client`; if it is not installed they fall back to `requests` and the
`run-sync-get-dataset-items` endpoint, which returns the rows in the same call.

```python
# the two lines that matter, if you want to write your own
from apify_client import ApifyClient
client = ApifyClient(os.environ["APIFY_TOKEN"])
run = client.actor("kgy7247/dexscreener-momentum-rug-scanner").call(
    run_input={"mode": "new_pairs", "chains": ["solana"], "maxPairAgeHours": 6},
    max_total_charge_usd=0.15,
)
rows = list(client.dataset(run.default_dataset_id).iterate_items())
```

### Where the data comes from

No exchange accounts, no API keys, no proxies: every Actor reads public endpoints and computes the
metrics itself.

| Actor | Public sources |
| --- | --- |
| 1 | OKX `www.okx.com`, Gate.io `api.gateio.ws` (defaults), Binance `fapi.binance.com`, Bybit `api.bybit.com` |
| 3 | Hyperliquid `stats-data.hyperliquid.xyz` leaderboard + `api.hyperliquid.xyz/info` (`clearinghouseState`, `metaAndAssetCtxs`, `predictedFundings`) |
| 4 | DexScreener `api.dexscreener.com` (boosts, token profiles, token batches, search) |
| 5 | OKX and Gate.io forced-liquidation feeds, Hyperliquid book/OI/funding, mark-price candles |
| 6 | SEC EDGAR latest-filings feed + Form 4 XML, at ≤ 6 requests/s |
| 7 | Polymarket `gamma-api.polymarket.com` + live CLOB book, Kalshi Trade API v2 + series search |
| 8 | ForexFactory weekly calendar feed, Nasdaq economic events (actuals), Federal Reserve FOMC calendar |
| 9 | House Clerk PTR PDFs (`disclosures-clerk.house.gov`), Senate eFD, `unitedstates/congress-legislators`, SEC EDGAR SIC codes |
| 10 | `github.com/trending`, GitHub `search/repositories` + repos API, repo page embedded JSON |
| 11 | SEC EDGAR 13F-HR filings (`data.sec.gov` / `www.sec.gov` Archives), OpenFIGI for CUSIP → ticker |
| 12 | npm registry + npm downloads API, PyPI JSON API, pypistats, OSV.dev — all public |

---

## n8n workflows

Six workflows live in `n8n/` and import as-is (**Workflows → Import from File**):

| File | Trigger | What it does |
| --- | --- | --- |
| `n8n/hyperliquid_whale_alert.json` | every 15 minutes | runs Actor 3 in `whales` mode (up to 30 rows, cap $0.50), keeps `whale_position` rows with notional ≥ $5,000,000, posts one Slack message per position (coin, side, size, entry → mark, liquidation distance, funding APR, explorer link) |
| `n8n/sec_form4_cluster_buy_alert.json` | `*/30 13-21 * * 1-5` (US market hours) | runs Actor 6 with `onlyClusterBuys: true`, keeps the `insider_cluster` rows, posts company, buyer count, total value, who bought, and a link to the company's Form 4 list |
| `n8n/polymarket_kalshi_arb_alert.json` | every 15 minutes | runs Actor 7 with `minConfidence: 80`, `minSpreadPct: 1`, `minLiquidityUsd: 10000`, keeps `cross_venue_pair` rows whose `isArbitrage` is true, posts the question, net spread after fees, hedge side and both market links |
| `n8n/macro_pause_window_alert.json` | every 5 minutes | runs Actor 8 for USD/EUR/JPY High-impact releases inside ±30 minutes, keeps `macro_event` rows where `tradingAction = PAUSE_NEW_ENTRIES`, posts the currency, title, release time and countdown |
| `n8n/congress_bipartisan_cluster_alert.json` | `0 12 * * 1-5` (weekdays 12:00 UTC) | runs Actor 9 with `bipartisanOnly: true`, keeps one highest-scoring row per ticker, posts ticker, member count, buyers with party and size, score and filing link |
| `n8n/github_trending_breakout_alert.json` | `0 8 * * *` (daily 08:00 UTC) | runs Actor 10 daily with discovery on, keeps repos with `velocityScore` ≥ 80, posts one digest of the five hottest (stars, stars/day, category, breakout flag, link) |

### After importing

1. **Credential** — all six workflows use **Header Auth**. Create a credential of type *Header Auth*
   named `Apify API token` with:

   | Field | Value |
   | --- | --- |
   | Name | `Authorization` |
   | Value | `Bearer YOUR_APIFY_TOKEN` |

   Then pick it in the *Run …* HTTP Request node (the import leaves a placeholder).
2. **Slack** — set your channel in the *Post to Slack* node (the placeholder is `C0000000000` /
   `#trading-alerts`), and pick your Slack credential.
3. **Cost cap** — the cap is in each request URL (`?maxTotalChargeUsd=…`, between `0.05` and `0.50`).
   Edit it to taste; the workflow still runs, it just stops pushing rows at the cap.
4. **Test** — press *Execute Workflow* once, check the Slack message, then switch the workflow to
   **Active**.

Prefer polling to blocking? Replace `run-sync-get-dataset-items` with `runs` (returns a run
object), then add a *Wait* + *HTTP Request* on
`https://api.apify.com/v2/actor-runs/{runId}` until `status` is `SUCCEEDED`, and read
`defaultDatasetId`. The same shape works in Make, Zapier or a cron job — the run-sync endpoint is
a plain JSON array.

---

## No-code templates (Google Sheets + n8n)

Six copy-paste templates for non-developers, marketers and investors live in
[`nocode-templates/`](nocode-templates/README.md). Each has a Google Sheets Apps Script (menu
button), an importable n8n workflow, a step-by-step README, and a **sample path** (all gateway-only
since the 2026-12-29 guard expansion — Smart Data API v1.8.4: HTTP 401 `gateway_secret_required`
without the gateway secret).
They call the same Smart Data API endpoints sold on **RapidAPI** and **API.market** (free plans:
100 calls/month); every `/v1/*` route on the hub — paid routes and `/sample` paths, including
`/v1/domain-enrich` (gateway-only since 2026-12-28) — is gateway-only since 2026-12-29, so use the
API.market/RapidAPI gateway with your key, or the keyless x402 pay-per-call alias
(e.g. `/x402/shopify-spy` $0.01). The SaaS Pricing & Changelog Monitor and AI Agent Web Reader
templates no longer offer a `Direct` option; a sheet still set to `Direct` shows a gateway-only
error without making the call.

| Template | What you get | Sample path (gateway-only) | RapidAPI | API.market |
| --- | --- | --- | --- | --- |
| 🛍️ [Shopify Store Spy](nocode-templates/shopify-spy/README.md) | Domains → product counts, new (30d), price range, discount %, sold-out %, tech stack & pixels, PII-filtered business emails | [`/v1/shopify-spy/sample`](https://hub.celldc.top/apps/smart-data-api/v1/shopify-spy/sample) (gateway-only — 401 `gateway_secret_required` without the gateway secret) | [Shopify Store Spy & E-commerce Intelligence API](https://rapidapi.com/%EA%B9%80%EA%B1%B4%EC%97%BD/api/shopify-store-spy-e-commerce-intelligence-api) | [store](https://api.market/store/smart-data-api) · slug `shopify-store-spy-api` |
| 📊 [ATS Job Signals](nocode-templates/ats-job-signals/README.md) | Company boards (Greenhouse / Lever / Ashby) → openings, new (7d / 30d), postings per day, remote %, top department, hiring velocity `surge` / `active` / `steady` | [`/v1/ats-jobs/sample`](https://hub.celldc.top/apps/smart-data-api/v1/ats-jobs/sample) (gateway-only — 401 `gateway_secret_required` without the gateway secret) | [ATS Job Signals & Hiring Feed API](https://rapidapi.com/%EA%B9%80%EA%B1%B4%EC%97%BD/api/ats-job-signals-hiring-feed-api) | [store](https://api.market/store/smart-data-api) · slug `ats-job-signals-api` — Live |
| 📈 [US Market, SEC & Macro Feed](nocode-templates/sec-macro-feed/README.md) | Three tabs: Form 4 insider trades & clusters, 13F institutional flows with conviction scores, macro calendar + trading-pause guard | [`/v1/sec-13f`](https://hub.celldc.top/apps/smart-data-api/v1/sec-13f?maxResults=10&sortBy=conviction) · light [`/v1/sec-form4`](https://hub.celldc.top/apps/smart-data-api/v1/sec-form4?maxFilings=60&minTransactionUsd=50000&transactionCodes=P,S) · [`/v1/macro-calendar`](https://hub.celldc.top/apps/smart-data-api/v1/macro-calendar?currencies=USD,EUR&windowDays=2&pastDays=1&maxEvents=10) (3 light calls through your gateway with your key; gateway-only — 401 `gateway_secret_required` without the gateway secret) | [US Market, SEC & Macro Feed API](https://rapidapi.com/%EA%B9%80%EA%B1%B4%EC%97%BD/api/us-market-sec-macro-feed-api) | [store](https://api.market/store/smart-data-api/smart-data-api) · **Live** |
| 🧩 [B2B Domain Enrichment & Tech-Stack Spy](nocode-templates/domain-enrich/README.md) | Domains → mail provider (MX) & gateways, SPF / DMARC / DKIM, DNS / CAA, tech stack, SaaS signals (TXT tokens + CNAME subdomains), TLS issuer / expiry / days left, social links, PII-filtered role emails | [`/v1/domain-enrich/sample`](https://hub.celldc.top/apps/smart-data-api/v1/domain-enrich/sample) (gateway secret only — 401 `gateway_secret_required` without) | [B2B Domain Enrichment & Tech-Stack Spy API](https://rapidapi.com/%EA%B9%80%EA%B1%B4%EC%97%BD/api/b2b-domain-enrichment-tech-stack-spy-api1) | [store](https://api.market/store/smart-data-api) · slug `b2b-domain-enrich-api` (in review) · gateway-only (no keyless Direct) |
| 🔔 [SaaS Pricing & Changelog Monitor](nocode-templates/saas-monitor/README.md) | Competitor SaaS domains → pricing page, plan tiers & prices, billing hints, `pricingHash`, changelog RSS/Atom latest entries & `changelogHash`, `/llms.txt`; change detection vs the stored hashes + Changes log & Slack alert | [`/v1/saas-monitor/sample`](https://hub.celldc.top/apps/smart-data-api/v1/saas-monitor/sample) (gateway-only — 401 `gateway_secret_required` without the gateway secret) | [SaaS Pricing & Changelog Monitor API](https://rapidapi.com/%EA%B9%80%EA%B1%B4%EC%97%BD/api/saas-pricing-changelog-monitor-api) | [store](https://api.market/store/smart-data-api) · slug `saas-monitor-api` — Live |
| 📖 [AI Agent Web Reader & llms.txt Parser](nocode-templates/web-reader/README.md) | Public page URLs → noise-removed LLM-ready Markdown, structured metadata, JSON-LD schema.org items, `/llms.txt` probe, content links; JSON_LD / Links tabs + optional Slack summary | [`/v1/web-reader/sample`](https://hub.celldc.top/apps/smart-data-api/v1/web-reader/sample) (gateway-only — 401 `gateway_secret_required` without the gateway secret) | [AI Agent Web Reader & llms.txt Parser API](https://rapidapi.com/%EA%B9%80%EA%B1%B4%EC%97%BD/api/ai-agent-web-reader-llms-txt-parser-api) | [store](https://api.market/store/smart-data-api) · slug `web-reader-api` — Live |

Template index, key headers and the full sample-path list: [`nocode-templates/README.md`](nocode-templates/README.md).

---

## samples/

Real rows, captured from live runs on **2026-12-17 – 18** (KST). Nothing here is synthetic: the
numbers are what the Actors returned that day, so you can inspect every field before running
anything.

| File | Actor | Rows | Captured in |
| --- | --- | --- | --- |
| `samples/01_crypto_futures_squeeze.json` | 1 | 6 (BTC/ETH/SOL × OKX + Gate.io) | run of 5 symbols × 2 exchanges |
| `samples/03_hyperliquid_whales_funding.json` | 3 | 5 (2 whale positions, 2 funding rows, 1 consensus) | `both` mode run, 14 rows total |
| `samples/04_dexscreener_rug_scanner.json` | 4 | 3 (LOW / MEDIUM / HIGH risk) | `trending_boosts`, top feed |
| `samples/05_liquidation_clusters.json` | 5 | 5 (one of each `recordType`) | default 20-symbol-format run, 172 rows |
| `samples/06_sec_form4_cluster_buys.json` | 6 | 3 (a buy, a sale, a cluster) | market-wide run, 45 trades + 1 cluster |
| `samples/07_polymarket_kalshi_arb.json` | 7 | 5 (4 pairs: hedged arbitrage + a non-arb pair, 1 unmatched market) | default run (16 pairs) + unmatched row from a 30-row run |
| `samples/08_macro_calendar_guard.json` | 8 | 6 (pause window, caution, released beat, released miss, 2 surprise-index rows) | default run, 77 rows |
| `samples/09_congress_stock_trades.json` | 9 | 5 (House + Senate: bipartisan cluster, committee overlaps, a sell) | default run, 300 rows |
| `samples/10_github_trending_velocity.json` | 10 | 4 (2 new-repo discovery breakouts, 2 trending rows) | default run, 10 rows |
| `samples/11_sec_13f_flow.json` | 11 | 5 (NEW, ADD, TRIM, EXIT + an option position) | top conviction rows of a 300-row run, 2026-Q3 |
| `samples/12_package_slopsquat_verdict.json` | 12 | 4 (`safe`, `typosquat-risk`, 2 `not-found-hallucination`) | 6-verdict test run |

Wallet addresses in `samples/03` are public Hyperliquid leaderboard addresses, and the names,
companies and filings in `samples/06` and `samples/11` come from public SEC filings. `samples/07`–`10`
carry public prediction-market quotes, public calendar data, public congressional disclosures and
public GitHub repository metadata, and `samples/12` carries public npm/PyPI registry and OSV data.
They are part of the data, not anyone's private information.

---

## Things the Actors honestly cannot do

- **Liquidation history is short.** Neither OKX nor Gate.io serves a 24-hour liquidation archive, so
  Actor 5 reports `coverageMinutes` on every row and `liquidationUsdPerHour` so symbols with
  different windows stay comparable. Smart Data API v1.8.3 / Apify Actor 5 build 1.0.10 also add
  `liquidationPctOfOpenInterest`, `longLiquidationPctOfOpenInterest` and
  `shortLiquidationPctOfOpenInterest` (liquidation USD ÷ open interest × 100, 4 decimals, `null`
  when open interest is missing) to `liquidation_summary`, `exchange_liquidation` and the
  `topByLiquidationUsd` rows — OI-normalised, so a small coin's cascade compares with BTC.
  Hyperliquid has no public liquidation feed at all — it contributes open interest, funding and
  book depth only.
- **"New pairs" is a firehose feed, not a chain scan.** Actor 4 hydrates the newest DexScreener
  token profiles and boosts, so tokens nobody boosted will not appear. Solana fills the list easily;
  Base, Ethereum and BSC are thinner.
- **Binance and Bybit refuse Apify's US runner IPs** (HTTP 451 / 403). Actor 1 keeps them as opt-in
  exchanges: select them and they are reported `unavailable` in the run summary, uncharged, while
  OKX and Gate.io keep going.
- **The risk score is a screen, not a verdict.** Actor 4 measures thin liquidity, brand-new pairs,
  paid boosts, sell pressure and price extremes. It does not read contracts, holders or taxes and
  never claims a token is a scam.
- **Cluster zones are a model.** Actor 5 estimates zones from leverage tiers, anchors and open
  interest; a zone is `confirmed` only when real liquidations already printed inside the band.
- **Cross-venue pairs are quotes, not free money.** Actor 7 matches the same event across two venues
  and prices a hedge from live books, but depth, market rules, one venue voiding a market and
  transfer friction decide whether an edge survives in size — check `matchConfidence`, `notes`,
  `legs` and both market rules first.
- **Macro forecasts and actuals come from different feeds.** Actor 8 merges the ForexFactory
  schedule with Nasdaq actuals; about seven in ten forecast-carrying releases match, and the rest
  keep `actual: null` rather than borrowing a neighbouring number. The impact grading is a title
  heuristic, and `PAUSE_NEW_ENTRIES` is a calendar rule, not advice.
- **Congress disclosures are late, banded and mostly clean.** Actor 9 reads scanned House PTRs only
  when they have a text layer (skipped ones are named in warnings), amounts are the filed bands
  (midpoints are estimates), committee overlap is a jurisdiction match and not evidence of
  wrongdoing, and the roster is today's, not the roster on the trade date.
- **GitHub trending is a small, shifting page.** Actor 10 sees whatever `github.com/trending` lists
  that day (11–25 rows), adds a bounded discovery search, and tags themes with heuristics; anonymous
  GitHub API quotas can leave `license` or `lastPushedAt` null on `html`-enriched rows.
- **13F filings are quarterly and lag 45 days.** Actor 11 compares each fund's latest 13F-HR with
  its previous one, so the newest quarter can be up to 45 days old, a position's dollar flow is an
  estimate (share change × reported quarter-end price) and a long/short or options book shows up
  as reported lines, not as a view on the stock. `ticker` comes from OpenFIGI and can be null when a
  CUSIP has no match; use `cusip` as the primary key.
- **A package verdict is a risk screen, not a safety certificate.** Actor 12 checks registry
  existence, edit distance to ~250 well-known names, registration age, downloads, maintainers,
  deprecation and OSV; it does not read the package's code, install scripts or transitive
  dependencies. A `safe` verdict (exact match to a well-known package, low risk) still deserves a
  look at `reasons` before installing.

---

## Repo layout

```
README.md
LICENSE                       MIT
requirements.txt
.gitignore
examples/
  01_crypto_futures_squeeze.py
  03_hyperliquid_whales_funding.py
  04_dexscreener_rug_scanner.py
  05_liquidation_clusters.py
  06_sec_form4_cluster_buys.py
  07_polymarket_kalshi_arb.py
  08_macro_calendar_guard.py
  09_congress_stock_trades.py
  10_github_trending_velocity.py
  11_sec_13f_flow.py
  12_package_slopsquat_verdict.py
n8n/
  hyperliquid_whale_alert.json
  sec_form4_cluster_buy_alert.json
  polymarket_kalshi_arb_alert.json
  macro_pause_window_alert.json
  congress_bipartisan_cluster_alert.json
  github_trending_breakout_alert.json
nocode-templates/
  README.md
  shopify-spy/
    README.md
    google-sheets-apps-script.gs
    n8n-shopify-spy-workflow.json
  ats-job-signals/
    README.md
    google-sheets-apps-script.gs
    n8n-ats-signals-workflow.json
  sec-macro-feed/
    README.md
    google-sheets-apps-script.gs
    n8n-sec-macro-workflow.json
  domain-enrich/
    README.md
    google-sheets-apps-script.gs
    n8n-domain-enrich-workflow.json
  saas-monitor/
    README.md
    google-sheets-apps-script.gs
    n8n-saas-monitor-workflow.json
  web-reader/
    README.md
    google-sheets-apps-script.gs
    n8n-web-reader-workflow.json
samples/
  01_crypto_futures_squeeze.json
  03_hyperliquid_whales_funding.json
  04_dexscreener_rug_scanner.json
  05_liquidation_clusters.json
  06_sec_form4_cluster_buys.json
  07_polymarket_kalshi_arb.json
  08_macro_calendar_guard.json
  09_congress_stock_trades.json
  10_github_trending_velocity.json
  11_sec_13f_flow.json
  12_package_slopsquat_verdict.json
```

Your API token is never part of this repository: every script reads `APIFY_TOKEN` from the
environment, and the n8n workflows use an n8n credential.

## License

MIT — see [LICENSE](LICENSE). Market data belongs to the venues that publish it (OKX, Gate.io,
Binance, Bybit, Hyperliquid, DexScreener, SEC EDGAR, Polymarket, Kalshi, ForexFactory, Nasdaq, the
Federal Reserve, the House Clerk, the U.S. Senate eFD and GitHub); this repository only contains the
code and the sample rows it produced.
