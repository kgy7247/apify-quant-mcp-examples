# SaaS Pricing & Changelog Monitor — no-code templates (Google Sheets + n8n)

Two copy-paste templates that call the **SaaS Pricing & Changelog Monitor API**
(`GET` / `POST /v1/saas-monitor`) and turn a list of competitor SaaS domains into a
pricing-and-changelog watchtower:

- **`google-sheets-apps-script.gs`** — Google Sheets. Type competitor SaaS domains in column A,
  press a menu button, and the sheet fills with the auto-discovered **pricing page**, plan tiers
  and prices, billing hints, a SHA-256 **`pricingHash`**, the auto-discovered **changelog** page
  and its RSS/Atom feed, the latest changelog entries and a **`changelogHash`**, `/llms.txt`
  presence (AI-readiness signal) and change flags. The stored hashes are the state: the next run
  sends them back as `previousHash` / `previousChangelogHash`, so the API reports whether pricing or
  the changelog changed. Every detected change is appended to a **Changes** sheet (old hash → new
  hash) and, optionally, posted to a **Slack incoming webhook**. Optional **Plans** and
  **Changelog** tabs list every tier and changelog item. Includes a **sample test mode** that
  calls your marketplace gateway's `/v1/saas-monitor/sample` path with your key (the hub is
  gateway-only — see below).
- **`n8n-saas-monitor-workflow.json`** — n8n. **Manual / Schedule / Webhook** trigger → Config →
  Read previous hashes (Google Sheets) → Prepare targets → HTTP Request (one call per domain) →
  Clean fields + change detection → Google Sheets → **Slack digest**. Splits `Last good ... hash`
  (complete runs only) from `Last run status` / `Last run at` / `Last error` (every run), and adds
  `fetched_at` + `run_id` to each row.

No code, no browser, no server. It reads **public, keyless pages only** — the homepage, an
auto-discovered pricing page, an auto-discovered changelog page with its RSS/Atom feed, and
`/llms.txt`. No login, cookie, headless browser or API key is used.

> The same API is sold on **RapidAPI** and **API.market** (below). A free plan gives you
> **100 calls/month**, and **one call monitors one domain**. The hub's `/v1/saas-monitor` and
> `/v1/saas-monitor/sample` paths are **gateway-only since the 2026-12-29 guard expansion
> (Smart Data API v1.8.4)**: a direct call without the gateway secret answers **HTTP 401
> `gateway_secret_required`**, so use RapidAPI or API.market with your key (the `Direct` option was
> removed). The feature shipped in Smart Data API **v1.7.0** (the live hub reports
> `version: 1.8.4`); it is also **Apify Actor 16** (private queue) and the x402 alias
> `/x402/saas-monitor` ($0.01 USDC on Base).

---

## What you get (one row per domain)

Values below are from a real `/v1/saas-monitor/sample` response (2026-12-22 02:46 KST) — live
pricing and changelogs move every day. A second live call (`supabase.com`, same day: Free $0 ·
Pro $25 · Team $599 · Enterprise custom) is in the comparison column.

