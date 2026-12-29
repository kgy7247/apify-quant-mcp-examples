/**
 * SaaS Pricing & Changelog Monitor → Google Sheets (no-code template)
 * ==================================================================
 * Paste this whole file into a Google Sheet's Apps Script editor
 * (Extensions → Apps Script), save, reload the sheet, then use the
 * "🧩 SaaS Monitor" menu that appears next to Help.
 *
 * What it does
 *   1. Read competitor SaaS domains from the "Domains" sheet, column A
 *      (e.g. linear.app, supabase.com, https://posthog.com/pricing).
 *   2. Call the SaaS Pricing & Changelog Monitor API once per domain
 *      (GET /v1/saas-monitor — one domain per call).
 *   3. Fill the Domains sheet with, per domain: the auto-discovered pricing
 *      page, plan tiers & prices, billing hints, pricingHash, changelog page
 *      & RSS/Atom feed, latest changelog entries, changelogHash, llms.txt
 *      presence and change flags.
 *   4. Keep the last seen pricingHash / changelogHash in the Domains row
 *      (that is the state). On the next run the previous hashes are sent to
 *      the API as previousHash / previousChangelogHash, so the API reports
 *      pricing.changed / changelog.changed (true = the hash differs).
 *   5. Append every detected change (old hash → new hash) to the "Changes"
 *      sheet and, if you set a Slack incoming webhook URL in Settings!B10,
 *      post a Slack alert. Optional "Plans" and "Changelog" sheets list the
 *      full tiers and changelog items.
 *
 * API access (pick one in Settings!B3)
 *   • RapidAPI  — https://rapidapi.com/김건엽/api/saas-pricing-changelog-monitor-api
 *                 (free plan: 100 requests/month; header x-rapidapi-key)
 *   • API.market — https://api.market/store/smart-data-api
 *                 (header x-api-market-key; product slug saas-monitor-api — Live on API.market)
 *
 * Gateway-only since Smart Data API v1.8.4 (2026-12-29 guard expansion)
 *   The hub's /v1/saas-monitor and /v1/saas-monitor/sample routes on
 *   https://hub.celldc.top/apps/smart-data-api only accept requests that come
 *   through the API.market or RapidAPI gateway. A direct hub call without the
 *   gateway secret answers HTTP 401 gateway_secret_required, so this template
 *   no longer calls the hub directly: pick RapidAPI or API.market in
 *   Settings!B3 and enter your key. A sheet still set to Direct shows a clear
 *   error instead of making the call. No subscription? Pay per call at
 *   https://hub.celldc.top/apps/smart-data-api/x402/saas-monitor
 *   ($0.01 USDC on Base; needs an x402-capable client — not wired in here).
 *
 * Sample test
 *   Menu → 🧪 Sample test (fixed linear.app) calls your marketplace gateway's
 *   /v1/saas-monitor/sample path with your key (fixed domain linear.app) and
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
var PLANS_SHEET = 'Plans';
var CHANGELOG_SHEET = 'Changelog';
var CHANGES_SHEET = 'Changes';

var MONITOR_PATH = '/v1/saas-monitor';
var SAMPLE_PATH = '/v1/saas-monitor/sample'; // gateway-only since the 2026-12-29 guard — called via the selected marketplace
var KEY_PROPERTY = 'SAAS_MONITOR_API_KEY';

var PROVIDERS = {
  rapidapi: {
    label: 'RapidAPI',
    baseUrl: 'https://saas-pricing-changelog-monitor-api.p.rapidapi.com',
    keyHeader: 'x-rapidapi-key',
    hostHeader: 'x-rapidapi-host',
    host: 'saas-pricing-changelog-monitor-api.p.rapidapi.com',
    needsKey: true,
    signup: 'https://rapidapi.com/김건엽/api/saas-pricing-changelog-monitor-api'
  },
  apimarket: {
    label: 'API.market',
    baseUrl: 'https://prod.api.market/api/v1/smart-data-api/saas-monitor-api',
    keyHeader: 'x-api-market-key',
    hostHeader: null,
    host: null,
    needsKey: true,
    signup: 'https://api.market/store/smart-data-api'
  },
  // Kept only so a sheet that still says "Direct" gets a clear, local error.
  // The hub is gateway-only since Smart Data API v1.8.4: a direct call to
  // /v1/saas-monitor or /v1/saas-monitor/sample without the gateway secret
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
  'Domain',            // A  0
  'Status',            // B  1
  'Site title',        // C  2
  'Pricing page',      // D  3
  'Plan count',        // E  4
  'Pricing tiers',     // F  5
  'Billing hints',     // G  6
  'Pricing hash',      // H  7  ← stored state (sent back as previousHash)
  'Pricing changed',   // I  8
  'Changelog page',    // J  9
  'Feed / source',     // K  10
  'Latest release',    // L  11
  'Latest changelog',  // M  12
  'Changelog hash',    // N  13 ← stored state (sent back as previousChangelogHash)
  'Changelog changed', // O  14
  'llms.txt',          // P  15
  'Notes',             // Q  16
  'Last checked'       // R  17
];
var DOMAIN_FIRST_COL = 1;                       // column A
var DOMAIN_RESULT_FIRST_COL = 2;                // column B
var DOMAIN_COL_COUNT = DOMAIN_HEADERS.length;   // 18 → A..R
var COL_PRICING_HASH = 8;                       // 1-based → H
var COL_CHANGELOG_HASH = 14;                    // 1-based → N

var PLAN_HEADERS = [
  'Domain',
  'Tier',
  'Price',
  'Currency',
  'Period',
  'Period text',
  'Price text',
  'Billing note',
  'Custom',
  'Inferred'
];

var CHANGELOG_HEADERS = [
  'Domain',
  'Date',
  'Title',
  'URL',
  'Summary'
];

var CHANGE_HEADERS = [
  'Detected at',
  'Domain',
  'Change type',
  'Previous hash',
  'New hash',
  'Summary'
];

var LAST_RUN_ROW = 22; // Settings!B22

/* --------------------------------- menu --------------------------------- */

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('🧩 SaaS Monitor')
    .addItem('1. Set up sheets (first time)', 'setupSaasMonitor')
    .addItem('▶ Run SaaS Monitor', 'runSaasMonitor')
    .addItem('🧪 Sample test (fixed linear.app)', 'runSaasMonitorSample')
    .addItem('🔑 Save API key privately…', 'saveApiKeyPrivately')
    .addItem('Clear results', 'clearSaasMonitorResults')
    .addToUi();
}

