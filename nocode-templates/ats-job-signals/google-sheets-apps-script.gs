/**
 * ATS Job Signals → Google Sheets (no-code template)
 * =====================================================================
 * Paste this whole file into a Google Sheet's Apps Script editor
 * (Extensions → Apps Script), save, reload the sheet, then use the
 * "📊 ATS Job Signals" menu that appears next to Help.
 *
 * What it does
 *   1. Read company job boards from the "Companies" sheet, column A
 *      (e.g. stripe, greenhouse:stripe, lever:outreach, ashby:ramp).
 *   2. Call the ATS Job Signals & Hiring Feed API once per up to 10
 *      boards (GET /v1/ats-jobs).
 *   3. Fill the Companies sheet with, per company: total openings,
 *      new postings in 7 / 30 days, postings per day, remote share,
 *      top department, department mix, hiring velocity signal
 *      (surge / active / steady) and PII-filtered recruiting emails.
 *   4. Optionally list every analyzed posting on the "Jobs" sheet
 *      (title, department, location, remote, posted date, apply URL).
 *
 * API access (pick one, put the key in Settings!B2)
 *   • RapidAPI  — https://rapidapi.com/김건엽/api/ats-job-signals-hiring-feed-api
 *                 (free BASIC plan: 100 requests/month; header x-rapidapi-key)
 *   • API.market — https://api.market/store/smart-data-api
 *                 (header x-api-market-key; product slug ats-job-signals-api — Live on API.market)
 *
 * Gateway-only since Smart Data API v1.8.4 (2026-12-29 guard expansion)
 *   The hub's /v1/ats-jobs and /v1/ats-jobs/sample routes on
 *   https://hub.celldc.top/apps/smart-data-api only accept requests that come
 *   through the API.market or RapidAPI gateway. A direct hub call without the
 *   gateway secret answers HTTP 401 gateway_secret_required, so this template
 *   never calls the hub directly: pick RapidAPI or API.market in Settings!B3
 *   and enter your key. No subscription? Pay per call at
 *   https://hub.celldc.top/apps/smart-data-api/x402/ats-jobs
 *   ($0.01 USDC on Base; needs an x402-capable client — not wired in here).
 *
 * Sample test
 *   Menu → 🧪 Sample test (fixed greenhouse:stripe) calls your marketplace
 *   gateway's /v1/ats-jobs/sample path with your key (fixed company
 *   greenhouse:stripe, 5 jobs) and fills the sheets so you can see the output.
 *   It is a normal gateway request, so it may count against your plan's quota.
 *
 * Security
 *   Nothing secret is stored in this file. The key lives only in your
 *   own copy of the sheet (Settings!B2) or, better, in this script's
 *   Properties via menu → 🔑 Save API key privately…
 */

/* ----------------------------- configuration ----------------------------- */

var SETTINGS_SHEET = 'Settings';
var COMPANIES_SHEET = 'Companies';
var JOBS_SHEET = 'Jobs';

var ATS_PATH = '/v1/ats-jobs';
var SAMPLE_PATH = '/v1/ats-jobs/sample'; // gateway-only since the 2026-12-29 guard — called via the selected marketplace
var KEY_PROPERTY = 'ATS_SIGNALS_API_KEY';

var PROVIDERS = {
  rapidapi: {
    label: 'RapidAPI',
    baseUrl: 'https://ats-job-signals-hiring-feed-api.p.rapidapi.com',
    keyHeader: 'x-rapidapi-key',
    hostHeader: 'x-rapidapi-host',
    host: 'ats-job-signals-hiring-feed-api.p.rapidapi.com',
    signup: 'https://rapidapi.com/김건엽/api/ats-job-signals-hiring-feed-api'
  },
  apimarket: {
    label: 'API.market',
    baseUrl: 'https://prod.api.market/api/v1/smart-data-api/ats-job-signals-api',
    keyHeader: 'x-api-market-key',
    hostHeader: null,
    host: null,
    signup: 'https://api.market/store/smart-data-api'
  }
};

var COMPANY_HEADERS = [
  'Company board',
  'Status',
  'Company name',
  'ATS',
  'Total openings',
  'Matched openings',
  'New (7d)',
  'New (30d)',
  '7d share %',
  'Posting rate (7d/day)',
  'Prior 23d/day',
  'Remote openings',
  'Remote %',
  'Top department',
  'Workplace mix',
  'Department breakdown',
  'Hiring velocity',
  'Signals',
  'Recruiting emails',
  'Board URL',
  'Error / notes',
  'Last checked'
];
var COMPANY_FIRST_COL = 1;           // column A
var COMPANY_RESULT_FIRST_COL = 2;    // column B
var COMPANY_COL_COUNT = COMPANY_HEADERS.length; // 22 → A..V

