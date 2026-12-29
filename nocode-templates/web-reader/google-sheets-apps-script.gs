/**
 * AI Agent Web Reader & llms.txt Parser → Google Sheets (no-code template)
 * ==========================================================================
 * Paste this whole file into a Google Sheet's Apps Script editor
 * (Extensions → Apps Script), save, reload the sheet, then use the
 * "📖 Web Reader" menu that appears next to Help.
 *
 * What it does
 *   1. Read public page URLs from the "URLs" sheet, column A
 *      (e.g. https://apify.com/, linear.app, linear.app/pricing).
 *   2. Call the AI Agent Web Reader & llms.txt Parser API once per URL
 *      (GET /v1/web-reader — one URL per call).
 *   3. Fill the URLs sheet with, per URL: final URL, HTTP status, title,
 *      description, site name, language, Markdown chars / words / ~tokens /
 *      headings, truncation, JSON-LD summary, llms.txt probe, content link
 *      count, published / modified dates, the cleaned Markdown body and notes.
 *   4. List every schema.org JSON-LD item on the "JSON_LD" sheet (one row per
 *      item) and every content link on the "Links" sheet (one row per link,
 *      when content links are included).
 *
 * API access (pick one in Settings!B3)
 *   • RapidAPI  — https://rapidapi.com/김건엽/api/ai-agent-web-reader-llms-txt-parser-api
 *                 (free BASIC plan: 100 requests/month; header x-rapidapi-key)
 *   • API.market — https://api.market/store/smart-data-api
 *                 (header x-api-market-key; product slug web-reader-api — Live on API.market)
 *
 * Gateway-only since Smart Data API v1.8.4 (2026-12-29 guard expansion)
 *   The hub's /v1/web-reader and /v1/web-reader/sample routes on
 *   https://hub.celldc.top/apps/smart-data-api only accept requests that come
 *   through the API.market or RapidAPI gateway. A direct hub call without the
 *   gateway secret answers HTTP 401 gateway_secret_required, so this template
 *   no longer calls the hub directly: pick RapidAPI or API.market in
 *   Settings!B3 and enter your key. A sheet still set to Direct shows a clear
 *   error instead of making the call. No subscription? Pay per call at
 *   https://hub.celldc.top/apps/smart-data-api/x402/web-reader
 *   ($0.01 USDC on Base; needs an x402-capable client — not wired in here).
 *
 * Sample test
 *   Menu → 🧪 Sample test (fixed https://apify.com/) calls your marketplace
 *   gateway's /v1/web-reader/sample path with your key (fixed page
 *   https://apify.com/) and fills the sheets so you can see the output. It is
 *   a normal gateway request, so it may count against your plan's quota.
 *
 * Security
 *   Nothing secret is stored in this file. The key lives only in your
 *   own copy of the sheet (Settings!B2) or, better, in this script's
 *   Properties via menu → 🔑 Save API key privately…
 */

/* ----------------------------- configuration ----------------------------- */

var SETTINGS_SHEET = 'Settings';
var URLS_SHEET = 'URLs';
var JSONLD_SHEET = 'JSON_LD';
var LINKS_SHEET = 'Links';

var WEB_READER_PATH = '/v1/web-reader';
var SAMPLE_PATH = '/v1/web-reader/sample'; // gateway-only since the 2026-12-29 guard — called via the selected marketplace
var KEY_PROPERTY = 'WEB_READER_API_KEY';
var MAX_SHEET_MARKDOWN = 45000; // Google Sheets allows 50,000 chars per cell — keep some headroom.

var PROVIDERS = {
  rapidapi: {
    label: 'RapidAPI',
    baseUrl: 'https://ai-agent-web-reader-llms-txt-parser-api.p.rapidapi.com',
    keyHeader: 'x-rapidapi-key',
    hostHeader: 'x-rapidapi-host',
    host: 'ai-agent-web-reader-llms-txt-parser-api.p.rapidapi.com',
    needsKey: true,
    signup: 'https://rapidapi.com/김건엽/api/ai-agent-web-reader-llms-txt-parser-api'
  },
  apimarket: {
    label: 'API.market',
    baseUrl: 'https://prod.api.market/api/v1/smart-data-api/web-reader-api',
    keyHeader: 'x-api-market-key',
    hostHeader: null,
    host: null,
    needsKey: true,
    signup: 'https://api.market/store/smart-data-api'
  },
  // Kept only so a sheet that still says "Direct" gets a clear, local error.
  // The hub is gateway-only since Smart Data API v1.8.4: a direct call to
  // /v1/web-reader or /v1/web-reader/sample without the gateway secret
  // answers HTTP 401 gateway_secret_required. This template never calls the
  // hub directly — baseUrl is deliberately null.
  direct: {
    label: 'Direct hub (closed — gateway-only since v1.8.4)',
    baseUrl: null,
    keyHeader: null,
    hostHeader: null,
    host: null,
    needsKey: false,
    closed: true,
    signup: 'https://api.market/store/smart-data-api'
  }
};

var URL_HEADERS = [
  'URL',            // A  0  ← what you typed (one public page URL per row)
  'Status',         // B  1
  'Final URL',      // C  2
  'HTTP',           // D  3
  'Title',          // E  4
  'Description',    // F  5
  'Site name',      // G  6
  'Lang',           // H  7
  'Chars',          // I  8
  'Words',          // J  9
  '~Tokens',        // K  10
  'Headings',       // L  11
  'Truncated',      // M  12
  'JSON-LD',        // N  13
  'llms.txt',       // O  14
  'Links',          // P  15
  'Published',      // Q  16
  'Modified',       // R  17
  'Markdown',       // S  18
  'Notes',          // T  19
  'Last checked'    // U  20
];
var URL_FIRST_COL = 1;                       // column A
var URL_RESULT_FIRST_COL = 2;                // column B
var URL_COL_COUNT = URL_HEADERS.length;      // 21 → A..U
var COL_MARKDOWN = 19;                       // 1-based → S
var COL_NOTES = 20;                          // 1-based → T
var COL_LAST_CHECKED = 21;                   // 1-based → U

var JSONLD_HEADERS = [
  'Page URL',
  'Types',
  'Name',
  'Headline',
  'Description',
  'URL',
  'Date published',
  'Date modified',
  'Author',
  'Publisher',
  'Keywords',
  'Same as',
  'Image',
  'Application category',
  'Operating system',
  'Legal name',
  'Founding date'
];

var LINK_HEADERS = [
  'Page URL',
  'Link text',
  'Href',
  'Host',
  'Path',
  'External'
];