/* ------------------------------- setup -------------------------------- */

/**
 * Creates the Settings / Domains / Plans / Changelog / Changes sheets with
 * headers, defaults, a Marketplace dropdown and the domain column formatted
 * as plain text. Safe to run again: it never overwrites existing settings or
 * data.
 */
function setupSaasMonitor() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  ensureSheets_(ss);
  ss.toast('Sheets ready: Settings, Domains, Plans, Changelog, Changes.', '🧩 SaaS Monitor', 5);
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

  var plans = ss.getSheetByName(PLANS_SHEET);
  if (!plans) {
    plans = ss.insertSheet(PLANS_SHEET);
    initPlansSheet_(plans);
  } else if (String(plans.getRange(1, 1).getValue()).trim() === '') {
    initPlansSheet_(plans);
  }

  var changelog = ss.getSheetByName(CHANGELOG_SHEET);
  if (!changelog) {
    changelog = ss.insertSheet(CHANGELOG_SHEET);
    initChangelogSheet_(changelog);
  } else if (String(changelog.getRange(1, 1).getValue()).trim() === '') {
    initChangelogSheet_(changelog);
  }

  var changes = ss.getSheetByName(CHANGES_SHEET);
  if (!changes) {
    changes = ss.insertSheet(CHANGES_SHEET);
    initChangesSheet_(changes);
  } else if (String(changes.getRange(1, 1).getValue()).trim() === '') {
    initChangesSheet_(changes);
  }

  return { settings: settings, domains: domains, plans: plans, changelog: changelog, changes: changes };
}

function styleHeader_(sheet, headers) {
  var range = sheet.getRange(1, 1, 1, headers.length);
  range.setValues([headers]);
  range.setFontWeight('bold');
  range.setFontColor('#ffffff');
  range.setBackground('#0f766e');
  range.setWrap(true);
  sheet.setFrozenRows(1);
  sheet.setRowHeight(1, 36);
}