var JOB_HEADERS = [
  'Company board',
  'Company',
  'ATS',
  'Job title',
  'Department',
  'Department (board)',
  'Location',
  'Remote',
  'Workplace',
  'Posted (UTC)',
  'Updated (UTC)',
  'Apply URL',
  'Snippet'
];

var LAST_RUN_ROW = 22; // Settings!B22

/* --------------------------------- menu --------------------------------- */

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('📊 ATS Job Signals')
    .addItem('1. Set up sheets (first time)', 'setupAtsSignals')
    .addItem('▶ Run ATS Job Signals', 'runAtsSignals')
    .addItem('🧪 Sample test (fixed greenhouse:stripe)', 'runAtsSignalsSample')
    .addItem('🔑 Save API key privately…', 'saveApiKeyPrivately')
    .addItem('Clear results', 'clearAtsSignalsResults')
    .addToUi();
}

/* ------------------------------- setup -------------------------------- */

/**
 * Creates the Settings / Companies / Jobs sheets with headers, defaults,
 * a Marketplace dropdown and the board column formatted as plain text.
 * Safe to run again: it never overwrites existing settings or data.
 */
function setupAtsSignals() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  ensureSheets_(ss);
  SpreadsheetApp.getActiveSpreadsheet().toast('Sheets ready: Settings, Companies, Jobs.', '📊 ATS Job Signals', 5);
}

function ensureSheets_(ss) {
  var settings = ss.getSheetByName(SETTINGS_SHEET);
  if (!settings) {
    settings = ss.insertSheet(SETTINGS_SHEET, 0);
    initSettingsSheet_(settings);
  } else if (String(settings.getRange(1, 1).getValue()).trim() === '') {
    initSettingsSheet_(settings);
  }

  var companies = ss.getSheetByName(COMPANIES_SHEET);
  if (!companies) {
    companies = ss.insertSheet(COMPANIES_SHEET);
    initCompaniesSheet_(companies);
  } else if (String(companies.getRange(1, 1).getValue()).trim() === '') {
    initCompaniesSheet_(companies);
  }

  var jobs = ss.getSheetByName(JOBS_SHEET);
  if (!jobs) {
    jobs = ss.insertSheet(JOBS_SHEET);
    initJobsSheet_(jobs);
  } else if (String(jobs.getRange(1, 1).getValue()).trim() === '') {
    initJobsSheet_(jobs);
  }
  return { settings: settings, companies: companies, jobs: jobs };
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
    ['ATS Job Signals — Settings', '', ''],
    ['API key', '', 'Paste your RapidAPI (x-rapidapi-key) or API.market (x-api-market-key) key for the Marketplace you pick below. Required — the hub is gateway-only since Smart Data API v1.8.4 (direct calls answer HTTP 401 gateway_secret_required).'],
    ['Marketplace', 'RapidAPI', 'RapidAPI or API.market gateway (choose from the dropdown). Direct hub calls are closed — gateway-only since v1.8.4, HTTP 401 gateway_secret_required. Pay-per-call without a subscription: https://hub.celldc.top/apps/smart-data-api/x402/ats-jobs ($0.01 USDC on Base).'],
    ['ATS for bare slugs', 'auto', 'auto tries Greenhouse → Lever → Ashby. Or force greenhouse, lever or ashby for every bare slug (use ats:slug to mix boards).'],
    ['Max jobs per company (1–200)', 25, 'How many matching postings are listed per company on the Jobs sheet.'],
    ['Posted within days (blank or 0 = all, 1–365)', '', 'Only count postings published in the last N days (e.g. 7 or 30). Blank / 0 = every live posting.'],
    ['Remote only (TRUE/FALSE)', false, 'Only remote postings.'],
    ['Departments (comma-separated)', '', 'Normalized categories, e.g. Engineering,AI/ML,Sales. Blank = all departments.'],
    ['Keywords (comma-separated, OR)', '', 'Matches title, department, team, location and description, e.g. engineer,designer. Blank = all.'],
    ['Companies per API call (1–10)', 10, 'One API call can read up to 10 boards, so 10 companies = 1 call.'],
    ['Include description snippet (TRUE/FALSE)', true, '280-character PII-scrubbed snippet on each job row.'],
    ['Write job rows to Jobs sheet (TRUE/FALSE)', true, 'Per-job title, department, location, remote, posted date and apply URL.'],
    ['Sort jobs (newest/oldest/title)', 'newest', 'Job order inside each company.'],
    ['', '', ''],
    ['HOW TO USE', '', ''],
    ['1', 'Paste your API key in cell B2 (yellow cell) — or use the menu: 🔑 Save API key privately…', ''],
    ['2', 'Type company boards in the Companies sheet, column A (e.g. stripe, greenhouse:stripe, lever:outreach, ashby:ramp).', ''],
    ['3', 'Menu: 📊 ATS Job Signals → ▶ Run ATS Job Signals. Want to preview first? 🧪 Sample test (fixed greenhouse:stripe) uses the same key.', ''],
    ['Note', 'Each API call covers up to 10 companies. Free BASIC plan = 100 calls/month → up to 1,000 boards/month.', ''],
    ['Note', 'The sample test calls your marketplace gateway\'s /v1/ats-jobs/sample path (fixed company greenhouse:stripe, 5 jobs) with your key — a normal gateway request that may count against your plan. The hub URL called directly answers HTTP 401 gateway_secret_required.', ''],
    ['Note', 'hiringVelocitySignal: surge = 5+ postings in 7 days and a 7-day rate ≥ 1.5× the prior 23-day rate (or 3+ postings and ≥ 20% of openings posted in 7 days); active = 1+ in 7 days (or 3+ in 30 days); steady = otherwise.', ''],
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
    SpreadsheetApp.newDataValidation().requireValueInList(['auto', 'greenhouse', 'lever', 'ashby'], true).build()
  );
  sheet.getRange('B5').setDataValidation(
    SpreadsheetApp.newDataValidation().requireNumberBetween(1, 200).build()
  );
  sheet.getRange('B10').setDataValidation(
    SpreadsheetApp.newDataValidation().requireNumberBetween(1, 10).build()
  );
  sheet.getRange('B13').setDataValidation(
    SpreadsheetApp.newDataValidation().requireValueInList(['newest', 'oldest', 'title'], true).build()
  );

  sheet.getRange('A16:C21').setWrap(true);
  sheet.setColumnWidth(1, 330);
  sheet.setColumnWidth(2, 150);
  sheet.setColumnWidth(3, 620);
  sheet.setRowHeights(1, rows.length, 22);
  sheet.setRowHeight(1, 30);
  sheet.setRowHeight(21, 46);
  sheet.setRowHeight(22, 46);
}