var LAST_RUN_ROW = 21; // Settings!B21

/* --------------------------------- menu --------------------------------- */

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('📖 Web Reader')
    .addItem('1. Set up sheets (first time)', 'setupWebReader')
    .addItem('▶ Run Web Reader', 'runWebReader')
    .addItem('🧪 Sample test (fixed https://apify.com/)', 'runWebReaderSample')
    .addItem('🔑 Save API key privately…', 'saveApiKeyPrivately')
    .addItem('Clear results', 'clearWebReaderResults')
    .addToUi();
}

/* ------------------------------- setup -------------------------------- */

/**
 * Creates the Settings / URLs / JSON_LD / Links sheets with headers, defaults,
 * a Marketplace dropdown and the URL column formatted as plain text.
 * Safe to run again: it never overwrites existing settings or data.
 */
function setupWebReader() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  ensureSheets_(ss);
  ss.toast('Sheets ready: Settings, URLs, JSON_LD, Links.', '📖 Web Reader', 5);
}

function ensureSheets_(ss) {
  var settings = ss.getSheetByName(SETTINGS_SHEET);
  if (!settings) {
    settings = ss.insertSheet(SETTINGS_SHEET, 0);
    initSettingsSheet_(settings);
  } else if (String(settings.getRange(1, 1).getValue()).trim() === '') {
    initSettingsSheet_(settings);
  }

  var urls = ss.getSheetByName(URLS_SHEET);
  if (!urls) {
    urls = ss.insertSheet(URLS_SHEET);
    initUrlsSheet_(urls);
  } else if (String(urls.getRange(1, 1).getValue()).trim() === '') {
    initUrlsSheet_(urls);
  }

  var jsonld = ss.getSheetByName(JSONLD_SHEET);
  if (!jsonld) {
    jsonld = ss.insertSheet(JSONLD_SHEET);
    initJsonLdSheet_(jsonld);
  } else if (String(jsonld.getRange(1, 1).getValue()).trim() === '') {
    initJsonLdSheet_(jsonld);
  }

  var links = ss.getSheetByName(LINKS_SHEET);
  if (!links) {
    links = ss.insertSheet(LINKS_SHEET);
    initLinksSheet_(links);
  } else if (String(links.getRange(1, 1).getValue()).trim() === '') {
    initLinksSheet_(links);
  }

  return { settings: settings, urls: urls, jsonld: jsonld, links: links };
}

function styleHeader_(sheet, headers) {
  var range = sheet.getRange(1, 1, 1, headers.length);
  range.setValues([headers]);
  range.setFontWeight('bold');
  range.setFontColor('#ffffff');
  range.setBackground('#0369a1');
  range.setWrap(true);
  sheet.setFrozenRows(1);
  sheet.setRowHeight(1, 36);
}

function initSettingsSheet_(sheet) {
  var rows = [
    ['AI Agent Web Reader & llms.txt Parser — Settings', '', ''],
    ['API key', '', 'Paste your RapidAPI (x-rapidapi-key) or API.market (x-api-market-key) key for the Marketplace you pick below. Required — the hub is gateway-only since Smart Data API v1.8.4 (direct calls answer HTTP 401 gateway_secret_required).'],
    ['Marketplace', 'RapidAPI', 'RapidAPI or API.market gateway (choose from the dropdown). Direct hub calls are closed — gateway-only since v1.8.4, HTTP 401 gateway_secret_required. Pay-per-call without a subscription: https://hub.celldc.top/apps/smart-data-api/x402/web-reader ($0.01 USDC on Base).'],
    ['Include Markdown (TRUE/FALSE)', true, 'Return the cleaned Markdown body (includeMarkdown). FALSE skips the Markdown text (char counts 0).'],
    ['Max characters (500–200000)', 20000, 'maxChars per page (500–200000, default 20000). Longer text is cut at a paragraph / line / space boundary and marked Truncated = Yes.'],
    ['Include llms.txt probe (TRUE/FALSE)', true, 'Probe https://<host>/llms.txt and https://<root-domain>/llms.txt (includeLlmstxt — API alias includeLlmsTxt).'],
    ['Include content links (TRUE/FALSE)', true, 'Add links[] from the content area (includeLinks, max 200). The API default is false; TRUE also fills the Links sheet.'],
    ['Write JSON-LD items to JSON_LD sheet (TRUE/FALSE)', true, 'includeJsonLd — the API always parses schema.org JSON-LD; TRUE writes one row per JSON-LD item to the JSON_LD sheet.'],
    ['Write content links to Links sheet (TRUE/FALSE)', true, 'When content links are included, write one row per link to the Links sheet.'],
    ['Write Markdown text to URLs sheet (TRUE/FALSE)', true, 'Write the cleaned Markdown body into the Markdown column (cell cap 45,000 chars). FALSE keeps the sheet compact (counts and metadata only).'],
    ['Slack incoming webhook URL (optional)', '', 'Optional. After each run a short summary (pages OK / errors) is POSTed to this Slack Incoming Webhook URL. Leave empty for no Slack message.'],
    ['', '', ''],
    ['HOW TO USE', '', ''],
    ['1', 'Paste your API key in cell B2 (yellow cell) — or use the menu: 🔑 Save API key privately… — and pick RapidAPI or API.market in B3.', ''],
    ['2', 'Type public page URLs in the URLs sheet, column A (e.g. https://apify.com/, linear.app, linear.app/pricing).', ''],
    ['3', 'Menu: 📖 Web Reader → ▶ Run Web Reader. Want to preview first? 🧪 Sample test (fixed https://apify.com/) uses the same key.', ''],
    ['Note', 'One API call reads one URL. Free plan = 100 calls/month → 100 page reads/month (responses are cached for 10 minutes on the server).', ''],
    ['Note', 'Pages that draw their content only in the browser (client-side SPAs, logged-in views) may return little text — there is no JavaScript execution. Try a docs / article URL or the site /llms.txt.', ''],
    ['Note', 'Public, keyless pages only: one URL over HTTPS (http is upgraded), redirects re-validated (max 3), no login, cookies, headless browser or API key.', ''],
    ['Note', 'estimatedTokens is a plain-text budgeting heuristic (~0.8 token per Hangul/CJK char, ~4 chars per token otherwise) — not a tokenizer count or a billing figure.', ''],
    ['Last run', '', '']
  ];
  sheet.getRange(1, 1, rows.length, 3).setValues(rows);
  sheet.getRange('A1').setFontWeight('bold').setFontSize(14);
  sheet.getRange('A2:A11').setFontWeight('bold');
  sheet.getRange('A13').setFontWeight('bold');
  sheet.getRange('A21').setFontWeight('bold');

  // Input cell for the API key (yellow) and dropdowns for the fixed-choice settings.
  sheet.getRange('B2').setBackground('#fff2cc').setNote('Your own API key. Never paste a key into a sheet you share with others — use the menu "Save API key privately…" instead.');
  sheet.getRange('B3').setDataValidation(
    SpreadsheetApp.newDataValidation().requireValueInList(['RapidAPI', 'API.market'], true).build()
  );
  sheet.getRange('B3').setNote('Pick RapidAPI or API.market. The hub is gateway-only since Smart Data API v1.8.4 — a direct hub call answers HTTP 401 gateway_secret_required.');
  sheet.getRange('B5').setDataValidation(
    SpreadsheetApp.newDataValidation().requireNumberBetween(500, 200000).build()
  );
  sheet.getRange('B11').setBackground('#e0f2fe').setNote('Optional Slack Incoming Webhook URL (https://hooks.slack.com/services/…). It is used only for a run summary — treat it like a password if you share the sheet.');
  sheet.getRange('A14:C21').setWrap(true);
  sheet.setColumnWidth(1, 330);
  sheet.setColumnWidth(2, 150);
  sheet.setColumnWidth(3, 620);
  sheet.setRowHeights(1, rows.length, 22);
  sheet.setRowHeight(1, 30);
  sheet.setRowHeights(14, 8, 46);
}

