# ATS Job Signals — no-code templates (Google Sheets + n8n)

Two copy-paste templates that call the **ATS Job Signals & Hiring Feed API**
(`GET /v1/ats-jobs`) and turn a list of company job boards into a hiring-velocity sheet:

- **`google-sheets-apps-script.gs`** — Google Sheets. Type company boards in column A, press a menu
  button, and the sheet fills with openings count, new roles in the last 7 / 30 days, postings per
  day, remote share, top department, department mix, a **hiring velocity signal**
  (`surge` / `active` / `steady`) and PII-filtered recruiting emails. Includes a **sample test
  mode** that calls your marketplace gateway's `/v1/ats-jobs/sample` path with your key (the hub
  is gateway-only — see below).
- **`n8n-ats-signals-workflow.json`** — n8n. Schedule Trigger → HTTP Request → field cleanup →
  **Google Sheets** row per company + optional **Slack** digest. Import and run.

No code, no browser, no server. It reads the public job boards that **Greenhouse, Lever and Ashby**
publish for their customers — no login and no scraping.

> The same API is sold on **RapidAPI** and **API.market** (below). A free plan gives you
> **100 calls/month**, and **one call can read up to 10 company boards** — so 10 boards cost 1 call.
> The hub's sample path (`https://hub.celldc.top/apps/smart-data-api/v1/ats-jobs/sample`, fixed
> company `greenhouse:stripe`, 5 jobs) is **gateway-only since the 2026-12-29 guard expansion
> (Smart Data API v1.8.4)**: a direct call without the gateway secret answers
> **HTTP 401 `gateway_secret_required`**. Call it through your marketplace gateway with your key
> (a normal gateway request that may count against your plan), or pay per call at
> `https://hub.celldc.top/apps/smart-data-api/x402/ats-jobs` ($0.01).

---

## What you get (one row per company board)

Values below are from a real `/v1/ats-jobs/sample` response (2026-12-21 UTC) — they move every day.