function initCompaniesSheet_(sheet) {
  styleHeader_(sheet, COMPANY_HEADERS);
  // Board column as plain text so Sheets does not turn "greenhouse:stripe" into a link.
  sheet.getRange(2, COMPANY_FIRST_COL, Math.max(1, sheet.getMaxRows() - 1), 1).setNumberFormat('@');
  sheet.getRange(2, COMPANY_FIRST_COL).setBackground('#e8f5e9');
  sheet.getRange(2, COMPANY_FIRST_COL).setNote('Type one company board per row, e.g. stripe, greenhouse:stripe, lever:outreach or ashby:ramp');
  var maxData = Math.max(1, sheet.getMaxRows() - 1);
  sheet.getRange(2, 5, maxData, 4).setNumberFormat('#,##0');   // E..H counts
  sheet.getRange(2, 9, maxData, 1).setNumberFormat('0.0');     // I 7d share %
  sheet.getRange(2, 10, maxData, 2).setNumberFormat('0.00');   // J..K postings per day
  sheet.getRange(2, 12, maxData, 1).setNumberFormat('#,##0');  // L remote count
  sheet.getRange(2, 13, maxData, 1).setNumberFormat('0.0');    // M remote %
  sheet.setColumnWidth(1, 190);
  sheet.setColumnWidth(2, 130);
  sheet.setColumnWidth(3, 160);
  sheet.setColumnWidth(4, 90);
  sheet.setColumnWidth(7, 80);
  sheet.setColumnWidth(8, 85);
  sheet.setColumnWidth(9, 85);
  sheet.setColumnWidth(10, 110);
  sheet.setColumnWidth(11, 100);
  sheet.setColumnWidth(13, 80);
  sheet.setColumnWidth(14, 170);
  sheet.setColumnWidth(15, 230);
  sheet.setColumnWidth(16, 320);
  sheet.setColumnWidth(17, 110);
  sheet.setColumnWidth(18, 240);
  sheet.setColumnWidth(19, 200);
  sheet.setColumnWidth(20, 250);
  sheet.setColumnWidth(21, 320);
  sheet.setColumnWidth(22, 130);
  sheet.getRange(1, 1, 1, COMPANY_COL_COUNT).setWrap(true);
}