function initUrlsSheet_(sheet) {
  styleHeader_(sheet, URL_HEADERS);
  var maxData = Math.max(1, sheet.getMaxRows() - 1);
  // URL column and text results are plain text so Sheets does not interpret scraped text as formulas.
  sheet.getRange(2, 1, maxData, URL_COL_COUNT).setNumberFormat('@');
  sheet.getRange(2, 1, maxData, 1).setBackground('#e0f2fe');
  sheet.getRange(2, 1).setNote('Type one public page URL per row, e.g. https://apify.com/, linear.app or linear.app/pricing (one URL per API call).');
  sheet.getRange(2, 4, maxData, 1).setNumberFormat('0');       // D HTTP
  sheet.getRange(2, 9, maxData, 4).setNumberFormat('#,##0');    // I-L Chars, Words, ~Tokens, Headings
  sheet.getRange(2, 16, maxData, 1).setNumberFormat('#,##0');   // P Links
  var widths = [230, 140, 230, 60, 280, 340, 110, 60, 80, 80, 90, 80, 90, 230, 240, 70, 110, 110, 520, 340, 130];
  for (var i = 0; i < widths.length; i++) sheet.setColumnWidth(i + 1, widths[i]);
  sheet.getRange(2, 6, maxData, 1).setWrap(true);   // F Description
  sheet.getRange(2, 14, maxData, 1).setWrap(true);  // N JSON-LD
  sheet.getRange(2, 15, maxData, 1).setWrap(true);  // O llms.txt
  sheet.getRange(2, 19, maxData, 1).setWrap(true);  // S Markdown
  sheet.getRange(2, 20, maxData, 1).setWrap(true);  // T Notes
  sheet.getRange(1, 1, 1, URL_COL_COUNT).setWrap(true);
}

function initJsonLdSheet_(sheet) {
  styleHeader_(sheet, JSONLD_HEADERS);
  var maxData = Math.max(1, sheet.getMaxRows() - 1);
  sheet.getRange(2, 1, maxData, JSONLD_HEADERS.length).setNumberFormat('@');
  var widths = [230, 220, 160, 260, 380, 230, 110, 110, 140, 140, 220, 300, 200, 140, 130, 160, 100];
  for (var i = 0; i < widths.length; i++) sheet.setColumnWidth(i + 1, widths[i]);
  sheet.getRange(2, 5, maxData, 1).setWrap(true);   // Description
  sheet.getRange(2, 12, maxData, 1).setWrap(true);  // Same as
  sheet.getRange(1, 1, 1, JSONLD_HEADERS.length).setWrap(true);
}

function initLinksSheet_(sheet) {
  styleHeader_(sheet, LINK_HEADERS);
  var maxData = Math.max(1, sheet.getMaxRows() - 1);
  sheet.getRange(2, 1, maxData, LINK_HEADERS.length).setNumberFormat('@');
  var widths = [230, 340, 340, 150, 220, 80];
  for (var i = 0; i < widths.length; i++) sheet.setColumnWidth(i + 1, widths[i]);
  sheet.getRange(2, 2, maxData, 1).setWrap(true); // Link text
  sheet.getRange(1, 1, 1, LINK_HEADERS.length).setWrap(true);
}

/* ------------------------------ read settings ------------------------------ */

function toBool_(value, fallback) {
  if (typeof value === 'boolean') return value;
  if (value === null || value === undefined || value === '') return fallback;
  var s = String(value).trim().toLowerCase();
  if (s === 'true' || s === 'yes' || s === 'y' || s === '1' || s === 'on') return true;
  if (s === 'false' || s === 'no' || s === 'n' || s === '0' || s === 'off') return false;
  return fallback;
}

function clampInt_(value, min, max, fallback) {
  var n = parseInt(String(value).replace(/[^0-9-]/g, ''), 10);
  if (isNaN(n)) n = fallback;
  return Math.max(min, Math.min(max, n));
}

function readSettings_(settingsSheet) {
  var v = settingsSheet.getRange(2, 1, 10, 2).getValues(); // rows 2..11, cols A..B
  // v[0] API key, v[1] Marketplace, v[2] includeMarkdown, v[3] maxChars,
  // v[4] includeLlmstxt, v[5] includeLinks, v[6] includeJsonLd, v[7] writeLinks,
  // v[8] writeMarkdown, v[9] Slack webhook URL
  var privateKey = '';
  try {
    privateKey = PropertiesService.getScriptProperties().getProperty(KEY_PROPERTY) || '';
  } catch (e) {
    privateKey = '';
  }
  var cellKey = String(v[0][1] || '').trim();
  var apiKey = privateKey.trim() || cellKey;

  var providerRaw = String(v[1][1] || 'RapidAPI').trim().toLowerCase();
  var providerKey = 'rapidapi';
  if (providerRaw.indexOf('market') !== -1) providerKey = 'apimarket';
  else if (providerRaw.indexOf('direct') !== -1 || providerRaw.indexOf('hub') !== -1) providerKey = 'direct';

  return {
    apiKey: apiKey,
    providerKey: providerKey,
    includeMarkdown: toBool_(v[2][1], true),
    maxChars: clampInt_(v[3][1], 500, 200000, 20000),
    includeLlmstxt: toBool_(v[4][1], true),
    includeLinks: toBool_(v[5][1], true),
    includeJsonLd: toBool_(v[6][1], true),
    writeLinks: toBool_(v[7][1], true),
    writeMarkdown: toBool_(v[8][1], true),
    slackWebhook: String(v[9][1] || '').trim()
  };
}

