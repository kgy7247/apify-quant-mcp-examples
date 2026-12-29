/**
 * US Market, SEC & Macro Feed → Google Sheets (no-code template)
 * =====================================================================
 * Paste this whole file into a Google Sheet's Apps Script editor
 * (Extensions → Apps Script), save, reload the sheet, then use the
 * "📈 SEC & Macro Feed" menu that appears next to Help.
 *
 * What it does (3 API calls per refresh, each replacing its own sheet)
 *   1. SEC Form 4 insiders → "Insider Trades": insider buys & sells,
 *      cluster buys, 10b5-1 plan flag, signal score (GET /v1/sec-form4)
 *   2. SEC 13F institutional flows → "13F Flows": famous funds' NEW /
 *      ADD / TRIM / EXIT positions, estimated dollar flow, conviction
 *      score and consensus action (GET /v1/sec-13f)
 *   3. Macro calendar guard → "Macro Calendar": upcoming & released
 *      economic events, the ±N-minute pause window, PAUSE_NEW_ENTRIES /
 *      CAUTION / NORMAL and beat/miss surprises (GET /v1/macro-calendar)
 *
 * API access (pick one, put the key in Settings!B2)
 *   • RapidAPI  — https://rapidapi.com/김건엽/api/us-market-sec-macro-feed-api
 *                 (free BASIC plan: 100 requests/month; header x-rapidapi-key)
 *   • API.market — https://api.market/store/smart-data-api/smart-data-api
 *                 (header x-api-market-key; product slug smart-data-api)
 *
 * Gateway-only since Smart Data API v1.8.4 (2026-12-29 guard expansion)
 *   The hub's /v1/sec-form4, /v1/sec-13f and /v1/macro-calendar routes on
 *   https://hub.celldc.top/apps/smart-data-api only accept requests that come
 *   through the API.market or RapidAPI gateway. A direct hub call without the
 *   gateway secret answers HTTP 401 gateway_secret_required, so this template
 *   never calls the hub directly: pick RapidAPI or API.market in Settings!B3
 *   and enter your key. No subscription? Pay per call at
 *   https://hub.celldc.top/apps/smart-data-api/x402/sec-form4 ($0.005),
 *   /x402/sec-13f ($0.01) and /x402/macro-calendar ($0.003) USDC on Base
 *   (needs an x402-capable client — not wired in here).
 *
 * Sample test
 *   Menu → 🧪 Sample test (3 light calls) calls your marketplace gateway's
 *   three light endpoints (/v1/sec-form4, /v1/sec-13f, /v1/macro-calendar)
 *   with your key and fills the sheets. Those are normal gateway requests,
 *   so they may count against your plan (3 requests per sample).
 *
 * Security
 *   Nothing secret is stored in this file. The key lives only in your
 *   own copy of the sheet (Settings!B2) or, better, in this script's
 *   Properties via menu → 🔑 Save API key privately…
 */

/* ----------------------------- configuration ----------------------------- */

var SETTINGS_SHEET = 'Settings';
var INSIDER_SHEET = 'Insider Trades';
var FLOWS_SHEET = '13F Flows';
var MACRO_SHEET = 'Macro Calendar';

var KEY_PROPERTY = 'SEC_MACRO_FEED_API_KEY';

var DEFAULT_PRESET_FUNDS = 'berkshire,bridgewater,renaissance,citadel,tiger_global,coatue,appaloosa,pershing_square,third_point,baupost';

var PROVIDERS = {
  rapidapi: {
    label: 'RapidAPI',
    baseUrl: 'https://us-market-sec-macro-feed-api.p.rapidapi.com',
    keyHeader: 'x-rapidapi-key',
    hostHeader: 'x-rapidapi-host',
    host: 'us-market-sec-macro-feed-api.p.rapidapi.com',
    signup: 'https://rapidapi.com/김건엽/api/us-market-sec-macro-feed-api'
  },
  apimarket: {
    label: 'API.market',
    baseUrl: 'https://prod.api.market/api/v1/smart-data-api/smart-data-api',
    keyHeader: 'x-api-market-key',
    hostHeader: null,
    host: null,
    signup: 'https://api.market/store/smart-data-api/smart-data-api'
  }
};

var INSIDER_HEADERS = [
  'Key',
  'Record type',
  'Ticker',
  'Company',
  'Insider / buyers',
  'Roles',
  'Code',
  'Type',
  'Transaction date',
  'Filing date',
  'Shares',
  'Price / share',
  'Total value USD',
  '10b5-1 plan',
  'Cluster buy',
  'Cluster buyers',
  'Signal score',
  'Signal drivers',
  'Filing URL',
  'Notes',
  'Last checked'
];

var FLOW_HEADERS = [
  'Key',
  'Fund',
  'Fund manager',
  'Report period',
  'Filed',
  'Action',
  'Ticker',
  'Issuer',
  'CUSIP',
  'Put/Call',
  'Share change',
  'Share change %',
  'Est. flow USD',
  'Current value USD',
  'Portfolio weight %',
  'Conviction score',
  'Consensus action',
  'Funds (acc / dist / hold)',
  'Conviction drivers',
  'Filing URL',
  'Last checked'
];

var MACRO_HEADERS = [
  'Key',
  'Event',
  'Currency',
  'Impact',
  'Event time (UTC)',
  'Minutes until',
  'Status',
  'High-risk window',
  'Trading action',
  'Forecast',
  'Previous',
  'Actual',
  'Surprise %',
  'Surprise direction',
  'Material surprise',
  'Sources',
  'Note',
  'Last checked'
];

// Number formats re-applied after each write: [1-based column, format].
var INSIDER_FORMATS = [
  [11, '#,##0'], [12, '#,##0.00'], [13, '#,##0'], [16, '#,##0'], [17, '0']
];
var FLOW_FORMATS = [
  [11, '#,##0'], [12, '0.0'], [13, '#,##0'], [14, '#,##0'], [15, '0.00'], [16, '0']
];
var MACRO_FORMATS = [
  [6, '0'], [13, '0.0']
];