function initJobsSheet_(sheet) {
  styleHeader_(sheet, JOB_HEADERS);
  sheet.getRange(2, 1, Math.max(1, sheet.getMaxRows() - 1), 1).setNumberFormat('@');
  sheet.setColumnWidth(1, 170);
  sheet.setColumnWidth(2, 160);
  sheet.setColumnWidth(3, 90);
  sheet.setColumnWidth(4, 300);
  sheet.setColumnWidth(5, 140);
  sheet.setColumnWidth(6, 150);
  sheet.setColumnWidth(7, 180);
  sheet.setColumnWidth(8, 70);
  sheet.setColumnWidth(9, 90);
  sheet.setColumnWidth(10, 130);
  sheet.setColumnWidth(11, 130);
  sheet.setColumnWidth(12, 320);
  sheet.setColumnWidth(13, 420);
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
  // v[0] API key, v[1] Marketplace, v[2] ATS, v[3] maxJobs, v[4] postedWithinDays, v[5] remoteOnly,
  // v[6] departments, v[7] keywords, v[8] companies per call, v[9] includeSnippet, v[10] writeJobs, v[11] sortBy
  var privateKey = '';
  try {
    privateKey = PropertiesService.getScriptProperties().getProperty(KEY_PROPERTY) || '';
  } catch (e) {
    privateKey = '';
  }
  var cellKey = String(v[0][1] || '').trim();
  var apiKey = privateKey.trim() || cellKey;

  var providerName = String(v[1][1] || 'RapidAPI').trim().toLowerCase().replace(/[^a-z.]/g, '');
  var providerKey = providerName.indexOf('market') !== -1 ? 'apimarket' : 'rapidapi';

  var atsMode = String(v[2][1] || 'auto').trim().toLowerCase();
  if (['auto', 'greenhouse', 'lever', 'ashby'].indexOf(atsMode) === -1) atsMode = 'auto';

  var postedRaw = String(v[4][1] === null || v[4][1] === undefined ? '' : v[4][1]).trim();
  var postedWithinDays = null;
  if (postedRaw !== '') {
    var p = parseInt(postedRaw.replace(/[^0-9]/g, ''), 10);
    if (!isNaN(p) && p >= 1) postedWithinDays = Math.min(365, p);
  }

  var sortBy = String(v[11][1] || 'newest').trim().toLowerCase();
  if (['newest', 'oldest', 'title'].indexOf(sortBy) === -1) sortBy = 'newest';

  return {
    apiKey: apiKey,
    providerKey: providerKey,
    atsMode: atsMode,
    maxJobsPerCompany: clampInt_(v[3][1], 1, 200, 25),
    postedWithinDays: postedWithinDays,
    remoteOnly: toBool_(v[5][1], false),
    departments: String(v[6][1] || '').trim(),
    keywords: String(v[7][1] || '').trim(),
    companiesPerCall: clampInt_(v[8][1], 1, 10, 10),
    includeSnippet: toBool_(v[9][1], true),
    writeJobs: toBool_(v[10][1], true),
    sortBy: sortBy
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
 * Menu: ▶ Run ATS Job Signals
 * Reads company boards from Companies!A2:A, calls GET /v1/ats-jobs (up to 10
 * boards per call) and writes the results back into the Companies sheet.
 */
function runAtsSignals() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheets = ensureSheets_(ss);
  try {
    var settings = readSettings_(sheets.settings);
    if (!settings.apiKey) {
      throw new Error(
        'No API key yet. Paste your RapidAPI (x-rapidapi-key) or API.market (x-api-market-key) key into Settings!B2 ' +
        'for the Marketplace picked in Settings!B3, or use menu → 🔑 Save API key privately… ' +
        'The hub is gateway-only (no keyless Direct mode since Smart Data API v1.8.4). ' +
        'Free plans: RapidAPI BASIC (100 requests/month) or API.market Free Trial.'
      );
    }

    var input = readBoardRows_(sheets.companies);
    if (!input.rows.length) {
      throw new Error('Add at least one company board in the Companies sheet, column A (e.g. stripe or greenhouse:stripe).');
    }

    // Unique boards (case insensitive) → one API request per ≤10.
    var uniqueBoards = [];
    var seen = {};
    input.rows.forEach(function (row) {
      var key = normalizeKey_(row.board);
      if (key && !seen[key]) {
        seen[key] = true;
        uniqueBoards.push(row.board);
      }
    });

    var resultByKey = {};
    var resultOrder = {};
    var jobRows = [];
    var apiCalls = 0;
    var chunkSize = settings.companiesPerCall;
    var notes = [];

    for (var start = 0; start < uniqueBoards.length; start += chunkSize) {
      var chunk = uniqueBoards.slice(start, start + chunkSize);
      SpreadsheetApp.getActiveSpreadsheet().toast(
        'Reading ' + (start + 1) + '–' + Math.min(start + chunk.length, uniqueBoards.length) +
        ' of ' + uniqueBoards.length + ' boards… (call ' + (apiCalls + 1) + ')',
        '📊 ATS Job Signals', 15
      );
      apiCalls++;
      var resp = callAtsJobs_(chunk, settings);

      if (resp.code === 401 || resp.code === 403) {
        throw new Error(apiErrorMessage_(resp, settings) + ' (' + PROVIDERS[settings.providerKey].label + ')');
      }
      if (resp.code === 429) {
        throw new Error(apiErrorMessage_(resp, settings));
      }
      if (resp.code !== 200 || !resp.body || resp.body.ok !== true) {
        var msg = apiErrorMessage_(resp, settings);
        chunk.forEach(function (d) { resultOrder[normalizeKey_(d)] = { __chunkError: msg }; });
        notes.push('Call for ' + chunk.join(', ') + ' failed: ' + msg);
        if (start + chunkSize < uniqueBoards.length) Utilities.sleep(1200);
        continue;
      }

      var body = resp.body;
      var results = Array.isArray(body.results) ? body.results : (body.companySummary ? [body] : []);
      var topWarnings = Array.isArray(body.warnings) ? body.warnings : [];

      results.forEach(function (r, idx) {
        if (!r) return;
        var rec = {
          result: r,
          complete: body.complete !== false,
          warnings: (Array.isArray(r.warnings) ? r.warnings : []).concat(topWarnings)
        };
        resultKeys_(r).forEach(function (k) { resultByKey[k] = rec; });
        if (chunk[idx]) resultOrder[normalizeKey_(chunk[idx])] = rec;
        // jobs
        if (settings.writeJobs && r.ok === true && Array.isArray(r.jobs)) {
          var boardKey = (r.ats ? r.ats + ':' : '') + (r.slug || r.company || '');
          var companyName = (r.companySummary && r.companySummary.companyName) || r.companyName || r.slug || '';
          r.jobs.forEach(function (j) { jobRows.push(jobRow_(boardKey, companyName, r.ats, j)); });
        }
      });
      // Map every requested board in this chunk (even if the API echoed a different form).
      chunk.forEach(function (d) {
        var key = normalizeKey_(d);
        if (!resultOrder[key]) {
          var match = resultByKey[key];
          resultOrder[key] = match || { __chunkError: 'No result was returned for this board.' };
        }
      });

      if (start + chunkSize < uniqueBoards.length) Utilities.sleep(1200);
    }

    // Write the Companies sheet (one row per board, in the original row order).
    var companyRows = [];
    var okCount = 0;
    var errCount = 0;
    var now = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm');
    input.rows.forEach(function (row) {
      var key = normalizeKey_(row.board);
      var rec = resultOrder[key] || resultByKey[key];
      var out;
      if (!rec) {
        out = blankCompanyRow_(row.board, 'Error', 'No result returned.', now);
      } else if (rec.__chunkError) {
        out = blankCompanyRow_(row.board, 'Error', rec.__chunkError, now);
      } else {
        out = companyRow_(row.board, rec.result, rec.complete, rec.warnings, now);
      }
      if (String(out[1]).indexOf('OK') === 0) okCount++; else errCount++;
      companyRows.push({ row: row.rowNumber, values: out });
    });

    companyRows.forEach(function (r) {
      sheets.companies.getRange(r.row, COMPANY_FIRST_COL, 1, COMPANY_COL_COUNT).setValues([r.values]);
    });

    // Write the Jobs sheet (replaced on each run).
    var jobCount = writeJobRows_(sheets.jobs, jobRows);

    var summary = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm') +
      ' — ' + input.rows.length + ' board(s): ' + okCount + ' OK, ' + errCount + ' error(s); ' +
      apiCalls + ' API call(s); ' + jobCount + ' job row(s).';
    writeLastRun_(summary);
    SpreadsheetApp.getActiveSpreadsheet().toast(summary, '✅ ATS Job Signals finished', 15);
    if (notes.length) {
      SpreadsheetApp.getUi().alert('Some API calls failed:\n\n' + notes.join('\n'));
    }
  } catch (err) {
    var message = err && err.message ? err.message : String(err);
    try { SpreadsheetApp.getUi().alert('ATS Job Signals: ' + message); } catch (e) {}
    writeLastRun_('Failed: ' + message);
  }
}

/**
 * Menu: 🧪 Sample test (fixed greenhouse:stripe)
 * Calls your marketplace gateway's /v1/ats-jobs/sample path with the key from
 * Settings (fixed company greenhouse:stripe, 5 jobs), writes one row in
 * Companies + its 5 jobs in Jobs. The hub is gateway-only since the
 * 2026-12-29 guard expansion (Smart Data API v1.8.4), so the sample goes
 * through RapidAPI or API.market exactly like a normal call (a direct hub call
 * without the gateway secret would answer HTTP 401 gateway_secret_required —
 * this function never calls the hub directly).
 */
function runAtsSignalsSample() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheets = ensureSheets_(ss);
  try {
    var settings = readSettings_(sheets.settings);
    var provider = PROVIDERS[settings.providerKey] || PROVIDERS.rapidapi;
    if (!settings.apiKey) {
      throw new Error(sampleNeedsKeyMessage_());
    }
    SpreadsheetApp.getActiveSpreadsheet().toast('Loading the sample (fixed greenhouse:stripe)…', '📊 ATS Job Signals', 10);
    var resp = callApi_(provider, settings, SAMPLE_PATH);
    if (resp.code !== 200 || !resp.body || resp.body.ok !== true) {
      throw new Error('Sample call failed: ' + apiErrorMessage_(resp, settings));
    }
    var body = resp.body;
    var result = (Array.isArray(body.results) && body.results[0]) || body;
    var ats = result.ats || body.ats || 'greenhouse';
    var slug = result.slug || result.company || body.company || 'stripe';
    var boardKey = ats + ':' + slug;
    var now = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm');

    // Use the row that already has this board, otherwise the first empty row.
    var input = readBoardRows_(sheets.companies);
    var targetRow = null;
    var wanted = [normalizeKey_(boardKey), normalizeKey_(slug)];
    input.rows.forEach(function (row) {
      if (targetRow === null && wanted.indexOf(normalizeKey_(row.board)) !== -1) targetRow = row.rowNumber;
    });
    if (targetRow === null) {
      targetRow = input.lastBoardRow + 1;
      sheets.companies.getRange(targetRow, COMPANY_FIRST_COL).setValue(boardKey);
    }

    var out = companyRow_(boardKey, result, body.complete !== false, body.warnings || [], now);
    out[1] = 'OK (sample)';
    out[20] = trimNote_(out[20] + ' Sample endpoint: fixed company greenhouse:stripe, 5 jobs, called through the ' + provider.label + ' gateway.');
    sheets.companies.getRange(targetRow, COMPANY_FIRST_COL, 1, COMPANY_COL_COUNT).setValues([out]);

    var jobRows = [];
    if (Array.isArray(result.jobs)) {
      var companyName = (result.companySummary && result.companySummary.companyName) || result.companyName || slug;
      result.jobs.forEach(function (j) { jobRows.push(jobRow_(boardKey, companyName, ats, j)); });
    }
    var jobCount = writeJobRows_(sheets.jobs, jobRows);

    var summary = now + ' — sample loaded for ' + boardKey + ' at Companies row ' + targetRow +
      ' (' + jobCount + ' job row(s), 1 ' + provider.label + ' gateway request).';
    writeLastRun_(summary);
    SpreadsheetApp.getActiveSpreadsheet().toast(summary, '✅ Sample loaded', 15);
  } catch (err) {
    var message = err && err.message ? err.message : String(err);
    try { SpreadsheetApp.getUi().alert('ATS Job Signals sample: ' + message); } catch (e) {}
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
 * Clears result columns in Companies (B:V) and every job row, keeping your
 * board list, settings and API key.
 */
function clearAtsSignalsResults() {
  var ui = SpreadsheetApp.getUi();
  var response = ui.alert('Clear results?', 'This clears the result columns in Companies (boards in column A stay) and the Jobs sheet rows.', ui.ButtonSet.YES_NO);
  if (response !== ui.Button.YES) return;

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheets = ensureSheets_(ss);

  var lastRow = Math.max(2, sheets.companies.getLastRow());
  sheets.companies.getRange(2, COMPANY_RESULT_FIRST_COL, lastRow - 1, COMPANY_COL_COUNT - 1).clearContent();

  var lastJobRow = sheets.jobs.getLastRow();
  if (lastJobRow > 1) {
    sheets.jobs.getRange(2, 1, lastJobRow - 1, JOB_HEADERS.length).clearContent();
  }
  writeLastRun_('');
  ss.toast('Results cleared. Your board list and settings were kept.', '📊 ATS Job Signals', 5);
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

function callAtsJobs_(boards, settings) {
  var provider = PROVIDERS[settings.providerKey] || PROVIDERS.rapidapi;
  var params = [
    'companies=' + encodeURIComponent(boards.join(',')),
    'ats=' + encodeURIComponent(settings.atsMode),
    'maxJobsPerCompany=' + encodeURIComponent(String(settings.maxJobsPerCompany)),
    'includeSnippet=' + (settings.includeSnippet ? 'true' : 'false'),
    'sortBy=' + encodeURIComponent(settings.sortBy)
  ];
  if (settings.remoteOnly) params.push('remoteOnly=true');
  if (settings.postedWithinDays) params.push('postedWithinDays=' + encodeURIComponent(String(settings.postedWithinDays)));
  if (settings.departments) params.push('departments=' + encodeURIComponent(settings.departments));
  if (settings.keywords) params.push('keyword=' + encodeURIComponent(settings.keywords));

  return callApi_(provider, settings, ATS_PATH + '?' + params.join('&'));
}

function sampleNeedsKeyMessage_() {
  return 'The sample endpoint is gateway-only now (Smart Data API v1.8.4): it needs your RapidAPI or API.market key just like a normal call. ' +
    'Paste your key in Settings!B2 (or menu → 🔑 Save API key privately…) and pick the matching Marketplace in Settings!B3. ' +
    'Free plans: RapidAPI BASIC (100 requests/month) or API.market Free Trial. ' +
    'Pay per call without a key: https://hub.celldc.top/apps/smart-data-api/x402/ats-jobs ($0.01 USDC on Base).';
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
    return 'The ats-jobs hub routes are gateway-only (Smart Data API v1.8.4): a direct call without the gateway secret returns HTTP 401 gateway_secret_required. ' +
      'Use the RapidAPI or API.market gateway URL with your key (Settings!B3 = RapidAPI or API.market, key in Settings!B2), ' +
      'or pay per call at https://hub.celldc.top/apps/smart-data-api/x402/ats-jobs ($0.01 USDC on Base).';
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
    return 'Bad request (HTTP 400): ' + detail;
  }
  return 'API error (HTTP ' + resp.code + '): ' + (detail || 'no details');
}

/* ----------------------------- sheet helpers ----------------------------- */

function readBoardRows_(companiesSheet) {
  var lastRow = companiesSheet.getLastRow();
  var rows = [];
  var lastBoardRow = 1;
  if (lastRow >= 2) {
    var values = companiesSheet.getRange(2, COMPANY_FIRST_COL, lastRow - 1, 1).getValues();
    for (var i = 0; i < values.length; i++) {
      var raw = values[i][0];
      if (raw === null || raw === undefined) continue;
      var board = String(raw).trim();
      if (!board) continue;
      rows.push({ rowNumber: i + 2, board: board });
      lastBoardRow = i + 2;
    }
  }
  return { rows: rows, lastBoardRow: lastBoardRow };
}

function normalizeKey_(value) {
  return String(value === null || value === undefined ? '' : value)
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/\/.*$/, '')
    .replace(/^www\./, '')
    .replace(/\s*:\s*/g, ':')
    .replace(/\s+/g, '');
}

function resultKeys_(r) {
  var keys = [];
  var slug = r.slug || r.company;
  if (!slug) return keys;
  keys.push(normalizeKey_(slug));
  if (r.ats) keys.push(normalizeKey_(r.ats + ':' + slug));
  if (r.atsRequested && r.atsRequested !== 'auto') keys.push(normalizeKey_(r.atsRequested + ':' + slug));
  return keys;
}

function fmtUtc_(iso) {
  if (!iso) return '';
  var s = String(iso).trim();
  var m = s.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/);
  if (m) return m[1] + ' ' + m[2] + ' UTC';
  return s;
}