function writeLastRun_(summary) {
  try {
    var settings = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SETTINGS_SHEET);
    if (!settings) return;
    settings.getRange(LAST_RUN_ROW, 1, 1, 2).setValues([['Last run', summary]]);
    settings.getRange(LAST_RUN_ROW, 2).setWrap(true);
  } catch (e) {
    // summary is a convenience only
  }
}

/* ------------------------------ entry points ------------------------------ */

/**
 * Menu: ▶ Run Web Reader
 * Reads public page URLs from URLs!A2:A, calls GET /v1/web-reader once per URL
 * and writes the results back into the sheet.
 */
function runWebReader() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheets = ensureSheets_(ss);
  try {
    var settings = readSettings_(sheets.settings);
    var provider = PROVIDERS[settings.providerKey] || PROVIDERS.rapidapi;
    if (provider.closed) {
      throw new Error(directClosedMessage_());
    }
    if (provider.needsKey && !settings.apiKey) {
      throw new Error(
        'No API key yet. Paste your RapidAPI (x-rapidapi-key) or API.market (x-api-market-key) key into Settings!B2 ' +
        'for the Marketplace picked in Settings!B3, or use menu → 🔑 Save API key privately… ' +
        'The hub is gateway-only (no keyless Direct mode since Smart Data API v1.8.4). ' +
        'Free plans: RapidAPI BASIC (100 requests/month) or API.market Free Trial.'
      );
    }

    var input = readUrlRows_(sheets.urls);
    if (!input.rows.length) {
      throw new Error('Add at least one public page URL in the URLs sheet, column A (e.g. https://apify.com/).');
    }

    // Unique normalized targets (case insensitive host), keeping every input row that shares a target.
    var targets = [];
    var indexByKey = {};
    input.rows.forEach(function (row) {
      var norm = normalizeTarget_(row.url);
      if (!norm) return; // empty rows are handled when writing
      var key = norm.toLowerCase();
      if (indexByKey[key] !== undefined) {
        targets[indexByKey[key]].rowNumbers.push(row.rowNumber);
        return;
      }
      indexByKey[key] = targets.length;
      targets.push({
        key: key,
        url: norm,
        valid: looksLikeTarget_(norm),
        rowNumbers: [row.rowNumber]
      });
    });

    var validTargets = targets.filter(function (t) { return t.valid; });
    var recs = {};
    var apiCalls = 0;
    var notes = [];
    var now = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm');

    for (var ti = 0; ti < validTargets.length; ti++) {
      var t = validTargets[ti];
      ss.toast(
        'Reading ' + (ti + 1) + ' of ' + validTargets.length + ': ' + t.url + '… (call ' + (apiCalls + 1) + ')',
        '📖 Web Reader', 15
      );
      apiCalls++;
      var resp = callWebReader_(t.url, settings);

      if (resp.code === 401 || resp.code === 403 || resp.code === 429) {
        throw new Error(apiErrorMessage_(resp, settings) + ' (' + provider.label + ')');
      }
      if (resp.code !== 200 || !resp.body || resp.body.ok !== true) {
        var msg = apiErrorMessage_(resp, settings);
        var errCode = (resp.body && resp.body.error && resp.body.error.code) || ('HTTP ' + resp.code);
        recs[t.key] = { error: msg, errorStatus: 'Error: ' + errCode };
        notes.push('Call for ' + t.url + ' failed: ' + msg);
        if (ti < validTargets.length - 1) Utilities.sleep(600);
        continue;
      }

      recs[t.key] = { body: resp.body };
      if (ti < validTargets.length - 1) Utilities.sleep(600);
    }

    // Write the URLs sheet (one row per input row, in the original row order).
    var toWrite = [];
    var okCount = 0;
    var errCount = 0;
    input.rows.forEach(function (row) {
      var norm = normalizeTarget_(row.url);
      var key = norm ? norm.toLowerCase() : '';
      var out;
      if (!key) {
        out = blankUrlRow_(row.url, 'Error', 'Empty URL.', now);
      } else if (indexByKey[key] !== undefined && !targets[indexByKey[key]].valid) {
        out = blankUrlRow_(row.url, 'Error: invalid_url',
          'Invalid URL — enter a public page URL like https://apify.com/ or linear.app/pricing (no IP address, credentials, custom port, localhost or .local / .internal name).',
          now);
      } else {
        var rec = recs[key];
        if (!rec) out = blankUrlRow_(row.url, 'Error', 'No result returned.', now);
        else if (rec.error) out = blankUrlRow_(row.url, rec.errorStatus || 'Error', rec.error, now);
        else out = urlRow_(row.url, rec.body, settings, now);
      }
      if (String(out[1]).indexOf('OK') === 0) okCount++; else errCount++;
      toWrite.push({ rowNumber: row.rowNumber, values: out });
    });

    toWrite.forEach(function (r) {
      sheets.urls.getRange(r.rowNumber, URL_FIRST_COL, 1, URL_COL_COUNT).setValues([r.values]);
    });

    // JSON_LD + Links helper tabs (replaced on each run).
    var jsonLdRows = [];
    var linkRows = [];
    targets.forEach(function (t) {
      if (!t.valid) return;
      var rec = recs[t.key];
      if (!rec || !rec.body) return;
      var body = rec.body;
      var pageUrl = (body.page && body.page.finalUrl) || body.url || t.url;
      if (settings.includeJsonLd && body.jsonLd && body.jsonLd.found === true && Array.isArray(body.jsonLd.items)) {
        body.jsonLd.items.forEach(function (item) { jsonLdRows.push(jsonLdRow_(pageUrl, item)); });
      }
      if (settings.includeLinks && settings.writeLinks && Array.isArray(body.links)) {
        body.links.forEach(function (link) { linkRows.push(linkRow_(pageUrl, link)); });
      }
    });
    var jsonLdCount = writeRowsReplacing_(sheets.jsonld, JSONLD_HEADERS, jsonLdRows);
    var linkCount = writeRowsReplacing_(sheets.links, LINK_HEADERS, linkRows);

    // Optional Slack summary.
    if (settings.slackWebhook) {
      var values = toWrite.map(function (r) { return r.values; });
      var slackCode = postSlack_(settings.slackWebhook, slackSummary_(values, okCount, errCount, now));
      if (slackCode < 200 || slackCode >= 300) {
        notes.push('Slack message failed (HTTP ' + slackCode + ') — check the Incoming Webhook URL in Settings!B11.');
      }
    }

    var summary = now + ' — ' + input.rows.length + ' URL(s): ' + okCount + ' OK, ' + errCount +
      ' error(s); ' + apiCalls + ' API call(s); ' + jsonLdCount + ' JSON-LD item(s); ' +
      linkCount + ' link row(s).';
    writeLastRun_(summary);
    ss.toast(summary, '✅ Web Reader finished', 15);
    if (notes.length) {
      SpreadsheetApp.getUi().alert('Some API calls had problems:\n\n' + notes.join('\n'));
    }
  } catch (err) {
    var message = err && err.message ? err.message : String(err);
    try { SpreadsheetApp.getUi().alert('Web Reader: ' + message); } catch (e) {}
    writeLastRun_('Failed: ' + message);
  }
}