| Column | Example (`stripe`) | Meaning |
| --- | --- | --- |
| Company board | `greenhouse:stripe` | What you typed in column A (canonical `ats:slug` when written by the sample test) |
| Status | OK | `OK`, `OK (partial)` or `Error: <code>` (e.g. `board_not_found`) |
| Company name | Stripe | Display name on the job board |
| ATS | greenhouse | `greenhouse`, `lever` or `ashby` |
| Total openings | 736 | Every live posting currently on the company board |
| Matched openings | 736 | Postings that pass your keyword / department / remote / posted-within filters |
| New (7d) | 52 | Postings published in the last 7 days |
| New (30d) | 159 | Postings published in the last 30 days |
| 7d share % | 7.1 | New (7d) ÷ total openings |
| Posting rate (7d/day) | 7.43 | New (7d) ÷ 7 |
| Prior 23d/day | 4.65 | Openings posted 8–30 days ago ÷ 23 (for comparison with the 7-day rate) |
| Remote openings | 115 | Postings marked remote by the board |
| Remote % | 15.6 | Remote openings ÷ total openings |
| Top department | Sales (246) | Largest normalized department category |
| Workplace mix | remote 115 · hybrid 1 · onsite 0 · unknown 620 | Counts from the board's workplace type |
| Department breakdown | Sales 246, Engineering 74, Customer Success 70, … | Up to 8 normalized categories (Engineering, AI/ML, Sales, GTM, Marketing, Product, Design, Data, Security, Customer Success, Operations, Finance, Legal, People, Other) |
| Hiring velocity | surge | `surge` / `active` / `steady` (definition below) |
| Signals | high velocity, recent roles (7d), multi-department | `highVelocity`, `recentRolesAvailable`, `remoteFriendly` (remote ratio ≥ 25%), `multipleDepartments` (3+ departments) |
| Recruiting emails | *(empty)* | **PII-filtered**: only role-based recruiting inboxes (`careers@`, `jobs@`, `recruiting@`, `talent@`, `hiring@`, `hr@`, `people@`) on non-free-mail domains |
| Board URL | https://job-boards.greenhouse.io/stripe | Public job board |
| Error / notes | *(empty)* | Per-board error message / warnings / partial-response note |
| Last checked | 2026-12-22 00:40 | When the row was refreshed (your sheet's time zone). The n8n workflow stores this as `fetched_at` (UTC ISO) and adds `run_id` (one id shared by all rows of the same execution) |

The Google Sheets template also writes an optional **Jobs** sheet (company board, company, ATS,
title, normalized department, board department, location, remote, workplace, posted/updated dates,
apply URL, 280-char PII-scrubbed snippet).

**Hiring velocity signal**

- `surge` — at least 5 postings in the last 7 days **and** the 7-day posting rate is ≥ 1.5× the
  prior 23-day rate (or 3+ postings and ≥ 20% of all openings posted in 7 days)
- `active` — at least 1 posting in the last 7 days (or 3+ in the last 30 days)
- `steady` — otherwise

---

## 1. Get an API key (2 minutes, free tier)

Pick one marketplace — the templates support both, and you can switch any time.

| | RapidAPI | API.market |
| --- | --- | --- |
| Product | [ATS Job Signals & Hiring Feed API](https://rapidapi.com/%EA%B9%80%EA%B1%B4%EC%97%BD/api/ats-job-signals-hiring-feed-api) | [Smart Data API store](https://api.market/store/smart-data-api) · product slug `ats-job-signals-api` |
| Free plan | **BASIC $0** — 100 requests/month | **Free Trial $0** — 100 calls, 7 days |
| Paid plans | PRO $9.99 / 2,500 · ULTRA $29.99 / 15,000 · MEGA $79.99 / 100,000 | Basic $9 / 2,000 · Pro $29 / 15,000 · Mega $79 / 100,000 |
| Key header | `x-rapidapi-key` (plus `x-rapidapi-host`) | `x-api-market-key` |
| Gateway URL | `https://ats-job-signals-hiring-feed-api.p.rapidapi.com/v1/ats-jobs` | `https://prod.api.market/api/v1/smart-data-api/ats-job-signals-api/v1/ats-jobs` |

**RapidAPI steps** — open the product page → *Subscribe to Test* → pick **BASIC (free)** →
copy your key from the API playground / *My Apps* (the `x-rapidapi-key` value).

**API.market steps** — open the store → *ATS Job Signals & Hiring Feed API* product → subscribe
(Free Trial or Basic) → copy your key (`x-api-market-key`). *(The API.market product page goes live
once the listing is approved; the API itself is already live on RapidAPI.)*

> Want to see real output before subscribing? Run the **sample test** in the Google Sheets
> template (menu → 🧪 Sample test (fixed greenhouse:stripe)) — it calls your marketplace gateway's
> `/v1/ats-jobs/sample` path with your key (a free-plan key is enough; a normal gateway request
> that may count against your plan). The hub's own sample URL
> `https://hub.celldc.top/apps/smart-data-api/v1/ats-jobs/sample` (fixed company
> `greenhouse:stripe`, 5 jobs) is gateway-only since Smart Data API v1.8.4: a direct call answers
> **HTTP 401 `gateway_secret_required`**. No key yet? Pay per call at
> `https://hub.celldc.top/apps/smart-data-api/x402/ats-jobs` ($0.01 USDC on Base, needs an
> x402-capable client).

---

## 2. Template A — Google Sheets (about 3 minutes)

1. Open a new Google Sheet (**[sheets.new](https://sheets.new)**).
2. **Extensions → Apps Script**. Delete the placeholder code, paste the whole
   [`google-sheets-apps-script.gs`](google-sheets-apps-script.gs), click **Save** (💾).
3. Reload the Google Sheet tab. A new menu **📊 ATS Job Signals** appears next to *Help*.
4. Menu **📊 ATS Job Signals → 1. Set up sheets (first time)**. It creates three tabs:
   **Settings**, **Companies**, **Jobs**.
5. *(Preview first? After pasting your key in step 6, menu **📊 ATS Job Signals → 🧪 Sample test
   (fixed greenhouse:stripe)** calls the selected marketplace gateway's `/v1/ats-jobs/sample`
   path with your key — a normal gateway request that may count on your plan. One row
   (`greenhouse:stripe`, fixed 5-job sample) lands in **Companies**, and 5 job rows land in
   **Jobs**. The hub's own sample URL is gateway-only: HTTP 401 `gateway_secret_required`.)*
6. Paste your API key into **Settings!B2** (the yellow cell) and pick **RapidAPI** or
   **API.market** in **Settings!B3** — a key is required for every call, the sample included
   (the hub is gateway-only since Smart Data API v1.8.4). *(Optional, safer: menu → 🔑 Save API
   key privately… — the key is kept in this script's Properties, not in the sheet.)*
7. Type company boards in **Companies**, column A — one per row. These forms work:
   - `stripe` — bare slug, auto-detected Greenhouse → Lever → Ashby
   - `greenhouse:stripe`, `lever:outreach`, `ashby:ramp` — explicit ATS (faster, no probing)
   - `anthropic`, `openai` — any company with a public Greenhouse / Lever / Ashby board

   Put up to 10 boards per API call (see **Companies per API call** in Settings); the script
   batches longer lists automatically.
8. Menu **📊 ATS Job Signals → ▶ Run ATS Job Signals**. Results fill columns B–V, the **Jobs**
   sheet is replaced with the job rows, and **Settings!B22** shows the last-run summary
   (boards OK / errors / API calls used / job rows).

**Optional — a real button on the sheet:** Insert → Drawing → draw a button → *Save* → three-dot
menu → **Assign script** → `runAtsSignals`. Click the button to run.

### Settings tab (Settings!)

| Cell | Default | What it does |
| --- | --- | --- |
| B2 | *(empty)* | API key — RapidAPI `x-rapidapi-key` or API.market `x-api-market-key` |
| B3 | RapidAPI | Marketplace dropdown: `RapidAPI` or `API.market` |
| B4 | auto | ATS for bare slugs: `auto` (Greenhouse → Lever → Ashby) or force `greenhouse` / `lever` / `ashby` |
| B5 | 25 | `maxJobsPerCompany` (1–200): job rows listed per company on the Jobs sheet |
| B6 | *(blank)* | `postedWithinDays` (1–365). Blank or 0 = all live postings. Set 7 or 30 to focus on fresh roles |
| B7 | FALSE | `remoteOnly` — only remote postings |
| B8 | *(blank)* | `departments`: comma-separated normalized categories, e.g. `Engineering,AI/ML,Sales` |
| B9 | *(blank)* | `keyword`: comma-separated words (OR-ed) over title, department, team, location and description |
| B10 | 10 | Companies per API call (1–10). 10 boards = 1 call |
| B11 | TRUE | Include the 280-char `descriptionSnippet` on Jobs rows |
| B12 | TRUE | Write per-job rows to the Jobs sheet |
| B13 | newest | `sortBy`: `newest`, `oldest` or `title` |
| A22 / B22 | — | Last-run summary (boards OK, errors, API calls used, job rows) |

**Good to know**

- **One API call = up to 10 boards**, so the free 100 calls/month covers up to **1,000 boards**.
- **Supported boards:** only companies that publish a public job board on **Greenhouse, Lever or
  Ashby**. A company on Workday, SmartRecruiters, Personio or a custom careers page returns
  `Error: board_not_found` (`stripe`, `anthropic`, `outreach`, `ramp` are known-working slugs to
  try — the sample path is fixed to `greenhouse:stripe`).
- **Bare slugs are probed in order** Greenhouse → Lever → Ashby (up to 3 small requests inside
  the same API call). Prefixing `greenhouse:` / `lever:` / `ashby:` skips the probe.
- **Total vs matched:** `Total openings` is every live posting on the board; `Matched openings`
  and the Jobs rows reflect your keyword / departments / remoteOnly / postedWithinDays filters.
- **Remote** uses the board's workplace type where present (Greenhouse Location Type metadata,
  Lever/Ashby `workplaceType`). Ashby's `isRemote` is ignored because it is also true for hybrid
  roles. `Remote %` = remote postings ÷ total openings.
- **PII filter:** only role-based recruiting inboxes on non-free-mail domains are returned in
  `Recruiting emails`; personal emails and every phone number are removed and the description
  snippet is scrubbed.
- **Status `OK (partial)`** means the API answered within its ~24-second budget but
  `complete=false` (one board failed or the budget was reached). Retry later or lower
  **Max jobs per company**.
- **Error codes per board:** `board_not_found` (no public board at that slug), `invalid_slug`,
  `upstream_error`, `timeout`, `deadline_exceeded`. Top-level HTTP 400 codes:
  `missing_companies`, `invalid_company`, `invalid_ats`, `too_many_companies` (11+).
- **Sharing:** if other people can edit the spreadsheet, don't leave the key in B2 — use
  **🔑 Save API key privately…** and leave B2 empty.
- **Clearing:** menu → *Clear results* empties the result columns and Jobs rows but keeps your
  board list, settings and key.
- **Caching:** responses are cached for 10 minutes (`cached`, `cacheAgeSec`).

---

## 3. Template B — n8n workflow (about 3 minutes)

[`n8n-ats-signals-workflow.json`](n8n-ats-signals-workflow.json) runs:
**Schedule Trigger → Config (companies) → HTTP Request (ATS Job Signals) → Clean fields →
Google Sheets (one row per company) → Slack digest**. Every row records `fetched_at` (UTC ISO) and
`run_id` (one id shared by all rows of the same execution).

1. In n8n: **Workflows → Import from File** → choose `n8n-ats-signals-workflow.json`.
2. **API key credential** — create a **Header Auth** credential named `RapidAPI key`:

   | Field | Value |
   | --- | --- |
   | Name | `x-rapidapi-key` |
   | Value | your RapidAPI key |

   Then pick it in the **ATS Job Signals** HTTP Request node (the import leaves a placeholder).
3. **Google Sheets** — in your spreadsheet create a tab named **Companies** and paste this header
   row into row 1:

   ```text
   Company board	Status	Company name	ATS	Total openings	Matched openings	New (7d)	New (30d)	7d share %	Posting rate (7d/day)	Prior 23d/day	Remote openings	Remote %	Top department	Workplace mix	Department breakdown	Hiring velocity	Signals	Recruiting emails	Board URL	Error / notes	fetched_at	run_id
   ```

   Open **Save to Google Sheets**, pick the spreadsheet (and your Google Sheets credential), and
   confirm the tab is `Companies`. The node is *Append or Update* matched on **Company board**, so
   daily runs update rows instead of duplicating them.
4. **Companies** — open **Config (edit companies here)** and edit `companies`, comma-separated:
   `greenhouse:stripe,lever:outreach,ashby:ramp`. One API call reads up to 10 boards. For a longer
   list, copy the Config + HTTP Request nodes with the next 10 boards (or use the Google Sheets
   template, which batches automatically). `ats`, `keyword`, `departments`, `remoteOnly`,
   `postedWithinDays`, `maxJobsPerCompany`, `includeSnippet` and `sortBy` are in the same node.
5. **Slack (optional)** — open **Post digest to Slack**, pick your channel and Slack credential.
   Not using Slack? Right-click the node → **Deactivate** — the Google Sheets node runs before it,
   so rows are still saved.
6. Press **Execute workflow** once, check the Companies sheet and the Slack message, then switch
   the workflow to **Active**. The schedule defaults to **daily 08:00 UTC** — edit the Schedule
   Trigger to change it.

**Using API.market instead of RapidAPI** — three edits:

1. HTTP Request URL → `https://prod.api.market/api/v1/smart-data-api/ats-job-signals-api/v1/ats-jobs`
2. Header Auth credential: change its header **Name** to `x-api-market-key` and its **Value** to
   your API.market key.
3. Delete the `x-rapidapi-host` header parameter from the HTTP Request node.

**Note:** the workflow sends one HTTP request per run (up to 10 boards). The HTTP node is set to
*Never Error* and "Clean fields" converts a failed call (e.g. 401 invalid key, 429 quota) into an
`Error` row, so Slack tells you what went wrong instead of silently posting nothing.

---

## API reference (what the templates call)

Full OpenAPI: `https://hub.celldc.top/apps/smart-data-api/openapi.json`
(spec file in the server repo: `hr-ats-job-signals-api.json`)

### `GET /v1/ats-jobs` · `POST /v1/ats-jobs`

| Parameter | Type | Default | Description |
| --- | --- | --- | --- |
| `companies` | string / array | — (required) | Company board slug(s), comma-separated or repeated, up to **10**. Prefix an ATS (`greenhouse:stripe`, `lever:outreach`, `ashby:ramp`) or leave bare for auto-detect |
| `ats` | string | `auto` | ATS for bare slugs: `auto`, `greenhouse`, `lever`, `ashby` |
| `keyword` | string | — | Case-insensitive keyword filter over title, department, team, location and description; comma-separated values are OR-ed |
| `departments` | string | — | Normalized department category (`Engineering`, `AI/ML`, `Sales`, `GTM`, `Marketing`, `Product`, `Design`, `Data`, `Security`, `Customer Success`, `Operations`, `Finance`, `Legal`, `People`, `Other`) |
| `remoteOnly` | boolean | `false` | Only remote postings |
| `postedWithinDays` | integer | — | Only postings published within the last N days (1–365) |
| `maxJobsPerCompany` | integer | `25` | Maximum normalized jobs returned per company (1–200) |
| `includeSnippet` | boolean | `true` | Include the PII-scrubbed 280-char `descriptionSnippet` on each job |
| `sortBy` | string | `newest` | Job order: `newest`, `oldest`, `title` |

`POST` takes the same options as a JSON body, e.g.
`{"companies":["anthropic","lever:outreach","ashby:ramp"],"keyword":"engineer","postedWithinDays":30,"maxJobsPerCompany":10}`.

**Sample path is gateway-only (since Smart Data API v1.8.4, 2026-12-29 guard expansion).**
`/v1/ats-jobs` and `/v1/ats-jobs/sample` answer **HTTP 401 `gateway_secret_required`** without
the gateway secret header (`x-api-market-gateway-secret` for API.market,
`X-RapidAPI-Proxy-Secret` for RapidAPI) — so external callers use the API.market or RapidAPI
gateway URL (sample path: `…/v1/ats-jobs/sample` with your `x-api-market-key`), or the x402
route below:

```bash
# fixed company greenhouse:stripe, 5 jobs — direct hub call → 401 gateway_secret_required without the gateway secret
curl -s 'https://hub.celldc.top/apps/smart-data-api/v1/ats-jobs/sample'
```

**Metered calls go through your marketplace key (RapidAPI — replace with your key):**

```bash
curl -s 'https://ats-job-signals-hiring-feed-api.p.rapidapi.com/v1/ats-jobs?companies=greenhouse:anthropic,lever:outreach,ashby:ramp&maxJobsPerCompany=10&postedWithinDays=30' \
  -H 'x-rapidapi-key: YOUR_RAPIDAPI_KEY' \
  -H 'x-rapidapi-host: ats-job-signals-hiring-feed-api.p.rapidapi.com'
```

**Example (API.market — replace with your key):**

```bash
curl -s 'https://prod.api.market/api/v1/smart-data-api/ats-job-signals-api/v1/ats-jobs?companies=greenhouse:stripe&maxJobsPerCompany=10' \
  -H 'x-api-market-key: YOUR_API_MARKET_KEY'
```

**Response (trimmed from a real `/v1/ats-jobs/sample` response — for multi-board calls read `results[]`):**

```json
{
  "ok": true,
  "endpoint": "ats-jobs",
  "version": "1.6.0",
  "sample": true,
  "complete": true,
  "counts": { "companies": 1, "companiesOk": 1, "companiesFailed": 0, "totalOpenings": 736, "matchedOpenings": 736, "jobsReturned": 5, "recent7dCount": 52, "remoteCount": 115, "rows": 5 },
  "results": [
    {
      "company": "stripe",
      "slug": "stripe",
      "ats": "greenhouse",
      "companyName": "Stripe",
      "boardUrl": "https://job-boards.greenhouse.io/stripe",
      "ok": true,
      "companySummary": {
        "company": "stripe",
        "companyName": "Stripe",
        "ats": "greenhouse",
        "boardUrl": "https://job-boards.greenhouse.io/stripe",
        "totalOpenings": 736,
        "matchedOpenings": 736,
        "recent7dCount": 52,
        "recent30dCount": 159,
        "recent7dSharePct": 7.1,
        "recent30dSharePct": 21.6,
        "postingRate7dPerDay": 7.43,
        "postingRatePrior23dPerDay": 4.65,
        "remoteCount": 115,
        "remoteRatio": 0.1563,
        "remoteSharePct": 15.6,
        "workplaceBreakdown": { "remote": 115, "hybrid": 1, "onsite": 0, "unknown": 620 },
        "departmentBreakdown": { "Engineering": 74, "AI/ML": 5, "Sales": 246, "GTM": 46, "Marketing": 53, "Product": 30, "Design": 15, "Data": 9, "Security": 16, "Customer Success": 70, "Operations": 41, "Finance": 43, "Legal": 21, "People": 44, "Other": 23 },
        "topDepartment": "Sales",
        "topDepartmentCount": 246,
        "earliestPostedAt": "2023-11-01T17:50:50.000Z",
        "latestPostedAt": "2026-12-21T14:31:58.000Z",
        "hiringVelocitySignal": "surge",
        "recruitingEmails": [],
        "piiFilter": { "applied": true, "emailsTotal": 0, "emailsRemoved": 0, "phoneNumbersRemoved": 0, "phoneNumbersReturned": 0 },
        "signals": { "highVelocity": true, "recentRolesAvailable": true, "remoteFriendly": false, "multipleDepartments": true }
      },
      "jobs": [
        {
          "company": "stripe",
          "ats": "greenhouse",
          "id": "8318745",
          "title": "Backend Engineer, Datalake",
          "department": "Engineering",
          "departmentRaw": "Core Compute",
          "team": null,
          "location": "Dublin",
          "locations": ["Dublin"],
          "remote": false,
          "workplaceType": "unknown",
          "employmentType": null,
          "postedAt": "2026-12-21T14:31:58.000Z",
          "updatedAt": "2026-12-21T14:31:58.000Z",
          "jobUrl": "https://stripe.com/jobs/search?gh_jid=8318745",
          "applyUrl": "https://stripe.com/jobs/search?gh_jid=8318745",
          "descriptionSnippet": "Who we are About Stripe Stripe is a financial infrastructure platform for businesses. …"
        }
      ],
      "elapsedMs": 4020
    }
  ],
  "warnings": [],
  "notes": [
    "Official public ATS job board JSON only: Greenhouse boards-api.greenhouse.io, Lever api.lever.co, Ashby api.ashbyhq.com. No login, cookie, proxy or HTML scraping is used.",
    "totalOpenings is every live posting currently on the company board; matchedOpenings and jobs reflect the keyword / departments / remoteOnly / postedWithinDays filters, capped to maxJobsPerCompany per company."
  ],
  "elapsedMs": 0
}
```

**Limits & behaviour**

- Up to **10 boards per call**; more targets → HTTP 400 `too_many_companies`.
- Data comes only from the official public ATS JSON APIs: Greenhouse
  `boards-api.greenhouse.io/v1/boards/{slug}/jobs?content=true`, Lever
  `api.lever.co/v0/postings/{slug}?mode=json`, Ashby
  `api.ashbyhq.com/posting-api/job-board/{slug}`. No login, cookie, proxy or HTML scraping.
- **SSRF guard:** a company slug must match `^[a-zA-Z0-9._-]+$` (1–64 chars, no `..`, no leading
  dot) and is only placed into the fixed official host URLs via `encodeURIComponent`.
- Responses are cached for **10 minutes** (`cached`, `cacheAgeSec`). Partial responses
  (`complete:false`) are cached for 30 seconds.
- A response is cut at a **~24-second budget**; `complete: false` marks a response cut short.
- **Privacy filter** — only role-based recruiting inboxes (`careers@`, `jobs@`, `recruiting@`,
  `talent@`, `hiring@`, `hr@`, `people@`) on non-free-mail domains are returned in
  `recruitingEmails`; personal/other emails and all phone numbers are removed, and
  `descriptionSnippet` is scrubbed of both.
- HTTP errors: `400 missing_companies` / `invalid_company` / `invalid_ats` / `too_many_companies`,
  `401` invalid API key (marketplace gateway), `429` rate limit / monthly quota,
  `500` / `503` upstream unavailable. Per-board errors appear inside `results[].error`
  (`board_not_found`, `invalid_slug`, `upstream_error`, `timeout`, `deadline_exceeded`, …) with
  `ok: false`.

---

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| `API key rejected (HTTP 401)` | Wrong key or wrong **Marketplace** selected in Settings!B3. RapidAPI keys go with RapidAPI, API.market keys with API.market. Make sure you subscribed (free plan is enough) |
| `HTTP 401 gateway_secret_required` | A direct hub call without the gateway secret. The hub is gateway-only since Smart Data API v1.8.4 — pick **RapidAPI** or **API.market** in Settings!B3 and use your key (or pay per call at `https://hub.celldc.top/apps/smart-data-api/x402/ats-jobs`, $0.01) |
| `Rate limit or monthly quota reached (HTTP 429)` | You used the plan's monthly calls (free = 100). Wait for the reset or upgrade |
| `Error: board_not_found` | No public Greenhouse / Lever / Ashby board for that slug. Check the board URL the company posts publicly, or try an explicit `greenhouse:slug` / `lever:slug` / `ashby:slug` |
| `Bad request (HTTP 400): too_many_companies` | More than 10 boards in one call — lower **Companies per API call** to 10 or less (the script batches automatically unless the setting is above 10) |
| `OK (partial)` | `complete=false` — low timeout on one board; retry, lower **Max jobs per company**, or narrow the date filter |
| Google Sheets: menu missing | Reload the spreadsheet tab after saving the script (the menu is added `onOpen`) |
| n8n: Google Sheets node complains about columns | The `Companies` tab is missing the header row, or the tab name isn't `Companies` — paste the header row from step 3 above |
| n8n: Slack error | Pick a Slack credential + channel, or deactivate the **Post digest to Slack** node |

---

## Files in this folder

| File | What it is |
| --- | --- |
| [`google-sheets-apps-script.gs`](google-sheets-apps-script.gs) | Google Sheets Apps Script (menu: setup, run, sample test, private key, clear) |
| [`n8n-ats-signals-workflow.json`](n8n-ats-signals-workflow.json) | Importable n8n workflow (Schedule → HTTP Request → Clean fields → Google Sheets → Slack) |
| [`README.md`](README.md) | This guide |

Nothing secret is stored in these files: the Apps Script reads the key from your own sheet or
Script Properties, and the n8n workflow uses an n8n credential.

## Related

- Repository home: [`apify-quant-mcp-examples`](../../README.md) — Python examples, n8n workflows
  and samples for the other Smart Data API endpoints and Apify Actors.
- API hub: `https://hub.celldc.top/apps/smart-data-api` — OpenAPI at `/openapi.json`, x402
  pay-per-call alias at `/x402/ats-jobs` ($0.01).
- RapidAPI: <https://rapidapi.com/%EA%B9%80%EA%B1%B4%EC%97%BD/api/ats-job-signals-hiring-feed-api>
- API.market: <https://api.market/store/smart-data-api> (product slug `ats-job-signals-api`)
- Free sample (gateway-only since 2026-12-29 — 401 `gateway_secret_required` without the gateway secret): `https://hub.celldc.top/apps/smart-data-api/v1/ats-jobs/sample`
- More no-code templates: [`nocode-templates/`](../README.md) — Shopify Store Spy, US Market SEC &
  Macro Feed
