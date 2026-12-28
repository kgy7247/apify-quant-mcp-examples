/**
 * B2B Domain Enrichment & Tech-Stack Spy → Google Sheets (no-code template)
 * =====================================================================
 * Paste this whole file into a Google Sheet's Apps Script editor
 * (Extensions → Apps Script), save, reload the sheet, then use the
 * "🧩 Domain Enrich" menu that appears next to Help.
 *
 * What it does
 *   1. Read company domains from the "Domains" sheet, column A
 *      (e.g. stripe.com, linear.app, https://www.tentree.com).
 *   2. Call the B2B Domain Enrichment & Tech-Stack Spy API once per up to 5
 *      domains (GET /v1/domain-enrich).
 *   3. Fill the Domains sheet with, per domain: mail provider (MX),
 *      mail security gateway, SPF / DMARC / DKIM, DNS provider, CAA,
 *      detected tech stack, SaaS signals (DNS TXT verification tokens,
 *      SPF includes, DKIM selectors, subdomain CNAMEs), TLS issuer /
 *      expiry / days left, HTTP status & site title, social links and
 *      PII-filtered role-based business emails.
 *   4. Optionally list every SaaS signal on the "Signals" sheet.
 *
 * API access (pick one in Settings!B3)
 *   • RapidAPI  — https://rapidapi.com/김건엽/api/b2b-domain-enrichment-tech-stack-spy-api1
 *                 (free BASIC plan: 100 requests/month; header x-rapidapi-key)
 *   • API.market — https://api.market/store/smart-data-api
 *                 (header x-api-market-key; product slug b2b-domain-enrich-api — listing in review)
 *
 * Gateway-only since Smart Data API v1.8.4 (2026-12-28)
 *   The hub's own /v1/domain-enrich and /v1/domain-enrich/sample routes on
 *   https://hub.celldc.top/apps/smart-data-api only accept requests that come
 *   through the API.market or RapidAPI gateway. A direct hub call without the
 *   gateway secret answers HTTP 401 gateway_secret_required, so this template
 *   no longer calls the hub directly: pick RapidAPI or API.market in
 *   Settings!B3 and enter your key. A sheet still set to Direct shows a clear
 *   error instead of making the call. No subscription? Pay per call at
 *   https://hub.celldc.top/apps/smart-data-api/x402/domain-enrich
 *   ($0.01 USDC on Base; needs an x402-capable client — not wired in here).
 *
 * Sample test
 *   Menu → 🧪 Sample test (fixed linear.app) calls your marketplace gateway's
 *   /v1/domain-enrich/sample path with your key (fixed domain linear.app) and
 *   fills the sheets so you can see the output. It is a normal gateway
 *   request, so it may count against your plan's quota.
 *
 * Security
 *   Nothing secret is stored in this file. The key lives only in your
 *   own copy of the sheet (Settings!B2) or, better, in this script's
 *   Properties via menu → 🔑 Save API key privately…
 */

/* ----------------------------- configuration ----------------------------- */

var SETTINGS_SHEET = 'Settings';
var DOMAINS_SHEET = 'Domains';
var SIGNALS_SHEET = 'Signals';

var ENRICH_PATH = '/v1/domain-enrich';
var SAMPLE_PATH = '/v1/domain-enrich/sample'; // gateway-only since v1.8.4 — called via the selected marketplace
var KEY_PROPERTY = 'DOMAIN_ENRICH_API_KEY';

var PROVIDERS = {
  rapidapi: {
    label: 'RapidAPI',
    baseUrl: 'https://b2b-domain-enrichment-tech-stack-spy-api1.p.rapidapi.com',
    keyHeader: 'x-rapidapi-key',
    hostHeader: 'x-rapidapi-host',
    host: 'b2b-domain-enrichment-tech-stack-spy-api1.p.rapidapi.com',
    needsKey: true,
    signup: 'https://rapidapi.com/김건엽/api/b2b-domain-enrichment-tech-stack-spy-api1'
  },
  apimarket: {
    label: 'API.market',
    baseUrl: 'https://prod.api.market/api/v1/smart-data-api/b2b-domain-enrich-api',
    keyHeader: 'x-api-market-key',
    hostHeader: null,
    host: null,
    needsKey: true,
    signup: 'https://api.market/store/smart-data-api'
  },
  // Kept only so a sheet that still says "Direct" gets a clear, local error.
  // The hub is gateway-only since Smart Data API v1.8.4: a direct call to
  // /v1/domain-enrich or /v1/domain-enrich/sample without the gateway secret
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

var DOMAIN_HEADERS = [
  'Domain',
  'Status',
  'Mail provider',
  'Mail gateway',
  'SPF',
  'DMARC',
  'DKIM',
  'DNS provider',
  'CAA',
  'Tech stack',
  'SaaS signals',
  'SaaS count',
  'Subdomain CNAMEs',
  'TLS issuer',
  'TLS expires',
  'TLS days left',
  'Final URL',
  'HTTP status',
  'Site title',
  'Social links',
  'Role emails',
  'Robots / sitemap',
  'Notes',
  'Last checked'
];
var DOMAIN_FIRST_COL = 1;           // column A
var DOMAIN_RESULT_FIRST_COL = 2;    // column B
var DOMAIN_COL_COUNT = DOMAIN_HEADERS.length; // 24 → A..X

var SIGNAL_HEADERS = [
  'Domain',
  'Signal',
  'Category',
  'Source',
  'Evidence'
];

var LAST_RUN_ROW = 22; // Settings!B22

/* --------------------------------- menu --------------------------------- */

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('🧩 Domain Enrich')
    .addItem('1. Set up sheets (first time)', 'setupDomainEnrich')
    .addItem('▶ Run Domain Enrich', 'runDomainEnrich')
    .addItem('🧪 Sample test (fixed linear.app)', 'runDomainEnrichSample')
    .addItem('🔑 Save API key privately…', 'saveApiKeyPrivately')
    .addItem('Clear results', 'clearDomainEnrichResults')
    .addToUi();
}