/**
 * Menu: 🧪 Sample test (fixed https://apify.com/)
 * Calls your marketplace gateway's /v1/web-reader/sample path with the key
 * from Settings (fixed page https://apify.com/), writes one row in URLs and
 * its 3 JSON-LD items in JSON_LD. The hub is gateway-only since the
 * 2026-12-29 guard expansion (Smart Data API v1.8.4), so the sample goes
 * through RapidAPI or API.market exactly like a normal call (a direct hub call
 * without the gateway secret would answer HTTP 401 gateway_secret_required —
 * this function never calls the hub directly).
 */
function runWebReaderSample() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheets = ensureSheets_(ss);
  try {
    var settings = readSettings_(sheets.settings);
    var provider = PROVIDERS[settings.providerKey] || PROVIDERS.rapidapi;
    if (provider.closed) {
      throw new Error(directClosedMessage_());
    }
    if (!settings.apiKey) {
      throw new Error(sampleNeedsKeyMessage_());
    }
    ss.toast('Loading the sample (fixed https://apify.com/)…', '📖 Web Reader', 10);
    var resp = callApi_(provider, settings, SAMPLE_PATH);
    if (resp.code !== 200 || !resp.body || resp.body.ok !== true) {
      throw new Error('Sample call failed: ' + apiErrorMessage_(resp, settings));
    }
    var body = resp.body;
    var url = body.input || body.url || 'https://apify.com/';
    var now = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm');

    // Use the row that already has this URL, otherwise the first empty row.
    var input = readUrlRows_(sheets.urls);
    var targetRow = null;
    var wanted = normalizeTarget_(url).toLowerCase();
    input.rows.forEach(function (row) {
      if (targetRow === null && normalizeTarget_(row.url).toLowerCase() === wanted) targetRow = row.rowNumber;
    });
    if (targetRow === null) {
      targetRow = input.lastUrlRow + 1;
      sheets.urls.getRange(targetRow, URL_FIRST_COL).setValue(url);
    }

    var out = urlRow_(url, body, settings, now);
    out[1] = 'OK (sample)';
    out[COL_NOTES - 1] = trimNote_(String(out[COL_NOTES - 1] || '') +
      ' Sample endpoint: fixed page https://apify.com/, called through the ' + provider.label + ' gateway (includeLinks=false, so links[] is empty).');
    sheets.urls.getRange(targetRow, URL_FIRST_COL, 1, URL_COL_COUNT).setValues([out]);

    var jsonLdRows = [];
    if (settings.includeJsonLd && body.jsonLd && body.jsonLd.found === true && Array.isArray(body.jsonLd.items)) {
      body.jsonLd.items.forEach(function (item) { jsonLdRows.push(jsonLdRow_(body.page && body.page.finalUrl || url, item)); });
    }
    var linkRows = [];
    if (settings.includeLinks && settings.writeLinks && Array.isArray(body.links)) {
      body.links.forEach(function (link) { linkRows.push(linkRow_(body.page && body.page.finalUrl || url, link)); });
    }
    var jsonLdCount = writeRowsReplacing_(sheets.jsonld, JSONLD_HEADERS, jsonLdRows);
    var linkCount = writeRowsReplacing_(sheets.links, LINK_HEADERS, linkRows);

    var summary = now + ' — sample loaded for ' + url + ' at URLs row ' + targetRow +
      ' (' + jsonLdCount + ' JSON-LD item(s), ' + linkCount + ' link row(s), 1 ' + provider.label + ' gateway request).';
    writeLastRun_(summary);
    ss.toast(summary, '✅ Sample loaded', 15);
  } catch (err) {
    var message = err && err.message ? err.message : String(err);
    try { SpreadsheetApp.getUi().alert('Web Reader sample: ' + message); } catch (e) {}
  }
}

/**
 * Menu: 🔑 Save API key privately…
 * Stores the key in this script's Properties (not in the sheet). If a key is
 * saved here it is used first; Settings!B2 is only a fallback.
 */
function saveApiKeyPrivately() {
  var ui = SpreadsheetApp.getUi();
  var answer = ui.prompt(
    'Save API key privately',
    'Paste your RapidAPI or API.market key. It is stored in this script\'s Properties, so it is not visible if you share the spreadsheet.\n\nType CLEAR to remove the saved key.',
    ui.ButtonSet.OK_CANCEL
  );
  if (answer.getSelectedButton() !== ui.Button.OK) return;
  var key = String(answer.getResponseText() || '').trim();
  var props = PropertiesService.getScriptProperties();
  if (!key) {
    ui.alert('Nothing saved — the key was empty.');
    return;
  }
  if (key.toUpperCase() === 'CLEAR') {
    props.deleteProperty(KEY_PROPERTY);
    ui.alert('Saved private API key removed. Settings!B2 will be used again if filled in.');
    return;
  }
  props.setProperty(KEY_PROPERTY, key);
  ui.alert('API key saved privately. It is used before the key in Settings!B2.');
}

/**
 * Menu: Clear results
 * Clears result columns in URLs (B:U), the JSON_LD and Links sheets, keeping
 * your URL list, settings and API key.
 */
