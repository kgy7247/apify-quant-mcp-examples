# Shopify Store Spy — no-code templates (Google Sheets + n8n)

Two copy-paste templates that call the **Shopify Store Spy & E-commerce Intelligence API**
(`GET /v1/shopify-spy`) and turn a list of Shopify domains into a research sheet:

- **`google-sheets-apps-script.gs`** — Google Sheets. Type domains in column A, press a menu
  button, and the sheet fills with product counts, new products in the last 30 days, price
  range, discount %, sold-out %, installed apps & pixels, official business emails and social
  links. Includes a **sample test mode** that calls your marketplace gateway's
  `/v1/shopify-spy/sample` path with your key (the hub is gateway-only — see below).
- **`n8n-shopify-spy-workflow.json`** — n8n. Schedule Trigger → HTTP Request → field cleanup →
  **Google Sheets** row per store + optional **Slack** digest. Import and run.

No code, no browser, no server. Every row is one public Shopify store.

> The same API is sold on **RapidAPI** and **API.market** (below). A free plan gives you
> **100 calls/month**, and **one call can analyze up to 5 stores** — so 5 domains cost 1 call.
> The hub's sample path (`https://hub.celldc.top/apps/smart-data-api/v1/shopify-spy/sample`,
> fixed store `www.tentree.com`, 5 products) is **gateway-only since the 2026-12-29 guard
> expansion (Smart Data API v1.8.4)**: a direct call without the gateway secret answers
> **HTTP 401 `gateway_secret_required`**. Call it through your marketplace gateway with your key
> (a normal gateway request that may count against your plan), or pay per call at
> `https://hub.celldc.top/apps/smart-data-api/x402/shopify-spy` ($0.01).

---

## What you get (one row per store)