/* ------------------------------- setup -------------------------------- */

/**
 * Creates the Settings / Domains / Signals sheets with headers, defaults,
 * a Marketplace dropdown and the domain column formatted as plain text.
 * Safe to run again: it never overwrites existing settings or data.
 */
function setupDomainEnrich() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  ensureSheets_(ss);
  SpreadsheetApp.getActiveSpreadsheet().toast('Sheets ready: Settings, Domains, Signals.', '🧩 Domain Enrich', 5);
}

function ensureSheets_(ss) {
  var settings = ss.getSheetByName(SETTINGS_SHEET);
  if (!settings) {
    settings = ss.insertSheet(SETTINGS_SHEET, 0);
    initSettingsSheet_(settings);
  } else if (String(settings.getRange(1, 1).getValue()).trim() === '') {
    initSettingsSheet_(settings);
  }

  var domains = ss.getSheetByName(DOMAINS_SHEET);
  if (!domains) {
    domains = ss.insertSheet(DOMAINS_SHEET);
    initDomainsSheet_(domains);
  } else if (String(domains.getRange(1, 1).getValue()).trim() === '') {
    initDomainsSheet_(domains);
  }

  var signals = ss.getSheetByName(SIGNALS_SHEET);
  if (!signals) {
    signals = ss.insertSheet(SIGNALS_SHEET);
    initSignalsSheet_(signals);
  } else if (String(signals.getRange(1, 1).getValue()).trim() === '') {
    initSignalsSheet_(signals);
  }
  return { settings: settings, domains: domains, signals: signals };
}

function styleHeader_(sheet, headers) {
  var range = sheet.getRange(1, 1, 1, headers.length);
  range.setValues([headers]);
  range.setFontWeight('bold');
  range.setFontColor('#ffffff');
  range.setBackground('#1d4ed8');
  range.setWrap(true);
  sheet.setFrozenRows(1);
  sheet.setRowHeight(1, 36);
}