function clearWebReaderResults() {
  var ui = SpreadsheetApp.getUi();
  var response = ui.alert('Clear results?', 'This clears the result columns in URLs (URLs in column A stay), the JSON_LD sheet and the Links sheet.', ui.ButtonSet.YES_NO);
  if (response !== ui.Button.YES) return;

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheets = ensureSheets_(ss);

  var lastRow = Math.max(2, sheets.urls.getLastRow());
  sheets.urls.getRange(2, URL_RESULT_FIRST_COL, lastRow - 1, URL_COL_COUNT - 1).clearContent();

  clearDataRows_(sheets.jsonld, JSONLD_HEADERS.length);
  clearDataRows_(sheets.links, LINK_HEADERS.length);

  writeLastRun_('');
  ss.toast('Results cleared. Your URL list, settings and API key were kept.', '📖 Web Reader', 5);
}

function clearDataRows_(sheet, colCount) {
  var last = sheet.getLastRow();
  if (last > 1) sheet.getRange(2, 1, last - 1, colCount).clearContent();
}

/* --------------------------------- HTTP --------------------------------- */

function fetchJson_(url, headers) {
  var resp = UrlFetchApp.fetch(url, {
    method: 'get',
    headers: headers,
    muteHttpExceptions: true
  });
  var code = resp.getResponseCode();
  var text = resp.getContentText();
  var body = null;
  try { body = JSON.parse(text); } catch (e) { body = null; }
  return { code: code, body: body, text: text };
}

function callApi_(provider, settings, pathAndQuery) {
  var url = provider.baseUrl + pathAndQuery;
  var headers = {};
  if (provider.keyHeader && settings.apiKey) headers[provider.keyHeader] = settings.apiKey;
  if (provider.hostHeader && provider.host) headers[provider.hostHeader] = provider.host;
  try {
    return fetchJson_(url, headers);
  } catch (netErr) {
    return { code: 0, body: null, text: String(netErr && netErr.message ? netErr.message : netErr) };
  }
}

function callWebReader_(targetUrl, settings) {
  var provider = PROVIDERS[settings.providerKey] || PROVIDERS.rapidapi;
  var params = [
    'url=' + encodeURIComponent(targetUrl),
    'includeMarkdown=' + (settings.includeMarkdown ? 'true' : 'false'),
    'includeLlmstxt=' + (settings.includeLlmstxt ? 'true' : 'false'),
    'includeLinks=' + (settings.includeLinks ? 'true' : 'false'),
    'maxChars=' + encodeURIComponent(String(settings.maxChars))
  ];

  return callApi_(provider, settings, WEB_READER_PATH + '?' + params.join('&'));
}

function directClosedMessage_() {
  return 'Direct hub calls are closed: since Smart Data API v1.8.4 (2026-12-29 guard expansion) /v1/web-reader and /v1/web-reader/sample are gateway-only, ' +
    'so a direct call to hub.celldc.top without the gateway secret answers HTTP 401 gateway_secret_required. ' +
    'Pick RapidAPI or API.market in Settings!B3 and paste your key in Settings!B2 (or menu → 🔑 Save API key privately…). ' +
    'No subscription yet? Free plans: ' + PROVIDERS.rapidapi.signup + ' (BASIC, 100 requests/month) or ' + PROVIDERS.apimarket.signup + ' (Free Trial). ' +
    'Pay per call without a key: https://hub.celldc.top/apps/smart-data-api/x402/web-reader ($0.01 USDC on Base).';
}

function sampleNeedsKeyMessage_() {
  return 'The sample endpoint is gateway-only now (Smart Data API v1.8.4): it needs your RapidAPI or API.market key just like a normal call. ' +
    'Paste your key in Settings!B2 (or menu → 🔑 Save API key privately…) and pick the matching Marketplace in Settings!B3. ' +
    'Free plans: RapidAPI BASIC (100 requests/month) or API.market Free Trial. ' +
    'Pay per call without a key: https://hub.celldc.top/apps/smart-data-api/x402/web-reader ($0.01 USDC on Base).';
}

function apiErrorMessage_(resp, settings) {
  var provider = PROVIDERS[settings.providerKey] || PROVIDERS.rapidapi;
  var detail = '';
  var code = '';
  if (resp && resp.body) {
    if (resp.body.error) {
      if (resp.body.error.code) code = resp.body.error.code;
      if (resp.body.error.message) detail = resp.body.error.message;
      else if (typeof resp.body.error === 'string') detail = resp.body.error;
    }
    if (!detail && resp.body.message) detail = resp.body.message;
  }
  if (!detail && resp && resp.text) detail = String(resp.text).slice(0, 200).replace(/\s+/g, ' ').trim();
  if (code === 'gateway_secret_required') {
    return 'The web-reader hub routes are gateway-only (Smart Data API v1.8.4): a direct call without the gateway secret returns HTTP 401 gateway_secret_required. ' +
      'Use the RapidAPI or API.market gateway URL with your key (Settings!B3 = RapidAPI or API.market, key in Settings!B2), ' +
      'or pay per call at https://hub.celldc.top/apps/smart-data-api/x402/web-reader ($0.01 USDC on Base).';
  }
  if (resp.code === 401 || resp.code === 403) {
    return 'API key rejected (HTTP ' + resp.code + '). Check the key for ' + provider.label +
      ' in Settings!B2 or save it again via 🔑 Save API key privately… — ' + detail;
  }
  if (resp.code === 429) {
    return 'Rate limit or monthly quota reached (HTTP 429) on ' + provider.label + '. Wait for the reset or upgrade the plan. ' + detail;
  }
  if (resp.code === 0) {
    return 'Network error calling the API: ' + detail;
  }
  if (resp.code === 400) {
    return 'Bad request (HTTP 400' + (code ? ' ' + code : '') + '): ' + (detail || 'no details');
  }
  if (resp.code === 415) {
    return 'Unsupported content type (HTTP 415' + (code ? ' ' + code : '') + '): ' + (detail || 'binary responses cannot be read — use an HTML, plain text, Markdown or JSON URL.');
  }
  if (resp.code === 502) {
    var d502 = (detail && detail.indexOf('error code') === -1) ? detail : 'DNS lookup failed or the target page returned a non-2xx status.';
    return 'The page could not be read (HTTP 502' + (code ? ' ' + code : '') + '): ' + d502;
  }
  if (resp.code === 504) {
    return 'The page took too long to read (HTTP 504' + (code ? ' ' + code : '') + '): ' + (detail || 'timeout / deadline_exceeded.');
  }
  return 'API error (HTTP ' + resp.code + '): ' + (detail || 'no details');
}

/* ----------------------------- sheet helpers ----------------------------- */

