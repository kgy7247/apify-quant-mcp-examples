# US Market, SEC & Macro Feed — no-code templates (Google Sheets + n8n)

Two copy-paste templates that call the **US Market, SEC & Macro Feed API** and turn it into a
daily market-intelligence workbook for investors, analysts and marketers:

- **`google-sheets-apps-script.gs`** — Google Sheets. One menu button refreshes three tabs:
  **Insider Trades** (SEC Form 4 — insider buys, sells, cluster buys and a signal score),
  **13F Flows** (what famous funds reported buying and selling, with an estimated dollar flow and a
  0–100 conviction score) and **Macro Calendar** (upcoming and released economic events with a
  ±N-minute trading pause flag). Includes a **sample test** that calls your marketplace gateway's
  three light endpoints with your key (the hub is gateway-only — see below).
- **`n8n-sec-macro-workflow.json`** — n8n. Schedule Trigger → Config → **SEC Form 4** → Google
  Sheets → **SEC 13F** → Google Sheets → **Macro calendar** → Google Sheets → optional **Slack**
  digest. Import and run.

No code, no browser, no server. Every number comes from public SEC EDGAR filings and public
economic-calendar feeds.

> The same API is sold on **RapidAPI** (Public/Live) and **API.market** (**Live** since
> 2026-12-21) — links and free plans below. One full refresh uses **3 calls** (one per feed);
> free plans give **100 calls/month**, so a once-a-day refresh fits inside the free tier.
>
> **Free preview? Gateway-only since the 2026-12-29 guard expansion (Smart Data API v1.8.4):**
> `/v1/sec-form4`, `/v1/sec-13f` and `/v1/macro-calendar` on `hub.celldc.top` answer **HTTP 401
> `gateway_secret_required`** without the gateway secret, so call them through your marketplace
> gateway (RapidAPI or API.market URL below) with your key — or pay per call with the keyless x402
> aliases `/x402/sec-form4` ($0.005), `/x402/sec-13f` ($0.01) and `/x402/macro-calendar` ($0.003).
> The Google Sheets **🧪 Sample test (3 light calls)** uses your key for the same three light calls
> (3 gateway requests that may count against your plan).
>
> Captured real rows (offline): [`samples/11_sec_13f_flow.json`](../../samples/11_sec_13f_flow.json),
> [`samples/06_sec_form4_cluster_buys.json`](../../samples/06_sec_form4_cluster_buys.json),
> [`samples/08_macro_calendar_guard.json`](../../samples/08_macro_calendar_guard.json).

---

## What you get (three tabs)

### 1) Insider Trades — SEC Form 4

One row per insider transaction, plus an extra `insider_cluster` row when several insiders bought
the same company inside the cluster window. Examples are real rows from a 2026-12-21 refresh.