function initSettingsSheet_(sheet) {
  var rows = [
    ['SaaS Pricing & Changelog Monitor — Settings', '', ''],
    ['API key', '', 'Paste your RapidAPI (x-rapidapi-key) or API.market (x-api-market-key) key for the Marketplace you pick below. Required — the hub is gateway-only since Smart Data API v1.8.4 (direct calls answer HTTP 401 gateway_secret_required).'],
    ['Marketplace', 'RapidAPI', 'RapidAPI or API.market gateway (choose from the dropdown). Direct hub calls are closed — gateway-only since v1.8.4, HTTP 401 gateway_secret_required. Pay-per-call without a subscription: https://hub.celldc.top/apps/smart-data-api/x402/saas-monitor ($0.01 USDC on Base).'],
    ['Include pricing (TRUE/FALSE)', true, 'Auto-discover the pricing page and extract plan tiers, prices, billing hints, pricingHash and pricingTextHash.'],
    ['Include changelog (TRUE/FALSE)', true, 'Auto-discover the changelog page and its RSS/Atom feed and return the latest items + changelogHash.'],
    ['Include llms.txt (TRUE/FALSE)', true, 'Check /llms.txt (exists, title, summary, sections, link count) — an AI/agent-readiness signal.'],
    ['Max changelog items (1–10)', 5, 'How many changelog items are returned and hashed into changelogHash. Keep this value the same between runs — the hash covers the returned items.'],
    ['Write plan rows to Plans sheet (TRUE/FALSE)', true, 'One row per pricing tier (Domain, Tier, Price, Currency, Period, Price text, Billing note, Custom, Inferred) on the Plans sheet.'],
    ['Write changelog items to Changelog sheet (TRUE/FALSE)', true, 'One row per changelog item (Domain, Date, Title, URL, Summary) on the Changelog sheet.'],
    ['Slack incoming webhook URL (optional)', '', 'Optional. When a change is detected (pricingHash or changelogHash differs from the previous run), a short Slack alert is POSTed to this Incoming Webhook URL. Leave empty for no Slack alert.'],
    ['Custom pricing path (optional)', '', 'Optional, e.g. /plans — must be on the same host/root domain. Leave empty to auto-discover (/pricing, /plans, /price, homepage link).'],
    ['Custom changelog path (optional)', '', 'Optional, e.g. /releases — same host/root domain. Leave empty to auto-discover (/changelog, /releases, /updates, /blog/changelog, /whats-new, homepage link).'],
    ['Custom llms.txt path (optional)', '', 'Optional, e.g. /llms.txt — same host/root domain. Leave empty to check /llms.txt.'],
    ['', '', ''],
    ['HOW TO USE', '', ''],
    ['1', 'Paste your API key in cell B2 (yellow cell) — or use the menu: 🔑 Save API key privately… — and pick RapidAPI or API.market in B3.', ''],
    ['2', 'Type competitor SaaS domains in the Domains sheet, column A (e.g. linear.app, supabase.com, https://posthog.com/pricing).', ''],
    ['3', 'Menu: 🧩 SaaS Monitor → ▶ Run SaaS Monitor. Want to preview first? 🧪 Sample test (fixed linear.app) uses the same key.', ''],
    ['Note', 'One API call monitors one domain. Free plan = 100 calls/month → 100 domain checks/month (each check compares against the stored hashes).', ''],
    ['Note', 'The first run for a domain stores a baseline (Pricing changed / Changelog changed = Baseline). From the next run, Yes means the hash differs from the stored one — the old and new hashes are logged on the Changes sheet.', ''],
    ['Note', 'Public, keyless pages only: homepage, auto-discovered pricing page, changelog page + RSS/Atom feed, /llms.txt. No login, cookie, headless browser or API key is used.', ''],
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
  sheet.getRange('B7').setDataValidation(
    SpreadsheetApp.newDataValidation().requireNumberBetween(1, 10).build()
  );
  sheet.getRange('B10').setBackground('#e0f2fe').setNote('Optional Slack Incoming Webhook URL (https://hooks.slack.com/services/…). It is used only for change alerts — treat it like a password if you share the sheet.');
  sheet.getRange('A16:C22').setWrap(true);
  sheet.setColumnWidth(1, 330);
  sheet.setColumnWidth(2, 150);
  sheet.setColumnWidth(3, 620);
  sheet.setRowHeights(1, rows.length, 22);
  sheet.setRowHeight(1, 30);
  sheet.setRowHeights(19, 4, 46);
}

function initDomainsSheet_(sheet) {
  styleHeader_(sheet, DOMAIN_HEADERS);
  var maxData = Math.max(1, sheet.getMaxRows() - 1);
  // Domain column and hashes/text are plain text so Sheets does not interpret scraped text as formulas.
  sheet.getRange(2, 1, maxData, DOMAIN_COL_COUNT).setNumberFormat('@');
  sheet.getRange(2, 1, maxData, 1).setBackground('#e8f5e9');
  sheet.getRange(2, 1).setNote('Type one SaaS domain per row, e.g. linear.app, supabase.com or https://posthog.com/pricing (one domain per API call).');
  sheet.getRange(2, 5, maxData, 1).setNumberFormat('0'); // E Plan count
  var widths = [170, 150, 260, 250, 80, 420, 240, 300, 110, 250, 330, 120, 330, 300, 110, 170, 380, 130];
  for (var i = 0; i < widths.length; i++) sheet.setColumnWidth(i + 1, widths[i]);
  sheet.getRange(2, 6, maxData, 1).setWrap(true); // F Pricing tiers
  sheet.getRange(2, 7, maxData, 1).setWrap(true); // G Billing hints
  sheet.getRange(2, 11, maxData, 1).setWrap(true); // K Feed / source
  sheet.getRange(2, 17, maxData, 1).setWrap(true); // Q Notes
  sheet.getRange(1, 1, 1, DOMAIN_COL_COUNT).setWrap(true);
}

function initPlansSheet_(sheet) {
  styleHeader_(sheet, PLAN_HEADERS);
  var maxData = Math.max(1, sheet.getMaxRows() - 1);
  sheet.getRange(2, 1, maxData, PLAN_HEADERS.length).setNumberFormat('@');
  sheet.getRange(2, 3, maxData, 1).setNumberFormat('#,##0.##'); // Price
  var widths = [170, 150, 90, 80, 80, 130, 100, 120, 80, 80];
  for (var i = 0; i < widths.length; i++) sheet.setColumnWidth(i + 1, widths[i]);
}

function initChangelogSheet_(sheet) {
  styleHeader_(sheet, CHANGELOG_HEADERS);
  var maxData = Math.max(1, sheet.getMaxRows() - 1);
  sheet.getRange(2, 1, maxData, CHANGELOG_HEADERS.length).setNumberFormat('@');
  var widths = [170, 110, 380, 380, 560];
  for (var i = 0; i < widths.length; i++) sheet.setColumnWidth(i + 1, widths[i]);
  sheet.getRange(2, 5, maxData, 1).setWrap(true); // Summary
}

function initChangesSheet_(sheet) {
  styleHeader_(sheet, CHANGE_HEADERS);
  var maxData = Math.max(1, sheet.getMaxRows() - 1);
  sheet.getRange(2, 1, maxData, CHANGE_HEADERS.length).setNumberFormat('@');
  var widths = [150, 170, 120, 300, 300, 460];
  for (var i = 0; i < widths.length; i++) sheet.setColumnWidth(i + 1, widths[i]);
  sheet.getRange(2, 6, maxData, 1).setWrap(true); // Summary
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
  // v[0] API key, v[1] Marketplace, v[2] includePricing, v[3] includeChangelog,
  // v[4] includeLlmstxt, v[5] maxChangelogItems, v[6] writePlans, v[7] writeChangelog,
  // v[8] Slack webhook URL, v[9] pricingPath, v[10] changelogPath, v[11] llmsPath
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
    includePricing: toBool_(v[2][1], true),
    includeChangelog: toBool_(v[3][1], true),
    includeLlmstxt: toBool_(v[4][1], true),
    maxChangelogItems: clampInt_(v[5][1], 1, 10, 5),
    writePlans: toBool_(v[6][1], true),
    writeChangelogItems: toBool_(v[7][1], true),
    slackWebhook: String(v[8][1] || '').trim(),
    pricingPath: String(v[9][1] || '').trim(),
    changelogPath: String(v[10][1] || '').trim(),
    llmsPath: String(v[11][1] || '').trim()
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
 * Menu: ▶ Run SaaS Monitor
 * Reads competitor SaaS domains from Domains!A2:A, calls GET /v1/saas-monitor
 * once per domain (with the previous pricingHash / changelogHash stored in the
 * row, so the API reports changes) and writes the results back into the sheet.
 */
function runSaasMonitor() {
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

    var input = readTargetRows_(sheets.domains);
    if (!input.rows.length) {
      throw new Error('Add at least one SaaS domain in the Domains sheet, column A (e.g. linear.app).');
    }

    // Unique domains (case insensitive), keeping the stored hashes (state) from column H / N.
    var targets = [];
    var indexByKey = {};
    input.rows.forEach(function (row) {
      var key = normalizeKey_(row.domain);
      if (!key) return;
      if (indexByKey[key] !== undefined) {
        targets[indexByKey[key]].rowNumbers.push(row.rowNumber);
        return;
      }
      indexByKey[key] = targets.length;
      targets.push({
        key: key,
        invalid: !looksLikeDomain_(key),
        rowNumbers: [row.rowNumber],
        pricingHash: cleanHash_(row.pricingHash),
        changelogHash: cleanHash_(row.changelogHash)
      });
    });

    var recs = {};
    var changeRows = [];
    var changeObjects = [];
    var apiCalls = 0;
    var notes = [];
    var now = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm');

    for (var ti = 0; ti < targets.length; ti++) {
      var t = targets[ti];
      if (t.invalid) continue;
      ss.toast(
        'Monitoring ' + (ti + 1) + ' of ' + targets.length + ': ' + t.key + '… (call ' + (apiCalls + 1) + ')',
        '🧩 SaaS Monitor', 15
      );
      apiCalls++;
      var resp = callSaasMonitor_(t.key, t, settings);

      if (resp.code === 401 || resp.code === 403 || resp.code === 429) {
        throw new Error(apiErrorMessage_(resp, settings) + ' (' + provider.label + ')');
      }
      if (resp.code !== 200 || !resp.body || resp.body.ok !== true) {
        var msg = apiErrorMessage_(resp, settings);
        var errCode = (resp.body && resp.body.error && resp.body.error.code) || ('HTTP ' + resp.code);
        recs[t.key] = { error: msg, errorStatus: 'Error: ' + errCode };
        notes.push('Call for ' + t.key + ' failed: ' + msg);
        if (ti < targets.length - 1) Utilities.sleep(600);
        continue;
      }

      var body = resp.body;
      var pricing = body.pricing || null;
      var changelog = body.changelog || null;
      var freshPricingHash = pricing && pricing.found ? String(pricing.pricingHash || body.pricingHash || '') : '';
      var freshChangelogHash = changelog && changelog.found ? String(changelog.changelogHash || body.changelogHash || '') : '';

      var rec = {
        body: body,
        pricingHash: freshPricingHash,
        changelogHash: freshChangelogHash,
        pricingChanged: pricing && pricing.found ? changeText_(pricing.changed, t.pricingHash, freshPricingHash) : 'n/a',
        changelogChanged: changelog && changelog.found ? changeText_(changelog.changed, t.changelogHash, freshChangelogHash) : 'n/a'
      };
      recs[t.key] = rec;

      // Change log + Slack alert objects (only real changes after a stored baseline).
      if (rec.pricingChanged === 'Yes') {
        var pSummary = pricingTiersText_(pricing);
        var pPrev = t.pricingHash;
        var pNew = freshPricingHash;
        changeRows.push([now, t.key, 'Pricing', pPrev, pNew, pSummary]);
        changeObjects.push({ domain: t.key, type: 'Pricing', summary: pSummary });
      }
      if (rec.changelogChanged === 'Yes') {
        var cSummary = latestChangelogText_(changelog);
        var cPrev = t.changelogHash;
        var cNew = freshChangelogHash;
        changeRows.push([now, t.key, 'Changelog', cPrev, cNew, cSummary]);
        changeObjects.push({ domain: t.key, type: 'Changelog', summary: cSummary });
      }

      if (ti < targets.length - 1) Utilities.sleep(600);
    }

    // Write the Domains sheet (one row per input row, in the original row order).
    var toWrite = [];
    var okCount = 0;
    var errCount = 0;
    input.rows.forEach(function (row) {
      var key = normalizeKey_(row.domain);
      var prev = { pricingHash: cleanHash_(row.pricingHash), changelogHash: cleanHash_(row.changelogHash) };
      var out;
      if (!key) {
        out = blankDomainRow_(row.domain, 'Error', 'Empty domain.', now, prev);
      } else if (indexByKey[key] === undefined) {
        out = blankDomainRow_(row.domain, 'Error', 'No result returned.', now, prev);
      } else {
        var t = targets[indexByKey[key]];
        if (t.invalid) {
          out = blankDomainRow_(row.domain, 'Error: invalid_domain',
            'Invalid domain — enter a public hostname like linear.app (no IP address, localhost or .local / .internal name).',
            now, prev);
        } else {
          var rec = recs[key];
          if (!rec) out = blankDomainRow_(row.domain, 'Error', 'No result returned.', now, prev);
          else if (rec.error) out = blankDomainRow_(row.domain, rec.errorStatus || 'Error', rec.error, now, prev);
          else out = domainRow_(row.domain, rec, prev, now);
        }
      }
      if (String(out[1]).indexOf('OK') === 0) okCount++; else errCount++;
      toWrite.push({ rowNumber: row.rowNumber, values: out });
    });

    toWrite.forEach(function (r) {
      sheets.domains.getRange(r.rowNumber, DOMAIN_FIRST_COL, 1, DOMAIN_COL_COUNT).setValues([r.values]);
    });

    // Plans + Changelog sheets (replaced on each run — only for OK results).
    var planRows = [];
    var changelogRows = [];
    targets.forEach(function (t) {
      if (t.invalid) return;
      var rec = recs[t.key];
      if (!rec || !rec.body) return;
      var body = rec.body;
      if (settings.writePlans && body.pricing && body.pricing.found && Array.isArray(body.pricing.plans)) {
        body.pricing.plans.forEach(function (p) { planRows.push(planRow_(t.key, p)); });
      }
      if (settings.writeChangelogItems && body.changelog && body.changelog.found && Array.isArray(body.changelog.items)) {
        body.changelog.items.forEach(function (item) { changelogRows.push(changelogRow_(t.key, item)); });
      }
    });
    var planCount = writePlanRows_(sheets.plans, planRows);
    var changelogCount = writeChangelogRows_(sheets.changelog, changelogRows);

    // Append detected changes to the Changes sheet.
    if (changeRows.length) appendChangeRows_(sheets.changes, changeRows);

    // Optional Slack alert.
    if (changeObjects.length && settings.slackWebhook) {
      var slackCode = postSlack_(settings.slackWebhook, slackMessage_(changeObjects, now));
      if (slackCode < 200 || slackCode >= 300) {
        notes.push('Slack alert failed (HTTP ' + slackCode + ') — check the Incoming Webhook URL in Settings!B10.');
      }
    }

    var summary = now + ' — ' + input.rows.length + ' domain(s): ' + okCount + ' OK, ' + errCount +
      ' error(s); ' + apiCalls + ' API call(s); ' + changeRows.length + ' change(s); ' +
      planCount + ' plan row(s); ' + changelogCount + ' changelog item(s).';
    writeLastRun_(summary);
    ss.toast(summary, '✅ SaaS Monitor finished', 15);
    if (notes.length) {
      SpreadsheetApp.getUi().alert('Some API calls had problems:\n\n' + notes.join('\n'));
    }
  } catch (err) {
    var message = err && err.message ? err.message : String(err);
    try { SpreadsheetApp.getUi().alert('SaaS Monitor: ' + message); } catch (e) {}
    writeLastRun_('Failed: ' + message);
  }
}

/**
 * Menu: 🧪 Sample test (fixed linear.app)
 * Calls your marketplace gateway's /v1/saas-monitor/sample path with the key
 * from Settings (fixed domain linear.app), writes one row in Domains + the
 * sample's plan tiers in Plans + changelog items in Changelog. The hub is
 * gateway-only since the 2026-12-29 guard expansion (Smart Data API v1.8.4),
 * so the sample goes through RapidAPI or API.market exactly like a normal call
 * (a direct hub call without the gateway secret would answer HTTP 401
 * gateway_secret_required — this function never calls the hub directly).
 */
function runSaasMonitorSample() {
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
    ss.toast('Loading the sample (fixed linear.app)…', '🧩 SaaS Monitor', 10);
    var resp = callApi_(provider, settings, SAMPLE_PATH);
    if (resp.code !== 200 || !resp.body || resp.body.ok !== true) {
      throw new Error('Sample call failed: ' + apiErrorMessage_(resp, settings));
    }
    var body = resp.body;
    var domain = body.domain || body.input || 'linear.app';
    var now = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm');

    // Use the row that already has this domain, otherwise the first empty row.
    var input = readTargetRows_(sheets.domains);
    var targetRow = null;
    var prev = { pricingHash: '', changelogHash: '' };
    var wanted = [normalizeKey_(domain)];
    input.rows.forEach(function (row) {
      if (targetRow === null && wanted.indexOf(normalizeKey_(row.domain)) !== -1) {
        targetRow = row.rowNumber;
        prev = { pricingHash: cleanHash_(row.pricingHash), changelogHash: cleanHash_(row.changelogHash) };
      }
    });
    if (targetRow === null) {
      targetRow = input.lastDomainRow + 1;
      sheets.domains.getRange(targetRow, DOMAIN_FIRST_COL).setValue(domain);
    }

    var pricing = body.pricing || null;
    var changelog = body.changelog || null;
    var freshPricingHash = pricing && pricing.found ? String(pricing.pricingHash || body.pricingHash || '') : '';
    var freshChangelogHash = changelog && changelog.found ? String(changelog.changelogHash || body.changelogHash || '') : '';
    var rec = {
      body: body,
      pricingHash: freshPricingHash,
      changelogHash: freshChangelogHash,
      pricingChanged: pricing && pricing.found ? changeText_(pricing.changed, prev.pricingHash, freshPricingHash) : 'n/a',
      changelogChanged: changelog && changelog.found ? changeText_(changelog.changed, prev.changelogHash, freshChangelogHash) : 'n/a'
    };
    var out = domainRow_(domain, rec, prev, now);
    out[1] = 'OK (sample)';
    out[16] = trimNote_(String(out[16] || '') + ' Sample endpoint: fixed domain linear.app, called through the ' + provider.label + ' gateway.').replace(/^\s+/, '');
    sheets.domains.getRange(targetRow, DOMAIN_FIRST_COL, 1, DOMAIN_COL_COUNT).setValues([out]);

    var planRows = [];
    (pricing && Array.isArray(pricing.plans) ? pricing.plans : []).forEach(function (p) { planRows.push(planRow_(domain, p)); });
    var changelogRows = [];
    (changelog && Array.isArray(changelog.items) ? changelog.items : []).forEach(function (item) { changelogRows.push(changelogRow_(domain, item)); });
    var planCount = writePlanRows_(sheets.plans, planRows);
    var changelogCount = writeChangelogRows_(sheets.changelog, changelogRows);

    var summary = now + ' — sample loaded for ' + domain + ' at Domains row ' + targetRow +
      ' (' + planCount + ' plan row(s), ' + changelogCount + ' changelog item(s), 1 ' + provider.label + ' gateway request).';
    writeLastRun_(summary);
    ss.toast(summary, '✅ Sample loaded', 15);
  } catch (err) {
    var message = err && err.message ? err.message : String(err);
    try { SpreadsheetApp.getUi().alert('SaaS Monitor sample: ' + message); } catch (e) {}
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
 * Clears result columns in Domains (B:R), the Plans and Changelog sheets,
 * keeping your domain list, settings, API key and the Changes history.
 */
function clearSaasMonitorResults() {
  var ui = SpreadsheetApp.getUi();
  var response = ui.alert('Clear results?', 'This clears the result columns in Domains (domains in column A stay, stored hashes are reset), the Plans sheet, and the Changelog sheet. The Changes history is kept.', ui.ButtonSet.YES_NO);
  if (response !== ui.Button.YES) return;

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheets = ensureSheets_(ss);

  var lastRow = Math.max(2, sheets.domains.getLastRow());
  sheets.domains.getRange(2, DOMAIN_RESULT_FIRST_COL, lastRow - 1, DOMAIN_COL_COUNT - 1).clearContent();

  clearDataRows_(sheets.plans, PLAN_HEADERS.length);
  clearDataRows_(sheets.changelog, CHANGELOG_HEADERS.length);

  writeLastRun_('');
  ss.toast('Results cleared. Your domain list, settings and change history were kept.', '🧩 SaaS Monitor', 5);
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

function callSaasMonitor_(domain, target, settings) {
  var provider = PROVIDERS[settings.providerKey] || PROVIDERS.rapidapi;
  var params = [
    'domain=' + encodeURIComponent(domain),
    'includePricing=' + (settings.includePricing ? 'true' : 'false'),
    'includeChangelog=' + (settings.includeChangelog ? 'true' : 'false'),
    'includeLlmstxt=' + (settings.includeLlmstxt ? 'true' : 'false'),
    'maxChangelogItems=' + encodeURIComponent(String(settings.maxChangelogItems))
  ];
  if (settings.includePricing && target.pricingHash) {
    params.push('previousHash=' + encodeURIComponent(target.pricingHash));
  }
  if (settings.includeChangelog && target.changelogHash) {
    params.push('previousChangelogHash=' + encodeURIComponent(target.changelogHash));
  }
  if (settings.pricingPath) params.push('pricingPath=' + encodeURIComponent(settings.pricingPath));
  if (settings.changelogPath) params.push('changelogPath=' + encodeURIComponent(settings.changelogPath));
  if (settings.llmsPath) params.push('llmsPath=' + encodeURIComponent(settings.llmsPath));

  return callApi_(provider, settings, MONITOR_PATH + '?' + params.join('&'));
}

function directClosedMessage_() {
  return 'Direct hub calls are closed: since Smart Data API v1.8.4 (2026-12-29 guard expansion) /v1/saas-monitor and /v1/saas-monitor/sample are gateway-only, ' +
    'so a direct call to hub.celldc.top without the gateway secret answers HTTP 401 gateway_secret_required. ' +
    'Pick RapidAPI or API.market in Settings!B3 and paste your key in Settings!B2 (or menu → 🔑 Save API key privately…). ' +
    'No subscription yet? Free plans: ' + PROVIDERS.rapidapi.signup + ' (BASIC, 100 requests/month) or ' + PROVIDERS.apimarket.signup + ' (Free Trial). ' +
    'Pay per call without a key: https://hub.celldc.top/apps/smart-data-api/x402/saas-monitor ($0.01 USDC on Base).';
}

function sampleNeedsKeyMessage_() {
  return 'The sample endpoint is gateway-only now (Smart Data API v1.8.4): it needs your RapidAPI or API.market key just like a normal call. ' +
    'Paste your key in Settings!B2 (or menu → 🔑 Save API key privately…) and pick the matching Marketplace in Settings!B3. ' +
    'Free plans: RapidAPI BASIC (100 requests/month) or API.market Free Trial. ' +
    'Pay per call without a key: https://hub.celldc.top/apps/smart-data-api/x402/saas-monitor ($0.01 USDC on Base).';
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
    return 'The saas-monitor hub routes are gateway-only (Smart Data API v1.8.4): a direct call without the gateway secret returns HTTP 401 gateway_secret_required. ' +
      'Use the RapidAPI or API.market gateway URL with your key (Settings!B3 = RapidAPI or API.market, key in Settings!B2), ' +
      'or pay per call at https://hub.celldc.top/apps/smart-data-api/x402/saas-monitor ($0.01 USDC on Base).';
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
  if (resp.code === 502 || resp.code === 504) {
    return 'Domain could not be reached (HTTP ' + resp.code + (code ? ' ' + code : '') + '): ' + (detail || 'DNS lookup failed or the deadline was exceeded.');
  }
  return 'API error (HTTP ' + resp.code + '): ' + (detail || 'no details');
}

/* ----------------------------- sheet helpers ----------------------------- */

function readTargetRows_(domainsSheet) {
  var lastRow = domainsSheet.getLastRow();
  var rows = [];
  var lastDomainRow = 1;
  if (lastRow >= 2) {
    var values = domainsSheet.getRange(2, 1, lastRow - 1, DOMAIN_COL_COUNT).getValues();
    for (var i = 0; i < values.length; i++) {
      var raw = values[i][0];
      if (raw === null || raw === undefined) continue;
      var domain = String(raw).trim();
      if (!domain) continue;
      rows.push({
        rowNumber: i + 2,
        domain: domain,
        pricingHash: values[i][COL_PRICING_HASH - 1],
        changelogHash: values[i][COL_CHANGELOG_HASH - 1]
      });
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

function normalizedHash_(h) {
  return String(h === null || h === undefined ? '' : h).trim().toLowerCase().replace(/^sha256:/, '');
}

function cleanHash_(h) {
  var s = normalizedHash_(h);
  return /^[0-9a-f]{64}$/.test(s) ? s : '';
}

function changeText_(changedFlag, prevHash, freshHash) {
  var prev = cleanHash_(prevHash);
  if (!prev) return 'Baseline';
  if (changedFlag === true) return 'Yes';
  if (changedFlag === false) return 'No';
  var fresh = cleanHash_(freshHash);
  if (fresh) return fresh !== prev ? 'Yes' : 'No';
  return 'n/a';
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

function planPriceText_(p) {
  if (!p) return '';
  if (p.priceText) return String(p.priceText);
  if (p.custom) return 'custom';
  if (p.price === null || p.price === undefined) return '';
  return (p.currency ? p.currency + ' ' : '') + String(p.price);
}

function pricingTiersText_(pricing) {
  if (!pricing || !Array.isArray(pricing.plans) || !pricing.plans.length) return '';
  var parts = [];
  pricing.plans.forEach(function (p) {
    if (!p) return;
    var name = p.name || 'Plan';
    var amount = planPriceText_(p);
    var extras = [];
    if (p.periodText) extras.push(String(p.periodText));
    if (p.billingNote) extras.push(String(p.billingNote));
    var s = name + (amount ? ' ' + amount : '');
    if (extras.length) s += ' (' + extras.join(', ') + ')';
    parts.push(s);
  });
  return parts.join(' · ');
}

function billingHintsText_(hints) {
  if (!hints) return '';
  var bits = [];
  if (hints.monthly === true) bits.push('monthly');
  if (hints.annual === true) bits.push('annual');
  if (hints.annualDiscountMention) bits.push('annual discount: ' + hints.annualDiscountMention);
  if (!bits.length) return '';
  return bits.join(' · ');
}

function feedSourceText_(changelog) {
  if (!changelog) return '';
  var bits = [];
  if (changelog.source) bits.push(String(changelog.source).toUpperCase());
  if (changelog.feedUrl) bits.push(changelog.feedUrl);
  else if (changelog.url) bits.push(changelog.url);
  return bits.join(' · ');
}

function latestChangelogText_(changelog) {
  if (!changelog || !Array.isArray(changelog.items) || !changelog.items.length) return '';
  var first = changelog.items[0] || {};
  var title = first.title || '';
  var date = fmtDate_(first.date || changelog.latestReleaseDate);
  if (title && date) return title + ' (' + date + ')';
  return title || date || '';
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

function blankDomainRow_(domain, status, note, now, prev) {
  var row = [];
  for (var i = 0; i < DOMAIN_COL_COUNT; i++) row.push('');
  row[0] = domain;
  row[1] = status;
  // Keep the previously stored hashes (state) when a call fails, so the next
  // successful run still compares against the last good snapshot.
  if (prev) {
    row[COL_PRICING_HASH - 1] = cleanHash_(prev.pricingHash);
    row[COL_CHANGELOG_HASH - 1] = cleanHash_(prev.changelogHash);
  }
  row[16] = note || '';
  row[17] = now;
  return row;
}

function domainRow_(domainInput, rec, prev, now) {
  var out = blankDomainRow_(domainInput, 'OK', '', now, prev);
  var body = rec && rec.body;
  if (!body) return blankDomainRow_(domainInput, 'Error', 'Empty result.', now, prev);

  var site = body.site || {};
  var pricing = body.pricing || null;
  var changelog = body.changelog || null;
  var llms = body.llmsTxt || null;

  var pricingChanged = rec.pricingChanged || 'n/a';
  var changelogChanged = rec.changelogChanged || 'n/a';

  // Status: OK / OK (partial) / OK (changed) / OK (partial, changed)
  var changedAny = pricingChanged === 'Yes' || changelogChanged === 'Yes';
  var statusBits = [];
  if (body.complete === false) statusBits.push('partial');
  if (changedAny) statusBits.push('changed');
  out[1] = statusBits.length ? 'OK (' + statusBits.join(', ') + ')' : 'OK';

  out[2] = site.title || '';
  if (pricing) {
    out[3] = pricing.found ? (pricing.url || '') : '';
    out[4] = pricing.found && Array.isArray(pricing.plans) ? pricing.plans.length : '';
    out[5] = pricing.found ? pricingTiersText_(pricing) : '';
    out[6] = pricing.found ? billingHintsText_(pricing.billingHints) : '';
    out[7] = pricing.found ? (rec.pricingHash || '') : cleanHash_(prev.pricingHash);
    out[8] = pricingChanged;
  } else {
    out[7] = cleanHash_(prev.pricingHash);
    out[8] = 'n/a';
  }
  if (changelog) {
    out[9] = changelog.found ? (changelog.url || '') : '';
    out[10] = changelog.found ? feedSourceText_(changelog) : '';
    out[11] = changelog.found ? fmtDate_(changelog.latestReleaseDate || (changelog.items && changelog.items[0] && changelog.items[0].date)) : '';
    out[12] = changelog.found ? latestChangelogText_(changelog) : '';
    out[13] = changelog.found ? (rec.changelogHash || '') : cleanHash_(prev.changelogHash);
    out[14] = changelogChanged;
  } else {
    out[13] = cleanHash_(prev.changelogHash);
    out[14] = 'n/a';
  }
  out[15] = llmsText_(llms);

  var noteParts = [];
  if (body.complete === false) {
    noteParts.push('Partial response (complete=false): the 24-second time budget was reached — retry later.');
  }
  (Array.isArray(body.warnings) ? body.warnings : []).forEach(function (x) { if (x) noteParts.push(String(x)); });
  if (pricing && pricing.found !== true) noteParts.push('Pricing page not found (checked /pricing, /plans, /price and homepage links).');
  if (changelog && changelog.found !== true) noteParts.push('Changelog page or feed not found (checked /changelog, /releases, /updates, /blog/changelog, /whats-new and homepage links).');

  var baselines = [];
  if (pricing && pricing.found && !cleanHash_(prev.pricingHash)) baselines.push('pricing');
  if (changelog && changelog.found && !cleanHash_(prev.changelogHash)) baselines.push('changelog');
  if (baselines.length) {
    noteParts.push('Baseline stored for ' + baselines.join(' + ') + ' — changes will be detected from the next run.');
  }
  out[16] = noteParts.join(' ');
  out[17] = now;
  return out;
}

function planRow_(domain, p) {
  return [
    domain || '',
    (p && p.name) || '',
    (p && p.price !== null && p.price !== undefined) ? p.price : '',
    (p && p.currency) || '',
    (p && p.period) || '',
    (p && p.periodText) || '',
    (p && p.priceText) || '',
    (p && p.billingNote) || '',
    (p && p.custom === true) ? 'yes' : ((p && p.custom === false) ? 'no' : ''),
    (p && p.inferred === true) ? 'yes' : ((p && p.inferred === false) ? 'no' : '')
  ];
}

function changelogRow_(domain, item) {
  return [
    domain || '',
    fmtDate_(item && (item.date || '')),
    (item && item.title) || '',
    (item && item.url) || '',
    trimNote_(item && item.summary ? String(item.summary) : '').slice(0, 1000)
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

function writePlanRows_(plansSheet, rows) {
  var count = writeRowsReplacing_(plansSheet, PLAN_HEADERS, rows);
  if (count) {
    // Keep numeric price and booleans readable after the plain-text format pass.
    for (var i = 0; i < count; i++) {
      if (rows[i][2] !== '') plansSheet.getRange(i + 2, 3).setNumberFormat('#,##0.##').setValue(rows[i][2]);
    }
  }
  return count;
}

function writeChangelogRows_(changelogSheet, rows) {
  return writeRowsReplacing_(changelogSheet, CHANGELOG_HEADERS, rows);
}

function appendChangeRows_(changesSheet, rows) {
  if (!rows.length) return 0;
  var start = changesSheet.getLastRow() + 1;
  var needed = start + rows.length - 1;
  if (changesSheet.getMaxRows() < needed) {
    changesSheet.insertRowsAfter(changesSheet.getMaxRows(), needed - changesSheet.getMaxRows());
  }
  changesSheet.getRange(start, 1, rows.length, CHANGE_HEADERS.length).setNumberFormat('@');
  changesSheet.getRange(start, 1, rows.length, CHANGE_HEADERS.length).setValues(rows);
  return rows.length;
}

/* --------------------------------- Slack --------------------------------- */

function slackMessage_(changes, now) {
  var lines = [':bell: *SaaS Monitor* — ' + changes.length + ' change(s) detected (' + now + ')'];
  changes.forEach(function (c) {
    var detail = c.summary ? ': ' + String(c.summary).slice(0, 220) : '';
    lines.push('• *' + c.domain + '* — ' + c.type + ' changed' + detail);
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