function workplaceMix_(w) {
  if (!w) return '';
  var order = ['remote', 'hybrid', 'onsite', 'unknown'];
  var parts = [];
  order.forEach(function (k) {
    if (w[k] !== undefined && w[k] !== null) parts.push(k + ' ' + w[k]);
  });
  return parts.join(' · ');
}

function deptBreakdown_(d) {
  if (!d) return '';
  var entries = Object.keys(d).map(function (k) { return { name: k, count: d[k] }; })
    .filter(function (e) { return e.count > 0; })
    .sort(function (a, b) { return b.count - a.count || a.name.localeCompare(b.name); });
  if (!entries.length) return '';
  var shown = entries.slice(0, 8).map(function (e) { return e.name + ' ' + e.count; });
  if (entries.length > 8) shown.push('+' + (entries.length - 8) + ' more');
  return shown.join(', ');
}

function signalsText_(signals) {
  if (!signals) return '';
  var labels = {
    highVelocity: 'high velocity',
    recentRolesAvailable: 'recent roles (7d)',
    remoteFriendly: 'remote-friendly',
    multipleDepartments: 'multi-department'
  };
  var out = [];
  Object.keys(signals).forEach(function (k) {
    if (signals[k]) out.push(labels[k] || k);
  });
  return out.join(', ');
}