var GUARD_ROW = 29;    // Settings!B29 — macro guard summary
var LAST_RUN_ROW = 30; // Settings!B30 — last run summary

/* --------------------------------- menu --------------------------------- */

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('📈 SEC & Macro Feed')
    .addItem('1. Set up sheets (first time)', 'setupSecMacroFeed')
    .addItem('▶ Refresh all (Form 4 + 13F + Macro)', 'runSecMacroFeed')
    .addItem('👤 Refresh Form 4 insiders only', 'runForm4Only')
    .addItem('🏦 Refresh 13F flows only', 'run13fOnly')
    .addItem('📅 Refresh macro calendar only', 'runMacroOnly')
    .addItem('🧪 Sample test (3 light calls)', 'runSecMacroSample')
    .addItem('🔑 Save API key privately…', 'saveApiKeyPrivately')
    .addItem('Clear results', 'clearSecMacroResults')
    .addToUi();
}

/* ------------------------------- setup -------------------------------- */

/**
 * Creates the Settings / Insider Trades / 13F Flows / Macro Calendar sheets
 * with headers, defaults and dropdowns. Safe to run again: it never
 * overwrites existing settings or data.
 */
function setupSecMacroFeed() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  ensureSheets_(ss);
  SpreadsheetApp.getActiveSpreadsheet().toast(
    'Sheets ready: Settings, Insider Trades, 13F Flows, Macro Calendar.',
    '📈 SEC & Macro Feed', 5
  );
}

function ensureSheets_(ss) {
  var sheets = {};

  var settings = ss.getSheetByName(SETTINGS_SHEET);
  if (!settings) {
    settings = ss.insertSheet(SETTINGS_SHEET, 0);
    initSettingsSheet_(settings);
  } else if (String(settings.getRange(1, 1).getValue()).trim() === '') {
    initSettingsSheet_(settings);
  }
  sheets.settings = settings;

  var insider = ss.getSheetByName(INSIDER_SHEET);
  if (!insider) {
    insider = ss.insertSheet(INSIDER_SHEET);
    initInsiderSheet_(insider);
  } else if (String(insider.getRange(1, 1).getValue()).trim() === '') {
    initInsiderSheet_(insider);
  }
  sheets.insider = insider;

  var flows = ss.getSheetByName(FLOWS_SHEET);
  if (!flows) {
    flows = ss.insertSheet(FLOWS_SHEET);
    initFlowsSheet_(flows);
  } else if (String(flows.getRange(1, 1).getValue()).trim() === '') {
    initFlowsSheet_(flows);
  }
  sheets.flows = flows;

  var macro = ss.getSheetByName(MACRO_SHEET);
  if (!macro) {
    macro = ss.insertSheet(MACRO_SHEET);
    initMacroSheet_(macro);
  } else if (String(macro.getRange(1, 1).getValue()).trim() === '') {
    initMacroSheet_(macro);
  }
  sheets.macro = macro;

  return sheets;
}

function styleHeader_(sheet, headers, color) {
  var range = sheet.getRange(1, 1, 1, headers.length);
  range.setValues([headers]);
  range.setFontWeight('bold');
  range.setFontColor('#ffffff');
  range.setBackground(color || '#0b6e4f');
  range.setWrap(true);
  sheet.setFrozenRows(1);
  sheet.setRowHeight(1, 36);
}