function initSettingsSheet_(sheet) {
  var rows = [
    ['B2B Domain Enrichment & Tech-Stack Spy — Settings', '', ''],
    ['API key', '', 'Paste your RapidAPI (x-rapidapi-key) or API.market (x-api-market-key) key for the Marketplace you pick below. Required — the hub is gateway-only since Smart Data API v1.8.4 (direct calls answer HTTP 401 gateway_secret_required).'],
    ['Marketplace', 'RapidAPI', 'RapidAPI or API.market gateway (choose from the dropdown). Direct hub calls are closed — gateway-only since v1.8.4, HTTP 401 gateway_secret_required. Pay-per-call without a subscription: https://hub.celldc.top/apps/smart-data-api/x402/domain-enrich ($0.01 USDC on Base).'],
    ['Domains per API call (1–5)', 5, 'One API call enriches up to 5 domains (comma-separated). Longer lists are batched automatically.'],
    ['Include DNS & email records (TRUE/FALSE)', true, 'MX → mail provider, mail gateways, SPF / DMARC / DKIM, DNS provider, CAA and SaaS signals.'],
    ['Include TLS certificate (TRUE/FALSE)', true, 'Issuer, expiry date, days until expiry and protocol from the live TLS handshake.'],
    ['Include website homepage (TRUE/FALSE)', true, 'HTTP status, redirects, final URL, title / description and OG meta.'],
    ['Include tech stack (TRUE/FALSE)', true, 'Detected frameworks, CDN, analytics, payments and chat widgets (Next.js, React, Cloudflare, Stripe, Intercom, ...).'],
    ['Include contacts & social links (TRUE/FALSE)', true, 'Social profiles and PII-filtered role-based business emails only (info@, hello@, support@, sales@, ...).'],
    ['Include robots.txt & sitemap (TRUE/FALSE)', true, 'Check /robots.txt and /sitemap.xml (URL count, sitemap index).'],
    ['Probe subdomain CNAMEs (TRUE/FALSE)', true, 'CNAME lookup of common subdomains (support, help, docs, status, careers, blog, shop, go) for SaaS signals.'],
    ['Max TLS SANs (1–200)', 50, 'How many Subject Alternative Names are returned for the certificate.'],
    ['Write signal rows to Signals sheet (TRUE/FALSE)', true, 'One row per SaaS signal (TXT verification token / SPF / DKIM / CNAME) on the Signals sheet.'],
    ['', '', ''],
    ['HOW TO USE', '', ''],
    ['1', 'Paste your API key in cell B2 (yellow cell) — or use the menu: 🔑 Save API key privately… — and pick RapidAPI or API.market in B3.', ''],
    ['2', 'Type company domains in the Domains sheet, column A (e.g. stripe.com, linear.app, https://www.tentree.com).', ''],
    ['3', 'Menu: 🧩 Domain Enrich → ▶ Run Domain Enrich. Want to preview first? 🧪 Sample test (fixed linear.app) uses the same key.', ''],
    ['Note', 'Each API call covers up to 5 domains. Free BASIC plan = 100 calls/month → up to 500 domains/month.', ''],
    ['Note', 'The sample test calls your marketplace gateway\'s /v1/domain-enrich/sample path (fixed domain linear.app) with your key — a normal gateway request that may count against your plan. The hub URL called directly answers HTTP 401 gateway_secret_required.', ''],
    ['Note', 'SaaS signals come from DNS only: TXT verification tokens (token values are never echoed), SPF includes, DKIM selectors and CNAME records of common subdomains.', ''],
    ['Last run', '', '']
  ];
  sheet.getRange(1, 1, rows.length, 3).setValues(rows);
  sheet.getRange('A1').setFontWeight('bold').setFontSize(14);
  sheet.getRange('A2:A13').setFontWeight('bold');
  sheet.getRange('A15').setFontWeight('bold');
  sheet.getRange('A22').setFontWeight('bold');

  // Input cell for the API key (yellow) and dropdowns for the fixed-choice settings.
  sheet.getRange('B2').setBackground('#fff2cc').setNote('Your own API key. Never paste a key into a sheet you share with others — use the menu "Save API key privately…" instead.');
  sheet.getRange('B3').setDataValidation(
    SpreadsheetApp.newDataValidation().requireValueInList(['RapidAPI', 'API.market'], true).build()
  );
  sheet.getRange('B3').setNote('Pick RapidAPI or API.market. The hub is gateway-only since Smart Data API v1.8.4 — a direct hub call answers HTTP 401 gateway_secret_required.');
  sheet.getRange('B4').setDataValidation(
    SpreadsheetApp.newDataValidation().requireNumberBetween(1, 5).build()
  );
  sheet.getRange('B12').setDataValidation(
    SpreadsheetApp.newDataValidation().requireNumberBetween(1, 200).build()
  );

  sheet.getRange('A16:C21').setWrap(true);
  sheet.setColumnWidth(1, 330);
  sheet.setColumnWidth(2, 150);
  sheet.setColumnWidth(3, 620);
  sheet.setRowHeights(1, rows.length, 22);
  sheet.setRowHeight(1, 30);
  sheet.setRowHeight(19, 46);
  sheet.setRowHeight(20, 46);
  sheet.setRowHeight(21, 46);
  sheet.setRowHeight(22, 46);
}

function initDomainsSheet_(sheet) {
  styleHeader_(sheet, DOMAIN_HEADERS);
  // Domain column as plain text so Sheets does not turn "stripe.com" into a link.
  sheet.getRange(2, DOMAIN_FIRST_COL, Math.max(1, sheet.getMaxRows() - 1), 1).setNumberFormat('@');
  sheet.getRange(2, DOMAIN_FIRST_COL).setBackground('#e8f5e9');
  sheet.getRange(2, DOMAIN_FIRST_COL).setNote('Type one company domain per row, e.g. stripe.com, linear.app or https://www.tentree.com');
  var maxData = Math.max(1, sheet.getMaxRows() - 1);
  sheet.getRange(2, 12, maxData, 1).setNumberFormat('#,##0');   // L SaaS count
  sheet.getRange(2, 16, maxData, 1).setNumberFormat('#,##0');   // P TLS days left
  sheet.getRange(2, 18, maxData, 1).setNumberFormat('0');       // R HTTP status
  var widths = [190, 130, 170, 140, 150, 100, 200, 140, 190, 280, 420, 80, 280, 180, 110, 90, 250, 80, 300, 340, 220, 230, 320, 130];
  for (var i = 0; i < widths.length; i++) sheet.setColumnWidth(i + 1, widths[i]);
  sheet.getRange(1, 1, 1, DOMAIN_COL_COUNT).setWrap(true);
}