function readUrlRows_(urlsSheet) {
  var lastRow = urlsSheet.getLastRow();
  var rows = [];
  var lastUrlRow = 1;
  if (lastRow >= 2) {
    var values = urlsSheet.getRange(2, 1, lastRow - 1, 1).getValues();
    for (var i = 0; i < values.length; i++) {
      var raw = values[i][0];
      if (raw === null || raw === undefined) continue;
      var url = String(raw).trim();
      if (!url) continue;
      rows.push({ rowNumber: i + 2, url: url });
      lastUrlRow = i + 2;
    }
  }
  return { rows: rows, lastUrlRow: lastUrlRow };
}

/**
 * Normalizes a URL the way the API does: trims whitespace, adds https:// to a
 * bare host, lowercases the scheme + host, upgrades http:// to https://,
 * drops the #hash and removes a default :443 port. Path and query are kept.
 */
function normalizeTarget_(value) {
  var s = String(value === null || value === undefined ? '' : value).trim();
  if (!s) return '';
  s = s.replace(/\s+/g, '');
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(s)) s = 'https://' + s;
  var m = s.match(/^([a-z][a-z0-9+.-]*):\/\/(.*)$/i);
  if (!m) return s;
  var scheme = m[1].toLowerCase();
  var rest = m[2].replace(/#.*$/, '');
  var cut = rest.length;
  var slash = rest.indexOf('/');
  var query = rest.indexOf('?');
  if (slash !== -1) cut = Math.min(cut, slash);
  if (query !== -1) cut = Math.min(cut, query);
  var authority = rest.slice(0, cut);
  var tail = rest.slice(cut);
  var at = authority.lastIndexOf('@');
  var creds = at !== -1 ? authority.slice(0, at) : '';
  var hostport = at !== -1 ? authority.slice(at + 1) : authority;
  var port = '';
  var pm = hostport.match(/^(.*):(\d+)$/);
  if (pm) { hostport = pm[1]; port = pm[2]; }
  hostport = hostport.toLowerCase().replace(/\.$/, '');
  if (scheme === 'http') scheme = 'https';
  var portPart = (port && port !== '443' && port !== '80') ? ':' + port : '';
  if (!tail) tail = '/';
  else if (tail.charAt(0) === '?') tail = '/' + tail;
  return scheme + '://' + (creds ? creds + '@' : '') + hostport + portPart + tail;
}