function initSettingsSheet_(sheet) {
  var rows = [
    ['US Market, SEC & Macro Feed — Settings', '', ''],
    ['API key', '', 'Paste your RapidAPI (x-rapidapi-key) or API.market (x-api-market-key) key for the Marketplace you pick below. Required — the hub is gateway-only since Smart Data API v1.8.4 (direct calls answer HTTP 401 gateway_secret_required).'],
    ['Marketplace', 'RapidAPI', 'RapidAPI or API.market gateway (choose from the dropdown). Direct hub calls are closed — gateway-only since v1.8.4, HTTP 401 gateway_secret_required. Pay-per-call without a subscription: https://hub.celldc.top/apps/smart-data-api/x402/sec-form4 ($0.005), /x402/sec-13f ($0.01), /x402/macro-calendar ($0.003) USDC on Base.'],
    ['Form 4 — tickers (blank = market-wide latest filings)', '', 'Watchlist like NVDA,MSFT (last 30 days per ticker). Blank = the market-wide latest Form 4 feed.'],
    ['Form 4 — min transaction USD', 100000, 'Drop trades smaller than this (shares × price). Default 100,000.'],
    ['Form 4 — transaction codes', 'P,S', 'P = open-market buy, S = open-market sale. Or just P for insider buys only.'],
    ['Form 4 — roles (blank = all)', '', 'CEO,CFO,Director,Officer,TenPercentOwner (comma-separated). Blank = every insider role.'],
    ['Form 4 — only cluster buys (TRUE/FALSE)', false, 'TRUE = only open-market buys where 2+ insiders bought within the cluster window.'],
    ['Form 4 — max filings (10–400)', 60, 'How many newest Form 4 filings are parsed. 60–100 keeps a refresh under ~20 seconds.'],
    ['13F — preset funds', DEFAULT_PRESET_FUNDS, 'Comma-separated preset fund keys (berkshire, bridgewater, renaissance, citadel, tiger_global, coatue, appaloosa, pershing_square, third_point, baupost). Blank = the API default ten funds.'],
    ['13F — tickers (blank = all)', '', 'Only these tickers, e.g. NVDA,MSFT,AAPL. Blank = every holding across the selected funds.'],
    ['13F — actions', 'NEW,ADD,TRIM,EXIT', 'NEW, ADD, TRIM, EXIT (add HOLD to include unchanged positions).'],
    ['13F — max results (1–1000)', 50, 'Rows on the 13F Flows sheet, sorted by conviction score.'],
    ['Macro — currencies (blank = all)', 'USD,EUR,JPY', 'Comma-separated currency codes. Blank = every currency.'],
    ['Macro — impacts', 'High,Medium', 'High, Medium, Low (comma-separated).'],
    ['Macro — window days ahead (0–30)', 3, 'How many days ahead to list. 3 = the next 3 days of releases.'],
    ['Macro — past days (0–14)', 1, 'Days of already-released events to keep (for the beat/miss surprise columns).'],
    ['Macro — risk window minutes (1–240)', 30, 'A High-impact release inside ±N minutes is highRiskWindow = PAUSE_NEW_ENTRIES.'],
    ['Macro — max events (1–1000)', 100, 'Cap on macro event rows written to the Macro Calendar sheet.'],
    ['', '', ''],
    ['HOW TO USE', '', ''],
    ['1', 'Paste your API key in cell B2 (yellow cell) — or use the menu: 🔑 Save API key privately…', ''],
    ['2', 'Menu: 📈 SEC & Macro Feed → ▶ Refresh all (Form 4 + 13F + Macro). Each refresh = 3 API calls.', ''],
    ['3', 'Want to preview first? Run 🧪 Sample test (3 light calls): calls the same three endpoints through your marketplace gateway with your key — may count as 3 requests on your plan.', ''],
    ['Note', 'Form 4 = who is buying/selling inside US public companies (insider_trade rows + insider_cluster rows). 13F = what famous funds reported buying/selling last quarter.', ''],
    ['Note', '13F filings are quarterly and lag up to 45 days; the estimated dollar flow is share change × quarter-end price. Not financial advice.', ''],
    ['Note', 'Macro guard: High-impact release inside ±N minutes = PAUSE_NEW_ENTRIES; inside the wider caution window = CAUTION; otherwise NORMAL. This is a calendar rule, not advice.', ''],
    ['Note', 'Privacy filter: only role-based recruiting inboxes are returned on the ATS feed; Form 4 and 13F data is public SEC filing data (insider names and fund names are public records).', ''],
    ['Macro guard (last refresh)', '', ''],
    ['Last run', '', '']
  ];
  sheet.getRange(1, 1, rows.length, 3).setValues(rows);
  sheet.getRange('A1').setFontWeight('bold').setFontSize(14);
  sheet.getRange('A2:A19').setFontWeight('bold');
  sheet.getRange('A21').setFontWeight('bold');
  sheet.getRange('A29:A30').setFontWeight('bold');

  sheet.getRange('B2').setBackground('#fff2cc').setNote('Your own API key. Never paste a key into a sheet you share with others — use the menu "Save API key privately…" instead.');
  sheet.getRange('B3').setDataValidation(
    SpreadsheetApp.newDataValidation().requireValueInList(['RapidAPI', 'API.market'], true).build()
  );
  sheet.getRange('B3').setNote('Pick RapidAPI or API.market. The hub is gateway-only since Smart Data API v1.8.4 — a direct hub call answers HTTP 401 gateway_secret_required.');
  sheet.getRange('B9').setDataValidation(
    SpreadsheetApp.newDataValidation().requireNumberBetween(10, 400).build()
  );
  sheet.getRange('B13').setDataValidation(
    SpreadsheetApp.newDataValidation().requireNumberBetween(1, 1000).build()
  );
  sheet.getRange('B16').setDataValidation(
    SpreadsheetApp.newDataValidation().requireNumberBetween(0, 30).build()
  );
  sheet.getRange('B17').setDataValidation(
    SpreadsheetApp.newDataValidation().requireNumberBetween(0, 14).build()
  );
  sheet.getRange('B18').setDataValidation(
    SpreadsheetApp.newDataValidation().requireNumberBetween(1, 240).build()
  );
  sheet.getRange('B19').setDataValidation(
    SpreadsheetApp.newDataValidation().requireNumberBetween(1, 1000).build()
  );

  sheet.getRange('A22:C28').setWrap(true);
  sheet.setColumnWidth(1, 360);
  sheet.setColumnWidth(2, 190);
  sheet.setColumnWidth(3, 640);
  sheet.setRowHeights(1, rows.length, 22);
  sheet.setRowHeight(1, 30);
  sheet.setRowHeight(25, 40);
  sheet.setRowHeight(26, 40);
  sheet.setRowHeight(27, 40);
  sheet.setRowHeight(28, 40);
  sheet.setRowHeight(29, 36);
  sheet.setRowHeight(30, 54);
}

function initInsiderSheet_(sheet) {
  styleHeader_(sheet, INSIDER_HEADERS, '#b45309');
  var maxData = Math.max(1, sheet.getMaxRows() - 1);
  sheet.getRange(2, 1, maxData, 1).setNumberFormat('@');      // Key as plain text
  sheet.getRange(2, 11, maxData, 1).setNumberFormat('#,##0');   // Shares
  sheet.getRange(2, 12, maxData, 1).setNumberFormat('#,##0.00');// Price / share
  sheet.getRange(2, 13, maxData, 1).setNumberFormat('#,##0');   // Total value USD
  sheet.getRange(2, 16, maxData, 1).setNumberFormat('#,##0');   // Cluster buyers
  sheet.getRange(2, 17, maxData, 1).setNumberFormat('0');       // Signal score
  sheet.setColumnWidth(1, 210);
  sheet.setColumnWidth(2, 110);
  sheet.setColumnWidth(3, 70);
  sheet.setColumnWidth(4, 200);
  sheet.setColumnWidth(5, 250);
  sheet.setColumnWidth(6, 170);
  sheet.setColumnWidth(7, 50);
  sheet.setColumnWidth(8, 60);
  sheet.setColumnWidth(9, 105);
  sheet.setColumnWidth(10, 95);
  sheet.setColumnWidth(11, 90);
  sheet.setColumnWidth(12, 85);
  sheet.setColumnWidth(13, 125);
  sheet.setColumnWidth(14, 75);
  sheet.setColumnWidth(15, 75);
  sheet.setColumnWidth(16, 85);
  sheet.setColumnWidth(17, 80);
  sheet.setColumnWidth(18, 320);
  sheet.setColumnWidth(19, 300);
  sheet.setColumnWidth(20, 220);
  sheet.setColumnWidth(21, 130);
  sheet.getRange(1, 1, 1, INSIDER_HEADERS.length).setWrap(true);
}