function initSignalsSheet_(sheet) {
  styleHeader_(sheet, SIGNAL_HEADERS);
  sheet.getRange(2, 1, Math.max(1, sheet.getMaxRows() - 1), 1).setNumberFormat('@');
  sheet.setColumnWidth(1, 190);
  sheet.setColumnWidth(2, 220);
  sheet.setColumnWidth(3, 120);
  sheet.setColumnWidth(4, 90);
  sheet.setColumnWidth(5, 240);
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
  var v = settingsSheet.getRange(2, 1, 12, 2).getValues(); // rows 2..13, cols A..B
  // v[0] API key, v[1] Marketplace, v[2] domains per call, v[3] includeDns, v[4] includeTls,
  // v[5] includeWebsite, v[6] includeTechStack, v[7] includeContacts, v[8] includeAssets,
  // v[9] includeSubdomains, v[10] maxSans, v[11] writeSignals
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
    domainsPerCall: clampInt_(v[2][1], 1, 5, 5),
    includeDns: toBool_(v[3][1], true),
    includeTls: toBool_(v[4][1], true),
    includeWebsite: toBool_(v[5][1], true),
    includeTechStack: toBool_(v[6][1], true),
    includeContacts: toBool_(v[7][1], true),
    includeAssets: toBool_(v[8][1], true),
    includeSubdomains: toBool_(v[9][1], true),
    maxSans: clampInt_(v[10][1], 1, 200, 50),
    writeSignals: toBool_(v[11][1], true)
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
 * Menu: ▶ Run Domain Enrich
 * Reads company domains from Domains!A2:A, calls GET /v1/domain-enrich
 * (up to 5 domains per call) and writes the results back into the sheet.
 */
function runDomainEnrich() {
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

    var input = readDomainRows_(sheets.domains);
    if (!input.rows.length) {
      throw new Error('Add at least one company domain in the Domains sheet, column A (e.g. stripe.com).');
    }

    // Unique domains (case insensitive) → one API request per ≤5.
    var uniqueDomains = [];
    var seen = {};
    var invalidByKey = {};
    input.rows.forEach(function (row) {
      var key = normalizeKey_(row.domain);
      if (!key || seen[key]) return;
      if (!looksLikeDomain_(key)) {
        invalidByKey[key] = true;
        return;
      }
      seen[key] = true;
      uniqueDomains.push(key);
    });

    var resultByKey = {};
    var resultOrder = {};
    var signalRows = [];
    var apiCalls = 0;
    var chunkSize = settings.domainsPerCall;
    var notes = [];

    Object.keys(invalidByKey).forEach(function (k) {
      resultOrder[k] = { __chunkError: 'Invalid domain — enter a public hostname like stripe.com (no IP address, localhost or .local / .internal name).' };
    });

    for (var start = 0; start < uniqueDomains.length; start += chunkSize) {
      var chunk = uniqueDomains.slice(start, start + chunkSize);
      ss.toast(
        'Enriching ' + (start + 1) + '–' + Math.min(start + chunk.length, uniqueDomains.length) +
        ' of ' + uniqueDomains.length + ' domains… (call ' + (apiCalls + 1) + ')',
        '🧩 Domain Enrich', 15
      );
      apiCalls++;
      var resp = callDomainEnrich_(chunk, settings);

      if (resp.code === 401 || resp.code === 403 || resp.code === 429) {
        throw new Error(apiErrorMessage_(resp, settings) + ' (' + provider.label + ')');
      }
      if (resp.code !== 200 || !resp.body || resp.body.ok !== true) {
        var msg = apiErrorMessage_(resp, settings);
        chunk.forEach(function (d) { resultOrder[normalizeKey_(d)] = { __chunkError: msg }; });
        notes.push('Call for ' + chunk.join(', ') + ' failed: ' + msg);
        if (start + chunkSize < uniqueDomains.length) Utilities.sleep(1200);
        continue;
      }

      var body = resp.body;
      var results = Array.isArray(body.results) ? body.results : (body.domain ? [body] : []);
      var topWarnings = Array.isArray(body.warnings) ? body.warnings : [];

      results.forEach(function (r) {
        if (!r) return;
        var keys = resultKeys_(r);
        var rec = {
          result: r,
          complete: body.complete !== false,
          warnings: Array.isArray(r.warnings) ? r.warnings.slice() : []
        };
        // A top-level warning is prefixed with the domain it belongs to; keep it on that row only.
        topWarnings.forEach(function (tw) {
          var s = String(tw || '').toLowerCase();
          if (!s) return;
          for (var i = 0; i < keys.length; i++) {
            if (keys[i] && s.indexOf(keys[i]) !== -1) { rec.warnings.push(tw); break; }
          }
        });
        keys.forEach(function (k) { resultByKey[k] = rec; });

        if (settings.writeSignals && r.ok === true && r.dns && Array.isArray(r.dns.saasSignals)) {
          var sigDomain = r.input || r.domain || '';
          r.dns.saasSignals.forEach(function (s) { signalRows.push(signalRow_(sigDomain, s)); });
        }
      });
      // Map every requested domain in this chunk by its own key (not by result order).
      chunk.forEach(function (d) {
        var key = normalizeKey_(d);
        resultOrder[key] = resultByKey[key] || { __chunkError: 'No result was returned for this domain.' };
      });

      if (start + chunkSize < uniqueDomains.length) Utilities.sleep(1200);
    }

    // Write the Domains sheet (one row per domain, in the original row order).
    var domainRows = [];
    var okCount = 0;
    var errCount = 0;
    var now = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm');
    input.rows.forEach(function (row) {
      var key = normalizeKey_(row.domain);
      var rec = resultOrder[key] || resultByKey[key];
      var out;
      if (!rec) {
        out = blankDomainRow_(row.domain, 'Error', 'No result returned.', now);
      } else if (rec.__chunkError) {
        out = blankDomainRow_(row.domain, 'Error', rec.__chunkError, now);
      } else {
        out = domainRow_(row.domain, rec.result, rec.complete, rec.warnings, now);
      }
      if (String(out[1]).indexOf('OK') === 0) okCount++; else errCount++;
      domainRows.push({ row: row.rowNumber, values: out });
    });

    domainRows.forEach(function (r) {
      sheets.domains.getRange(r.row, DOMAIN_FIRST_COL, 1, DOMAIN_COL_COUNT).setValues([r.values]);
    });

    // Write the Signals sheet (replaced on each run).
    var signalCount = writeSignalRows_(sheets.signals, signalRows);

    var summary = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm') +
      ' — ' + input.rows.length + ' domain(s): ' + okCount + ' OK, ' + errCount + ' error(s); ' +
      apiCalls + ' API call(s); ' + signalCount + ' signal row(s).';
    writeLastRun_(summary);
    SpreadsheetApp.getActiveSpreadsheet().toast(summary, '✅ Domain Enrich finished', 15);
    if (notes.length) {
      SpreadsheetApp.getUi().alert('Some API calls failed:\n\n' + notes.join('\n'));
    }
  } catch (err) {
    var message = err && err.message ? err.message : String(err);
    try { SpreadsheetApp.getUi().alert('Domain Enrich: ' + message); } catch (e) {}
    writeLastRun_('Failed: ' + message);
  }
}