| Column | Example (`linear.app`) | Meaning |
| --- | --- | --- |
| Domain | `linear.app` | What you typed in column A (`https://supabase.com/pricing` is trimmed to the host for the call; the typed text stays in column A) |
| Status (n8n: Last run status) | OK | `OK`, `OK (changed)`, `OK (partial)`, `OK (partial, changed)`, `OK (sample)` or `Error: <code>` |
| Site title | Linear – Plan, build, and review software | Homepage `<title>` |
| Pricing page | https://linear.app/pricing | Auto-discovered pricing page (`paths.pricing` → `/pricing` → `/plans` → `/price` → homepage pricing link) |
| Plan count | 4 | Number of extracted plan tiers |
| Pricing tiers | Free $0 · Basic $10 (per user/month, annual) · Business $16 (per user/month, annual) · Enterprise custom (annual_only) | Name + price + period / billing note per tier (Supabase: Free $ 0 · Pro $ 25 · Team $ 599 (/ month) · Enterprise custom) |
| Billing hints | annual | `monthly` / `annual` hints found on the page (+ `annual discount: …` when mentioned) |
| Pricing hash (n8n: Last good pricing hash) | `ea8dd41a87…8540` (64 hex) | **`pricingHash`** = SHA-256 of the canonical pricing signal (currencies, billing hints, plans: name, price, currency, period, custom). Stable across marketing copy changes; changes when a tier or price changes. **This cell is the stored state** — the n8n workflow compares against it and replaces it only on a complete, error-free run |
| Pricing changed | Baseline / No / Yes / n/a | `Baseline` on the first run (no stored hash yet); afterwards the API's `pricing.changed` (true = the fresh hash differs from the stored one) |
| Changelog page | https://linear.app/changelog | Auto-discovered changelog page (`paths.changelog` → `/changelog` → `/releases` → `/updates` → `/blog/changelog` → `/whats-new` → homepage link) |
| Feed / source | RSS · https://linear.app/rss/changelog.xml | Feed format (`RSS` / `ATOM` / `HTML` fallback) and the feed URL |
| Latest release | 2026-12-17 | `latestReleaseDate` (UTC date) — or the date of the newest item |
| Latest changelog | The place where your team builds (2026-12-17) | Title of the newest changelog entry |
| Changelog hash (n8n: Last good changelog hash) | `0b66230c5a…1215` (64 hex) | **`changelogHash`** = SHA-256 of the latest changelog items (title, date, url). Changes when a new entry appears or the top entries change. **This cell is the stored state** — the n8n workflow compares against it and replaces it only on a complete, error-free run |
| Changelog changed | Baseline / No / Yes / n/a | `Baseline` on the first run; afterwards the API's `changelog.changed` |
| llms.txt | Yes · 4 section(s) · 186 link(s) · 18,253 bytes | `/llms.txt` presence + section / link / byte counts (an LLM / AI-agent readiness signal) |
| Notes | *(empty)* | Warnings, partial-response notice, "pricing page not found", baseline note |
| Last checked | 2026-12-22 02:55 | When the row was refreshed (your sheet's time zone). The n8n workflow stores this as `Last run at` (UTC ISO) and also writes `fetched_at` and `run_id` |

**n8n workflow state columns (21 columns, A:U)**

The n8n workflow splits the stored state from the latest run:

- `Last good pricing hash` / `Last good changelog hash` — replaced **only** by a complete, error-free
  response (`ok: true`, `complete !== false`, no `error`). Change detection always compares the
  fresh hash against the last good hash.
- `Last run status`, `Last run at`, `Last error` — rewritten on **every** run, including
  `Error: <code>` and `OK (partial)`.
- An `Error:` or `OK (partial)` run keeps the previous hashes, snapshot and change flags; only the
  run columns (plus `fetched_at` / `run_id`) change, so a partial fetch can never make the next
  complete fetch look like a price change.
- `fetched_at` (UTC ISO time the response was processed) and `run_id` (one id shared by all rows
  of the same execution) tell you which rows came from the same batch.

The Google Sheets (Apps Script) template keeps the original 18-column layout without these extra
state columns.

The templates also write three helper tabs:

- **Plans** — one row per pricing tier: `Domain`, `Tier`, `Price`, `Currency`, `Period`,
  `Period text`, `Price text`, `Billing note`, `Custom`, `Inferred` (replaced each run).
- **Changelog** — one row per changelog item: `Domain`, `Date`, `Title`, `URL`, `Summary`
  (replaced each run).
- **Changes** — append-only change log: `Detected at`, `Domain`, `Change type` (`Pricing` /
  `Changelog`), `Previous hash`, `New hash`, `Summary` (the new tiers or the new latest entry).

**Status values**

- `OK` — the API answered and nothing changed (or this was a baseline run)
- `OK (changed)` — `pricingHash` and/or `changelogHash` differs from the stored hash
- `OK (partial)` — `complete=false`: the ~24-second time budget was reached — retry later
- `Error: <code>` — the call failed (`blocked_host`, `invalid_target`, `missing_target`, `HTTP 502`
  for a DNS failure, `HTTP 429` quota, `HTTP 401` bad key, …); the message is in **Notes**

**How change detection works**

1. First run for a domain: the API returns `pricingHash` / `changelogHash` (no previous hash), and
   the templates store them in the row — **Pricing changed / Changelog changed = `Baseline`**.
2. Next run: the stored hashes are read from the row and sent as `previousHash` /
   `previousChangelogHash`. The API compares and returns `pricing.changed` / `changelog.changed`
   (`true` = differs). The flags become `Yes` / `No`, the row's hashes are updated to the new
   snapshot, and every `Yes` is appended to **Changes** (old → new hash + summary) and to Slack.
3. If a call fails or comes back partial (`OK (partial)`), the n8n workflow keeps the last good
   hashes, snapshot and change flags and only updates `Last run status` / `Last run at` /
   `Last error`; the next complete run still compares against the last good snapshot. (The Apps
   Script template keeps the previous hashes on a failed call the same way.)

> **Keep `maxChangelogItems` the same between runs.** `changelogHash` is computed over the returned
> items, so asking for 3 items on one run and 5 on the next changes the hash and shows a false
> `Yes`. The default is 5 in both templates.

---

## 1. Get an API key (2 minutes, free tier)

Pick **RapidAPI** or **API.market** — you can switch any time in **Settings!B3**
(Apps Script) or with the edits in the n8n sticky note. (The Apps Script dropdown offers only
RapidAPI and API.market — the `Direct` option was removed because the hub is gateway-only since
Smart Data API v1.8.4; a sheet still set to `Direct` shows a clear gateway-only error without
making the call.)

| | RapidAPI | API.market | Direct (hub) — gateway-only |
| --- | --- | --- | --- |
| Product | [SaaS Pricing & Changelog Monitor API](https://rapidapi.com/%EA%B9%80%EA%B1%B4%EC%97%BD/api/saas-pricing-changelog-monitor-api) | [Smart Data API store](https://api.market/store/smart-data-api) · product slug `saas-monitor-api` | `https://hub.celldc.top/apps/smart-data-api` |
| Free plan | free tier — 100 requests/month | Free Trial (see store) | not open — 401 `gateway_secret_required` without the gateway secret |
| Paid plans | listed on the product page | listed on the store page | — |
| Key header | `x-rapidapi-key` (plus `x-rapidapi-host`) | `x-api-market-key` | `x-api-market-gateway-secret` or `X-RapidAPI-Proxy-Secret` (hub gateways only) |
| Gateway URL | `https://saas-pricing-changelog-monitor-api.p.rapidapi.com/v1/saas-monitor` | `https://prod.api.market/api/v1/smart-data-api/saas-monitor-api/v1/saas-monitor` | `https://hub.celldc.top/apps/smart-data-api/v1/saas-monitor` (gateway-only — external callers use RapidAPI, API.market or x402) |

**RapidAPI steps** — open the product page → *Subscribe to Test* → pick the free plan → copy your
key from the API playground / *My Apps* (the `x-rapidapi-key` value).

**API.market steps** — open the store → *SaaS Pricing & Changelog Monitor API* product → subscribe
→ copy your key (`x-api-market-key`). *(Live on API.market; the same API is also live on
RapidAPI and behind the hub gateway.)*

**Direct steps** — **closed to external callers since 2026-12-29.** A direct call to
`https://hub.celldc.top/apps/smart-data-api/v1/saas-monitor` (or `/sample`) without the gateway
secret answers **HTTP 401 `gateway_secret_required`**. Pick **RapidAPI** or **API.market** in
**Settings!B3** instead (a sheet still set to `Direct` shows a gateway-only error without making
the call).

> Want to see real output before subscribing? Run the **sample test** in the Google Sheets
> template (menu → 🧪 Sample test (fixed linear.app)) — it calls your marketplace gateway's
> `/v1/saas-monitor/sample` path with your key (a free-plan key is enough; a normal gateway
> request that may count against your plan). The hub's own sample URL
> `https://hub.celldc.top/apps/smart-data-api/v1/saas-monitor/sample` (fixed domain `linear.app`)
> is gateway-only since Smart Data API v1.8.4: a direct call answers **HTTP 401
> `gateway_secret_required`**. No key yet? Pay per call at
> `https://hub.celldc.top/apps/smart-data-api/x402/saas-monitor` ($0.01 USDC on Base, needs an
> x402-capable client).

---

## 2. Template A — Google Sheets (about 3 minutes)

1. Open a new Google Sheet (**[sheets.new](https://sheets.new)**).
2. **Extensions → Apps Script**. Delete the placeholder code, paste the whole
   [`google-sheets-apps-script.gs`](google-sheets-apps-script.gs), click **Save** (💾).
3. Reload the Google Sheet tab. A new menu **🧩 SaaS Monitor** appears next to *Help*.
4. Menu **🧩 SaaS Monitor → 1. Set up sheets (first time)**. It creates five tabs:
   **Settings**, **Domains**, **Plans**, **Changelog**, **Changes**.
5. *(Preview first? After pasting your key in step 6, menu **🧩 SaaS Monitor → 🧪 Sample test
   (fixed linear.app)** calls the selected marketplace gateway's `/v1/saas-monitor/sample` path
   with your key — a normal gateway request that may count on your plan. One row (`linear.app`,
   fixed sample) lands in **Domains**, its 4 tiers in **Plans**, its 5 changelog items in
   **Changelog**, and the sample hashes are stored as the baseline for `linear.app`. The hub's own
   sample URL is gateway-only: HTTP 401 `gateway_secret_required`.)*
6. Paste your API key into **Settings!B2** (the yellow cell) and pick **RapidAPI** or
   **API.market** in **Settings!B3** — a key is required for every call, the sample included
   (the hub is gateway-only since Smart Data API v1.8.4). *(Optional, safer: menu → 🔑 Save API
   key privately… — the key is kept in this script's Properties, not in the sheet.)*
7. Type competitor SaaS domains in **Domains**, column A — one per row. These forms work:
   - `linear.app`, `supabase.com`, `posthog.com` — bare hostname
   - `https://supabase.com/pricing` — a URL is trimmed to its host (`supabase.com`) for the call
   - Do **not** type IP addresses, `localhost` or `.local` / `.internal` names — the script marks
     the row `Error: invalid_domain` before calling (and the API rejects them too: `blocked_host`).

   **One API call monitors one domain**; the script loops over the rows (about 1–2 s each).
8. Menu **🧩 SaaS Monitor → ▶ Run SaaS Monitor**. Results fill columns B–Q, the **Plans** /
   **Changelog** tabs are replaced, **Changes** gets one row per detected change, and
   **Settings!B22** shows the last-run summary (domains OK / errors / API calls / changes / rows).
   Optional: put a Slack **Incoming Webhook URL** in **Settings!B10** before running to get a
   change alert.

**Optional — a real button on the sheet:** Insert → Drawing → draw a button → *Save* → three-dot
menu → **Assign script** → `runSaasMonitor`. Click the button to run.

### Settings tab (Settings!)

| Cell | Default | What it does |
| --- | --- | --- |
| B2 | *(empty)* | API key — RapidAPI `x-rapidapi-key` or API.market `x-api-market-key` (required — the hub is gateway-only) |
| B3 | RapidAPI | Marketplace dropdown: `RapidAPI` or `API.market` (the `Direct` hub option was removed — gateway-only since v1.8.4) |
| B4 | TRUE | Include pricing (`includePricing`): pricing page, tiers, prices, billing hints, `pricingHash` |
| B5 | TRUE | Include changelog (`includeChangelog`): changelog page, RSS/Atom feed, latest items, `changelogHash` |
| B6 | TRUE | Include `/llms.txt` (`includeLlmstxt`) |
| B7 | 5 | `maxChangelogItems` (1–10): how many changelog items are returned and hashed — keep it the same between runs |
| B8 | TRUE | Write one row per tier to the **Plans** sheet |
| B9 | TRUE | Write one row per changelog item to the **Changelog** sheet |
| B10 | *(empty)* | Optional Slack Incoming Webhook URL — a short alert is POSTed when a change is detected |
| B11 | *(empty)* | Optional custom pricing path (e.g. `/plans`) — same host / root domain |
| B12 | *(empty)* | Optional custom changelog path (e.g. `/releases`) — same host / root domain |
| B13 | *(empty)* | Optional custom llms.txt path (e.g. `/llms.txt`) — same host / root domain |
| A22 / B22 | — | Last-run summary (domains OK, errors, API calls, changes, plan / changelog rows) |

**Slack alert setup (optional, 1 minute)** — create a Slack app → *Incoming Webhooks* → *Add New
Webhook to Workspace* → pick a channel → copy the URL → paste it into **Settings!B10**. When the
next run finds a `Yes`, the script posts:

```text
:bell: *SaaS Monitor* — 2 change(s) detected (2026-12-22 02:55)
• *linear.app* — Pricing changed: Free $0 · Basic $10 (per user/month, annual) · …
• *linear.app* — Changelog changed: The place where your team builds (2026-12-17)
```

The webhook URL is a secret — leave B10 empty on spreadsheets you share, or use your own copy.

**Good to know**

- **One API call = one domain**, so the free 100 calls/month covers 100 domain checks/month. Running
  10 competitors daily uses ~300 calls/month.
- **The stored hashes live in the Domains row** (columns H and N). Don't edit or delete them unless
  you want to reset a baseline. *Clear results* clears them (and the plans/changelog rows) but keeps
  your domain list, settings, key and the **Changes** history.
- **Rows are written as plain text** (number format `@`) so scraped titles/summaries cannot be
  interpreted as formulas; only Plan count (and the numeric Price column on **Plans**) stay numeric.
- **No data from logins or cookies.** Everything comes from public pages: the homepage, the pricing
  page, the changelog page + its RSS/Atom feed, and `/llms.txt`.
- **Caching:** responses are cached briefly (`cached`, `cacheAgeSec` in the JSON) so a repeated run
  is fast and cheap.
- **Sharing:** if other people can edit the spreadsheet, don't leave the key in B2 — use
  **🔑 Save API key privately…** and leave B2 empty. Don't share the Slack webhook URL either.
- **Apps Script time limit:** each domain takes about 1–2 s, but a slow site can take up to the
  API's ~24-second budget. For large lists (more than ~20 domains) split the list across two runs
  or use the n8n workflow.

---

## 3. Template B — n8n workflow (about 3 minutes)

[`n8n-saas-monitor-workflow.json`](n8n-saas-monitor-workflow.json) runs:
**Manual / Schedule (daily 08:00 UTC) / Webhook (`GET /webhook/saas-monitor`) → Config (domains +
options) → Read previous hashes (Google Sheets) → Prepare targets → HTTP Request (SaaS Monitor,
one call per domain) → Clean fields + change detection → Google Sheets (Domains, append-or-update)
→ Slack digest**.
The workflow compares every response against the stored **last good** hash. A failed call or an
`OK (partial)` response keeps the last good hashes (and the last good snapshot) and only refreshes
`Last run status`, `Last run at` and `Last error`.

1. In n8n: **Workflows → Import from File** → choose `n8n-saas-monitor-workflow.json`.
2. **API key credential** — create a **Header Auth** credential named `RapidAPI key`:

   | Field | Value |
   | --- | --- |
   | Name | `x-rapidapi-key` |
   | Value | your RapidAPI key |

   Then pick it in the **SaaS Monitor** HTTP Request node (the import leaves a placeholder).
3. **Google Sheets** — in your spreadsheet create a tab named **Domains** and paste this header
   row into row 1 (21 columns, A:U — the n8n layout):

   ```text
   Domain	Last run status	Site title	Pricing page	Plan count	Pricing tiers	Billing hints	Last good pricing hash	Pricing changed	Changelog page	Feed / source	Latest release	Latest changelog	Last good changelog hash	Changelog changed	llms.txt	Notes	Last error	Last run at	fetched_at	run_id
   ```

   Open **Read previous hashes** and **Save to Google Sheets**, pick the same spreadsheet (and your
   Google Sheets credential), and confirm the tab is `Domains`. **Save to Google Sheets** is
   *Append or Update* matched on **Domain**, so daily runs refresh the same rows. **Read previous
   hashes** reads the stored `Last good pricing hash` / `Last good changelog hash` cells so the next
   call can compare against the last good snapshot (it also falls back to the older `Pricing hash` /
   `Changelog hash` column names if you are updating a sheet from the first version).
4. **Domains** — open **Config (edit domains here)** and edit `domains`, comma-separated:
   `linear.app,supabase.com`. **One API call runs per domain** (the HTTP node fans out over the
   items), so a longer list just works — each domain is one metered call. The same node holds
   `includePricing`, `includeChangelog`, `includeLlmstxt` and `maxChangelogItems` (keep it the
   same between runs).
5. **Triggers** —
   - **Manual**: press **Execute workflow** to test.
   - **Schedule**: daily 08:00 UTC by default — edit the Schedule Trigger to change it.
   - **Webhook**: `GET https://<your-n8n>/webhook/saas-monitor?domains=stripe.com,linear.app`
     (or `?domain=linear.app`). A query value overrides the Config `domains` default. The webhook
     acknowledges immediately (`Workflow was started`); the rows and digest are still written.
6. **Slack (optional)** — open **Post digest to Slack**, pick your channel and Slack credential.
   Not using Slack? Right-click the node → **Deactivate** — the Google Sheets node runs before it,
   so rows are still saved.
7. Press **Execute workflow** once, check the Domains sheet and the Slack message, then switch
   the workflow to **Active**.

**Using API.market instead of RapidAPI** — three edits:

1. HTTP Request URL → `https://prod.api.market/api/v1/smart-data-api/saas-monitor-api/v1/saas-monitor`
2. Header Auth credential: change its header **Name** to `x-api-market-key` and its **Value** to
   your API.market key.
3. Delete the `x-rapidapi-host` header parameter from the HTTP Request node.

**Using the Direct hub** — no longer open to external callers: since the 2026-12-29 guard
expansion (Smart Data API v1.8.4) `/v1/saas-monitor` and `/v1/saas-monitor/sample` on
`hub.celldc.top` need the gateway secret header (`x-api-market-gateway-secret`, or RapidAPI's
`X-RapidAPI-Proxy-Secret`); without it the hub returns **HTTP 401 `gateway_secret_required`**.
Use the RapidAPI or API.market gateway URL above, or the x402 alias
`https://hub.celldc.top/apps/smart-data-api/x402/saas-monitor` ($0.01/call).

**Note:** the workflow sends one HTTP request per domain. The HTTP node is set to *Never Error*
and **Clean fields** converts a failed call (e.g. 401 invalid key, 429 quota, 400 `blocked_host`,
a plain-text `error code: 502`) into an `Error: <code>` row, so Slack tells you what went wrong
instead of silently posting nothing. A failed or partial row **never overwrites the last good
hashes** (or the last good snapshot): only `Last run status`, `Last run at` and `Last error` (plus
`fetched_at` / `run_id`) are refreshed, and the next complete run still compares against the last
good hash. `Last good pricing hash` / `Last good changelog hash` are replaced only when the
response is complete (`complete !== false`) and error-free.

---

## API reference (what the templates call)

Full OpenAPI: `https://hub.celldc.top/apps/smart-data-api/openapi.json`

### `GET /v1/saas-monitor` · `POST /v1/saas-monitor`

| Parameter | Type | Default | Description |
| --- | --- | --- | --- |
| `domain` | string | — (one of `domain` / `url` required) | SaaS domain to monitor, e.g. `linear.app` (one domain per call) |
| `url` | string | — | Same as `domain`, e.g. `https://supabase.com` — the origin is used, any path is ignored |
| `paths` | object / array / string | — | Custom paths on the same host/root domain: `{pricing, changelog, llms}` or `"/pricing,/releases"` |
| `pricingPath` | string | — | Custom pricing page path (e.g. `/plans`) |
| `changelogPath` | string | — | Custom changelog page path (e.g. `/releases`) |
| `llmsPath` | string | — | Custom llms.txt path (e.g. `/llms.txt`) |
| `previousHash` | string | — | A previous `pricingHash` (64-hex, optional `sha256:` prefix) to compute `pricing.changed` |
| `previousChangelogHash` | string | — | A previous `changelogHash` to compute `changelog.changed` |
| `includePricing` | boolean | `true` | Include the pricing analysis |
| `includeChangelog` | boolean | `true` | Include the changelog analysis |
| `includeLlmstxt` | boolean | `true` | Include the `/llms.txt` check |
| `maxChangelogItems` | integer | `5` | Maximum changelog items returned and hashed (1–10) |

`POST` takes the same options as a JSON body, e.g.
`{"domain":"supabase.com","previousHash":"<64-hex>","previousChangelogHash":"<64-hex>","maxChangelogItems":3}`.

**Sample and Direct hub calls are gateway-only (since Smart Data API v1.8.4, 2026-12-29 guard
expansion).** `/v1/saas-monitor` and `/v1/saas-monitor/sample` answer **HTTP 401
`gateway_secret_required`** without the gateway secret header (`x-api-market-gateway-secret` for
API.market, `X-RapidAPI-Proxy-Secret` for RapidAPI) — so external callers use the API.market or
RapidAPI gateway URL (sample path: `…/v1/saas-monitor/sample` with your `x-api-market-key`), or
the x402 route below. A direct hub call looks like this:

```bash
# fixed domain linear.app — → 401 gateway_secret_required without the gateway secret
curl -s 'https://hub.celldc.top/apps/smart-data-api/v1/saas-monitor/sample'
# → 401 gateway_secret_required without the gateway secret
curl -s 'https://hub.celldc.top/apps/smart-data-api/v1/saas-monitor?domain=supabase.com&maxChangelogItems=5'
# change detection: pass the hashes from a previous call (→ 401 without the gateway secret)
curl -s 'https://hub.celldc.top/apps/smart-data-api/v1/saas-monitor?domain=linear.app&previousHash=ea8dd41a87936323800b14c9ff62903a59f22059d77ffd51bb6b35b5d0688540&previousChangelogHash=0b66230c5a7e86ea77a8dd1692734afa815faa6ba0533aae11cd7f39cd7a1215&maxChangelogItems=5'
# → pricing.changed false, changelog.changed false (same hashes)
```

**Metered calls go through your marketplace key (RapidAPI — replace with your key):**

```bash
curl -s 'https://saas-pricing-changelog-monitor-api.p.rapidapi.com/v1/saas-monitor?domain=linear.app&includeChangelog=true&maxChangelogItems=5' \
  -H 'x-rapidapi-key: YOUR_RAPIDAPI_KEY' \
  -H 'x-rapidapi-host: saas-pricing-changelog-monitor-api.p.rapidapi.com'
```

**Example (API.market — replace with your key):**

```bash
curl -s 'https://prod.api.market/api/v1/smart-data-api/saas-monitor-api/v1/saas-monitor?domain=supabase.com' \
  -H 'x-api-market-key: YOUR_API_MARKET_KEY'
```

**x402 pay-per-call alias:** `GET https://hub.celldc.top/apps/smart-data-api/x402/saas-monitor`
— **$0.01 USDC on Base** (`amount 10000`, `category saas`), discovery at
`https://hub.celldc.top/apps/smart-data-api/.well-known/x402`.

**Response (trimmed from a real `/v1/saas-monitor/sample` response, 2026-12-22 — the sample
returns the single result at the top level as well):**

```json
{
  "ok": true,
  "endpoint": "saas-monitor",
  "version": "1.8.0",
  "sample": true,
  "complete": true,
  "counts": { "targets": 1, "targetsOk": 1, "plans": 4, "prices": 3, "changelogItems": 5, "llmsTxt": 1, "rows": 1 },
  "domain": "linear.app",
  "input": "linear.app",
  "url": "https://linear.app",
  "site": { "host": "linear.app", "finalUrl": "https://linear.app/", "httpStatus": 200, "title": "Linear – Plan, build, and review software", "description": "Linear is the product development system for teams and agents…", "redirects": [] },
  "llmsTxt": { "exists": true, "url": "https://linear.app/llms.txt", "status": 200, "bytes": 18253, "title": "Linear", "summary": "Linear is a purpose-built tool for planning and building products…", "sections": ["Website", "Learn", "Documentation", "Developers"], "sectionCount": 4, "linkCount": 186 },
  "pricing": {
    "found": true,
    "url": "https://linear.app/pricing",
    "discoveredVia": "default_path",
    "plans": [
      { "name": "Free", "price": 0, "currency": "USD", "period": null, "periodText": null, "priceText": "$0", "billingNote": null, "custom": false, "inferred": false },
      { "name": "Basic", "price": 10, "currency": "USD", "period": "month", "periodText": "per user/month", "priceText": "$10", "billingNote": "annual", "custom": false, "inferred": false },
      { "name": "Business", "price": 16, "currency": "USD", "period": "month", "periodText": "per user/month", "priceText": "$16", "billingNote": "annual", "custom": false, "inferred": false },
      { "name": "Enterprise", "price": null, "currency": null, "period": null, "periodText": null, "priceText": null, "billingNote": "annual_only", "custom": true, "inferred": false }
    ],
    "prices": [ { "amount": 0, "currency": "USD", "period": null, "raw": "$0" }, { "amount": 10, "currency": "USD", "period": "month", "raw": "$10" }, { "amount": 16, "currency": "USD", "period": "month", "raw": "$16" } ],
    "currencies": ["USD"],
    "tierNames": ["Free", "Basic", "Business", "Enterprise"],
    "billingHints": { "monthly": false, "annual": true, "annualDiscountMention": null },
    "pricingHash": "ea8dd41a87936323800b14c9ff62903a59f22059d77ffd51bb6b35b5d0688540",
    "pricingTextHash": "40d013992fe250ee745927364f871e81a280fd8f86d227f92a9533d7555e3aea",
    "changed": null,
    "previousHash": null,
    "previousHashMatched": null
  },
  "changelog": {
    "found": true,
    "url": "https://linear.app/changelog",
    "feedUrl": "https://linear.app/rss/changelog.xml",
    "source": "rss",
    "discoveredVia": "default_path",
    "latestReleaseDate": "2026-12-17T18:03:58.000Z",
    "items": [
      { "title": "The place where your team builds", "date": "2026-12-17T18:03:58.000Z", "url": "https://linear.app/changelog/2026-12-17-orbit-launches", "summary": "At Orbit, we introduced new ways to bring customer feedback, planning, coding agents, and review together in Linear.…" }
    ],
    "itemCount": 5,
    "changelogHash": "0b66230c5a7e86ea77a8dd1692734afa815faa6ba0533aae11cd7f39cd7a1215",
    "changed": null,
    "previousHash": null,
    "previousHashMatched": null,
    "githubReleasesHint": null
  },
  "pricingHash": "ea8dd41a87936323800b14c9ff62903a59f22059d77ffd51bb6b35b5d0688540",
  "changelogHash": "0b66230c5a7e86ea77a8dd1692734afa815faa6ba0533aae11cd7f39cd7a1215",
  "signals": { "hasPricingPage": true, "hasChangelog": true, "hasLlmstxt": true, "pricingChanged": null, "changelogChanged": null, "latestReleaseDate": "2026-12-17T18:03:58.000Z", "planCount": 4, "priceCount": 3 },
  "warnings": [],
  "notes": ["Public, keyless pages only: the homepage, an auto-discovered pricing page … an auto-discovered changelog page … with its RSS/Atom feed (HTML parsing as fallback), /llms.txt. No login, cookie, headless browser or API key is used."]
}
```

Read the mapped values from `pricing.*`, `changelog.*`, `llmsTxt.*`, `site.*`, and the top-level
`pricingHash` / `changelogHash` (the row columns above). `pricing.pricingTextHash` is a second hash
of the normalized price-bearing page text — handy if you want to catch copy changes too (the
templates don't store it).

**Limits & behaviour**

- **One domain per call** (`domain` or `url`). One missing domain answers HTTP 400
  `missing_target`.
- **Hash definitions:**
  `pricingHash` = SHA-256 of the canonical pricing signal JSON (currencies, billing hints, plans
  `[name, price, currency, period, custom]`) — stable across marketing copy changes, changes when
  tiers or prices change. `pricingTextHash` = SHA-256 of the normalized price-bearing page text
  lines. `changelogHash` = SHA-256 of the latest changelog items (`title`, `date`, `url`) — changes
  when a new entry appears or the top entries change; it covers the returned items, so keep
  `maxChangelogItems` consistent. `changed` is reported only when `previousHash` /
  `previousChangelogHash` is supplied: `true` means the fresh hash differs; `previousHashMatched`
  is the inverse.
- **Plan extraction:** a tier name (Free, Hobby, Personal, Starter, Basic, Pro, Plus, Team,
  Business, Scale, Growth, Enterprise, Custom, Pay-as-you-go, …) followed by the first `/mo`,
  `per user/month` or `/ month` amount in its card. Usage/overage prices (e.g.
  `Extra emails: $0.90 / 1,000`) are skipped. A Free tier without an explicit amount is
  `price: 0, inferred: true`. Custom / contact-sales tiers are `price: null, custom: true`.
- **Changelog discovery:** `paths.changelog` → `/changelog` → `/releases` → `/updates` →
  `/blog/changelog` → `/whats-new` → homepage link; the page's RSS 2.0 / Atom feed is read first
  (`source: rss | atom`), HTML parsing is the fallback. `githubReleasesHint` may carry a GitHub
  releases feed hint.
- **SSRF guard:** HTTPS only (default port 443), public hostnames only; IP addresses, `localhost`
  and `.local` / `.internal` names are rejected with HTTP 400 `blocked_host`; resolved addresses
  are checked against private/loopback/link-local ranges, connections pinned to the validated
  address, redirects re-validated (max 3), response size and time capped. Custom paths must stay on
  the same host / root domain — other hosts or `..` answer HTTP 400 `invalid_paths`.
- A response is cut at a **~24-second budget**; `complete: false` marks a response cut short.
- Responses are cached briefly (`cached`, `cacheAgeSec`).
- **HTTP errors:** `400 missing_target` / `invalid_target` / `blocked_host` / `invalid_paths` /
  `invalid_previous_hash`, `401` invalid API key (marketplace gateway), `429` rate limit / monthly
  quota, `502 dns_lookup_failed` / `dns_timeout` (the gateway may show this as a plain-text
  `error code: 502`), `504 deadline_exceeded`, `500` / `503` upstream unavailable.

---

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| `API key rejected (HTTP 401)` | Wrong key or wrong **Marketplace** selected in Settings!B3. RapidAPI keys go with RapidAPI, API.market keys with API.market. Make sure you subscribed (free plan is enough) |
| `HTTP 401 gateway_secret_required` | A direct hub call without the gateway secret. The hub is gateway-only since Smart Data API v1.8.4 — pick **RapidAPI** or **API.market** in Settings!B3 and use your key (or pay per call at `https://hub.celldc.top/apps/smart-data-api/x402/saas-monitor`, $0.01). A sheet still set to `Direct` shows this error; switch Settings!B3 to RapidAPI or API.market |
| `Rate limit or monthly quota reached (HTTP 429)` | You used the plan's monthly calls (free = 100). Wait for the reset or upgrade |
| `Error: blocked_host` | The API only accepts public hostnames — no IP addresses, `localhost`, `a..b` or `.local` / `.internal` names. Fix the domain in column A |
| `Error: invalid_domain` (Apps Script) | Same as above — the script catches it before spending a call |
| `Error: HTTP 502` / `Domain could not be reached (HTTP 502)` | DNS lookup failed for that host (typo or no DNS), or the domain's site did not answer. Check the spelling and retry later |
| `Error: invalid_paths` | A custom path in Settings!B11–B13 points to another host or contains `..` — use a path on the same host/root domain (e.g. `/plans`) |
| `Error: invalid_previous_hash` | A hash cell (H / N) was edited by hand and is not 64-hex. Clear that cell to re-baseline the domain |
| `Changelog changed = Yes` right after you changed `maxChangelogItems` | Expected — `changelogHash` covers the returned items. Set the old value back, or let this run store the new baseline |
| `OK (partial)` | `complete=false` — the 24-second budget was reached. Retry the domain later |
| Pricing page / changelog not found (`n/a`) | The site uses an unexpected path — set a custom path in Settings!B11–B13 (Apps Script) or add `pricingPath` / `changelogPath` as query parameters in the n8n HTTP node |
| Slack alert did not arrive | Check **Settings!B10** holds the full `https://hooks.slack.com/services/…` URL and the run summary in **Settings!B22** — a failed POST is listed in the alert box after the run |
| Google Sheets: menu missing | Reload the spreadsheet tab after saving the script (the menu is added `onOpen`) |
| n8n: `Read previous hashes` errors | The `Domains` tab is missing, or its name isn't exactly `Domains`. Create it with the header row from step 3 |
| n8n: Google Sheets node complains about columns | The `Domains` tab is missing the header row, or the tab name isn't `Domains` — paste the header row from step 3 above |
| n8n: Slack error | Pick a Slack credential + channel, or deactivate the **Post digest to Slack** node |
| n8n: webhook returns `Workflow was started` | Expected — the webhook acknowledges immediately; rows land in Google Sheets and the Slack digest is posted |

---

## Files in this folder

| File | What it is |
| --- | --- |
| [`google-sheets-apps-script.gs`](google-sheets-apps-script.gs) | Google Sheets Apps Script (menu: setup, run, sample test, private key, clear) |
| [`n8n-saas-monitor-workflow.json`](n8n-saas-monitor-workflow.json) | Importable n8n workflow (Manual / Schedule / Webhook → Config → Read previous hashes → Prepare targets → HTTP Request → Clean fields → Google Sheets → Slack) |
| [`README.md`](README.md) | This guide |

Nothing secret is stored in these files: the Apps Script reads the key from your own sheet or
Script Properties, and the n8n workflow uses an n8n credential (the hub's `Direct` mode is
gateway-only now, so use the RapidAPI or API.market credential).

## Related

- Repository home: [`apify-quant-mcp-examples`](../../README.md) — Python examples, n8n workflows
  and samples for the other Smart Data API endpoints and Apify Actors.
- API hub: `https://hub.celldc.top/apps/smart-data-api` — OpenAPI at `/openapi.json`, x402
  pay-per-call alias at `/x402/saas-monitor` ($0.01).
- RapidAPI: <https://rapidapi.com/%EA%B9%80%EA%B1%B4%EC%97%BD/api/saas-pricing-changelog-monitor-api>
- API.market: <https://api.market/store/smart-data-api> (product slug `saas-monitor-api` — Live)
- Free sample (gateway-only since 2026-12-29 — 401 `gateway_secret_required` without the gateway secret): `https://hub.celldc.top/apps/smart-data-api/v1/saas-monitor/sample`
- Apify Actor 16 (private queue)
- More no-code templates: [`nocode-templates/`](../README.md) — Shopify Store Spy, ATS Job Signals,
  US Market SEC & Macro Feed, B2B Domain Enrichment & Tech-Stack Spy, AI Agent Web Reader &
  llms.txt Parser