function looksLikeTarget_(normalized) {
  if (!normalized) return false;
  var m = normalized.match(/^([a-z][a-z0-9+.-]*):\/\/([^\/?#]*)(.*)$/i);
  if (!m) return false;
  var scheme = m[1].toLowerCase();
  if (scheme !== 'http' && scheme !== 'https') return false;
  var authority = m[2];
  if (!authority) return false;
  if (authority.indexOf('@') !== -1) return false;              // credentials in URL
  var host = authority;
  var port = '';
  var pm = authority.match(/^(.*):(\d+)$/);
  if (pm) { host = pm[1]; port = pm[2]; }
  if (port && port !== '443') return false;                      // default port 443 only
  host = host.toLowerCase().replace(/\.$/, '');
  if (!host) return false;
  if (host === 'localhost' || host.slice(-10) === '.localhost') return false;
  if (host.indexOf('[') !== -1 || host.indexOf(']') !== -1 || host.indexOf(':') !== -1) return false; // IPv6 literal
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) return false;        // IPv4 literal
  if (host.indexOf('..') !== -1 || host.charAt(0) === '.' || host.indexOf('.') === -1) return false;
  if (/\.(local|internal|corp|localdomain|home|lan)$/.test(host)) return false;
  return true;
}

function fmtInt_(n) {
  if (n === null || n === undefined || n === '') return '';
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

function fmtDate_(iso) {
  if (!iso) return '';
  var m = String(iso).match(/^(\d{4}-\d{2}-\d{2})/);
  return m ? m[1] : String(iso);
}

function trimNote_(text) {
  return String(text || '').trim().replace(/^•\s*/, '');
}

function numOrBlank_(v) {
  return (v === null || v === undefined || v === '') ? '' : v;
}

function joinText_(v) {
  if (v === null || v === undefined) return '';
  if (typeof v === 'string') return v;
  if (typeof v === 'number' || typeof v === 'boolean') return String(v);
  if (Object.prototype.toString.call(v) === '[object Array]') {
    var parts = [];
    for (var i = 0; i < v.length; i++) {
      var s = joinText_(v[i]);
      if (s) parts.push(s);
    }
    return parts.join(', ');
  }
  if (typeof v === 'object') {
    if (v.name) return joinText_(v.name);
    if (v.url) return joinText_(v.url);
    try { return JSON.stringify(v); } catch (e) { return String(v); }
  }
  return String(v);
}

function jsonLdText_(j) {
  if (!j || j.found !== true) return 'No';
  var bits = ['Yes'];
  if (j.blockCount !== null && j.blockCount !== undefined) bits.push(j.blockCount + ' block(s)');
  var items = Array.isArray(j.items) ? j.items : [];
  bits.push(items.length + ' item(s)');
  var types = Array.isArray(j.types) ? j.types : [];
  if (types.length) bits.push(types.slice(0, 6).join(', ') + (types.length > 6 ? ' +' + (types.length - 6) : ''));
  if (j.parseErrors) bits.push(j.parseErrors + ' parse error(s)');
  return bits.join(' · ');
}

function llmsText_(llms) {
  if (!llms) return '';
  if (llms.exists !== true) return 'No';
  var bits = ['Yes'];
  if (llms.sectionCount !== null && llms.sectionCount !== undefined) bits.push(llms.sectionCount + ' section(s)');
  if (llms.linkCount !== null && llms.linkCount !== undefined) bits.push(fmtInt_(llms.linkCount) + ' link(s)');
  if (llms.bytes !== null && llms.bytes !== undefined) bits.push(fmtInt_(llms.bytes) + ' bytes');
  return bits.join(' · ');
}

function blankUrlRow_(url, status, note, now) {
  var row = [];
  for (var i = 0; i < URL_COL_COUNT; i++) row.push('');
  row[0] = url;
  row[1] = status;
  row[COL_NOTES - 1] = note || '';
  row[COL_LAST_CHECKED - 1] = now;
  return row;
}

function capSheetMarkdown_(text) {
  var s = String(text || '');
  if (s.length <= MAX_SHEET_MARKDOWN) return s;
  return s.slice(0, MAX_SHEET_MARKDOWN) + '\n…[cut for the sheet cell at ' + MAX_SHEET_MARKDOWN + ' chars — full Markdown is ' + s.length + ' chars]';
}

function urlRow_(urlInput, body, settings, now) {
  var out = blankUrlRow_(urlInput, 'OK', '', now);
  if (!body) return blankUrlRow_(urlInput, 'Error', 'Empty result.', now);
  settings = settings || {};

  var page = body.page || {};
  var meta = body.metadata || {};
  var md = body.markdown || null;
  var jsonLd = body.jsonLd || null;
  var llms = body.llmsTxt || null;
  var counts = body.counts || {};
  var dates = meta.dates || {};

  var truncated = !!(md && md.truncated === true);
  var statusBits = [];
  if (truncated) statusBits.push('truncated');
  if (body.complete === false) statusBits.push('partial');
  out[1] = statusBits.length ? 'OK (' + statusBits.join(', ') + ')' : 'OK';

  out[2] = page.finalUrl || body.url || '';
  out[3] = numOrBlank_(page.httpStatus);
  out[4] = meta.title || '';
  out[5] = meta.description || '';
  out[6] = meta.siteName || '';
  out[7] = meta.lang || '';
  out[8] = numOrBlank_(md ? md.charCount : counts.chars);
  out[9] = numOrBlank_(md ? md.wordCount : counts.words);
  out[10] = numOrBlank_(md ? md.estimatedTokens : counts.estimatedTokens);
  out[11] = numOrBlank_(md ? md.headingCount : counts.headings);
  out[12] = md ? (truncated ? 'Yes' : 'No') : '';
  out[13] = jsonLdText_(jsonLd);
  out[14] = llmsText_(llms);
  out[15] = (Array.isArray(body.links) && body.links.length) ? body.links.length : numOrBlank_(counts.links);
  out[16] = fmtDate_(dates.publishedAt);
  out[17] = fmtDate_(dates.modifiedAt);

  var mdText = (md && typeof md.text === 'string') ? md.text : '';
  out[COL_MARKDOWN - 1] = (settings.writeMarkdown === false) ? '' : capSheetMarkdown_(mdText);

  var noteParts = [];
  (Array.isArray(body.warnings) ? body.warnings : []).forEach(function (x) { if (x) noteParts.push(String(x)); });
  if (body.complete === false) {
    noteParts.push('Partial response (complete=false): the ~24-second budget was reached — retry later.');
  }
  if (truncated && !(Array.isArray(body.warnings) && body.warnings.length) && md.originalCharCount !== undefined) {
    noteParts.push('Markdown truncated to ' + fmtInt_(md.charCount) + ' of ' + fmtInt_(md.originalCharCount) + ' chars (maxChars=' + md.maxChars + ').');
  }
  if (settings.writeMarkdown !== false && mdText.length > MAX_SHEET_MARKDOWN) {
    noteParts.push('Markdown cut for the sheet cell at ' + fmtInt_(MAX_SHEET_MARKDOWN) + ' chars (full Markdown is ' + fmtInt_(mdText.length) + ' chars).');
  }
  if (!meta.title && (md ? md.charCount : 0) < 200) {
    noteParts.push('Very little text returned — the page may draw its content in the browser (no JavaScript is executed). Try another URL or the site /llms.txt.');
  }
  out[COL_NOTES - 1] = noteParts.join(' ');
  out[COL_LAST_CHECKED - 1] = now;
  return out;
}

function jsonLdRow_(pageUrl, item) {
  item = item || {};
  return [
    pageUrl || '',
    joinText_(item.types),
    joinText_(item.name),
    joinText_(item.headline),
    trimNote_(joinText_(item.description)),
    joinText_(item.url),
    fmtDate_(item.datePublished),
    fmtDate_(item.dateModified),
    joinText_(item.author),
    joinText_(item.publisher),
    joinText_(item.keywords),
    joinText_(item.sameAs),
    joinText_(item.image),
    joinText_(item.applicationCategory),
    joinText_(item.operatingSystem),
    joinText_(item.legalName),
    joinText_(item.foundingDate)
  ];
}

function linkRow_(pageUrl, link) {
  link = link || {};
  return [
    pageUrl || '',
    trimNote_(link.text ? String(link.text) : '').slice(0, 500),
    link.href || '',
    link.host || '',
    link.path || '',
    link.external === true ? 'yes' : 'no'
  ];
}

function writeRowsReplacing_(sheet, headers, rows) {
  var lastRow = sheet.getLastRow();
  if (lastRow > 1) {
    sheet.getRange(2, 1, lastRow - 1, headers.length).clearContent();
  }
  if (!rows.length) return 0;
  var needed = rows.length + 1;
  if (sheet.getMaxRows() < needed) {
    sheet.insertRowsAfter(sheet.getMaxRows(), needed - sheet.getMaxRows());
  }
  sheet.getRange(2, 1, rows.length, headers.length).setNumberFormat('@');
  sheet.getRange(2, 1, rows.length, headers.length).setValues(rows);
  return rows.length;
}

/* --------------------------------- Slack --------------------------------- */

function slackSummary_(rows, okCount, errCount, now) {
  var lines = [':book: *Web Reader* — ' + okCount + ' page(s) OK' +
    (errCount ? ', ' + errCount + ' error(s)' : '') + ' (' + now + ')'];
  rows.forEach(function (r) {
    var url = String(r[0] || '');
    var status = String(r[1] || '');
    if (status.indexOf('OK') === 0) {
      var bits = [];
      if (r[8] !== '' && r[8] !== null && r[8] !== undefined) bits.push(fmtInt_(r[8]) + ' chars');
      if (r[10] !== '' && r[10] !== null && r[10] !== undefined) bits.push('~' + fmtInt_(r[10]) + ' tokens');
      if (r[11]) bits.push(r[11] + ' headings');
      if (r[13] && r[13] !== 'No') bits.push('JSON-LD ' + String(r[13]).replace(/^Yes · /, ''));
      if (r[14]) bits.push('llms.txt ' + r[14]);
      if (r[15] !== '' && r[15] !== null && r[15] !== undefined) bits.push(fmtInt_(r[15]) + ' links');
      if (status.indexOf('truncated') !== -1) bits.push('truncated at maxChars');
      if (r[19]) bits.push(String(r[19]));
      lines.push('• *' + url + '* — ' + (bits.join(' · ') || 'OK'));
    } else {
      lines.push('⚠️ ' + url + ': ' + (r[19] || status));
    }
  });
  return lines.join('\n').slice(0, 3500);
}

function postSlack_(webhookUrl, text) {
  try {
    var resp = UrlFetchApp.fetch(webhookUrl, {
      method: 'post',
      contentType: 'application/json',
      payload: JSON.stringify({ text: text }),
      muteHttpExceptions: true
    });
    return resp.getResponseCode();
  } catch (e) {
    return 0;
  }
}