/**
 * Menu: 🧪 Sample test (fixed linear.app)
 * Calls your marketplace gateway's /v1/domain-enrich/sample path with the key
 * from Settings (fixed domain linear.app), writes one row in Domains + its
 * SaaS signals in Signals. The hub is gateway-only since Smart Data API v1.8.4,
 * so the sample goes through RapidAPI or API.market exactly like a normal call
 * (a direct hub call without the gateway secret would answer HTTP 401
 * gateway_secret_required — this function never calls the hub directly).
 */
function runDomainEnrichSample() {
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
    SpreadsheetApp.getActiveSpreadsheet().toast('Loading the sample (fixed linear.app)…', '🧩 Domain Enrich', 10);
    var resp = callApi_(provider, settings, SAMPLE_PATH);
    if (resp.code !== 200 || !resp.body || resp.body.ok !== true) {
      throw new Error('Sample call failed: ' + apiErrorMessage_(resp, settings));
    }
    var body = resp.body;
    var result = (Array.isArray(body.results) && body.results[0]) || body;
    var domain = result.input || result.domain || body.domain || 'linear.app';
    var now = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm');

    // Use the row that already has this domain, otherwise the first empty row.
    var input = readDomainRows_(sheets.domains);
    var targetRow = null;
    var wanted = [normalizeKey_(domain), normalizeKey_(result.domain)];
    input.rows.forEach(function (row) {
      if (targetRow === null && wanted.indexOf(normalizeKey_(row.domain)) !== -1) targetRow = row.rowNumber;
    });
    if (targetRow === null) {
      targetRow = input.lastDomainRow + 1;
      sheets.domains.getRange(targetRow, DOMAIN_FIRST_COL).setValue(domain);
    }

    var out = domainRow_(domain, result, body.complete !== false, body.warnings || [], now);
    out[1] = 'OK (sample)';
    out[22] = trimNote_(String(out[22] || '') + ' Sample endpoint: fixed domain linear.app, called through the ' + provider.label + ' gateway.');
    sheets.domains.getRange(targetRow, DOMAIN_FIRST_COL, 1, DOMAIN_COL_COUNT).setValues([out]);

    var signalRows = [];
    if (result.dns && Array.isArray(result.dns.saasSignals)) {
      result.dns.saasSignals.forEach(function (s) { signalRows.push(signalRow_(domain, s)); });
    }
    var signalCount = writeSignalRows_(sheets.signals, signalRows);

    var summary = now + ' — sample loaded for ' + domain + ' at Domains row ' + targetRow +
      ' (' + signalCount + ' signal row(s), 1 ' + provider.label + ' gateway request).';
    writeLastRun_(summary);
    SpreadsheetApp.getActiveSpreadsheet().toast(summary, '✅ Sample loaded', 15);
  } catch (err) {
    var message = err && err.message ? err.message : String(err);
    try { SpreadsheetApp.getUi().alert('Domain Enrich sample: ' + message); } catch (e) {}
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
 * Clears result columns in Domains (B:X) and every signal row, keeping your
 * domain list, settings and API key.
 */
function clearDomainEnrichResults() {
  var ui = SpreadsheetApp.getUi();
  var response = ui.alert('Clear results?', 'This clears the result columns in Domains (domains in column A stay) and the Signals sheet rows.', ui.ButtonSet.YES_NO);
  if (response !== ui.Button.YES) return;

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheets = ensureSheets_(ss);

  var lastRow = Math.max(2, sheets.domains.getLastRow());
  sheets.domains.getRange(2, DOMAIN_RESULT_FIRST_COL, lastRow - 1, DOMAIN_COL_COUNT - 1).clearContent();

  var lastSignalRow = sheets.signals.getLastRow();
  if (lastSignalRow > 1) {
    sheets.signals.getRange(2, 1, lastSignalRow - 1, SIGNAL_HEADERS.length).clearContent();
  }
  writeLastRun_('');
  ss.toast('Results cleared. Your domain list and settings were kept.', '🧩 Domain Enrich', 5);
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

function callDomainEnrich_(domains, settings) {
  var provider = PROVIDERS[settings.providerKey] || PROVIDERS.rapidapi;
  var params = [
    'domains=' + encodeURIComponent(domains.join(',')),
    'includeDns=' + (settings.includeDns ? 'true' : 'false'),
    'includeTls=' + (settings.includeTls ? 'true' : 'false'),
    'includeWebsite=' + (settings.includeWebsite ? 'true' : 'false'),
    'includeTechStack=' + (settings.includeTechStack ? 'true' : 'false'),
    'includeContacts=' + (settings.includeContacts ? 'true' : 'false'),
    'includeAssets=' + (settings.includeAssets ? 'true' : 'false'),
    'includeSubdomains=' + (settings.includeSubdomains ? 'true' : 'false'),
    'maxSans=' + encodeURIComponent(String(settings.maxSans))
  ];

  return callApi_(provider, settings, ENRICH_PATH + '?' + params.join('&'));
}

function directClosedMessage_() {
  return 'Direct hub calls are closed: since Smart Data API v1.8.4 (2026-12-28) /v1/domain-enrich and /v1/domain-enrich/sample are gateway-only, ' +
    'so a direct call to hub.celldc.top without the gateway secret answers HTTP 401 gateway_secret_required. ' +
    'Pick RapidAPI or API.market in Settings!B3 and paste your key in Settings!B2 (or menu → 🔑 Save API key privately…). ' +
    'No subscription yet? Free plans: ' + PROVIDERS.rapidapi.signup + ' (BASIC, 100 requests/month) or ' + PROVIDERS.apimarket.signup + ' (Free Trial). ' +
    'Pay per call without a key: https://hub.celldc.top/apps/smart-data-api/x402/domain-enrich ($0.01 USDC on Base).';
}

function sampleNeedsKeyMessage_() {
  return 'The sample endpoint is gateway-only now (Smart Data API v1.8.4): it needs your RapidAPI or API.market key just like a normal call. ' +
    'Paste your key in Settings!B2 (or menu → 🔑 Save API key privately…) and pick the matching Marketplace in Settings!B3. ' +
    'Free plans: RapidAPI BASIC (100 requests/month) or API.market Free Trial. ' +
    'Pay per call without a key: https://hub.celldc.top/apps/smart-data-api/x402/domain-enrich ($0.01 USDC on Base).';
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
  if (!detail && resp && resp.text) detail = String(resp.text).slice(0, 200);
  if (code === 'gateway_secret_required') {
    return 'The domain-enrich hub routes are gateway-only (Smart Data API v1.8.4): a direct call without the gateway secret returns HTTP 401 gateway_secret_required. ' +
      'Use the RapidAPI or API.market gateway URL with your key (Settings!B3 = RapidAPI or API.market, key in Settings!B2), ' +
      'or pay per call at https://hub.celldc.top/apps/smart-data-api/x402/domain-enrich ($0.01 USDC on Base).';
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
  return 'API error (HTTP ' + resp.code + '): ' + (detail || 'no details');
}

/* ----------------------------- sheet helpers ----------------------------- */

function readDomainRows_(domainsSheet) {
  var lastRow = domainsSheet.getLastRow();
  var rows = [];
  var lastDomainRow = 1;
  if (lastRow >= 2) {
    var values = domainsSheet.getRange(2, DOMAIN_FIRST_COL, lastRow - 1, 1).getValues();
    for (var i = 0; i < values.length; i++) {
      var raw = values[i][0];
      if (raw === null || raw === undefined) continue;
      var domain = String(raw).trim();
      if (!domain) continue;
      rows.push({ rowNumber: i + 2, domain: domain });
      lastDomainRow = i + 2;
    }
  }
  return { rows: rows, lastDomainRow: lastDomainRow };
}

function normalizeKey_(value) {
  return String(value === null || value === undefined ? '' : value)
    .trim()
    .toLowerCase()
    .replace(/^[a-z][a-z0-9+.-]*:\/\//, '')
    .replace(/[?#].*$/, '')
    .replace(/\/.*$/, '')
    .replace(/\.$/, '')
    .replace(/\s+/g, '');
}

function looksLikeDomain_(value) {
  var d = normalizeKey_(value);
  if (!d) return false;
  if (d === 'localhost') return false;
  if (d.indexOf('..') !== -1 || d.charAt(0) === '.' || d.charAt(d.length - 1) === '.') return false;
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(d)) return false;       // IPv4 literal
  if (d.indexOf(':') !== -1 || d.indexOf('[') !== -1) return false; // IPv6 literal / port
  if (/\.(local|internal)$/.test(d)) return false;
  if (d.indexOf('.') === -1) return false;
  return true;
}

function resultKeys_(r) {
  var keys = [];
  [r.input, r.domain, r.url].forEach(function (v) {
    var k = normalizeKey_(v);
    if (k && keys.indexOf(k) === -1) keys.push(k);
  });
  return keys;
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
  var s = String(text || '').trim();
  return s.replace(/^•\s*/, '');
}

function numOrBlank_(v) {
  return (v === null || v === undefined || v === '') ? '' : v;
}

function mailProviderText_(d) {
  if (!d) return '';
  var p = d.mailProvider || {};
  var parts = [];
  if (p.name) parts.push(p.name);
  var more = Array.isArray(d.mailProviders) ? d.mailProviders : [];
  more.forEach(function (x) {
    if (x && x.name && parts.indexOf(x.name) === -1) parts.push(x.name);
  });
  return parts.join(', ');
}

function namesOf_(arr) {
  var out = [];
  (Array.isArray(arr) ? arr : []).forEach(function (x) {
    if (!x) return;
    var n = x.name || x.id || '';
    if (n && out.indexOf(n) === -1) out.push(n);
  });
  return out;
}

function spfText_(spf) {
  if (!spf || !spf.found) return 'No';
  var bits = ['Yes'];
  if (spf.allPolicy) bits.push('(' + spf.allPolicy + ')');
  var n = Array.isArray(spf.providers) ? spf.providers.length : 0;
  if (n) bits.push('· ' + n + ' providers');
  return bits.join(' ');
}

function dmarcText_(dmarc) {
  if (!dmarc || !dmarc.found) return 'No';
  if (!dmarc.policy) return 'found';
  if (dmarc.pct !== null && dmarc.pct !== undefined && dmarc.pct !== 100) return dmarc.policy + ' (' + dmarc.pct + '%)';
  return dmarc.policy;
}

function dkimText_(dkim) {
  var out = [];
  (Array.isArray(dkim) ? dkim : []).forEach(function (x) {
    if (!x) return;
    var s = x.selector || '?';
    if (x.provider) s += ' · ' + x.provider;
    if (x.recordType && x.recordType !== 'TXT') s += ' (' + x.recordType + ')';
    out.push(s);
  });
  return out.join(', ');
}

function caaText_(caa) {
  var out = [];
  (Array.isArray(caa) ? caa : []).forEach(function (c) {
    if (c && (c.tag === 'issue' || c.tag === 'issuewild') && c.value && out.indexOf(c.value) === -1) out.push(c.value);
  });
  return out.join(', ');
}

function techStackText_(r) {
  if (Array.isArray(r.techStackNames) && r.techStackNames.length) return r.techStackNames.join(', ');
  var out = [];
  (Array.isArray(r.techStack) ? r.techStack : []).forEach(function (t) {
    if (t && t.name && out.indexOf(t.name) === -1) out.push(t.name);
  });
  return out.join(', ');
}

function saasSignalNames_(signals) {
  var out = [];
  (Array.isArray(signals) ? signals : []).forEach(function (s) {
    if (s && s.name && out.indexOf(s.name) === -1) out.push(s.name);
  });
  return out;
}

function subdomainText_(subs) {
  var out = [];
  (Array.isArray(subs) ? subs : []).forEach(function (s) {
    if (!s) return;
    var host = s.host || s.subdomain || '';
    if (!host) return;
    if (s.service) out.push(host + ' → ' + s.service + (s.target ? ' (' + s.target + ')' : ''));
    else out.push(host + ' → ' + (s.target || ''));
  });
  return out.join(', ');
}

function socialText_(links) {
  var out = [];
  (Array.isArray(links) ? links : []).forEach(function (l) {
    if (!l) return;
    if (l.url) out.push(l.url);
    else if (l.platform) out.push(l.platform + (l.handle ? ' @' + l.handle : ''));
  });
  return out.join(', ');
}

function robotsSitemapText_(assets) {
  if (!assets) return '';
  var parts = [];
  var r = assets.robotsTxt || {};
  if (r.exists === true) parts.push('robots OK');
  else if (r.exists === false) parts.push('robots none');
  else if (r.error) parts.push('robots n/a (' + (r.error.code || 'error') + ')');
  var s = assets.sitemap || {};
  if (s.exists === true) parts.push('sitemap ' + (s.urlCount !== null && s.urlCount !== undefined ? fmtInt_(s.urlCount) + ' URLs' : 'OK') + (s.isIndex ? ' (index)' : ''));
  else if (s.exists === false) parts.push('sitemap none');
  else if (s.error) parts.push('sitemap n/a (' + (s.error.code || 'error') + ')');
  return parts.join(' · ');
}

function piiNote_(pii) {
  if (!pii) return '';
  var bits = [];
  if (pii.personalEmailsRemoved > 0) bits.push('removed ' + pii.personalEmailsRemoved + ' personal email(s)');
  if (pii.thirdPartyEmailsSkipped > 0) bits.push('skipped ' + pii.thirdPartyEmailsSkipped + ' third-party email(s)');
  if (pii.freeMailSkipped > 0) bits.push('skipped ' + pii.freeMailSkipped + ' free-mail email(s)');
  if (pii.noReplySkipped > 0) bits.push('skipped ' + pii.noReplySkipped + ' no-reply email(s)');
  return bits.length ? 'PII filter: ' + bits.join(', ') + '.' : '';
}

function blankDomainRow_(domain, status, note, now) {
  var row = [];
  for (var i = 0; i < DOMAIN_COL_COUNT; i++) row.push('');
  row[0] = domain;
  row[1] = status;
  row[22] = note || '';
  row[23] = now;
  return row;
}

function domainRow_(domainInput, r, complete, warnings, now) {
  var out = blankDomainRow_(domainInput, 'OK', '', now);
  if (!r) return blankDomainRow_(domainInput, 'Error', 'Empty result.', now);

  if (r.ok !== true) {
    var err = r.error || {};
    out[1] = 'Error: ' + (err.code || 'failed');
    out[16] = r.url || '';
    var errNotes = [err.message || err.code || 'The domain could not be enriched.'];
    (warnings || []).forEach(function (x) { errNotes.push(x); });
    out[22] = errNotes.join(' ');
    return out;
  }

  var d = r.dns || {};
  var t = r.tls || {};
  var w = r.website || {};
  var a = r.assets || {};
  var c = r.contacts || {};
  var meta = w.meta || {};
  var saasNames = saasSignalNames_(d.saasSignals);

  out[1] = complete ? 'OK' : 'OK (partial)';
  out[2] = mailProviderText_(d);
  out[3] = namesOf_(d.mailGateways).join(', ');
  out[4] = spfText_(d.spf);
  out[5] = dmarcText_(d.dmarc);
  out[6] = dkimText_(d.dkim);
  out[7] = d.dnsProvider && d.dnsProvider.name ? d.dnsProvider.name : '';
  out[8] = caaText_(d.caa);
  out[9] = techStackText_(r);
  out[10] = saasNames.join(', ');
  out[11] = saasNames.length;
  out[12] = subdomainText_(d.subdomains);
  out[13] = t.issuerOrg || t.issuerCN || '';
  out[14] = fmtDate_(t.validTo);
  out[15] = numOrBlank_(t.daysUntilExpiry);
  out[16] = w.finalUrl || r.url || '';
  out[17] = numOrBlank_(w.status);
  out[18] = meta.title || '';
  out[19] = socialText_(r.socialLinks);
  out[20] = Array.isArray(c.businessEmails) ? c.businessEmails.join(', ') : '';
  out[21] = robotsSitemapText_(a);

  var noteParts = [];
  if (!complete) {
    noteParts.push('Partial response (complete=false): another domain in this API call failed or the 24-second budget was reached — retry later.');
  }
  (warnings || []).forEach(function (x) { noteParts.push(x); });
  var pii = piiNote_(c.piiFilter);
  if (pii) noteParts.push(pii);
  out[22] = noteParts.join(' ');
  return out;
}

function signalRow_(domain, s) {
  return [
    domain || '',
    (s && s.name) || '',
    (s && s.category) || '',
    (s && s.source) || '',
    (s && s.evidence) || ''
  ];
}

function writeSignalRows_(signalsSheet, rows) {
  var lastRow = signalsSheet.getLastRow();
  if (lastRow > 1) {
    signalsSheet.getRange(2, 1, lastRow - 1, SIGNAL_HEADERS.length).clearContent();
  }
  if (!rows.length) return 0;
  var needed = rows.length + 1;
  if (signalsSheet.getMaxRows() < needed) {
    signalsSheet.insertRowsAfter(signalsSheet.getMaxRows(), needed - signalsSheet.getMaxRows());
  }
  signalsSheet.getRange(2, 1, rows.length, SIGNAL_HEADERS.length).setValues(rows);
  // Keep the domain column as plain text on newly inserted rows.
  signalsSheet.getRange(2, 1, rows.length, 1).setNumberFormat('@');
  signalsSheet.getRange(2, 1, rows.length, SIGNAL_HEADERS.length).setWrap(false);
  return rows.length;
}