| Column | Example (`www.tentree.com`) | Meaning |
| --- | --- | --- |
| Store name | Tentree | Store title |
| Currency (n8n: Presentment currency) | USD | Presentment currency of the returned prices for your request region (`baseCurrency` is the store's own currency). The n8n workflow stores `Presentment currency`, `Base currency` and `Request region` right next to each other |
| Products analyzed | 5 | Products sampled from `/products.json` page 1 (`maxProducts`, 1–250; the sample path uses 5) |
| Catalog size | 1693 | Published product count the store itself reports (`/meta.json`) |
| New (30d) / Updated (30d) | 0 / 5 | Products created / updated in the last 30 days |
| Avg / Median / Min / Max price | 106.88 / 98 / 58 / 222.4 | Price statistics of the sample (each product counts with its lowest variant price) |
| Discounted % | 20 | Share of products on sale |
| Avg / Max discount % | 20 / 20 | Average and largest markdown |
| Sold out % | 0 | Share of products with no available variant |
| Latest product update | 2026-12-21 13:17 UTC | Most recent product update timestamp |
| Tech stack (apps & pixels) | Shopify, Klaviyo, Attentive, Google Tag Manager, Triple Whale, Yotpo … | Installed apps and marketing pixels detected on the storefront |
| Business emails | support@tentree.com | **PII-filtered**: only role-based business addresses (`support@`, `info@`, `hello@`, `sales@`, …) or store-domain addresses; free webmail (`gmail.com`, `naver.com`, …) and all phone numbers are dropped |
| Social links | instagram: https://www.instagram.com/tentree/ … | Official social profiles found on the storefront |
| Signals | recently active, email marketing stack, reviews app | `discountHeavy`, `soldOutPressure`, `recentlyActive`, `hasEmailMarketingStack`, `hasPaidAdPixels`, `hasReviewsApp` |
| Store URL | https://www.tentree.com | Storefront |
| Status / Error | OK · OK (partial) · Error: not_shopify | Per-store outcome |

> **n8n workflow columns (27 columns).** The n8n workflow stores the **presentment currency**,
> **base currency** and **request region** next to the prices, so a Shopify Markets localisation
> change (e.g. the same store returning USD one run and KRW the next) is not mistaken for a price
> move. `Request region` is the API's own value when the response returns one, otherwise the
> Config `requestRegion` label (e.g. `KR`), otherwise blank. Every row also carries `fetched_at`
> (UTC ISO time the response was processed) and `run_id` (one id shared by all rows of the same
> execution) so rows from the same batch can be traced. The Apps Script template keeps the
> original `Currency` and `Last checked` column names.

The Google Sheets template also writes an optional **Products** sheet (title, price range,
compare-at price, discount %, stock, variants, vendor, type, updated/created dates, URL).

---

## 1. Get an API key (2 minutes, free tier)

Pick one marketplace — the templates support both, and you can switch any time.

| | RapidAPI | API.market |
| --- | --- | --- |
| Product | [Shopify Store Spy & E-commerce Intelligence API](https://rapidapi.com/%EA%B9%80%EA%B1%B4%EC%97%BD/api/shopify-store-spy-e-commerce-intelligence-api) | [Smart Data API store](https://api.market/store/smart-data-api) · product slug `shopify-store-spy-api` |
| Free plan | **BASIC $0** — 100 requests/month | **Free Trial $0** — 100 calls, 7 days |
| Paid plans | PRO $9.99 / 2,500 · ULTRA $29.99 / 15,000 · MEGA $79.99 / 100,000 | Basic $9 / 2,000 · Pro $29 / 15,000 · Mega $79 / 100,000 |
| Key header | `x-rapidapi-key` (plus `x-rapidapi-host`) | `x-api-market-key` |
| Gateway URL | `https://shopify-store-spy-e-commerce-intelligence-api.p.rapidapi.com/v1/shopify-spy` | `https://prod.api.market/api/v1/smart-data-api/shopify-store-spy-api/v1/shopify-spy` |

**RapidAPI steps** — open the product page → *Subscribe to Test* → pick **BASIC (free)** →
copy your key from the API playground / *My Apps* (the `x-rapidapi-key` value).

**API.market steps** — open the store → *Shopify Store Spy* product → subscribe (Free Trial or
Basic) → copy your key (`x-api-market-key`). *(The API.market product page goes live once the
listing is approved; the API itself is already live on RapidAPI.)*

> Want to see real output before subscribing? Run the **sample test** in the Google Sheets
> template (menu → 🧪 Sample test (fixed www.tentree.com)) — it calls your marketplace gateway's
> `/v1/shopify-spy/sample` path with your key (a free-plan key is enough; a normal gateway
> request that may count against your plan). The hub's own sample URL
> `https://hub.celldc.top/apps/smart-data-api/v1/shopify-spy/sample` (fixed store
> `www.tentree.com`, 5 products) is gateway-only since Smart Data API v1.8.4: a direct call
> answers **HTTP 401 `gateway_secret_required`**. No key yet? Pay per call at
> `https://hub.celldc.top/apps/smart-data-api/x402/shopify-spy` ($0.01 USDC on Base, needs an
> x402-capable client).

---

## 2. Template A — Google Sheets (about 3 minutes)

1. Open a new Google Sheet (**[sheets.new](https://sheets.new)**).
2. **Extensions → Apps Script**. Delete the placeholder code, paste the whole
   [`google-sheets-apps-script.gs`](google-sheets-apps-script.gs), click **Save** (💾).
3. Reload the Google Sheet tab. A new menu **🛍️ Shopify Spy** appears next to *Help*.
4. Menu **🛍️ Shopify Spy → 1. Set up sheets (first time)**. It creates three tabs:
   **Settings**, **Stores**, **Products**.
5. *(Preview first? After pasting your key in step 6, menu **🛍️ Shopify Spy → 🧪 Sample test
   (fixed www.tentree.com)** calls the selected marketplace gateway's `/v1/shopify-spy/sample`
   path with your key — a normal gateway request that may count on your plan. One row
   (www.tentree.com, fixed 5-product sample) lands in **Stores**, and 5 product rows land in
   **Products**. The hub's own sample URL is gateway-only: HTTP 401 `gateway_secret_required`.)*
6. Paste your API key into **Settings!B2** (the yellow cell) and pick **RapidAPI** or
   **API.market** in **Settings!B3** — a key is required for every call, the sample included
   (the hub is gateway-only since Smart Data API v1.8.4). *(Optional, safer: menu → 🔑 Save API
   key privately… — the key is kept in this script's Properties, not in the sheet.)*
7. Type Shopify domains in **Stores**, column A — one per row. Both forms work:
   `www.allbirds.com`, `kith.com`, `https://www.allbirds.com/`. Put up to 5 domains per API call
   (see **Stores per API call** in Settings); the script batches longer lists automatically.
8. Menu **🛍️ Shopify Spy → ▶ Run Shopify Spy**. Results fill columns B–X, the **Products** sheet
   is replaced with the product rows, and **Settings!B18** shows the last-run summary
   (stores OK / errors / API calls used).

**Optional — a real button on the sheet:** Insert → Drawing → draw a button → *Save* → three-dot
menu → **Assign script** → `runShopifySpy`. Click the button to run.

### Settings tab (Settings!)

| Cell | Default | What it does |
| --- | --- | --- |
| B2 | *(empty)* | API key — RapidAPI `x-rapidapi-key` or API.market `x-api-market-key` |
| B3 | RapidAPI | Marketplace dropdown: `RapidAPI` or `API.market` |
| B4 | 100 | `maxProducts` (1–250): catalog sample size per store |
| B5 | TRUE | Include tech stack (apps & marketing pixels) |
| B6 | TRUE | Include PII-filtered business emails & social links |
| B7 | FALSE | Include collections list (not written to the Stores sheet; keeps responses small) |
| B8 | 5 | Stores per API call (1–5). 5 domains = 1 call |
| B9 | TRUE | Write per-product rows to the Products sheet |
| A18 / B18 | — | Last-run summary (stores OK, errors, API calls used, product rows) |

**Good to know**

- **One API call = up to 5 domains**, so the free 100 calls/month covers up to **500 stores**.
- **Prices are in the store's presentment currency for the request region.** Shopify Markets can
  localize prices per country (the API node is in Korea, so e.g. `kith.com` returns KRW prices
  while its base currency is USD). Check the **Currency** column (n8n: **Presentment currency** +
  **Request region**); the **Error / notes** column says when prices are localized and what the
  store's base currency is. Before treating a price difference between two n8n runs as a real price
  move, check that **Presentment currency** and **Request region** are the same on both rows.
- **Status `OK (partial)`** means the API answered within its ~24-second budget but set
  `complete=false` (a store failed or the budget was reached). Retry later or lower
  **Max products**.
- **Status `Error: not_shopify`** — the domain is not a Shopify store (or its product catalog is
  closed). Other per-store codes: `storefront_protected`, `rate_limited`, `timeout`,
  `deadline_exceeded`, `blocked_host`.
- **A 429 is reported honestly (v1.8.3).** When Shopify answers `/products.json` with HTTP 429
  (storefront rate limit for the API's egress IP), the store is **not** called non-Shopify: the
  result comes back `ok: false`, `isShopify: null`, `error.code: "rate_limited"`, with
  `error.retryAfterSec` and `error.attempts` (plus `error.egressCooldown: true` when the
  process-wide cooldown was hit). The top level then also carries `rateLimited: true` (and
  `retryAfterSec` when the store sent `Retry-After`), `complete` is `false`, and the warning
  reads `<domain>: rate_limited — /products.json answered HTTP 429 (Storefront rate limit for this egress IP — the store is not confirmed non-Shopify)`.
  Retries honour `Retry-After` inside the ~24 s budget, `/products.json` calls are paced and paused
  process-wide during a 429 cooldown, and only a 404 or a non-JSON 200 is reported as
  `not_shopify` (`isShopify: false`).
- **Sharing:** if other people can edit the spreadsheet, don't leave the key in B2 — use
  **🔑 Save API key privately…** and leave B2 empty.
- **Clearing:** menu → *Clear results* empties the result columns and Products rows but keeps
  your domain list, settings and key.

---

## 3. Template B — n8n workflow (about 3 minutes)

[`n8n-shopify-spy-workflow.json`](n8n-shopify-spy-workflow.json) runs:
**Schedule Trigger → Config (domains) → HTTP Request (Shopify Store Spy) → Clean fields →
Google Sheets (one row per store) → Slack digest**. Every row records the presentment currency,
base currency, request region, `fetched_at` and `run_id`.

1. In n8n: **Workflows → Import from File** → choose `n8n-shopify-spy-workflow.json`.
2. **API key credential** — create a **Header Auth** credential named `RapidAPI key`:

   | Field | Value |
   | --- | --- |
   | Name | `x-rapidapi-key` |
   | Value | your RapidAPI key |

   Then pick it in the **Shopify Store Spy** HTTP Request node (the import leaves a placeholder).
3. **Google Sheets** — in your spreadsheet create a tab named **Stores** and paste this header
   row into row 1:

   ```text
   Domain	Status	Store name	Presentment currency	Base currency	Request region	Products analyzed	Catalog size	New (30d)	Updated (30d)	Avg price	Median price	Min price	Max price	Discounted %	Avg discount %	Max discount %	Sold out %	Latest product update (UTC)	Tech stack (apps & pixels)	Business emails	Social links	Signals	Store URL	Error / notes	fetched_at	run_id
   ```

   Open **Save to Google Sheets**, pick the spreadsheet (and your Google Sheets credential), and
   confirm the tab is `Stores`. The node is *Append or Update* matched on **Domain**, so daily
   runs update rows instead of duplicating them.
4. **Domains** — open **Config (edit domains here)** and edit `domains`, comma-separated:
   `www.allbirds.com,kith.com`. One API call analyzes up to 5 stores. For a longer list, copy the
   Config + HTTP Request nodes with the next 5 domains (or use the Google Sheets template, which
   batches automatically). `maxProducts`, `includeTechStack`, `includeContacts`, `includeCollections`,
   `sortBy` and `requestRegion` (optional label, e.g. `KR` — stored as the request region when the
   API response does not include one) are in the same node.
5. **Slack (optional)** — open **Post digest to Slack**, pick your channel and Slack credential.
   Not using Slack? Right-click the node → **Deactivate** — the Google Sheets node runs before it,
   so rows are still saved.
6. Press **Execute workflow** once, check the Stores sheet and the Slack message, then switch the
   workflow to **Active**. The schedule defaults to **daily 08:00 UTC** — edit the Schedule Trigger
   to change it.

**Using API.market instead of RapidAPI** — three edits:

1. HTTP Request URL → `https://prod.api.market/api/v1/smart-data-api/shopify-store-spy-api/v1/shopify-spy`
2. Header Auth credential: change its header **Name** to `x-api-market-key` and its **Value** to
   your API.market key.
3. Delete the `x-rapidapi-host` header parameter from the HTTP Request node.

**Note:** the workflow sends one HTTP request per run (up to 5 domains). The HTTP node is set to
*Never Error* and "Clean fields" converts a failed call (e.g. 401 invalid key, 429 quota) into an
`Error` row, so Slack tells you what went wrong instead of silently posting nothing.

---

## API reference (what the templates call)

Full OpenAPI: `https://hub.celldc.top/apps/smart-data-api/openapi.json`

### `GET /v1/shopify-spy` · `POST /v1/shopify-spy`

| Parameter | Type | Default | Description |
| --- | --- | --- | --- |
| `domain` | string | — | Store domain, comma-separated or repeated for up to **5** stores (`www.allbirds.com,kith.com`) |
| `url` | string | — | Store URL (http is upgraded to https). Same as `domain` |
| `maxProducts` | integer | `100` | Catalog sample size 1–250 (first N products of `/products.json` page 1) |
| `includeCollections` | boolean | `true` | Include the top collections list |
| `includeTechStack` | boolean | `true` | Detect installed apps and marketing pixels |
| `includeContacts` | boolean | `true` | Extract PII-filtered business emails and social links |
| `sortBy` | string | `default` | Product order: `default`, `discount`, `priceAsc`, `priceDesc`, `newest` |

`POST` takes the same options as a JSON body, e.g.
`{"domain":["www.allbirds.com","kith.com"],"maxProducts":50,"sortBy":"discount"}`.

**Sample path is gateway-only (since Smart Data API v1.8.4, 2026-12-29 guard expansion).**
`/v1/shopify-spy` and `/v1/shopify-spy/sample` answer **HTTP 401 `gateway_secret_required`**
without the gateway secret header (`x-api-market-gateway-secret` for API.market,
`X-RapidAPI-Proxy-Secret` for RapidAPI) — so external callers use the API.market or RapidAPI
gateway URL (sample path: `…/v1/shopify-spy/sample` with your `x-api-market-key`), or the x402
route below:

```bash
# fixed store www.tentree.com, 5 products — direct hub call → 401 gateway_secret_required without the gateway secret
curl -s 'https://hub.celldc.top/apps/smart-data-api/v1/shopify-spy/sample'
```

**Metered calls go through your marketplace key (RapidAPI — replace with your key):**

```bash
curl -s 'https://shopify-store-spy-e-commerce-intelligence-api.p.rapidapi.com/v1/shopify-spy?domain=www.allbirds.com,kith.com&maxProducts=50' \
  -H 'x-rapidapi-key: YOUR_RAPIDAPI_KEY' \
  -H 'x-rapidapi-host: shopify-store-spy-e-commerce-intelligence-api.p.rapidapi.com'
```

**Example (API.market — replace with your key):**

```bash
curl -s 'https://prod.api.market/api/v1/smart-data-api/shopify-store-spy-api/v1/shopify-spy?domain=www.allbirds.com&maxProducts=50' \
  -H 'x-api-market-key: YOUR_API_MARKET_KEY'
```

**Response (trimmed from a real `/v1/shopify-spy/sample` response captured on v1.5.0 — for multi-store calls read `results[]`; the live hub now reports `"version": "1.8.4"`):**

```json
{
  "ok": true,
  "endpoint": "shopify-spy",
  "version": "1.5.0",
  "sample": true,
  "complete": true,
  "cached": false,
  "counts": { "stores": 1, "storesOk": 1, "storesFailed": 0, "productsSampled": 5, "productsReturned": 5, "rows": 5 },
  "storeSummary": {
    "domain": "www.tentree.com",
    "storeName": "Tentree",
    "currency": "USD",
    "baseCurrency": "USD",
    "currencyLocalized": false,
    "catalogSize": 1693,
    "priceStats": { "currency": "USD", "avgPrice": 106.88, "medianPrice": 98, "minPrice": 58, "maxPrice": 222.4 },
    "discountStats": { "discountedProducts": 1, "discountedSharePct": 20, "avgDiscountPct": 20, "maxDiscountPct": 20 },
    "availability": { "inStockProducts": 5, "soldOutProducts": 0, "soldOutSharePct": 0 },
    "recency": { "latestUpdatedAt": "2026-12-21T13:17:01Z", "newestCreatedAt": "2026-07-29T22:52:32Z", "updatedLast30Days": 5, "newLast30Days": 0 },
    "techStackNames": ["Shopify", "Klaviyo", "Attentive", "Google Tag Manager", "Triple Whale", "Yotpo", "Okendo", "Recharge", "Klarna", "Rebuy"],
    "businessEmails": ["support@tentree.com"],
    "piiFilter": { "applied": true, "personalEmailsRemoved": 0, "phoneNumbersReturned": 0 },
    "signals": { "discountHeavy": false, "soldOutPressure": false, "recentlyActive": true, "hasEmailMarketingStack": true, "hasPaidAdPixels": false, "hasReviewsApp": true }
  },
  "products": [
    {
      "id": 8468275462330,
      "title": "Morrell Fleck Sweater",
      "url": "https://www.tentree.com/products/morrell-fleck-sweater-dark-forest-green-fleck",
      "vendor": "tentree",
      "productType": "Womens",
      "priceMin": 98, "priceMax": 98, "compareAtPrice": null, "discountPct": 0,
      "inStock": true, "availableVariantCount": 1, "variantCount": 5,
      "createdAt": "2026-07-29T15:51:09-07:00", "updatedAt": "2026-12-21T06:17:01-07:00"
    }
  ],
  "warnings": [],
  "notes": ["Public Shopify surfaces only: /products.json, /meta.json, /collections.json and the storefront HTML."],
  "elapsedMs": 0
}
```

**Limits & behaviour**

- Up to **5 stores per call**; more targets → HTTP 400 `too_many_targets`.
- Data comes only from public storefront surfaces (`/products.json` page 1, `/meta.json`,
  `/collections.json`, `/cart.js`, homepage HTML). No login, cookie or origin API key.
- Responses are cached for **10 minutes** (`cached`, `cacheAgeSec`).
- Non-default parameter combinations are computed within a **~24-second budget**;
  `complete: false` marks a response cut short (some rows may be missing / a store failed).
- **Privacy filter** — only role-based business emails or store-domain addresses are returned;
  free webmail addresses and all phone numbers are dropped (`piiFilter` reports counts only).
- **SSRF guard** — HTTPS only, public hostnames only, private/loopback addresses rejected.
- HTTP errors: `400 missing_target` / `invalid_target` / `too_many_targets`,
  `401` invalid API key (marketplace gateway), `429` rate limit / monthly quota,
  `500` / `503` upstream unavailable. Per-store errors appear inside `results[].error`
  (`not_shopify`, `storefront_protected`, `rate_limited`, `timeout`, `deadline_exceeded`,
  `blocked_host`, …) with `ok: false`. A per-store `rate_limited` (HTTP 429 from `/products.json`)
  never sets `isShopify: false` — it stays `null`, and the top level adds `rateLimited: true`

---

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| `API key rejected (HTTP 401)` | Wrong key or wrong **Marketplace** selected in Settings!B3. RapidAPI keys go with RapidAPI, API.market keys with API.market. Make sure you subscribed (free plan is enough) |
| `HTTP 401 gateway_secret_required` | A direct hub call without the gateway secret. The hub is gateway-only since Smart Data API v1.8.4 — pick **RapidAPI** or **API.market** in Settings!B3 and use your key (or pay per call at `https://hub.celldc.top/apps/smart-data-api/x402/shopify-spy`, $0.01) |
| `Rate limit or monthly quota reached (HTTP 429)` | You used the plan's monthly calls (free = 100). Wait for the reset or upgrade |
| `Error: not_shopify` | The domain is not a Shopify store, or it closed `/products.json` |
| `OK (partial)` | `complete=false` — lower **Max products** or retry later |
| Prices look too big / wrong currency | Shopify Markets localized prices to your region. Compare **Presentment currency** / **Request region** (n8n) or **Currency** (Apps Script) with the base currency mentioned in **Error / notes** |
| Google Sheets: menu missing | Reload the spreadsheet tab after saving the script (the menu is added `onOpen`) |
| n8n: Google Sheets node complains about columns | The `Stores` tab is missing the header row, or the tab name isn't `Stores` — paste the header row from step 3 above |
| n8n: Slack error | Pick a Slack credential + channel, or deactivate the **Post digest to Slack** node |

---

## Files in this folder

| File | What it is |
| --- | --- |
| [`google-sheets-apps-script.gs`](google-sheets-apps-script.gs) | Google Sheets Apps Script (menu: setup, run, sample test, private key, clear) |
| [`n8n-shopify-spy-workflow.json`](n8n-shopify-spy-workflow.json) | Importable n8n workflow (Schedule → HTTP Request → Clean fields → Google Sheets → Slack) |
| [`README.md`](README.md) | This guide |

Nothing secret is stored in these files: the Apps Script reads the key from your own sheet or
Script Properties, and the n8n workflow uses an n8n credential.

## Related

- Repository home: [`apify-quant-mcp-examples`](../../README.md) — Python examples, n8n workflows
  and samples for the other Smart Data API endpoints and Apify Actors.
- API hub: `https://hub.celldc.top/apps/smart-data-api` — OpenAPI at `/openapi.json`, x402
  pay-per-call alias at `/x402/shopify-spy` ($0.01).
- RapidAPI: <https://rapidapi.com/%EA%B9%80%EA%B1%B4%EC%97%BD/api/shopify-store-spy-e-commerce-intelligence-api>
- API.market: <https://api.market/store/smart-data-api> (product slug `shopify-store-spy-api`)
- Free sample (gateway-only since 2026-12-29 — 401 `gateway_secret_required` without the gateway secret): `https://hub.celldc.top/apps/smart-data-api/v1/shopify-spy/sample`