| Column | Example | Meaning |
| --- | --- | --- |
| Key | `f4|0001104659-26-139392\|…` | Stable row ID (used by the n8n workflow to update instead of duplicate). You can hide this column |
| Record type | insider_trade | `insider_trade` or `insider_cluster` (a cluster-buy summary row) |
| Ticker | LI | Issuer ticker (listed tickers only by default) |
| Company | Li Auto Inc. | Issuer name |
| Insider / buyers | Ma Donghui | Insider name (for a cluster row: the buyer list with amounts and dates) |
| Roles | Director, Officer, CEO — President | Roles reported on the filing, plus the officer title |
| Code | S | Form 4 transaction code: `P` open-market buy, `S` open-market sale, `A` grant, `M` option exercise, … |
| Type | sell | `buy` / `sell` / other |
| Transaction date | 2026-12-18 | Date of the transaction |
| Filing date | 2026-12-21 | Date the Form 4 was filed |
| Shares | 424,716 | Shares transacted |
| Price / share | 5.81 | Reported price per share (USD) |
| Total value USD | 2,467,599.96 | Shares × price |
| 10b5-1 plan | No | `Yes` / `No` / blank when the filing does not disclose it |
| Cluster buy | No | `Yes` when 2+ insiders bought inside the window |
| Cluster buyers | *(blank)* | Number of buyers in the cluster |
| Signal score | 65 | 0–100 `insiderSignalScore` (open-market buy + value + role + plan + lateness) |
| Signal drivers | open-market sale (+20); $1M+ (+28); CEO/ President (+12); … | Why the score is what it is |
| Filing URL | https://www.sec.gov/Archives/edgar/data/… | The actual Form 4 on SEC EDGAR |
| Notes | *(blank)* | `late filing (N business day(s))`, `amendment`, `derivative transaction`, `10b5-1 plan: not disclosed` |
| Last checked | 2026-12-22 00:40 | When the row was refreshed (your sheet's time zone) |

Example cluster row (same sheet): `Record type = insider_cluster`, `Ticker = AGIG`, `Company =
ABUNDIA GLOBAL IMPACT GROUP, INC.`, `Insider / buyers = LONGO PETER F. ($12,500, 2026-12-18);
Bailey Robert J. ($11,986, 2026-12-17)`, `Total value USD = 24,485.67`, `Cluster buyers = 2`.

### 2) 13F Flows — SEC 13F institutional positions

One row per fund × position change between the fund's two latest 13F-HR filings.

| Column | Example | Meaning |
| --- | --- | --- |
| Key | `13f\|1135730\|2026-09-30\|78392B206\|\|AMERICAN DEPOSIT` | Stable row ID (n8n match column) |
| Fund | Coatue Management | Fund name |
| Fund manager | Philippe Laffont | Manager behind the fund |
| Report period | 2026-09-30 | Quarter the 13F reports on |
| Filed | 2026-11-16 | Filing date |
| Action | NEW | `NEW` / `ADD` / `TRIM` / `EXIT` (or `HOLD` if enabled in Settings) |
| Ticker | SKHY | Ticker resolved via OpenFIGI (can be blank — use **CUSIP** then) |
| Issuer | SK HYNIX INC | Issuer name from the 13F information table |
| CUSIP | 78392B206 | Primary key of the position |
| Put/Call | *(blank)* | `Put` / `Call` for options lines; blank = common stock position |
| Share change | 9,498,822 | Shares added (+) or cut (−) vs the prior quarter |
| Share change % | *(blank for a NEW position)* | % change vs prior shares |
| Est. flow USD | 1,749,208,071 | Share change × reported quarter-end price (estimated dollar flow) |
| Current value USD | 1,749,208,071 | Position value reported in the 13F |
| Portfolio weight % | 3.21 | Position weight in the fund's portfolio |
| Conviction score | 88 | 0–100 score across the selected funds |
| Consensus action | ACCUMULATING | `ACCUMULATING` / `DISTRIBUTING` / `MIXED` / `NEUTRAL` |
| Funds (acc / dist / hold) | 3 / 0 / 3 (of 3) | How the selected funds acted on the same CUSIP |
| Conviction drivers | consensus breadth: 3 accumulating vs 0 distributing … | Score explanation |
| Filing URL | https://www.sec.gov/Archives/edgar/data/… | The 13F-HR filing |
| Last checked | 2026-12-22 00:40 | When the row was refreshed |

### 3) Macro Calendar — economic events & the trading-pause guard

One row per economic event (the API's `surprise_index` summary rows are not written; the same
information appears in the event rows and the guard summary).

| Column | Example | Meaning |
| --- | --- | --- |
| Key | `macro\|USD\|2026-12-22T13:15:00Z\|adp-weekly-employment-change` | Stable row ID (n8n match column) |
| Event | ADP Weekly Employment Change | Event title |
| Currency | USD | Currency the release affects |
| Impact | Medium | `High` / `Medium` / `Low` (calendar rating + title classifier) |
| Event time (UTC) | 2026-12-22 13:15 UTC | Release time in UTC |
| Minutes until | 1302 | Countdown recomputed at request time (negative = already due) |
| Status | upcoming | `upcoming` / `due` / `released` |
| High-risk window | No | `Yes` when inside ±`riskWindowMinutes` of a High-impact release |
| Trading action | NORMAL | `PAUSE_NEW_ENTRIES` / `CAUTION` / `NORMAL` |
| Forecast | *(blank)* | Consensus forecast |
| Previous | 1.3K | Prior print |
| Actual | *(blank until released)* | Actual print (matched from Nasdaq) |
| Surprise % | *(blank)* | (actual − forecast) ÷ |forecast| × 100 |
| Surprise direction | *(blank)* | `beat` / `miss` / `inline` |
| Material surprise | No | `Yes` when |surprise %| ≥ the material threshold (10%) |
| Sources | forexfactory | Which feeds contributed (`forexfactory`, `nasdaq`, `fed`) |
| Note | no numeric actual | e.g. no numeric actual, or the surprise note |
| Last checked | 2026-12-22 00:40 | When the row was refreshed |

**Guard summary** (also written to **Settings!B29**):
`guard NORMAL · 0 pause window(s) · next: Spanish GDP [EUR] 2026-12-23 08:00 UTC (in 2427 min)`

---

## 1. Get an API key (2 minutes, free tier)

Pick one marketplace — the templates support both, and you can switch any time.

| | RapidAPI | API.market |
| --- | --- | --- |
| Product | [US Market, SEC & Macro Feed API](https://rapidapi.com/%EA%B9%80%EA%B1%B4%EC%97%BD/api/us-market-sec-macro-feed-api) | [US Market, SEC & Macro Feed API](https://api.market/store/smart-data-api/smart-data-api) · store `smart-data-api` · listing slug `smart-data-api` |
| Status | Public / Live | **Live** (approved 2026-12-21; pay-as-you-go also attached) |
| Free plan | **BASIC $0** — 100 requests/month | **Free Trial $0** — 100 calls, 7 days |
| Paid plans | PRO $9.99 / 2,500 · ULTRA $29.99 / 15,000 · MEGA $79.99 / 100,000 | Basic $9 / 2,000 · Pro $29 / 15,000 · Mega $79 / 100,000 |
| Key header | `x-rapidapi-key` (plus `x-rapidapi-host`) | `x-api-market-key` |
| Gateway URL | `https://us-market-sec-macro-feed-api.p.rapidapi.com` + `/v1/sec-form4`, `/v1/sec-13f`, `/v1/macro-calendar` | `https://prod.api.market/api/v1/smart-data-api/smart-data-api` + the same paths |

**RapidAPI steps** — open the product page → *Subscribe to Test* → pick **BASIC (free)** →
copy your key from the API playground / *My Apps* (the `x-rapidapi-key` value).

**API.market steps** — open the store page → subscribe (Free Trial or Basic) → copy your key
(`x-api-market-key`).

> Want to see real output before subscribing? Run the **sample test** in the Google Sheets
> template (menu → 🧪 Sample test (3 light calls)) — it calls your marketplace gateway's three
> light endpoints (`/v1/sec-form4`, `/v1/sec-13f`, `/v1/macro-calendar`) with your key: 3 gateway
> requests that may count against your plan. The hub called directly answers **HTTP 401
> `gateway_secret_required`** since Smart Data API v1.8.4.

---

## 2. Template A — Google Sheets (about 4 minutes)

1. Open a new Google Sheet (**[sheets.new](https://sheets.new)**).
2. **Extensions → Apps Script**. Delete the placeholder code, paste the whole
   [`google-sheets-apps-script.gs`](google-sheets-apps-script.gs), click **Save** (💾).
3. Reload the Google Sheet tab. A new menu **📈 SEC & Macro Feed** appears next to *Help*.
4. Menu **📈 SEC & Macro Feed → 1. Set up sheets (first time)**. It creates four tabs:
   **Settings**, **Insider Trades**, **13F Flows**, **Macro Calendar**.
5. *(Preview first? After pasting your key in step 6, menu **📈 SEC & Macro Feed → 🧪 Sample test
   (3 light calls)** calls your marketplace gateway's three light endpoints with your key — 3
   gateway requests that may count on your plan. Live preview rows land in all three tabs
   (10 Form 4 rows, 10 13F rows, 10 macro events at the time of writing) and **Settings!B29**
   shows the macro guard. The hub called directly is gateway-only: HTTP 401
   `gateway_secret_required`.)*
6. Paste your API key into **Settings!B2** (the yellow cell) and pick **RapidAPI** or
   **API.market** in **Settings!B3** — a key is required for every call, the sample included
   (the hub is gateway-only since Smart Data API v1.8.4). *(Optional, safer: menu → 🔑 Save API
   key privately… — the key is kept in this script's Properties, not in the sheet.)*
7. Open **Settings!B2** and adjust the filters you care about (Form 4 min transaction USD,
   tickers watchlist, 13F funds / tickers, macro currencies / window days …) — see the table below.
8. Menu **📈 SEC & Macro Feed → ▶ Refresh all (Form 4 + 13F + Macro)**. The three tabs are
   replaced with fresh rows, **Settings!B29** shows the macro guard, and **Settings!B30** shows the
   last-run summary (rows per feed, buys/sells, period, guard, API calls). You can also refresh a
   single feed from the menu (👤 / 🏦 / 📅) — one call each.

**Optional — a real button on the sheet:** Insert → Drawing → draw a button → *Save* → three-dot
menu → **Assign script** → `runSecMacroFeed`. Click the button to run.

### Settings tab (Settings!)

| Cell | Default | What it does |
| --- | --- | --- |
| B2 | *(empty)* | API key — RapidAPI `x-rapidapi-key` or API.market `x-api-market-key` |
| B3 | RapidAPI | Marketplace dropdown: `RapidAPI` or `API.market` |
| B4 | *(blank)* | Form 4 tickers watchlist, e.g. `NVDA,MSFT`. Blank = market-wide latest Form 4 feed |
| B5 | 100000 | Form 4 minimum transaction value (USD) |
| B6 | P,S | Form 4 transaction codes: `P` open-market buy, `S` open-market sale (use `P` for buys only) |
| B7 | *(blank)* | Form 4 roles: `CEO,CFO,Director,Officer,TenPercentOwner`. Blank = all roles |
| B8 | FALSE | Form 4 only cluster buys (TRUE/FALSE) |
| B9 | 60 | Form 4 `maxFilings` (10–400): how many newest filings are parsed |
| B10 | *(10 preset funds)* | 13F preset funds: `berkshire,bridgewater,renaissance,citadel,tiger_global,coatue,appaloosa,pershing_square,third_point,baupost` |
| B11 | *(blank)* | 13F tickers filter, e.g. `NVDA,MSFT,AAPL`. Blank = all holdings of the selected funds |
| B12 | NEW,ADD,TRIM,EXIT | 13F actions to keep (add `HOLD` for unchanged positions) |
| B13 | 50 | 13F `maxResults` (1–1000), sorted by conviction score |
| B14 | USD,EUR,JPY | Macro currencies (blank = all) |
| B15 | High,Medium | Macro impact levels (`High`, `Medium`, `Low`) |
| B16 | 3 | Macro `windowDays` ahead (0–30) |
| B17 | 1 | Macro `pastDays` of released events (0–14) |
| B18 | 30 | Macro `riskWindowMinutes` — High-impact release inside ±N minutes = `PAUSE_NEW_ENTRIES` |
| B19 | 100 | Macro `maxEvents` (1–1000) |
| B29 | — | Macro guard summary from the last refresh |
| B30 | — | Last-run summary (rows, buys/sells, period, guard, API calls) |

**Good to know**

- **One refresh = 3 API calls** (Form 4 + 13F + macro). The free 100 calls/month fits about
  **33 full refreshes** (roughly once a day) — or use the single-feed menu items (1 call each).
- **Form 4** reads the newest Form 4 filings from SEC EDGAR (`maxFilings`, default 60). If you set a
  ticker watchlist, it reads those companies' Form 4s from the last 30 days instead. Rows are
  `insider_trade` plus one `insider_cluster` row per multi-insider buy cluster. `Signal score` is a
  screen, not a verdict.
- **13F** compares each fund's latest 13F-HR with its previous one. Filings are quarterly and can
  lag up to 45 days; `Est. flow USD` is an estimate (share change × reported quarter-end price, so a
  price rally is not mistaken for a buy). `Ticker` comes from OpenFIGI and can be blank — use
  **CUSIP** as the key. Options lines appear with `Put/Call` filled in.
- **Macro calendar** merges the ForexFactory weekly schedule, Nasdaq actuals and a Fed FOMC
  backstop. Forecast and actual come from different feeds, so some releases keep `Actual` blank
  instead of borrowing a neighbouring number. `PAUSE_NEW_ENTRIES` is a calendar rule, not advice.
  If the API returns `complete=false`, the summary adds `[partial]`.
- **Refresh time:** a full refresh can take 10–40 seconds (Form 4 parses EDGAR filings). The
  script shows a progress toast per feed. Keep the tab open until the finished toast appears.
- **Privacy:** Form 4 insider names and 13F fund names are public SEC filing data, not private
  information. Nothing you type (your API key aside) leaves the sheet.
- **Sharing:** if other people can edit the spreadsheet, don't leave the key in B2 — use
  **🔑 Save API key privately…** and leave B2 empty.
- **Clearing:** menu → *Clear results* empties the three data tabs and the guard / last-run cells
  but keeps your settings and key.

---

## 3. Template B — n8n workflow (about 4 minutes)

[`n8n-sec-macro-workflow.json`](n8n-sec-macro-workflow.json) runs one chain:
**Schedule Trigger → Config → SEC Form 4 → Clean → Google Sheets (Insider Trades) →
SEC 13F → Clean → Google Sheets (13F Flows) → Macro calendar → Clean → Google Sheets
(Macro Calendar) → Slack digest**.

1. In n8n: **Workflows → Import from File** → choose `n8n-sec-macro-workflow.json`.
2. **API key credential** — create a **Header Auth** credential named `RapidAPI key`:

   | Field | Value |
   | --- | --- |
   | Name | `x-rapidapi-key` |
   | Value | your RapidAPI key |

   Then pick it in all three HTTP Request nodes (**SEC Form 4 (insiders)**, **SEC 13F
   (institutional flows)**, **Macro calendar**). The import leaves a placeholder.
3. **Google Sheets** — in your spreadsheet create three tabs and paste these header rows into row 1:

   **Insider Trades**

   ```text
   Key	Record type	Ticker	Company	Insider / buyers	Roles	Code	Type	Transaction date	Filing date	Shares	Price / share	Total value USD	10b5-1 plan	Cluster buy	Cluster buyers	Signal score	Signal drivers	Filing URL	Notes	Last checked
   ```

   **13F Flows**

   ```text
   Key	Fund	Fund manager	Report period	Filed	Action	Ticker	Issuer	CUSIP	Put/Call	Share change	Share change %	Est. flow USD	Current value USD	Portfolio weight %	Conviction score	Consensus action	Funds (acc / dist / hold)	Conviction drivers	Filing URL	Last checked
   ```

   **Macro Calendar**

   ```text
   Key	Event	Currency	Impact	Event time (UTC)	Minutes until	Status	High-risk window	Trading action	Forecast	Previous	Actual	Surprise %	Surprise direction	Material surprise	Sources	Note	Last checked
   ```

   Open each **Save … to Google Sheets** node, pick the spreadsheet (and your Google Sheets
   credential), and confirm the tab name. All three are *Append or Update* matched on **Key**, so
   daily runs update rows instead of duplicating them.
4. **Settings** — open **Config (edit settings here)** and edit the IDs: `form4Tickers`,
   `form4MinTransactionUsd`, `form4TransactionCodes`, `form4Roles`, `form4OnlyClusterBuys`,
   `form4MaxFilings`, `presetFunds`, `f13Tickers`, `f13Actions`, `f13MaxResults`,
   `macroCurrencies`, `macroImpacts`, `macroWindowDays`, `macroPastDays`, `macroRiskWindowMinutes`,
   `macroMaxEvents`.
5. **Slack (optional)** — open **Post digest to Slack**, pick your channel and Slack credential.
   Not using Slack? Right-click the node → **Deactivate** — all three sheets are written before it.
6. Press **Execute workflow** once, check the three sheets and the Slack message, then switch the
   workflow to **Active**. The schedule defaults to **daily 12:00 UTC** — edit the Schedule Trigger
   to change it.

**How the chain runs** — the 13F and Macro calendar HTTP nodes are set to *Execute once*, so they
run once per workflow run (even after the Sheets node above returned many rows). Each Clean node
always returns at least one item: a failed call becomes a single `error` row and a day with no
matching rows becomes a single `no rows` row, so the chain continues and Slack tells you what
happened.

**Using API.market instead of RapidAPI** — for each of the three HTTP Request nodes:

1. Change the URL host to `https://prod.api.market/api/v1/smart-data-api/smart-data-api` (keep the
   path, e.g. `/v1/sec-form4`).
2. Header Auth credential: change its header **Name** to `x-api-market-key` and its **Value** to
   your API.market key.
3. Delete the `x-rapidapi-host` header parameter from the node.

---

## API reference (what the templates call)

Full OpenAPI: `https://hub.celldc.top/apps/smart-data-api/openapi.json`
(field-level spec: `us-market-macro-api.json` in the server repo). All three endpoints accept the
same options as a JSON `POST` body or comma-separated `GET` query parameters.

### `GET /v1/sec-form4` · `POST /v1/sec-form4` — SEC Form 4 insider trades

| Parameter | Type | Default | Description |
| --- | --- | --- | --- |
| `tickers` | string | — | Comma-separated tickers. Omit for the market-wide latest-filings feed; pass tickers to read those companies' Form 4s inside `tickerLookbackDays` |
| `transactionCodes` | string | `P,S` | Form 4 codes: `P` open-market buy, `S` open-market sale, `A` grant, `M` option exercise, … |
| `minTransactionUsd` | number | `50000` | Minimum transaction value (shares × price) |
| `roles` | string | all | `CEO,CFO,Officer,Director,TenPercentOwner` |
| `clusterWindowDays` | integer | `7` | Cluster-buy window in days (1–30) |
| `tenb51PlanFilter` | string | `any` | `any`, `plan`, `non_plan`, `undisclosed` |
| `onlyClusterBuys` | boolean | `false` | Only open-market buys marked as cluster buys |
| `maxFilings` | integer | `100` | Maximum filings parsed (10–400) |
| `tickerLookbackDays` | integer | `30` | Lookback in days for tickers mode (1–180) |
| `includeClusterRows` | boolean | `true` | Add one `insider_cluster` row per cluster buy |
| `sortBy` | string | `value` | `value`, `date`, `score` |

**Response (trimmed from a real 2026-12-21 call):**

```json
{
  "ok": true,
  "endpoint": "sec-form4",
  "version": "1.6.0",
  "mode": "latest_feed",
  "counts": { "filingsQueued": 60, "filingsParsed": 60, "filingsFailed": 0, "trades": 9, "clusters": 1, "selected": 10 },
  "buyVsSell": { "buyCount": 4, "sellCount": 5, "buyUsd": 579427.66, "sellUsd": 6461199.33 },
  "clusterBuys": [ { "ticker": "AGIG", "companyName": "ABUNDIA GLOBAL IMPACT GROUP, INC.", "buyerCount": 2, "totalUsd": 24485.67, "latestTransactionDate": "2026-12-18" } ],
  "rows": [
    {
      "recordType": "insider_trade", "ticker": "LI", "companyName": "Li Auto Inc.", "insiderName": "Ma Donghui",
      "roles": ["Director", "Officer", "CEO"], "officerTitle": "President", "transactionCode": "S", "transactionType": "sell",
      "transactionDate": "2026-12-18", "filingDate": "2026-12-21", "shares": 424716, "pricePerShare": 5.81,
      "totalValueUsd": 2467599.96, "is10b51Plan": false, "isClusterBuy": false, "insiderSignalScore": 65,
      "signalDrivers": "open-market sale (+20); $1M+ (+28); CEO/ President (+12); discretionary sale, no 10b5-1 (+5)",
      "filingUrl": "https://www.sec.gov/Archives/edgar/data/1791706/…-index.htm"
    },
    { "recordType": "insider_cluster", "ticker": "AGIG", "clusterBuyerCount": 2, "clusterTotalUsd": 24485.67, "isClusterBuy": true }
  ],
  "complete": true,
  "warnings": []
}
```

### `GET /v1/sec-13f` · `POST /v1/sec-13f` — SEC 13F institutional flows

| Parameter | Type | Default | Description |
| --- | --- | --- | --- |
| `presetFunds` | string | ten preset funds | `berkshire,bridgewater,renaissance,citadel,tiger_global,coatue,appaloosa,pershing_square,third_point,baupost` |
| `customCiks` | string | — | EDGAR filer CIKs, e.g. `1103804` |
| `reportPeriod` | string | `latest` | `latest`, `YYYYQn` or `YYYY-MM-DD` (quarter end) |
| `actions` | string | `NEW,ADD,TRIM,EXIT` | Actions to keep (add `HOLD` for unchanged positions) |
| `addThresholdPct` | number | `25` | Minimum % share increase for ADD (1–500) |
| `trimThresholdPct` | number | `0` | Minimum % share decrease for TRIM (0–500) |
| `minPositionUsd` | number | `0` | Minimum position size in USD |
| `tickers` | string | — | Comma-separated tickers to watch across funds |
| `sortBy` | string | `conviction` | `conviction`, `flow`, `value`, `change`, `weight`, `fund` |
| `maxResults` | integer | `300` | Maximum rows (1–1000) |

**Response (trimmed):**

```json
{
  "ok": true,
  "endpoint": "sec-13f",
  "reportPeriod": "2026-09-30",
  "counts": { "compared": 21242, "kept": 18872, "selected": 5, "selectedByAction": { "NEW": 5, "ADD": 0, "TRIM": 0, "EXIT": 0, "HOLD": 0 } },
  "consensus": { "tickers": 8630, "ACCUMULATING": 3113, "DISTRIBUTING": 3660, "MIXED": 1373, "NEUTRAL": 484 },
  "topConsensus": [ { "cusip": "78392B206", "issuerName": "SK HYNIX INC", "ticker": "SKHY", "convictionScore": 88, "consensusAction": "ACCUMULATING", "fundsReporting": 3, "fundsAccumulating": 3, "fundsDistributing": 0, "netFlowUsd": 3648490106 } ],
  "topFlows": [ … ],
  "funds": [ … ],
  "rows": [
    {
      "recordType": "institutional_position", "fundKey": "coatue", "fundName": "Coatue Management", "fundManager": "Philippe Laffont",
      "reportPeriod": "2026-09-30", "filingDate": "2026-11-16", "cusip": "78392B206", "issuerName": "SK HYNIX INC",
      "putCall": null, "ticker": "SKHY", "action": "NEW", "shareChange": 9498822, "shareChangePct": null,
      "estimatedFlowUsd": 1749208071, "portfolioWeightPct": 3.21, "convictionScore": 88,
      "consensusAction": "ACCUMULATING", "fundsReporting": 3, "fundsAccumulating": 3, "fundsDistributing": 0, "fundsHolding": 3,
      "netFlowUsd": 3648490106, "convictionDrivers": ["consensus breadth: 3 accumulating vs 0 distributing across 3 fund(s) (+35)", "…"],
      "filingUrl": "https://www.sec.gov/Archives/edgar/data/1135730/…-index.htm"
    }
  ],
  "complete": true
}
```

### `GET /v1/macro-calendar` · `POST /v1/macro-calendar` — economic calendar guard

| Parameter | Type | Default | Description |
| --- | --- | --- | --- |
| `currencies` | string | all | Comma-separated currency codes (`USD,EUR,JPY`). Empty = every currency |
| `impacts` | string | `High,Medium` | `High`, `Medium`, `Low` |
| `windowDays` | integer | `7` | Days ahead to include (0–30) |
| `pastDays` | integer | `2` | Days of released events (0–14) |
| `riskWindowMinutes` | integer | `30` | Half-width of the pause window around a High-impact release (1–240) |
| `cautionWindowMinutes` | integer | `0` (= 3× risk) | High-impact events inside this distance are CAUTION (0–720) |
| `onlyHighRiskWindow` | boolean | `false` | Only events currently inside the pause window |
| `includeReleased` | boolean | `true` | Keep events that already printed |
| `includeSurpriseIndex` | boolean | `true` | Add one `surprise_index` row per currency |
| `maxEvents` | integer | `200` | Cap on `macro_event` rows (1–1000) |
| `sortBy` | string | `risk` | `risk`, `time`, `surprise` |

**Response (trimmed):**

```json
{
  "ok": true,
  "endpoint": "macro-calendar",
  "guard": {
    "asOf": "2026-12-21T15:32:36Z", "recommendedAction": "NORMAL", "pausedWindows": 0, "cautionWindows": 0,
    "activeHighRiskWindows": [],
    "nextHighImpactEvent": { "title": "Spanish GDP", "currency": "EUR", "eventTimeUtc": "2026-12-23T08:00:00Z", "minutesUntil": 2427, "tradingAction": "NORMAL" },
    "riskWindowMinutes": 30, "cautionWindowMinutes": 90
  },
  "counts": { "events": 10, "indexRows": 0, "rows": 10, "released": 0, "upcoming": 9, "highRiskWindows": 0, "pause": 0, "caution": 1 },
  "rows": [
    {
      "recordType": "macro_event", "eventId": "20261222T1315-USD-adp-weekly-employment-change",
      "title": "ADP Weekly Employment Change", "currency": "USD", "impact": "Medium",
      "eventTimeUtc": "2026-12-22T13:15:00Z", "minutesUntil": 1302, "status": "upcoming",
      "highRiskWindow": false, "tradingAction": "NORMAL",
      "forecast": null, "previous": "1.3K", "actual": null,
      "surpriseDelta": null, "surpriseDeltaPct": null, "surpriseDirection": null, "isMaterialSurprise": false,
      "sources": ["forexfactory"], "surpriseNote": "no numeric actual"
    }
  ],
  "complete": true
}
```

**Direct hub calls are gateway-only (since Smart Data API v1.8.4, 2026-12-29 guard expansion).**
`/v1/sec-form4`, `/v1/sec-13f` and `/v1/macro-calendar` answer **HTTP 401
`gateway_secret_required`** without the gateway secret header (`x-api-market-gateway-secret` for
API.market, `X-RapidAPI-Proxy-Secret` for RapidAPI) — so external callers use the RapidAPI or
API.market gateway URL below with their key, or the x402 routes (`/x402/sec-form4` $0.005,
`/x402/sec-13f` $0.01, `/x402/macro-calendar` $0.003):

```bash
# → 401 gateway_secret_required without the gateway secret (gateway-only since the v1.8.4 guard)
curl -s 'https://hub.celldc.top/apps/smart-data-api/v1/sec-form4?maxFilings=60&minTransactionUsd=50000&transactionCodes=P,S'
curl -s 'https://hub.celldc.top/apps/smart-data-api/v1/sec-13f?maxResults=10&sortBy=conviction'
curl -s 'https://hub.celldc.top/apps/smart-data-api/v1/macro-calendar?currencies=USD,EUR&windowDays=2&pastDays=1&maxEvents=10'
```

**Metered calls go through your marketplace key (RapidAPI — replace with your key):**

```bash
curl -s 'https://us-market-sec-macro-feed-api.p.rapidapi.com/v1/sec-form4?minTransactionUsd=100000&transactionCodes=P' \
  -H 'x-rapidapi-key: YOUR_RAPIDAPI_KEY' \
  -H 'x-rapidapi-host: us-market-sec-macro-feed-api.p.rapidapi.com'

curl -s 'https://us-market-sec-macro-feed-api.p.rapidapi.com/v1/sec-13f?maxResults=30&sortBy=conviction' \
  -H 'x-rapidapi-key: YOUR_RAPIDAPI_KEY' \
  -H 'x-rapidapi-host: us-market-sec-macro-feed-api.p.rapidapi.com'

curl -s 'https://us-market-sec-macro-feed-api.p.rapidapi.com/v1/macro-calendar?currencies=USD,EUR,JPY&windowDays=3&maxEvents=100' \
  -H 'x-rapidapi-key: YOUR_RAPIDAPI_KEY' \
  -H 'x-rapidapi-host: us-market-sec-macro-feed-api.p.rapidapi.com'
```

**Example (API.market — replace with your key):**

```bash
curl -s 'https://prod.api.market/api/v1/smart-data-api/smart-data-api/v1/sec-form4?minTransactionUsd=100000&transactionCodes=P' \
  -H 'x-api-market-key: YOUR_API_MARKET_KEY'
```

**Limits & behaviour**

- Sources: SEC EDGAR Form 4 ownership XML and 13F-HR information tables (≤ 5–6 requests/s to
  EDGAR), ForexFactory weekly calendar, Nasdaq economic events (actuals) and the Fed FOMC calendar.
  No login, cookie or exchange key.
- Responses are cached (`cached`, `cacheAgeSec`); macro guard fields (`minutesUntil`,
  `highRiskWindow`, `tradingAction`, `guard`) are recomputed at request time.
- A response can be cut at a **~24-second budget**; `complete: false` marks a partial response.
- Rows come from the filing's own XML — nothing is inferred from headlines. 13F amendments
  (`13F-HR/A`) are applied in filing order; a position's `estimatedFlowUsd` is an estimate.
- HTTP errors: `400` bad request / missing parameter, `401` invalid API key (marketplace gateway),
  `429` rate limit / monthly quota, `500` / `503` upstream unavailable.
- Other endpoints on the same product: `/v1/congress-trades` (US Congress stock trades — see
  [`examples/09_congress_stock_trades.py`](../../examples/09_congress_stock_trades.py) and
  [`samples/09_congress_stock_trades.json`](../../samples/09_congress_stock_trades.json)).

---

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| `API key rejected (HTTP 401)` | Wrong key or wrong **Marketplace** selected in Settings!B3. RapidAPI keys go with RapidAPI, API.market keys with API.market. Make sure you subscribed (free plan is enough) |
| `HTTP 401 gateway_secret_required` | A direct hub call without the gateway secret. The hub is gateway-only since Smart Data API v1.8.4 — pick **RapidAPI** or **API.market** in Settings!B3 and use your key (or pay per call at `/x402/sec-form4` $0.005, `/x402/sec-13f` $0.01, `/x402/macro-calendar` $0.003) |
| `Rate limit or monthly quota reached (HTTP 429)` | You used the plan's monthly calls (free = 100). Wait for the reset or upgrade, or use the single-feed menu items |
| `Bad request (HTTP 400)` | A filter value is out of range (e.g. `maxFilings` below 10, `maxResults` above 1000, an unknown preset fund key) |
| Form 4 sheet is empty | No trades matched the filters (e.g. `minTransactionUsd` too high or a ticker watchlist with no Form 4s in 30 days). Lower the minimum or clear the ticker list |
| 13F ticker blank | OpenFIGI had no match for that CUSIP — use the **CUSIP** column as the key |
| Macro `Actual` blank on a released event | Forecast and actual come from different feeds; unmatched releases keep the actual blank on purpose |
| Google Sheets: menu missing | Reload the spreadsheet tab after saving the script (the menu is added `onOpen`) |
| n8n: Google Sheets node complains about columns | A tab is missing its header row, or the tab name differs — use exactly `Insider Trades`, `13F Flows`, `Macro Calendar` |
| n8n: Slack error | Pick a Slack credential + channel, or deactivate the **Post digest to Slack** node |

---

## Files in this folder

| File | What it is |
| --- | --- |
| [`google-sheets-apps-script.gs`](google-sheets-apps-script.gs) | Google Sheets Apps Script (menu: setup, refresh all, single-feed refresh, sample test (3 light calls), private key, clear) |
| [`n8n-sec-macro-workflow.json`](n8n-sec-macro-workflow.json) | Importable n8n workflow (Schedule → Form 4 → Sheets → 13F → Sheets → Macro → Sheets → Slack) |
| [`README.md`](README.md) | This guide |

Nothing secret is stored in these files: the Apps Script reads the key from your own sheet or
Script Properties, and the n8n workflow uses an n8n credential.

## Related

- Repository home: [`apify-quant-mcp-examples`](../../README.md) — Python examples
  ([`06_sec_form4_cluster_buys.py`](../../examples/06_sec_form4_cluster_buys.py),
  [`08_macro_calendar_guard.py`](../../examples/08_macro_calendar_guard.py),
  [`11_sec_13f_flow.py`](../../examples/11_sec_13f_flow.py)), n8n workflows and samples.
- API hub: `https://hub.celldc.top/apps/smart-data-api` — OpenAPI at `/openapi.json`, x402
  pay-per-call aliases at `/x402/sec-13f` ($0.01), `/x402/sec-form4` ($0.005) and
  `/x402/macro-calendar` ($0.003).
- RapidAPI: <https://rapidapi.com/%EA%B9%80%EA%B1%B4%EC%97%BD/api/us-market-sec-macro-feed-api>
- API.market: <https://api.market/store/smart-data-api/smart-data-api> (Live)
- More no-code templates: [`nocode-templates/`](../README.md) — Shopify Store Spy, ATS Job Signals