function trimNote_(text) {
  var s = String(text || '').trim();
  return s.replace(/^•\s*/, '');
}

function numOrBlank_(v) {
  return (v === null || v === undefined || v === '') ? '' : v;
}

function cleanSnippet_(text) {
  if (!text) return '';
  return String(text).replace(/\s+/g, ' ').trim();
}

function blankCompanyRow_(board, status, note, now) {
  var row = [];
  for (var i = 0; i < COMPANY_COL_COUNT; i++) row.push('');
  row[0] = board;
  row[1] = status;
  row[20] = note || '';
  row[21] = now;
  return row;
}

function companyRow_(boardInput, r, complete, warnings, now) {
  var out = blankCompanyRow_(boardInput, 'OK', '', now);
  if (!r) return blankCompanyRow_(boardInput, 'Error', 'Empty result.', now);

  if (r.ok !== true) {
    var err = r.error || {};
    out[1] = 'Error: ' + (err.code || 'failed');
    out[3] = r.ats || r.atsRequested || '';
    var msg = err.message || 'The board could not be analyzed.';
    if (Array.isArray(err.attempts) && err.attempts.length) {
      msg += ' (tried: ' + err.attempts.map(function (a) { return a.ats || '?'; }).join(' → ') + ')';
    }
    if (warnings && warnings.length) msg = msg + ' | ' + warnings.join(' | ');
    out[20] = msg;
    if (r.boardUrl) out[19] = r.boardUrl;
    return out;
  }

  var s = r.companySummary || {};
  var emails = Array.isArray(s.recruitingEmails) ? s.recruitingEmails : [];

  out[1] = complete ? 'OK' : 'OK (partial)';
  out[2] = s.companyName || r.companyName || '';
  out[3] = s.ats || r.ats || '';
  out[4] = numOrBlank_(s.totalOpenings);
  out[5] = numOrBlank_(s.matchedOpenings);
  out[6] = numOrBlank_(s.recent7dCount);
  out[7] = numOrBlank_(s.recent30dCount);
  out[8] = numOrBlank_(s.recent7dSharePct);
  out[9] = numOrBlank_(s.postingRate7dPerDay);
  out[10] = numOrBlank_(s.postingRatePrior23dPerDay);
  out[11] = numOrBlank_(s.remoteCount);
  out[12] = numOrBlank_(s.remoteSharePct);
  out[13] = s.topDepartment ? (s.topDepartment + (s.topDepartmentCount ? ' (' + s.topDepartmentCount + ')' : '')) : '';
  out[14] = workplaceMix_(s.workplaceBreakdown);
  out[15] = deptBreakdown_(s.departmentBreakdown);
  out[16] = s.hiringVelocitySignal || '';
  out[17] = signalsText_(s.signals);
  out[18] = emails.join(', ');
  out[19] = r.boardUrl || s.boardUrl || '';

  var noteParts = [];
  if (!complete) {
    noteParts.push('Partial response (complete=false): some boards failed or the time budget was reached — retry later or lower Max jobs per company.');
  }
  if (warnings && warnings.length) noteParts.push(warnings.join(' | '));
  out[20] = noteParts.join(' ');
  return out;
}