function initFlowsSheet_(sheet) {
  styleHeader_(sheet, FLOW_HEADERS, '#0b6e4f');
  var maxData = Math.max(1, sheet.getMaxRows() - 1);
  sheet.getRange(2, 1, maxData, 1).setNumberFormat('@');
  sheet.getRange(2, 11, maxData, 1).setNumberFormat('#,##0');    // Share change
  sheet.getRange(2, 12, maxData, 1).setNumberFormat('0.0');      // Share change %
  sheet.getRange(2, 13, maxData, 1).setNumberFormat('#,##0');    // Est. flow USD
  sheet.getRange(2, 14, maxData, 1).setNumberFormat('#,##0');    // Current value USD
  sheet.getRange(2, 15, maxData, 1).setNumberFormat('0.00');     // Portfolio weight %
  sheet.getRange(2, 16, maxData, 1).setNumberFormat('0');        // Conviction score
  sheet.setColumnWidth(1, 210);
  sheet.setColumnWidth(2, 150);
  sheet.setColumnWidth(3, 130);
  sheet.setColumnWidth(4, 95);
  sheet.setColumnWidth(5, 85);
  sheet.setColumnWidth(6, 60);
  sheet.setColumnWidth(7, 60);
  sheet.setColumnWidth(8, 200);
  sheet.setColumnWidth(9, 95);
  sheet.setColumnWidth(10, 70);
  sheet.setColumnWidth(11, 100);
  sheet.setColumnWidth(12, 85);
  sheet.setColumnWidth(13, 130);
  sheet.setColumnWidth(14, 130);
  sheet.setColumnWidth(15, 95);
  sheet.setColumnWidth(16, 85);
  sheet.setColumnWidth(17, 110);
  sheet.setColumnWidth(18, 130);
  sheet.setColumnWidth(19, 330);
  sheet.setColumnWidth(20, 300);
  sheet.setColumnWidth(21, 130);
  sheet.getRange(1, 1, 1, FLOW_HEADERS.length).setWrap(true);
}

