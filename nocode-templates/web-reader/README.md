# AI Agent Web Reader & llms.txt Parser — no-code templates (Google Sheets + n8n)

Two copy-paste templates that call the **AI Agent Web Reader & llms.txt Parser API**
(`GET` / `POST /v1/web-reader`) and turn a list of public page URLs into an LLM-ready reading
sheet:

- **`google-sheets-apps-script.gs`** — Google Sheets. Type public page URLs in column A, press a
  menu button, and the sheet fills with the final URL, HTTP status, title, description, site name,
  language, Markdown chars / words / ~tokens / headings, truncation, a **JSON-LD** summary (items
  and schema.org types), an **`/llms.txt` probe** (AI-readiness signal), the content link count,
  published / modified dates and the **cleaned Markdown body** itself. Every schema.org JSON-LD
  item gets a row on the **JSON_LD** sheet, and every content link gets a row on the **Links**
  sheet. Includes a **sample test mode** that calls your marketplace gateway's
  `/v1/web-reader/sample` path with your key (the hub is gateway-only — see below) and an
  optional **Slack summary**.
- **`n8n-web-reader-workflow.json`** — n8n. **Manual / Schedule / Webhook** trigger → Config
  (URLs + options) → Prepare targets (normalize, validate, dedupe) → HTTP Request (one call per
  URL) → Clean fields → **Google Sheets** row per URL → **Slack digest**.

No code, no browser, no server. It reads **public, keyless pages only** — one URL over HTTPS
(`http://` is upgraded), redirects re-validated (max 3), no login, cookie, JavaScript execution,
headless browser or API key.