function jobRow_(boardKey, companyName, ats, j) {
  return [
    boardKey || '',
    companyName || '',
    ats || j.ats || '',
    j.title || '',
    j.department || '',
    j.departmentRaw || '',
    j.location || '',
    j.remote ? 'Yes' : 'No',
    j.workplaceType || '',
    fmtUtc_(j.postedAt),
    fmtUtc_(j.updatedAt),
    j.applyUrl || j.jobUrl || '',
    cleanSnippet_(j.descriptionSnippet)
  ];
}

function writeJobRows_(jobsSheet, rows) {
  var lastRow = jobsSheet.getLastRow();
  if (lastRow > 1) {
    jobsSheet.getRange(2, 1, lastRow - 1, JOB_HEADERS.length).clearContent();
  }
  if (!rows.length) return 0;
  var needed = rows.length + 1;
  if (jobsSheet.getMaxRows() < needed) {
    jobsSheet.insertRowsAfter(jobsSheet.getMaxRows(), needed - jobsSheet.getMaxRows());
  }
  jobsSheet.getRange(2, 1, rows.length, JOB_HEADERS.length).setValues(rows);
  // Keep the board column as plain text on newly inserted rows.
  jobsSheet.getRange(2, 1, rows.length, 1).setNumberFormat('@');
  jobsSheet.getRange(2, 1, rows.length, JOB_HEADERS.length).setWrap(false);
  return rows.length;
}