function initMacroSheet_(sheet) {
  styleHeader_(sheet, MACRO_HEADERS, '#1d4ed8');
  var maxData = Math.max(1, sheet.getMaxRows() - 1);
  sheet.getRange(2, 1, maxData, 1).setNumberFormat('@');
  sheet.getRange(2, 6, maxData, 1).setNumberFormat('0');   // Minutes until
  sheet.getRange(2, 13, maxData, 1).setNumberFormat('0.0'); // Surprise %
  sheet.setColumnWidth(1, 210);
  sheet.setColumnWidth(2, 250);
  sheet.setColumnWidth(3, 70);
  sheet.setColumnWidth(4, 70);
  sheet.setColumnWidth(5, 135);
  sheet.setColumnWidth(6, 85);
  sheet.setColumnWidth(7, 80);
  sheet.setColumnWidth(8, 85);
  sheet.setColumnWidth(9, 135);
  sheet.setColumnWidth(10, 80);
  sheet.setColumnWidth(11, 80);
  sheet.setColumnWidth(12, 80);
  sheet.setColumnWidth(13, 80);
  sheet.setColumnWidth(14, 85);
  sheet.setColumnWidth(15, 85);
  sheet.setColumnWidth(16, 120);
  sheet.setColumnWidth(17, 160);
  sheet.setColumnWidth(18, 130);
  sheet.getRange(1, 1, 1, MACRO_HEADERS.length).setWrap(true);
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

function clampNumber_(value, min, max, fallback) {
  var n = parseFloat(String(value).replace(/[^0-9.\-]/g, ''));
  if (isNaN(n)) n = fallback;
  return Math.max(min, Math.min(max, n));
}

function readSettings_(settingsSheet) {
  var v = settingsSheet.getRange(2, 1, 18, 2).getValues(); // rows 2..19, cols A..B
  // v[0] API key · v[1] Marketplace · v[2] Form4 tickers · v[3] Form4 min USD · v[4] Form4 codes
  // v[5] Form4 roles · v[6] Form4 only cluster · v[7] Form4 max filings · v[8] 13F preset funds
  // v[9] 13F tickers · v[10] 13F actions · v[11] 13F max results · v[12] Macro currencies
  // v[13] Macro impacts · v[14] Macro window days · v[15] Macro past days · v[16] Macro risk minutes · v[17] Macro max events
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

  return {
    apiKey: apiKey,
    providerKey: providerKey,
    form4Tickers: String(v[2][1] || '').trim(),
    form4MinUsd: clampNumber_(v[3][1], 0, 1000000000, 100000),
    form4Codes: String(v[4][1] || 'P,S').trim() || 'P,S',
    form4Roles: String(v[5][1] || '').trim(),
    form4OnlyCluster: toBool_(v[6][1], false),
    form4MaxFilings: clampInt_(v[7][1], 10, 400, 60),
    presetFunds: String(v[8][1] === null || v[8][1] === undefined ? '' : v[8][1]).trim(),
    f13Tickers: String(v[9][1] || '').trim(),
    f13Actions: String(v[10][1] || 'NEW,ADD,TRIM,EXIT').trim() || 'NEW,ADD,TRIM,EXIT',
    f13MaxResults: clampInt_(v[11][1], 1, 1000, 50),
    macroCurrencies: String(v[12][1] || '').trim(),
    macroImpacts: String(v[13][1] || 'High,Medium').trim() || 'High,Medium',
    macroWindowDays: clampInt_(v[14][1], 0, 30, 3),
    macroPastDays: clampInt_(v[15][1], 0, 14, 1),
    macroRiskMinutes: clampInt_(v[16][1], 1, 240, 30),
    macroMaxEvents: clampInt_(v[17][1], 1, 1000, 100)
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

function writeGuard_(text) {
  try {
    var settings = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SETTINGS_SHEET);
    if (!settings) return;
    settings.getRange(GUARD_ROW, 1, 1, 2).setValues([['Macro guard (last refresh)', text]]);
    settings.getRange(GUARD_ROW, 2).setWrap(true);
  } catch (e) {
    // summary is a convenience only
  }
}

/* ------------------------------ entry points ------------------------------ */

/**
 * Menu: ▶ Refresh all (Form 4 + 13F + Macro)
 */
function runSecMacroFeed() {
  runFeedsMenu_('all');
}

/**
 * Menu: 👤 Refresh Form 4 insiders only
 */
function runForm4Only() {
  runFeedsMenu_('form4');
}

/**
 * Menu: 🏦 Refresh 13F flows only
 */
function run13fOnly() {
  runFeedsMenu_('13f');
}

/**
 * Menu: 📅 Refresh macro calendar only
 */
function runMacroOnly() {
  runFeedsMenu_('macro');
}

function feedersFor_(which, sheets, settings) {
  var all = [
    { key: 'form4', name: 'Form 4', run: function (now) { return refreshInsiders_(sheets, settings, now); } },
    { key: '13f', name: '13F flows', run: function (now) { return refresh13f_(sheets, settings, now); } },
    { key: 'macro', name: 'Macro calendar', run: function (now) { return refreshMacro_(sheets, settings, now); } }
  ];
  if (which === 'all') return all;
  return all.filter(function (f) { return f.key === which; });
}

function runFeedsMenu_(which) {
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
    var feeders = feedersFor_(which, sheets, settings);
    var now = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm');
    var parts = [];
    var failures = [];

    for (var i = 0; i < feeders.length; i++) {
      SpreadsheetApp.getActiveSpreadsheet().toast(
        'Refreshing ' + feeders[i].name + '… (call ' + (i + 1) + ' of ' + feeders.length + ')',
        '📈 SEC & Macro Feed', 20
      );
      var res;
      try {
        res = feeders[i].run(now);
      } catch (err) {
        res = { ok: false, error: (err && err.message) ? err.message : String(err), fatal: false };
      }
      if (res.ok) {
        parts.push(res.summary);
      } else if (res.fatal) {
        throw new Error(res.error);
      } else {
        failures.push(feeders[i].name + ': ' + res.error);
      }
      if (feeders.length > 1) Utilities.sleep(600);
    }

    var summary = finishSummary_(now, parts, failures, feeders.length + ' API call(s)');
    writeLastRun_(summary);
    SpreadsheetApp.getActiveSpreadsheet().toast(summary, '✅ SEC & Macro Feed finished', 20);
    if (failures.length) {
      SpreadsheetApp.getUi().alert('Some feeds failed:\n\n' + failures.join('\n'));
    }
  } catch (err) {
    var message = err && err.message ? err.message : String(err);
    try { SpreadsheetApp.getUi().alert('SEC & Macro Feed: ' + message); } catch (e) {}
    writeLastRun_('Failed: ' + message);
  }
}

/**
 * Menu: 🧪 Sample test (3 light calls)
 * Calls your marketplace gateway's three light endpoints (/v1/sec-form4,
 * /v1/sec-13f, /v1/macro-calendar) with the key from Settings and fills the
 * three sheets with live rows. The hub is gateway-only since the 2026-12-29
 * guard expansion (Smart Data API v1.8.4), so the sample goes through RapidAPI
 * or API.market exactly like a normal refresh: 3 gateway requests that may
 * count against your plan (a direct hub call without the gateway secret would
 * answer HTTP 401 gateway_secret_required — this function never calls the hub
 * directly).
 */
function runSecMacroSample() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheets = ensureSheets_(ss);
  var now = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm');
  var parts = [];
  var failures = [];

  var samples = [
    {
      name: 'Form 4',
      path: '/v1/sec-form4?maxFilings=60&minTransactionUsd=50000&transactionCodes=P,S&clusterWindowDays=7',
      apply: function (body) {
        var rows = (Array.isArray(body.rows) ? body.rows : []).map(function (r) { return insiderRow_(r, now); });
        writeDataRows_(sheets.insider, INSIDER_HEADERS, rows, INSIDER_FORMATS);
        var c = body.counts || {};
        parts.push('Form 4: ' + rows.length + ' row(s) (' + (c.trades || 0) + ' trades, ' + (c.clusters || 0) + ' clusters)');
      }
    },
    {
      name: '13F flows',
      path: '/v1/sec-13f?maxResults=10&sortBy=conviction',
      apply: function (body) {
        var rows = (Array.isArray(body.rows) ? body.rows : []).map(function (r) { return flowRow_(r, now); });
        writeDataRows_(sheets.flows, FLOW_HEADERS, rows, FLOW_FORMATS);
        parts.push('13F: ' + rows.length + ' row(s) (period ' + (body.reportPeriod || 'latest') + ')');
      }
    },
    {
      name: 'Macro calendar',
      path: '/v1/macro-calendar?currencies=USD,EUR&windowDays=2&pastDays=1&maxEvents=10',
      apply: function (body) {
        var events = (Array.isArray(body.rows) ? body.rows : []).filter(function (r) { return r.recordType === 'macro_event'; });
        var rows = events.map(function (r) { return macroRow_(r, now); });
        writeDataRows_(sheets.macro, MACRO_HEADERS, rows, MACRO_FORMATS);
        var guardText = guardText_(body.guard);
        if (guardText) writeGuard_(guardText + ' (sample)');
        parts.push('Macro: ' + rows.length + ' event(s)' + (guardText ? ' — ' + guardText : ''));
      }
    }
  ];

  try {
    var settings = readSettings_(sheets.settings);
    var provider = PROVIDERS[settings.providerKey] || PROVIDERS.rapidapi;
    if (!settings.apiKey) {
      throw new Error(sampleNeedsKeyMessage_());
    }
    SpreadsheetApp.getActiveSpreadsheet().toast('Loading the sample through the ' + provider.label + ' gateway (3 requests)…', '📈 SEC & Macro Feed', 20);
    for (var i = 0; i < samples.length; i++) {
      var resp = callApi_(settings, samples[i].path);
      if (resp.code !== 200 || !resp.body || resp.body.ok !== true) {
        failures.push(samples[i].name + ': ' + apiErrorMessage_(resp, settings));
        continue;
      }
      try {
        samples[i].apply(resp.body);
      } catch (applyErr) {
        failures.push(samples[i].name + ': ' + (applyErr && applyErr.message ? applyErr.message : String(applyErr)));
      }
    }

    var summary = finishSummary_(now, parts, failures, 'sample via ' + provider.label + ' gateway (3 requests — may count on your plan)');
    writeLastRun_(summary);
    SpreadsheetApp.getActiveSpreadsheet().toast(summary, '✅ Sample loaded', 20);
    if (failures.length) {
      SpreadsheetApp.getUi().alert('Some sample feeds failed:\n\n' + failures.join('\n'));
    }
  } catch (err) {
    var message = err && err.message ? err.message : String(err);
    try { SpreadsheetApp.getUi().alert('SEC & Macro Feed sample: ' + message); } catch (e) {}
    writeLastRun_('Sample failed: ' + message);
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
 * Clears the three data sheets (Insider Trades, 13F Flows, Macro Calendar)
 * and the guard / last-run cells, keeping your settings and API key.
 */
function clearSecMacroResults() {
  var ui = SpreadsheetApp.getUi();
  var response = ui.alert('Clear results?', 'This clears the rows on Insider Trades, 13F Flows and Macro Calendar (settings and API key stay).', ui.ButtonSet.YES_NO);
  if (response !== ui.Button.YES) return;

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheets = ensureSheets_(ss);

  clearDataRows_(sheets.insider, INSIDER_HEADERS.length);
  clearDataRows_(sheets.flows, FLOW_HEADERS.length);
  clearDataRows_(sheets.macro, MACRO_HEADERS.length);
  writeGuard_('');
  writeLastRun_('');
  ss.toast('Results cleared. Your settings were kept.', '📈 SEC & Macro Feed', 5);
}

function clearDataRows_(sheet, colCount) {
  var lastRow = sheet.getLastRow();
  if (lastRow > 1) sheet.getRange(2, 1, lastRow - 1, colCount).clearContent();
}

/* ----------------------------- the three feeds ----------------------------- */

function refreshInsiders_(sheets, settings, now) {
  var resp = callApi_(settings, '/v1/sec-form4?' + buildForm4Params_(settings));
  if (isAuthQuota_(resp)) return { ok: false, fatal: true, error: apiErrorMessage_(resp, settings) };
  if (resp.code !== 200 || !resp.body || resp.body.ok !== true) {
    return { ok: false, error: apiErrorMessage_(resp, settings) };
  }
  var body = resp.body;
  var rows = (Array.isArray(body.rows) ? body.rows : []).map(function (r) { return insiderRow_(r, now); });
  writeDataRows_(sheets.insider, INSIDER_HEADERS, rows, INSIDER_FORMATS);

  var c = body.counts || {};
  var vs = body.buyVsSell || {};
  var summary = 'Form 4: ' + (c.trades != null ? c.trades : rows.length) + ' trade(s)' +
    (c.clusters ? ' + ' + c.clusters + ' cluster(s)' : '') +
    (vs.buyUsd != null ? ' (buys $' + commas_(vs.buyUsd) + ' / sells $' + commas_(vs.sellUsd || 0) + ')' : '') +
    (body.complete === false ? ' [partial]' : '');
  return { ok: true, rows: rows.length, summary: summary };
}

function refresh13f_(sheets, settings, now) {
  var resp = callApi_(settings, '/v1/sec-13f?' + build13fParams_(settings));
  if (isAuthQuota_(resp)) return { ok: false, fatal: true, error: apiErrorMessage_(resp, settings) };
  if (resp.code !== 200 || !resp.body || resp.body.ok !== true) {
    return { ok: false, error: apiErrorMessage_(resp, settings) };
  }
  var body = resp.body;
  var rows = (Array.isArray(body.rows) ? body.rows : []).map(function (r) { return flowRow_(r, now); });
  writeDataRows_(sheets.flows, FLOW_HEADERS, rows, FLOW_FORMATS);

  var summary = '13F: ' + rows.length + ' row(s) (period ' + (body.reportPeriod || 'latest') + ')' +
    (body.complete === false ? ' [partial]' : '');
  return { ok: true, rows: rows.length, summary: summary };
}

function refreshMacro_(sheets, settings, now) {
  var resp = callApi_(settings, '/v1/macro-calendar?' + buildMacroParams_(settings));
  if (isAuthQuota_(resp)) return { ok: false, fatal: true, error: apiErrorMessage_(resp, settings) };
  if (resp.code !== 200 || !resp.body || resp.body.ok !== true) {
    return { ok: false, error: apiErrorMessage_(resp, settings) };
  }
  var body = resp.body;
  var events = (Array.isArray(body.rows) ? body.rows : []).filter(function (r) { return r.recordType === 'macro_event'; });
  var rows = events.map(function (r) { return macroRow_(r, now); });
  writeDataRows_(sheets.macro, MACRO_HEADERS, rows, MACRO_FORMATS);

  var guardText = guardText_(body.guard);
  if (guardText) writeGuard_(guardText);
  var summary = 'Macro: ' + rows.length + ' event(s)' + (guardText ? ' — ' + guardText : '') +
    (body.complete === false ? ' [partial]' : '');
  return { ok: true, rows: rows.length, summary: summary };
}

function guardText_(guard) {
  if (!guard) return '';
  var parts = [];
  if (guard.recommendedAction) parts.push('guard ' + guard.recommendedAction);
  if (guard.pausedWindows !== undefined && guard.pausedWindows !== null) parts.push(guard.pausedWindows + ' pause window(s)');
  if (guard.nextHighImpactEvent) {
    var n = guard.nextHighImpactEvent;
    var when = fmtUtc_(n.eventTimeUtc);
    var eta = (n.minutesUntil !== undefined && n.minutesUntil !== null) ? ' (in ' + n.minutesUntil + ' min)' : '';
    parts.push('next: ' + (n.title || 'event') + ' [' + (n.currency || '') + '] ' + when + eta);
  }
  return parts.join(' · ');
}

function finishSummary_(now, parts, failures, callsNote) {
  var summary = now + ' — ' + (parts.length ? parts.join(' · ') : 'no feed returned data');
  if (failures.length) summary += ' || Failed — ' + failures.join('; ');
  if (callsNote) summary += ' — ' + callsNote;
  return summary;
}

/* ------------------------------ query builders ------------------------------ */

function buildForm4Params_(settings) {
  var p = [
    'minTransactionUsd=' + encodeURIComponent(String(settings.form4MinUsd)),
    'transactionCodes=' + encodeURIComponent(settings.form4Codes),
    'maxFilings=' + encodeURIComponent(String(settings.form4MaxFilings)),
    'clusterWindowDays=7'
  ];
  if (settings.form4Tickers) p.push('tickers=' + encodeURIComponent(settings.form4Tickers));
  if (settings.form4Roles) p.push('roles=' + encodeURIComponent(settings.form4Roles));
  if (settings.form4OnlyCluster) p.push('onlyClusterBuys=true');
  return p.join('&');
}

function build13fParams_(settings) {
  var p = ['reportPeriod=latest'];
  if (settings.presetFunds) p.push('presetFunds=' + encodeURIComponent(settings.presetFunds));
  if (settings.f13Actions) p.push('actions=' + encodeURIComponent(settings.f13Actions));
  p.push('addThresholdPct=25');
  p.push('sortBy=conviction');
  p.push('maxResults=' + encodeURIComponent(String(settings.f13MaxResults)));
  if (settings.f13Tickers) p.push('tickers=' + encodeURIComponent(settings.f13Tickers));
  return p.join('&');
}

function buildMacroParams_(settings) {
  var p = [];
  if (settings.macroCurrencies) p.push('currencies=' + encodeURIComponent(settings.macroCurrencies));
  if (settings.macroImpacts) p.push('impacts=' + encodeURIComponent(settings.macroImpacts));
  p.push('windowDays=' + encodeURIComponent(String(settings.macroWindowDays)));
  p.push('pastDays=' + encodeURIComponent(String(settings.macroPastDays)));
  p.push('riskWindowMinutes=' + encodeURIComponent(String(settings.macroRiskMinutes)));
  p.push('maxEvents=' + encodeURIComponent(String(settings.macroMaxEvents)));
  return p.join('&');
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

function callApi_(settings, pathWithQuery) {
  var provider = PROVIDERS[settings.providerKey] || PROVIDERS.rapidapi;
  var url = provider.baseUrl + pathWithQuery;
  var headers = {};
  headers[provider.keyHeader] = settings.apiKey;
  if (provider.hostHeader && provider.host) headers[provider.hostHeader] = provider.host;
  try {
    return fetchJson_(url, headers);
  } catch (netErr) {
    return { code: 0, body: null, text: String(netErr && netErr.message ? netErr.message : netErr) };
  }
}

function isAuthQuota_(resp) {
  return resp && (resp.code === 401 || resp.code === 403 || resp.code === 429);
}

function sampleNeedsKeyMessage_() {
  return 'The sample calls are gateway-only now (Smart Data API v1.8.4): they need your RapidAPI or API.market key just like a normal refresh. ' +
    'Paste your key in Settings!B2 (or menu → 🔑 Save API key privately…) and pick the matching Marketplace in Settings!B3. ' +
    'The sample makes 3 gateway requests (/v1/sec-form4, /v1/sec-13f, /v1/macro-calendar) that may count against your plan. ' +
    'Free plans: RapidAPI BASIC (100 requests/month) or API.market Free Trial. ' +
    'Pay per call without a key: https://hub.celldc.top/apps/smart-data-api/x402/sec-form4 ($0.005), /x402/sec-13f ($0.01), /x402/macro-calendar ($0.003) USDC on Base.';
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
    return 'The sec-form4 / sec-13f / macro-calendar hub routes are gateway-only (Smart Data API v1.8.4): a direct call without the gateway secret returns HTTP 401 gateway_secret_required. ' +
      'Use the RapidAPI or API.market gateway URL with your key (Settings!B3 = RapidAPI or API.market, key in Settings!B2), ' +
      'or pay per call at https://hub.celldc.top/apps/smart-data-api/x402/sec-form4 ($0.005), /x402/sec-13f ($0.01), /x402/macro-calendar ($0.003) USDC on Base.';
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

/* ----------------------------- row builders ----------------------------- */

function numOrBlank_(v) {
  return (v === null || v === undefined || v === '') ? '' : v;
}

function textOrBlank_(v) {
  return (v === null || v === undefined) ? '' : String(v);
}

function boolText_(v) {
  if (v === true) return 'Yes';
  if (v === false) return 'No';
  return '';
}

function commas_(n) {
  if (n === null || n === undefined || isNaN(Number(n))) return '';
  var s = String(Math.round(Math.abs(Number(n))));
  var neg = Number(n) < 0 ? '-' : '';
  return neg + s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

function fmtUtc_(iso) {
  if (!iso) return '';
  var s = String(iso).trim();
  var m = s.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/);
  if (m) return m[1] + ' ' + m[2] + ' UTC';
  return s;
}

function insiderRow_(r, now) {
  if (!r) return [];
  if (r.recordType === 'insider_cluster') {
    return [
      clusterKey_(r),
      'insider_cluster',
      r.ticker || '',
      r.companyName || '',
      textOrBlank_(r.clusterBuyers),
      '',
      r.transactionCode || 'P',
      r.transactionType || 'buy',
      r.latestTransactionDate || '',
      '',
      '',
      '',
      numOrBlank_(r.clusterTotalUsd),
      '',
      'Yes',
      numOrBlank_(r.clusterBuyerCount),
      numOrBlank_(r.insiderSignalScore),
      'Cluster buy: ' + (r.clusterBuyerCount || '?') + ' insider(s) in a ' + (r.clusterWindowDays || '?') +
        '-day window (since ' + (r.clusterStartDate || '?') + ')',
      '',
      '',
      now
    ];
  }

  var roles = Array.isArray(r.roles) ? r.roles.join(', ') : '';
  var rolesWithTitle = roles + (r.officerTitle ? (roles ? ' — ' : '') + r.officerTitle : '');
  var notes = [];
  if (r.isLateFiling) notes.push('late filing (' + (r.filingDelayBusinessDays != null ? r.filingDelayBusinessDays : '?') + ' business day(s))');
  if (r.isAmendment) notes.push('amendment');
  if (r.isDerivative) notes.push('derivative transaction');
  if (r.is10b51Plan === null || r.is10b51Plan === undefined) notes.push('10b5-1 plan: not disclosed');

  return [
    tradeKey_(r),
    'insider_trade',
    r.ticker || '',
    r.companyName || '',
    r.insiderName || '',
    rolesWithTitle,
    r.transactionCode || '',
    r.transactionType || '',
    r.transactionDate || '',
    r.filingDate || '',
    numOrBlank_(r.shares),
    numOrBlank_(r.pricePerShare),
    numOrBlank_(r.totalValueUsd),
    boolText_(r.is10b51Plan),
    r.isClusterBuy ? 'Yes' : 'No',
    numOrBlank_(r.clusterBuyerCount),
    numOrBlank_(r.insiderSignalScore),
    r.signalDrivers || '',
    r.filingUrl || '',
    notes.join('; '),
    now
  ];
}

function tradeKey_(r) {
  if (r.dedupeKey) return 'f4|' + r.dedupeKey;
  return 'f4|' + [r.accessionNumber || '', r.insiderCik || '', r.transactionDate || '', r.securityTitle || '', r.shares != null ? r.shares : ''].join('|');
}

function clusterKey_(r) {
  return 'f4c|' + [r.ticker || '', r.latestTransactionDate || '', r.clusterBuyerCount || '', r.clusterTotalUsd != null ? r.clusterTotalUsd : '', r.clusterStartDate || ''].join('|');
}

function flowRow_(r, now) {
  if (!r) return [];
  var funds = (r.fundsAccumulating != null ? r.fundsAccumulating : 0) + ' / ' +
    (r.fundsDistributing != null ? r.fundsDistributing : 0) + ' / ' +
    (r.fundsHolding != null ? r.fundsHolding : 0) +
    ' (of ' + (r.fundsReporting != null ? r.fundsReporting : '?') + ')';
  var drivers = Array.isArray(r.convictionDrivers) ? r.convictionDrivers.join('; ') : '';
  var key = '13f|' + [r.fundCik || '', r.reportPeriod || '', r.cusip || '', r.putCall || '', r.titleOfClass || ''].join('|');
  return [
    key,
    r.fundName || '',
    r.fundManager || '',
    r.reportPeriod || '',
    r.filingDate || '',
    r.action || '',
    r.ticker || '',
    r.issuerName || '',
    r.cusip || '',
    r.putCall || '',
    numOrBlank_(r.shareChange),
    numOrBlank_(r.shareChangePct),
    numOrBlank_(r.estimatedFlowUsd),
    numOrBlank_(r.currentValueUsd),
    numOrBlank_(r.portfolioWeightPct),
    numOrBlank_(r.convictionScore),
    r.consensusAction || '',
    funds,
    drivers,
    r.filingUrl || '',
    now
  ];
}

function macroRow_(r, now) {
  if (!r) return [];
  var key = 'macro|' + (r.dedupeKey || r.eventId || [r.currency || '', r.eventTimeUtc || '', r.title || ''].join('|'));
  return [
    key,
    r.title || '',
    r.currency || '',
    r.impact || '',
    fmtUtc_(r.eventTimeUtc),
    numOrBlank_(r.minutesUntil),
    r.status || '',
    r.highRiskWindow ? 'Yes' : 'No',
    r.tradingAction || '',
    textOrBlank_(r.forecast),
    textOrBlank_(r.previous),
    textOrBlank_(r.actual),
    numOrBlank_(r.surpriseDeltaPct),
    r.surpriseDirection || '',
    r.isMaterialSurprise ? 'Yes' : 'No',
    Array.isArray(r.sources) ? r.sources.join(', ') : textOrBlank_(r.sources),
    r.surpriseNote || '',
    now
  ];
}

/* ----------------------------- sheet writers ----------------------------- */

function writeDataRows_(sheet, headers, rows, numberFormats) {
  var lastRow = sheet.getLastRow();
  if (lastRow > 1) {
    sheet.getRange(2, 1, lastRow - 1, headers.length).clearContent();
  }
  if (!rows.length) return 0;
  var needed = rows.length + 1;
  if (sheet.getMaxRows() < needed) {
    sheet.insertRowsAfter(sheet.getMaxRows(), needed - sheet.getMaxRows());
  }
  sheet.getRange(2, 1, rows.length, headers.length).setValues(rows);
  sheet.getRange(2, 1, rows.length, 1).setNumberFormat('@'); // Key column as plain text
  (numberFormats || []).forEach(function (f) {
    sheet.getRange(2, f[0], rows.length, 1).setNumberFormat(f[1]);
  });
  sheet.getRange(2, 1, rows.length, headers.length).setWrap(false);
  return rows.length;
}