> The same API is sold on **RapidAPI** and **API.market** (below). A free plan gives you
> **100 calls/month**, and **one call reads one URL**. The hub's `/v1/web-reader` and
> `/v1/web-reader/sample` paths are **gateway-only since the 2026-12-29 guard expansion
> (Smart Data API v1.8.4)**: a direct call without the gateway secret answers **HTTP 401
> `gateway_secret_required`**, so use RapidAPI or API.market with your key (the `Direct` option was
> removed).
> The feature shipped in Smart Data API **v1.8.0**; since **v1.8.3** the reader also negotiates
> native Markdown (`Accept: text/markdown` → `sourceFormat: "markdown"`, `metadata.frontmatter`,
> `preferMarkdown` — see [Native Markdown negotiation](#native-markdown-negotiation-v183)) and the
> live hub reports `version: 1.8.4`; it is
> also **Apify Actor 17** `kgy7247/web-reader` (private queue) and the x402 alias
> `/x402/web-reader` ($0.01 USDC on Base).

---

## What you get (one row per URL)

Values below are from real responses on **2026-12-22 03:28–03:29 KST** — the `/v1/web-reader/sample`
response (fixed page `https://apify.com/`) and a live call
(`GET /v1/web-reader?url=https://linear.app&maxChars=4000&includeLinks=true`). Pages change every day.

| Column | Example (`apify.com`, sample) | Example (`linear.app`, live) | Meaning |
| --- | --- | --- | --- |
| URL | `https://apify.com/` | `linear.app` | What you typed in column A (path and query are kept; `http://`, `#hash` and capitals in the host are normalized for the call) |
| Status | OK (sample) | OK | `OK`, `OK (truncated)`, `OK (partial)`, `OK (sample)` or `Error: <code>` |
| Final URL | https://apify.com/ | https://linear.app/ | `page.finalUrl` after redirects (max 3, re-validated every hop) |
| HTTP | 200 | 200 | `page.httpStatus` of the target page |
| Title | Apify: Marketplace of ready-to-run tools for AI | Linear – Plan, build, and review software | `metadata.title` |
| Description | Thousands of tools to automate your business. Get real-time web data, track competitors, generate leads, and integrate your apps and AI agents. | Linear is the product development system for teams and agents. Bring customers, plans, code, and reviews together in one purpose-built system… | `metadata.description` |
| Site name | Apify | *(empty)* | `metadata.siteName` (OpenGraph site name when present) |
| Lang | en | en | `metadata.lang` |
| Chars | 17,255 | 1,984 | `markdown.charCount` (cleaned main-content Markdown, after `maxChars`) |
| Words | 1,206 | 217 | `markdown.wordCount` (whitespace-separated tokens; Korean 어절 included) |
| ~Tokens | 2,107 | 365 | `markdown.estimatedTokens` — a budgeting heuristic (~0.8 token per Hangul/CJK char, ~4 chars per token otherwise), **not** a tokenizer count or billing figure |
| Headings | 17 | 10 | `markdown.headingCount` (`#`, `##`, … kept in the Markdown) |
| Truncated | No | No | `Yes` when the Markdown was cut at `maxChars` (`markdown.truncated: true`) |
| JSON-LD | Yes · 3 block(s) · 3 item(s) · Organization, WebSite, SoftwareApplication | No | `jsonLd.found`, block / item counts and the flattened schema.org `@type`s (this page has no JSON-LD) |
| llms.txt | Yes · 9 section(s) · 75 link(s) · 18,138 bytes | Yes · 4 section(s) · 186 link(s) · 18,253 bytes | `/llms.txt` probe on the host and root domain (`exists`, sections, links, bytes) — an AI / agent-readiness signal |
| Links | 0 | 14 | `links.length` when content links are included (`includeLinks=true`); the sample endpoint always runs with `includeLinks=false` and a plain call defaults to `false`, so both show `0`. The `apify.com` URL with `includeLinks=true` returns **40** content links and `linear.app` returns **14** (the table's live example) |
| Published | *(empty)* | *(empty)* | `metadata.dates.publishedAt` (meta tags, JSON-LD, then the `Last-Modified` header) — date part only |
| Modified | *(empty)* | *(empty)* | `metadata.dates.modifiedAt` |
| Markdown | `Apify is the largest marketplace of trusted tools for AI. …` (H1) — 17,255 chars | `# Where your teams plan, build, and review software …` — 1,984 chars | The cleaned, noise-removed Markdown body (`markdown.text`). Written as plain text (cell cap 45,000 chars — a note is added if cut) |
| Notes | *(empty)* | *(empty)* | Warnings such as `markdown: truncated to 2976 of 17255 chars (maxChars=3000)`, a partial-response notice, or an error message |
| Last checked | 2026-12-22 03:28 | 2026-12-22 03:28 | When the row was refreshed (your sheet's time zone) |

**Example — `maxChars=500` on `https://apify.com/`** (live): Status `OK (truncated)`, Truncated `Yes`,
Chars `414`, Notes `markdown: truncated to 414 of 17255 chars (maxChars=500)`, and the Markdown ends
with the API's `"…"` marker. `maxChars` is clamped to 500–200000 (default 20000).

The Google Sheets template also writes two helper tabs:

- **JSON_LD** — one row per schema.org JSON-LD item (replaced each run):
  `Page URL`, `Types`, `Name`, `Headline`, `Description`, `URL`, `Date published`, `Date modified`,
  `Author`, `Publisher`, `Keywords`, `Same as`, `Image`, `Application category`, `Operating system`,
  `Legal name`, `Founding date`.
  For the sample (`apify.com`) the 3 rows are:
  - `Organization` · Apify · `https://apify.com/` · 6 `sameAs` social URLs · legal name
    `Apify Technologies s.r.o.` · founding date `2015`
  - `WebSite` · Apify · `https://apify.com/` · publisher `https://apify.com/#organization`
  - `SoftwareApplication` · Apify · application category `DeveloperApplication` · operating system
    `Any`
- **Links** — one row per content-area link when content links are included (replaced each run,
  max 200 per page): `Page URL`, `Link text`, `Href`, `Host`, `Path`, `External`.
  For `linear.app` (`includeLinks=true`) the 14 rows start with
  `Get started → https://linear.app/signup` and `Contact sales → https://linear.app/contact/sales`
  (`External = no`); for `apify.com` the 40 rows start with
  `Try Apify AI: no setup, just a chat → https://console.apify.com/chat` (`External = yes`).

**Status values**

- `OK` — the API read the page within its ~24-second budget and the Markdown fits in `maxChars`
- `OK (truncated)` — the Markdown was cut at `maxChars` (`markdown.truncated = true`,
  `originalCharCount` kept in the JSON; the notice is in **Notes**)
- `OK (partial)` — `complete=false`: the ~24-second budget was reached — retry later
- `OK (sample)` — row written by the sample test (`https://apify.com/`, 1 gateway request through your own marketplace key)
- `Error: <code>` — the call failed (`blocked_host`, `invalid_url`, `missing_url`,
  `upstream_http_error`, `dns_lookup_failed`, `dns_timeout`, `timeout`, `deadline_exceeded`,
  `unsupported_content_type`, `HTTP 502`, `HTTP 401`, `HTTP 429`, …); the message is in **Notes**

**Good to know about the reader**

- **No JavaScript execution** — pages that render their content only in the browser (client-side
  SPAs, logged-in views) may return little text. Static HTML, docs, blogs, GitHub READMEs,
  marketing sites and most server-rendered pages work well; try a docs / article URL or the
  site's `/llms.txt` when an SPA comes back short.
- **Cleaned main content** — `<script>`, `<style>`, `<nav>`, `<footer>`, `<aside>`, site `<header>`,
  hidden elements and cookie-consent / newsletter / popup / social-share / sidebar / breadcrumb /
  `sr-only` noise are removed; `<article>` / `<main>` / `role=main` (else the densest content
  container, else `<body>`) is rendered as Markdown with headings, paragraphs, lists, fenced code
  blocks (language from class names), links, images, blockquotes and tables preserved.
- **Caching:** responses are cached for 10 minutes on the server (`cached`, `cacheAgeSec` in the
  JSON), so a repeated run is fast and cheap.
- **One URL per call.** Responses larger than the caps (6 MB wire / 12 MB decoded page, 1 MB
  `llms.txt`, 9 s per request, ~24 s overall) are cut with a warning / `complete=false`.

---

## 1. Get an API key (2 minutes, free tier)

Pick **RapidAPI** or **API.market** — you can switch any time in **Settings!B3**
(Apps Script) or with the edits in the n8n sticky note. (The Apps Script dropdown offers only
RapidAPI and API.market — the `Direct` option was removed because the hub is gateway-only since
Smart Data API v1.8.4; a sheet still set to `Direct` shows a clear gateway-only error without
making the call.)

| | RapidAPI | API.market | Direct (hub) — gateway-only |
| --- | --- | --- | --- |
| Product | [AI Agent Web Reader & llms.txt Parser API](https://rapidapi.com/%EA%B9%80%EA%B1%B4%EC%97%BD/api/ai-agent-web-reader-llms-txt-parser-api) | [Smart Data API store](https://api.market/store/smart-data-api) · product slug `web-reader-api` | `https://hub.celldc.top/apps/smart-data-api` |
| Free plan | **BASIC $0** — 100 requests/month | **Free Trial $0** — 100 calls, 7 days | not open — 401 `gateway_secret_required` without the gateway secret |
| Paid plans | PRO $9.99 / 2,500 · ULTRA $29.99 / 15,000 · MEGA $79.99 / 100,000 | Basic $9 / 2,000 · Pro $29 / 15,000 · Mega $79 / 100,000 | — |
| Key header | `x-rapidapi-key` (plus `x-rapidapi-host`) | `x-api-market-key` | `x-api-market-gateway-secret` or `X-RapidAPI-Proxy-Secret` (hub gateways only) |
| Gateway URL | `https://ai-agent-web-reader-llms-txt-parser-api.p.rapidapi.com/v1/web-reader` | `https://prod.api.market/api/v1/smart-data-api/web-reader-api/v1/web-reader` | `https://hub.celldc.top/apps/smart-data-api/v1/web-reader` (gateway-only — external callers use RapidAPI, API.market or x402) |

**RapidAPI steps** — open the product page → *Subscribe to Test* → pick **BASIC (free)** → copy
your key from the API playground / *My Apps* (the `x-rapidapi-key` value).

**API.market steps** — open the store → *AI Agent Web Reader & llms.txt Parser API* product →
subscribe (Free Trial or Basic) → copy your key (`x-api-market-key`). *(Live on API.market; the
same API is also live on RapidAPI and behind the hub gateway.)*

**Direct steps** — **closed to external callers since 2026-12-29.** A direct call to
`https://hub.celldc.top/apps/smart-data-api/v1/web-reader` (or `/sample`) without the gateway
secret answers **HTTP 401 `gateway_secret_required`**. Pick **RapidAPI** or **API.market** in
**Settings!B3** instead (a sheet still set to `Direct` shows a gateway-only error without making
the call).

> Want to see real output before subscribing? Run the **sample test** in the Google Sheets
> template (menu → 🧪 Sample test (fixed https://apify.com/)) — it calls your marketplace
> gateway's `/v1/web-reader/sample` path with your key (a free-plan key is enough; a normal
> gateway request that may count against your plan). The hub's own sample URL
> `https://hub.celldc.top/apps/smart-data-api/v1/web-reader/sample` (fixed page
> `https://apify.com/`) is gateway-only since Smart Data API v1.8.4: a direct call answers
> **HTTP 401 `gateway_secret_required`**. No key yet? Pay per call at
> `https://hub.celldc.top/apps/smart-data-api/x402/web-reader` ($0.01 USDC on Base, needs an
> x402-capable client).

---

## 2. Template A — Google Sheets (about 3 minutes)

1. Open a new Google Sheet (**[sheets.new](https://sheets.new)**).
2. **Extensions → Apps Script**. Delete the placeholder code, paste the whole
   [`google-sheets-apps-script.gs`](google-sheets-apps-script.gs), click **Save** (💾).
3. Reload the Google Sheet tab. A new menu **📖 Web Reader** appears next to *Help*.
4. Menu **📖 Web Reader → 1. Set up sheets (first time)**. It creates four tabs:
   **Settings**, **URLs**, **JSON_LD**, **Links**.
5. *(Preview first? After pasting your key in step 6, menu **📖 Web Reader → 🧪 Sample test (fixed
   https://apify.com/)** calls the selected marketplace gateway's `/v1/web-reader/sample` path
   with your key — a normal gateway request that may count on your plan. One row
   (`https://apify.com/`, fixed sample) lands in **URLs**, and its 3 JSON-LD items land in
   **JSON_LD**. The hub's own sample URL is gateway-only: HTTP 401 `gateway_secret_required`.)*
6. Paste your API key into **Settings!B2** (the yellow cell) and pick **RapidAPI** or
   **API.market** in **Settings!B3** — a key is required for every call, the sample included
   (the hub is gateway-only since Smart Data API v1.8.4). *(Optional, safer: menu → 🔑 Save API
   key privately… — the key is kept in this script's Properties, not in the sheet.)*
7. Type public page URLs in **URLs**, column A — one per row. These forms work:
   - `https://apify.com/`, `linear.app`, `linear.app/pricing` — a bare host gets `https://`
   - `http://linear.app#pricing` — `http://` is upgraded to HTTPS and the `#hash` is dropped
   - Do **not** type IP addresses, `localhost`, credentials, custom ports or `.local` / `.internal`
     names — the script marks the row `Error: invalid_url` before calling (and the API rejects
     them too: `blocked_host`).

   **One API call reads one URL**; the script loops over the rows (about 1–2 s each).
8. Menu **📖 Web Reader → ▶ Run Web Reader**. Results fill columns B–U, the **JSON_LD** and
   **Links** tabs are replaced, and **Settings!B21** shows the last-run summary (URLs OK / errors /
   API calls / JSON-LD items / link rows). Optional: put a Slack **Incoming Webhook URL** in
   **Settings!B11** before running to get a summary after each run.

**Optional — a real button on the sheet:** Insert → Drawing → draw a button → *Save* → three-dot
menu → **Assign script** → `runWebReader`. Click the button to run.

### Settings tab (Settings!)

| Cell | Default | What it does |
| --- | --- | --- |
| B2 | *(empty)* | API key — RapidAPI `x-rapidapi-key` or API.market `x-api-market-key` (required — the hub is gateway-only) |
| B3 | RapidAPI | Marketplace dropdown: `RapidAPI` or `API.market` (the `Direct` hub option was removed — gateway-only since v1.8.4) |
| B4 | TRUE | Include Markdown (`includeMarkdown`): the cleaned Markdown body, char / word / ~token / heading counts |
| B5 | 20000 | `maxChars` (500–200000): maximum Markdown characters per page; longer text is cut at a paragraph / line / space boundary and marked `Truncated = Yes` |
| B6 | TRUE | Include the `/llms.txt` probe (`includeLlmstxt`; the API also accepts the alias `includeLlmsTxt`) |
| B7 | TRUE | Include content links (`includeLinks`, max 200). The API default is `false`; the template defaults to TRUE so the Links tab fills. FALSE → the Links tab is cleared |
| B8 | TRUE | `includeJsonLd` — write one row per schema.org JSON-LD item to the **JSON_LD** sheet. *(The API always parses JSON-LD in the `jsonLd` field; this switch only controls the helper tab)* |
| B9 | TRUE | Write content links to the **Links** sheet (one row per link) |
| B10 | TRUE | Write the Markdown body into the **Markdown** column of the URLs sheet (cell cap 45,000 chars). FALSE keeps the sheet compact — counts and metadata only |
| B11 | *(empty)* | Optional Slack Incoming Webhook URL — a short run summary is POSTed after each run |
| A21 / B21 | — | Last-run summary (URLs OK, errors, API calls, JSON-LD items, link rows) |

**Slack summary setup (optional, 1 minute)** — create a Slack app → *Incoming Webhooks* → *Add New
Webhook to Workspace* → pick a channel → copy the URL → paste it into **Settings!B11**. After the
next run the script posts:

```text
:book: *Web Reader* — 2 page(s) OK (2026-12-22 03:28)
• *https://apify.com/* — 17,255 chars · ~2,107 tokens · 17 headings · JSON-LD 3 block(s) · 3 item(s) · Organization, WebSite, SoftwareApplication · llms.txt Yes · 9 section(s) · 75 link(s) · 18,138 bytes · 0 links
• *linear.app* — 1,984 chars · ~365 tokens · 10 headings · llms.txt Yes · 4 section(s) · 186 link(s) · 18,253 bytes · 14 links
⚠️ ftp://apify.com: Invalid URL — enter a public page URL like https://apify.com/ or linear.app/pricing (no IP address, credentials, custom port, localhost or .local / .internal name).
```

The webhook URL is a secret — leave B11 empty on spreadsheets you share, or use your own copy.

**Good to know**

- **One API call = one URL**, so the free 100 calls/month covers 100 page reads/month. Running 10
  pages daily uses ~300 calls/month.
- **Rows are written as plain text** (number format `@`) so scraped titles / Markdown cannot be
  interpreted as formulas; only HTTP, Chars, Words, ~Tokens, Headings and Links stay numeric.
- **The sample test uses `includeLinks=false`** (the fixed endpoint's parameters), so the Links
  tab is cleared and the sample row shows `Links = 0`. Run ▶ with your own URLs for content links.
- **Notes** holds `warnings` (e.g. a truncation notice) and error messages — not the long API
  `notes` documentation strings.
- **No data from logins or cookies.** Everything comes from the one public page URL (and the site's
  `/llms.txt`).
- **Caching:** responses are cached for 10 minutes (`cached`, `cacheAgeSec` in the JSON).
- **Sharing:** if other people can edit the spreadsheet, don't leave the key in B2 — use
  **🔑 Save API key privately…** and leave B2 empty. Don't share the Slack webhook URL either.
- **Apps Script time limit:** each URL takes about 1–2 s, but a slow site can take up to the
  API's ~24-second budget. For large lists (more than ~20 URLs) split the list across two runs or
  use the n8n workflow.

---

## 3. Template B — n8n workflow (about 3 minutes)

[`n8n-web-reader-workflow.json`](n8n-web-reader-workflow.json) runs:
**Manual / Schedule (daily 08:00 UTC) / Webhook (`GET /webhook/web-reader`) → Config (URLs +
options) → Prepare targets (normalize, validate, dedupe) → HTTP Request (Web Reader, one call per
URL) → Clean fields → Google Sheets (URLs, append-or-update) → Slack digest**.

1. In n8n: **Workflows → Import from File** → choose `n8n-web-reader-workflow.json`.
2. **API key credential** — create a **Header Auth** credential named `RapidAPI key`:

   | Field | Value |
   | --- | --- |
   | Name | `x-rapidapi-key` |
   | Value | your RapidAPI key |

   Then pick it in the **Web Reader** HTTP Request node (the import leaves a placeholder).
3. **Google Sheets** — in your spreadsheet create a tab named **URLs** and paste this header row
   into row 1 (the same 21 columns the Apps Script writes):

   ```text
   URL	Status	Final URL	HTTP	Title	Description	Site name	Lang	Chars	Words	~Tokens	Headings	Truncated	JSON-LD	llms.txt	Links	Published	Modified	Markdown	Notes	Last checked
   ```

   Open **Save to Google Sheets**, pick the same spreadsheet (and your Google Sheets credential),
   and confirm the tab is `URLs`. **Save to Google Sheets** is *Append or Update* matched on
   **URL**, so repeated runs refresh the same rows. (The n8n workflow stores the normalized URL,
   e.g. `https://linear.app/`, in the URL column.)
4. **URLs** — open **Config (edit URLs here)** and edit `urls`, comma-separated:
   `https://apify.com/,https://linear.app`. **One API call runs per URL** (the HTTP node fans out
   over the items), so a longer list just works — each URL is one metered call. The same node
   holds `includeMarkdown`, `includeLlmstxt`, `includeLinks` and `maxChars` (500–200000).
5. **Triggers** —
   - **Manual**: press **Execute workflow** to test.
   - **Schedule**: daily 08:00 UTC by default — edit the Schedule Trigger to change it.
   - **Webhook**: `GET https://<your-n8n>/webhook/web-reader?urls=https://apify.com/,https://linear.app`
     (or `?url=linear.app`). A query value overrides the Config `urls` default. The webhook
     acknowledges immediately (`Workflow was started`); the rows and digest are still written.
6. **Slack (optional)** — open **Post digest to Slack**, pick your channel and Slack credential.
   Not using Slack? Right-click the node → **Deactivate** — the Google Sheets node runs before it,
   so rows are still saved.
7. Press **Execute workflow** once, check the URLs sheet and the Slack message, then switch the
   workflow to **Active**.

**Using API.market instead of RapidAPI** — three edits:

1. HTTP Request URL → `https://prod.api.market/api/v1/smart-data-api/web-reader-api/v1/web-reader`
2. Header Auth credential: change its header **Name** to `x-api-market-key` and its **Value** to
   your API.market key.
3. Delete the `x-rapidapi-host` header parameter from the HTTP Request node.

**Using the Direct hub** — no longer open to external callers: since the 2026-12-29 guard
expansion (Smart Data API v1.8.4) `/v1/web-reader` and `/v1/web-reader/sample` on `hub.celldc.top`
need the gateway secret header (`x-api-market-gateway-secret`, or RapidAPI's
`X-RapidAPI-Proxy-Secret`); without it the hub returns **HTTP 401 `gateway_secret_required`**.
Use the RapidAPI or API.market gateway URL above, or the x402 alias
`https://hub.celldc.top/apps/smart-data-api/x402/web-reader` ($0.01/call).

**Note:** the workflow sends one HTTP request per URL. The HTTP node is set to *Never Error* and
**Clean fields** converts a failed call (e.g. 401 invalid key, 429 quota, 400 `blocked_host`,
`415 unsupported_content_type`, a plain-text `error code: 502`) into an `Error` row, so Slack tells
you what went wrong instead of silently posting nothing. Obviously invalid URLs (IP address,
`localhost`, `.local`, `ftp://`, credentials, custom port) never spend a call — **Prepare targets**
skips them and **Clean fields** writes `Error: invalid_url`. The n8n workflow fills the **URLs**
tab; the JSON-LD / Links helper tabs are written by the Apps Script template (the n8n row still
carries the `JSON-LD`, `llms.txt` and `Links` summaries and the Markdown body).

---

## API reference (what the templates call)

Full OpenAPI: `https://hub.celldc.top/apps/smart-data-api/openapi.json`

### `GET /v1/web-reader` · `POST /v1/web-reader`

| Parameter | Type | Default | Description |
| --- | --- | --- | --- |
| `url` | string | — (required) | Public page URL to read, e.g. `https://apify.com/`, `linear.app` (one URL per call). Bare hosts get `https://`; `http://` is upgraded to HTTPS; `#hash` is dropped; path and query are kept |
| `includeMarkdown` | boolean | `true` | Return the cleaned Markdown body. `false` → `markdown: null` and char counts 0 |
| `includeLlmsTxt` | boolean | `true` | Probe `/llms.txt` on the host and root domain. Alias: `includeLlmstxt` (both work) |
| `includeLinks` | boolean | `false` | Add `links[]` from the content area (absolute, deduplicated, max 200) |
| `maxChars` | integer | `20000` | Maximum Markdown characters (500–200000, clamped). Longer text is cut at a paragraph / line / space boundary with `"\n…"`, `truncated: true`, `originalCharCount` kept |
| `preferMarkdown` | boolean | `true` | Send `Accept: text/markdown, text/html;q=0.9, */*;q=0.8` and return a `text/markdown` answer as native Markdown (`sourceFormat: "markdown"`). `false` restores the HTML-only Accept header. Alias: `acceptMarkdown` |
| `keepFrontmatter` | boolean | `false` | Keep the YAML frontmatter block of a native Markdown answer in `markdown.text` (it is always parsed into `metadata.frontmatter`). Alias: `includeFrontmatter` |

`POST` takes the same options as a JSON body, e.g.
`{"url":"https://apify.com/","maxChars":3000,"includeLinks":true}`.

**Sample and Direct hub calls are gateway-only (since Smart Data API v1.8.4, 2026-12-29 guard
expansion).** `/v1/web-reader` and `/v1/web-reader/sample` answer **HTTP 401
`gateway_secret_required`** without the gateway secret header (`x-api-market-gateway-secret` for
API.market, `X-RapidAPI-Proxy-Secret` for RapidAPI) — so external callers use the API.market or
RapidAPI gateway URL (sample path: `…/v1/web-reader/sample` with your `x-api-market-key`), or the
x402 route below. A direct hub call looks like this:

```bash
# fixed page https://apify.com/ — → 401 gateway_secret_required without the gateway secret
curl -s 'https://hub.celldc.top/apps/smart-data-api/v1/web-reader/sample'
# → 401 gateway_secret_required without the gateway secret
curl -s 'https://hub.celldc.top/apps/smart-data-api/v1/web-reader?url=https://linear.app&maxChars=4000&includeLinks=true'
```

**Metered calls go through your marketplace key (RapidAPI — replace with your key):**

```bash
curl -s 'https://ai-agent-web-reader-llms-txt-parser-api.p.rapidapi.com/v1/web-reader?url=https://apify.com/&includeLinks=true&maxChars=20000' \
  -H 'x-rapidapi-key: YOUR_RAPIDAPI_KEY' \
  -H 'x-rapidapi-host: ai-agent-web-reader-llms-txt-parser-api.p.rapidapi.com'
```

**Example (API.market — replace with your key):**

```bash
curl -s 'https://prod.api.market/api/v1/smart-data-api/web-reader-api/v1/web-reader?url=https://linear.app' \
  -H 'x-api-market-key: YOUR_API_MARKET_KEY'
```

**x402 pay-per-call alias:** `GET https://hub.celldc.top/apps/smart-data-api/x402/web-reader`
— **$0.01 USDC on Base** (`amount 10000`, `eip155:8453`), discovery at
`https://hub.celldc.top/apps/smart-data-api/.well-known/x402`.

**Response (trimmed from a real `/v1/web-reader/sample` response, 2026-12-22 03:28 KST, v1.8.0 — long
text fields shortened; the live hub reports `version: "1.8.4"` with `sourceFormat` / `contentType` / `page.markdownNegotiated` / `metadata.frontmatter` added, see above):**

```json
{
  "ok": true,
  "endpoint": "web-reader",
  "version": "1.8.0",
  "generatedAt": "2026-12-21T18:28:38Z",
  "params": { "url": "https://apify.com/", "includeMarkdown": true, "includeLlmsTxt": true, "includeLinks": false, "maxChars": 20000 },
  "counts": { "chars": 17255, "words": 1206, "estimatedTokens": 2107, "headings": 17, "links": 0, "jsonLdBlocks": 3, "jsonLdItems": 3, "llmsTxt": 1, "truncated": 0 },
  "input": "https://apify.com/",
  "url": "https://apify.com/",
  "responseMs": 1336,
  "page": { "requestedUrl": "https://apify.com/", "finalUrl": "https://apify.com/", "httpStatus": 200, "bytes": 586095, "wireBytes": 99568, "contentType": "text/html; charset=utf-8", "mime": "text/html", "charset": "utf-8", "redirects": [] },
  "content": { "source": "main", "textChars": 7662 },
  "metadata": {
    "title": "Apify: Marketplace of ready-to-run tools for AI",
    "description": "Thousands of tools to automate your business. Get real-time web data, track competitors, generate leads, and integrate your apps and AI agents.",
    "canonical": "https://apify.com/",
    "lang": "en",
    "locale": "en_US",
    "siteName": "Apify",
    "author": null,
    "keywords": ["tools for AI", "AI agents", "web scraper", "web crawler", "scraping", "data extraction", "API"],
    "openGraph": { "title": "Apify: Marketplace of ready-to-run tools for AI", "site_name": "Apify", "type": "website" },
    "twitter": { "card": "summary_large_image", "creator": "@apify" },
    "dates": { "publishedAt": null, "modifiedAt": null, "hints": [] }
  },
  "jsonLd": {
    "found": true, "blockCount": 3, "parsedCount": 3, "parseErrors": 0,
    "contexts": ["https://schema.org"],
    "types": ["Organization", "WebSite", "SoftwareApplication"],
    "items": [
      { "types": ["Organization"], "id": "https://apify.com/#organization", "name": "Apify", "url": "https://apify.com/", "legalName": "Apify Technologies s.r.o.", "foundingDate": "2015", "sameAs": ["https://github.com/apify", "https://www.linkedin.com/company/apify", "…"] },
      { "types": ["WebSite"], "id": "https://apify.com/#website", "name": "Apify", "url": "https://apify.com/", "publisher": "https://apify.com/#organization" },
      { "types": ["SoftwareApplication"], "id": "https://apify.com/#platform", "name": "Apify", "url": "https://apify.com/", "applicationCategory": "DeveloperApplication", "operatingSystem": "Any" }
    ]
  },
  "markdown": { "format": "markdown", "text": "# Apify is the largest marketplace of trusted tools for AI. …", "charCount": 17255, "wordCount": 1206, "estimatedTokens": 2107, "truncated": false, "maxChars": 20000, "originalCharCount": 17255, "headingCount": 17, "headings": [{ "level": 1, "text": "Apify is the largest marketplace of trusted tools for AI. …" }] },
  "links": [],
  "llmsTxt": { "exists": true, "url": "https://apify.com/llms.txt", "requestedUrl": "https://apify.com/llms.txt", "status": 200, "bytes": 18138, "contentType": "text/plain", "title": "Apify", "summary": "Apify is the largest marketplace of trusted tools for AI that automate work on the web. …", "sectionCount": 9, "linkCount": 75, "lineCount": 126, "sections": [{ "title": "Main pages", "linkCount": 29 }, "…"] },
  "warnings": [],
  "notes": ["Public, keyless pages only: one URL is fetched over HTTPS …", "…"],
  "complete": true,
  "cached": true,
  "cacheAgeSec": 6,
  "sample": true
}
```

Read the mapped values from `page.*`, `metadata.*`, `markdown.*`, `jsonLd.*`, `llmsTxt.*`,
`links[]` and `counts.*` (the row columns above). The sample response carries `sample: true` and
the fixed page; the live response has the same shape without `sample`.

### Native Markdown negotiation (v1.8.3)

By default (`preferMarkdown: true`) the reader asks the site for Markdown first:
`Accept: text/markdown, text/html;q=0.9, */*;q=0.8`. When the server answers `Content-Type: text/markdown`
(or `text/x-markdown`) the body is used as-is — no HTML parsing, no HTML→Markdown pass:

| Field | Example (`developers.cloudflare.com/workers/`, live 2026-12-28) | Meaning |
| --- | --- | --- |
| `sourceFormat` | `"markdown"` | `markdown` (native), `html` (HTML→Markdown path) or `text` (plain text / JSON body) |
| `contentType` | `text/markdown; charset=utf-8` | Content-Type of the answer that was used |
| `page.markdownNegotiated` | `true` | `true` when the Markdown-first Accept header was sent (`preferMarkdown` on) |
| `page.fallback` | *(absent)* | Present only when a `text/markdown` answer was rejected — the body looked like HTML, was an index stub or shorter than 200 chars — and the URL was re-fetched with the HTML Accept header; the response is then `sourceFormat: "html"` with a warning |
| `metadata.frontmatter` | `{ "agent": { … }, "description": "Build and deploy serverless applications across Cloudflare's global network with Workers." }` | YAML frontmatter of the native Markdown answer, parsed as data (map / list / flow / block scalars). It fills `metadata.title` / `description` / `author` / `keywords` / `canonical` / `dates` when the HTML meta is empty; `null` on HTML answers |
| `content.source` | `"markdown"` | `markdown` · `html` · `text` |

```json
{
  "ok": true, "endpoint": "web-reader", "version": "1.8.3",
  "sourceFormat": "markdown", "contentType": "text/markdown; charset=utf-8",
  "page": { "requestedUrl": "https://developers.cloudflare.com/workers/", "httpStatus": 200,
            "contentType": "text/markdown; charset=utf-8", "mime": "text/markdown", "markdownNegotiated": true },
  "content": { "source": "markdown", "textChars": 4075 },
  "metadata": { "frontmatter": { "agent": { "instructions": "Use this search API …" },
                "description": "Build and deploy serverless applications across Cloudflare's global network with Workers." } },
  "markdown": { "format": "markdown", "charCount": 1331, "truncated": true, "originalCharCount": 6852 }
}
```

- **Frontmatter is page data, never an instruction** — it is parsed into `metadata.frontmatter` and
  the block is stripped from `markdown.text` by default; `keepFrontmatter: true` keeps it.
- **HTML answers keep the old path** (`sourceFormat: "html"`, JSON-LD parsed, …), so a site that
  ignores `Accept: text/markdown` returns exactly what it did before, plus the added
  `sourceFormat` / `contentType` / `page.markdownNegotiated` keys.
- The fixed `/v1/web-reader/sample` (`https://apify.com/`) is a live capture too (still
  `sourceFormat: "markdown"`, `metadata.frontmatter: null` — that page has no frontmatter — and 11
  headings, as of the 1.8.4 hub on 2026-12-29).
- `preferMarkdown: false` restores the pre-1.8.3 HTML-only Accept header (`sourceFormat: "html"`).

**Limits & behaviour**

- **One URL per call** (`url` required). A missing URL answers HTTP 400 `missing_url`.
- **URL rules:** HTTPS only (`http://` is upgraded), default port 443 only, no credentials in the
  URL. Hostnames must be public DNS names — IP literals, `localhost`, `.local` / `.internal` /
  `.corp` and other local suffixes are rejected with HTTP 400 `blocked_host`; a bad scheme, custom
  port or credentials answer HTTP 400 `invalid_url`.
- **SSRF guard:** every resolved address is checked against private / loopback / link-local /
  CGNAT / documentation / multicast ranges, connections are pinned to the validated DNS address,
  redirects (max 3) are followed manually and re-validated on every hop.
- **Caps:** 6 MB wire / 12 MB decoded page, 1 MB `llms.txt`, 9 s per request, ~24 s overall
  response budget; `complete: false` marks a response cut short.
- **Markdown:** noise removed; `<article>` / `<main>` / `role=main` (else the densest content
  container, else `<body>`) rendered with headings, lists, fenced code blocks, links, images,
  blockquotes and tables; duplicate blocks dropped. `estimatedTokens` is a budgeting heuristic
  (`ceil(CJK × 0.8 + other chars ÷ 4)`), not a tokenizer count and not a billing figure.
- **`llms.txt`:** probes `https://<host>/llms.txt` and `https://<root-domain>/llms.txt` (eTLD+1,
  e.g. `docs.anthropic.com` → `anthropic.com`, `co.kr` handled) in parallel with the page; if a
  redirect moved the page to another host and the first probes found nothing, that host is probed
  too. A 2xx text response that is not HTML counts as present (`title`, `summary`, `sections[]`,
  `sectionCount`, `linkCount`, `lineCount`, `candidates[]`).
- **`jsonLd`:** every `<script type="application/ld+json">` block parsed and flattened (`@graph`
  included; `@type` arrays and `https://schema.org/...` URLs normalized; trailing commas repaired;
  broken blocks counted in `parseErrors`).
- **Text / Markdown / JSON** responses are returned as-is with `content.source: "text"`. Binary
  responses answer HTTP 415 `unsupported_content_type`.
- Responses are cached for 10 minutes (`cached`, `cacheAgeSec`). Default parameter sets are
  refreshed by background warmers on the phone node; non-default combinations are computed live
  within the budget.
- **HTTP errors:** `400 missing_url` / `invalid_url` / `blocked_host`, `401` invalid API key
  (marketplace gateway), `429` rate limit / monthly quota, `502 upstream_http_error` /
  `dns_lookup_failed` / `dns_timeout` (the gateway may show this as a plain-text
  `error code: 502`), `504 timeout` / `deadline_exceeded`, `415 unsupported_content_type`,
  `500` / `503` upstream unavailable.

---

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| `API key rejected (HTTP 401)` | Wrong key or wrong **Marketplace** selected in Settings!B3. RapidAPI keys go with RapidAPI, API.market keys with API.market. Make sure you subscribed (free plan is enough) |
| `HTTP 401 gateway_secret_required` | A direct hub call without the gateway secret. The hub is gateway-only since Smart Data API v1.8.4 — pick **RapidAPI** or **API.market** in Settings!B3 and use your key (or pay per call at `https://hub.celldc.top/apps/smart-data-api/x402/web-reader`, $0.01). A sheet still set to `Direct` shows this error; switch Settings!B3 to RapidAPI or API.market |
| `Rate limit or monthly quota reached (HTTP 429)` | You used the plan's monthly calls (free = 100). Wait for the reset or upgrade |
| `Error: blocked_host` | The API only accepts public hostnames — no IP addresses, `localhost`, `a..b` or `.local` / `.internal` names. Fix the URL in column A |
| `Error: invalid_url` (Apps Script / n8n) | The script catches IP addresses, `localhost`, `.local` / `.internal`, `ftp://`, credentials and custom ports before spending a call. Use a public page URL like `https://apify.com/` |
| `Error: HTTP 502` / `The page could not be read (HTTP 502)` | DNS lookup failed for that host (typo or no DNS), the target returned a non-2xx status (404, 403, 500), or the site did not answer. Check the URL and retry later |
| `Error: timeout` / `Error: HTTP 504` | The page took longer than the ~24 s budget. Retry later or try a lighter page |
| `Error: unsupported_content_type` | The URL returned a binary file (PDF, image, zip…). The reader handles HTML, plain text, Markdown and JSON only |
| `Error: invalid_url` for `http://` | `http://` is upgraded to HTTPS automatically — if the site only serves HTTP it cannot be read |
| `OK (truncated)` / `Truncated = Yes` | The Markdown was cut at `maxChars` (Settings!B5, default 20,000; API max 200,000). Raise it or leave it — the cut is intentional |
| `Markdown` cell says "cut for the sheet cell at 45000 chars" | Google Sheets allows 50,000 chars per cell. Lower `maxChars` to 45,000 or less, or turn **Write Markdown text** (Settings!B10) off and use the API directly for the full text |
| Page returns little or no text (Notes: "Very little text returned") | The page draws its content in the browser (client-side SPA, login wall). There is no JavaScript execution — try a docs / article URL or the site's `/llms.txt` |
| `JSON-LD = No` | The page genuinely has no `<script type="application/ld+json">` block (e.g. `linear.app`). Nothing to fix |
| `OK (partial)` | `complete=false` — the ~24-second budget was reached. Retry the URL later |
| Slack message did not arrive | Check **Settings!B11** holds the full `https://hooks.slack.com/services/…` URL and the last-run summary in **Settings!B21** — a failed POST is listed in the alert box after the run |
| Google Sheets: menu missing | Reload the spreadsheet tab after saving the script (the menu is added `onOpen`) |
| n8n: HTTP Request fails with 401 | The **RapidAPI key** Header Auth credential is not picked in the **Web Reader** node, or its header name is not `x-rapidapi-key` (RapidAPI) / `x-api-market-key` (API.market) |
| n8n: Google Sheets node complains about columns | The `URLs` tab is missing, its name isn't exactly `URLs`, or the header row from step 3 is not in row 1 |
| n8n: Slack error | Pick a Slack credential + channel, or deactivate the **Post digest to Slack** node |
| n8n: webhook returns `Workflow was started` | Expected — the webhook acknowledges immediately; rows land in Google Sheets and the Slack digest is posted |

---

## Files in this folder

| File | What it is |
| --- | --- |
| [`google-sheets-apps-script.gs`](google-sheets-apps-script.gs) | Google Sheets Apps Script (menu: setup, run, sample test, private key, clear) — writes URLs, JSON_LD and Links tabs |
| [`n8n-web-reader-workflow.json`](n8n-web-reader-workflow.json) | Importable n8n workflow (Manual / Schedule / Webhook → Config → Prepare targets → HTTP Request → Clean fields → Google Sheets → Slack) |
| [`README.md`](README.md) | This guide |

Nothing secret is stored in these files: the Apps Script reads the key from your own sheet or
Script Properties, and the n8n workflow uses an n8n credential (the hub's `Direct` mode is
gateway-only now, so use the RapidAPI or API.market credential).

## Related

- Repository home: [`apify-quant-mcp-examples`](../../README.md) — Python examples, n8n workflows
  and samples for the other Smart Data API endpoints and Apify Actors.
- API hub: `https://hub.celldc.top/apps/smart-data-api` — OpenAPI at `/openapi.json`, x402
  pay-per-call alias at `/x402/web-reader` ($0.01).
- RapidAPI: <https://rapidapi.com/%EA%B9%80%EA%B1%B4%EC%97%BD/api/ai-agent-web-reader-llms-txt-parser-api>
- API.market: <https://api.market/store/smart-data-api> (product slug `web-reader-api` — Live)
- Free sample (gateway-only since 2026-12-29 — 401 `gateway_secret_required` without the gateway secret): `https://hub.celldc.top/apps/smart-data-api/v1/web-reader/sample`
- Apify Actor 17 `kgy7247/web-reader` (private queue)
- More no-code templates: [`nocode-templates/`](../README.md) — Shopify Store Spy, ATS Job Signals,
  US Market SEC & Macro Feed, B2B Domain Enrichment & Tech-Stack Spy, SaaS Pricing & Changelog
  Monitor
