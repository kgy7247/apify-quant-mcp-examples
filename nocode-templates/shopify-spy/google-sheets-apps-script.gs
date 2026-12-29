/**
 * Shopify Store Spy → Google Sheets (no-code template)
 * =====================================================================
 * Paste this whole file into a Google Sheet's Apps Script editor
 * (Extensions → Apps Script), save, reload the sheet, then use the
 * "🛍️ Shopify Spy" menu that appears next to Help.
 *
 * What it does
 *   1. Read Shopify store domains from the "Stores" sheet, column A.
 *   2. Call the Shopify Store Spy & E-commerce Intelligence API once
 *      per up to 5 domains (GET /v1/shopify-spy).
 *   3. Fill the Stores sheet with: product counts, new/updated in the
 *      last 30 days, price range, discount %, sold-out %, installed
 *      apps & marketing pixels, official business emails and socials.
 *   4. Optionally list every analyzed product in the "Products" sheet.
 *
 * API access (pick one, put the key in Settings!B2)
 *   • RapidAPI  — https://rapidapi.com/김건엽/api/shopify-store-spy-e-commerce-intelligence-api
 *                 (free BASIC plan: 100 requests/month; header x-rapidapi-key)
 *   • API.market — https://api.market/store/smart-data-api
 *                 (header x-api-market-key; product slug shopify-store-spy-api)
 *
 * Gateway-only since Smart Data API v1.8.4 (2026-12-29 guard expansion)
 *   The hub's /v1/shopify-spy and /v1/shopify-spy/sample routes on
 *   https://hub.celldc.top/apps/smart-data-api only accept requests that come
 *   through the API.market or RapidAPI gateway. A direct hub call without the
 *   gateway secret answers HTTP 401 gateway_secret_required, so this template
 *   never calls the hub directly: pick RapidAPI or API.market in Settings!B3
 *   and enter your key. No subscription? Pay per call at
 *   https://hub.celldc.top/apps/smart-data-api/x402/shopify-spy
 *   ($0.01 USDC on Base; needs an x402-capable client — not wired in here).
 *
 * Sample test
 *   Menu → 🧪 Sample test (fixed www.tentree.com) calls your marketplace
 *   gateway's /v1/shopify-spy/sample path with your key (fixed store
 *   www.tentree.com, 5 products) and fills the sheets so you can see the
 *   output. It is a normal gateway request, so it may count against your
 *   plan's quota.
 *
 * Security
 *   Nothing secret is stored in this file. The key lives only in your
 *   own copy of the sheet (Settings!B2) or, better, in this script's
 *   Properties via menu → 🔑 Save API key privately…
 */

/* ----------------------------- configuration ----------------------------- */

var SETTINGS_SHEET = 'Settings';
var STORES_SHEET = 'Stores';
var PRODUCTS_SHEET = 'Products';

var SPY_PATH = '/v1/shopify-spy';
var SAMPLE_PATH = '/v1/shopify-spy/sample'; // gateway-only since the 2026-12-29 guard — called via the selected marketplace
var KEY_PROPERTY = 'SHOPIFY_SPY_API_KEY';

var PROVIDERS = {
  rapidapi: {
    label: 'RapidAPI',
    baseUrl: 'https://shopify-store-spy-e-commerce-intelligence-api.p.rapidapi.com',
    keyHeader: 'x-rapidapi-key',
    hostHeader: 'x-rapidapi-host',
    host: 'shopify-store-spy-e-commerce-intelligence-api.p.rapidapi.com',
    signup: 'https://rapidapi.com/김건엽/api/shopify-store-spy-e-commerce-intelligence-api'
  },
  apimarket: {
    label: 'API.market',
    baseUrl: 'https://prod.api.market/api/v1/smart-data-api/shopify-store-spy-api',
    keyHeader: 'x-api-market-key',
    hostHeader: null,
    host: null,
    signup: 'https://api.market/store/smart-data-api'
  }
};

var STORE_HEADERS = [
  'Domain',
  'Status',
  'Store name',
  'Currency',
  'Products analyzed',
  'Catalog size',
  'New (30d)',
  'Updated (30d)',
  'Avg price',
  'Median price',
  'Min price',
  'Max price',
  'Discounted %',
  'Avg discount %',
  'Max discount %',
  'Sold out %',
  'Latest product update (UTC)',
  'Tech stack (apps & pixels)',
  'Business emails',
  'Social links',
  'Signals',
  'Store URL',
  'Error / notes',
  'Last checked'
];
var STORE_FIRST_COL = 1;           // column A
var STORE_RESULT_FIRST_COL = 2;    // column B
var STORE_COL_COUNT = STORE_HEADERS.length; // 24 → A..X

var PRODUCT_HEADERS = [
  'Domain',
  'Product',
  'Price min',
  'Price max',
  'Compare at',
  'Discount %',
  'In stock',
  'Variants (available/total)',
  'Vendor',
  'Type',
  'Updated (UTC)',
  'Created (UTC)',
  'URL'
];

/* --------------------------------- menu --------------------------------- */

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('🛍️ Shopify Spy')
    .addItem('1. Set up sheets (first time)', 'setupShopifySpy')
    .addItem('▶ Run Shopify Spy', 'runShopifySpy')
    .addItem('🧪 Sample test (fixed www.tentree.com)', 'runShopifySpySample')
    .addItem('🔑 Save API key privately…', 'saveApiKeyPrivately')
    .addItem('Clear results', 'clearShopifySpyResults')
    .addToUi();
}

/* ------------------------------- setup -------------------------------- */

/**
 * Creates the Settings / Stores / Products sheets with headers, defaults,
 * a Marketplace dropdown and the domain column formatted as plain text.
 * Safe to run again: it never overwrites existing settings or data.
 */
function setupShopifySpy() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  ensureSheets_(ss);
  SpreadsheetApp.getActiveSpreadsheet().toast('Sheets ready: Settings, Stores, Products.', '🛍️ Shopify Spy', 5);
}

function ensureSheets_(ss) {
  var settings = ss.getSheetByName(SETTINGS_SHEET);
  if (!settings) {
    settings = ss.insertSheet(SETTINGS_SHEET, 0);
    initSettingsSheet_(settings);
  } else if (String(settings.getRange(1, 1).getValue()).trim() === '') {
    initSettingsSheet_(settings);
  }

  var stores = ss.getSheetByName(STORES_SHEET);
  if (!stores) {
    stores = ss.insertSheet(STORES_SHEET);
    initStoresSheet_(stores);
  } else if (String(stores.getRange(1, 1).getValue()).trim() === '') {
    initStoresSheet_(stores);
  }

  var products = ss.getSheetByName(PRODUCTS_SHEET);
  if (!products) {
    products = ss.insertSheet(PRODUCTS_SHEET);
    initProductsSheet_(products);
  } else if (String(products.getRange(1, 1).getValue()).trim() === '') {
    initProductsSheet_(products);
  }
  return { settings: settings, stores: stores, products: products };
}

function styleHeader_(sheet, headers) {
  var range = sheet.getRange(1, 1, 1, headers.length);
  range.setValues([headers]);
  range.setFontWeight('bold');
  range.setFontColor('#ffffff');
  range.setBackground('#0b6e4f');
  range.setWrap(true);
  sheet.setFrozenRows(1);
}

function initSettingsSheet_(sheet) {
  var rows = [
    ['Shopify Store Spy — Settings', '', ''],
    ['API key', '', 'Paste your RapidAPI (x-rapidapi-key) or API.market (x-api-market-key) key for the Marketplace you pick below. Required — the hub is gateway-only since Smart Data API v1.8.4 (direct calls answer HTTP 401 gateway_secret_required).'],
    ['Marketplace', 'RapidAPI', 'RapidAPI or API.market gateway (choose from the dropdown). Direct hub calls are closed — gateway-only since v1.8.4, HTTP 401 gateway_secret_required. Pay-per-call without a subscription: https://hub.celldc.top/apps/smart-data-api/x402/shopify-spy ($0.01 USDC on Base).'],
    ['Max products to analyze (1–250)', 100, 'Catalog sample size per store. 100 keeps responses fast (max 250).'],
    ['Include tech stack (TRUE/FALSE)', true, 'Installed apps & marketing pixels (Klaviyo, Yotpo, Meta Pixel …).'],
    ['Include contacts (TRUE/FALSE)', true, 'PII-filtered official business emails & social links.'],
    ['Include collections (TRUE/FALSE)', false, 'Top collections list (not written to the Stores sheet).'],
    ['Stores per API call (1–5)', 5, 'One API call can analyze up to 5 domains, so 5 domains = 1 call.'],
    ['Write product rows to Products sheet (TRUE/FALSE)', true, 'Per-product price, discount, stock and updated date.'],
    ['', '', ''],
    ['HOW TO USE', '', ''],
    ['1', 'Paste your API key in cell B2 (yellow cell) — or use the menu: 🔑 Save API key privately…', ''],
    ['2', 'Type Shopify domains in the Stores sheet, column A (e.g. www.allbirds.com or https://www.allbirds.com).', ''],
    ['3', 'Menu: 🛍️ Shopify Spy → ▶ Run Shopify Spy. Want to preview first? 🧪 Sample test (fixed www.tentree.com) uses the same key.', ''],
    ['Note', 'Each API call covers up to 5 domains. Free BASIC plan = 100 calls/month → up to 500 domains/month.', ''],
    ['Note', 'The sample test calls your marketplace gateway\'s /v1/shopify-spy/sample path (fixed store www.tentree.com, 5 products) with your key — a normal gateway request that may count against your plan. The hub URL called directly answers HTTP 401 gateway_secret_required.', ''],
    ['Note', 'Prices are in the store presentment currency for the request region (Shopify Markets may localise prices per country). Check the Currency column.', ''],
    ['Last run', '', '']
  ];
  sheet.getRange(1, 1, rows.length, 3).setValues(rows);
  sheet.getRange('A1').setFontWeight('bold').setFontSize(14);
  sheet.getRange('A11').setFontWeight('bold');
  sheet.getRange('A18').setFontWeight('bold');

  // Input cell for the API key (yellow) and dropdown for the marketplace.
  sheet.getRange('B2').setBackground('#fff2cc').setNote('Your own API key. Never paste a key into a sheet you share with others — use the menu "Save API key privately…" instead.');
  var providerRule = SpreadsheetApp.newDataValidation()
    .requireValueInList(['RapidAPI', 'API.market'], true)
    .build();
  sheet.getRange('B3').setDataValidation(providerRule);
  sheet.getRange('B3').setNote('Pick RapidAPI or API.market. The hub is gateway-only since Smart Data API v1.8.4 — a direct hub call answers HTTP 401 gateway_secret_required.');
  sheet.getRange('B4').setDataValidation(
    SpreadsheetApp.newDataValidation().requireNumberBetween(1, 250).build()
  );
  sheet.getRange('B8').setDataValidation(
    SpreadsheetApp.newDataValidation().requireNumberBetween(1, 5).build()
  );
  sheet.getRange('A2:A9').setFontWeight('bold');
  sheet.getRange('A12:C17').setWrap(true);
  sheet.setColumnWidth(1, 330);
  sheet.setColumnWidth(2, 150);
  sheet.setColumnWidth(3, 560);
  sheet.setRowHeights(1, rows.length, 22);
  sheet.setRowHeight(1, 30);
}

function initStoresSheet_(sheet) {
  styleHeader_(sheet, STORE_HEADERS);
  // Domain column as plain text so Sheets does not turn it into a link.
  sheet.getRange(2, STORE_FIRST_COL, Math.max(1, sheet.getMaxRows() - 1), 1).setNumberFormat('@');
  sheet.getRange(2, STORE_FIRST_COL).setBackground('#e8f5e9');
  sheet.getRange(2, STORE_FIRST_COL).setNote('Type one Shopify domain per row, e.g. www.allbirds.com or kith.com');
  sheet.getRange(2, 9, sheet.getMaxRows() - 1, 4).setNumberFormat('#,##0.00'); // price columns I..L
  sheet.getRange(2, 13, sheet.getMaxRows() - 1, 4).setNumberFormat('0.0');     // % columns M..P
  sheet.setColumnWidth(1, 190);
  sheet.setColumnWidth(2, 130);
  sheet.setColumnWidth(3, 150);
  sheet.setColumnWidth(4, 80);
  sheet.setColumnWidth(18, 320);
  sheet.setColumnWidth(19, 220);
  sheet.setColumnWidth(20, 280);
  sheet.setColumnWidth(21, 260);
  sheet.setColumnWidth(22, 200);
  sheet.setColumnWidth(23, 320);
  sheet.setColumnWidth(24, 130);
  sheet.getRange(1, 1, 1, STORE_COL_COUNT).setWrap(true);
  sheet.setRowHeight(1, 36);
}

function initProductsSheet_(sheet) {
  styleHeader_(sheet, PRODUCT_HEADERS);
  sheet.getRange(2, 3, Math.max(1, sheet.getMaxRows() - 1), 3).setNumberFormat('#,##0.00'); // price cols C..E
  sheet.getRange(2, 6, Math.max(1, sheet.getMaxRows() - 1), 1).setNumberFormat('0.0');      // discount col F
  sheet.setColumnWidth(1, 170);
  sheet.setColumnWidth(2, 300);
  sheet.setColumnWidth(8, 150);
  sheet.setColumnWidth(9, 140);
  sheet.setColumnWidth(10, 120);
  sheet.setColumnWidth(11, 140);
  sheet.setColumnWidth(12, 140);
  sheet.setColumnWidth(13, 380);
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
  var v = settingsSheet.getRange(2, 1, 7, 2).getValues(); // rows 2..8, cols A..B
  // v[0] API key, v[1] Marketplace, v[2] maxProducts, v[3] tech, v[4] contacts, v[5] collections, v[6] stores per call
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

  var productsFlag = toBool_(settingsSheet.getRange(9, 2).getValue(), true);

  return {
    apiKey: apiKey,
    providerKey: providerKey,
    maxProducts: clampInt_(v[2][1], 1, 250, 100),
    includeTechStack: toBool_(v[3][1], true),
    includeContacts: toBool_(v[4][1], true),
    includeCollections: toBool_(v[5][1], false),
    storesPerCall: clampInt_(v[6][1], 1, 5, 5),
    writeProducts: productsFlag,
    sortBy: 'default'
  };
}

function writeLastRun_(summary) {
  try {
    var settings = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SETTINGS_SHEET);
    if (!settings) return;
    settings.getRange(18, 1, 1, 2).setValues([['Last run', summary]]);
    settings.getRange('B18').setWrap(true);
  } catch (e) {
    // summary is a convenience only
  }
}

/* ------------------------------ entry points ------------------------------ */

/**
 * Menu: ▶ Run Shopify Spy
 * Reads domains from Stores!A2:A, calls GET /v1/shopify-spy (up to 5 domains
 * per call) and writes the results back into the Stores sheet.
 */
function runShopifySpy() {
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

    var input = readDomainRows_(sheets.stores);
    if (!input.rows.length) {
      throw new Error('Add at least one Shopify domain in the Stores sheet, column A (e.g. www.allbirds.com).');
    }

    // Unique domains (case / protocol / www insensitive) → one API request per ≤5.
    var uniqueDomains = [];
    var seen = {};
    input.rows.forEach(function (row) {
      var key = normalizeKey_(row.domain);
      if (key && !seen[key]) {
        seen[key] = true;
        uniqueDomains.push(row.domain);
      }
    });

    var resultByKey = {};
    var resultOrder = {};
    var productRows = [];
    var apiCalls = 0;
    var chunkSize = settings.storesPerCall;
    var notes = [];

    for (var start = 0; start < uniqueDomains.length; start += chunkSize) {
      var chunk = uniqueDomains.slice(start, start + chunkSize);
      SpreadsheetApp.getActiveSpreadsheet().toast(
        'Analyzing ' + (start + 1) + '–' + Math.min(start + chunk.length, uniqueDomains.length) +
        ' of ' + uniqueDomains.length + ' domains… (call ' + (apiCalls + 1) + ')',
        '🛍️ Shopify Spy', 15
      );
      apiCalls++;
      var resp = callShopifySpy_(chunk, settings);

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
        if (start + chunkSize < uniqueDomains.length) Utilities.sleep(1200);
        continue;
      }

      var body = resp.body;
      var results = Array.isArray(body.results) ? body.results : (body.storeSummary ? [body] : []);
      var topWarnings = Array.isArray(body.warnings) ? body.warnings : [];

      results.forEach(function (r, idx) {
        if (!r) return;
        var rec = {
          result: r,
          complete: body.complete !== false,
          warnings: (Array.isArray(r.warnings) ? r.warnings : []).concat(topWarnings)
        };
        [r.input, r.domain, r.resolvedDomain].forEach(function (k) {
          if (k) resultByKey[normalizeKey_(k)] = rec;
        });
        if (chunk[idx]) resultOrder[normalizeKey_(chunk[idx])] = rec;
        // products
        if (settings.writeProducts && r.ok && Array.isArray(r.products)) {
          var storeName = (r.storeSummary && r.storeSummary.storeName) || r.domain || '';
          r.products.forEach(function (p) { productRows.push(productRow_(storeName || r.domain, p)); });
        }
      });
      // Map every requested domain in this chunk (even if the API echoed a different form).
      chunk.forEach(function (d) {
        var key = normalizeKey_(d);
        if (!resultOrder[key]) {
          var match = resultByKey[key];
          resultOrder[key] = match || { __chunkError: 'No result was returned for this domain.' };
        }
      });

      if (start + chunkSize < uniqueDomains.length) Utilities.sleep(1200);
    }

    // Write the Stores sheet (one row per domain, in the original row order).
    var storeRows = [];
    var okCount = 0;
    var errCount = 0;
    var now = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm');
    input.rows.forEach(function (row) {
      var key = normalizeKey_(row.domain);
      var rec = resultOrder[key] || resultByKey[key];
      var out;
      if (!rec) {
        out = blankStoreRow_(row.domain, 'Error', 'No result returned.', now);
      } else if (rec.__chunkError) {
        out = blankStoreRow_(row.domain, 'Error', rec.__chunkError, now);
      } else {
        out = storeRow_(row.domain, rec.result, rec.complete, rec.warnings, now);
      }
      if (String(out[1]).indexOf('OK') === 0) okCount++; else errCount++;
      storeRows.push({ row: row.rowNumber, values: out });
    });

    storeRows.forEach(function (r) {
      sheets.stores.getRange(r.row, STORE_FIRST_COL, 1, STORE_COL_COUNT).setValues([r.values]);
    });

    // Write the Products sheet (replaced on each run).
    var productCount = writeProductRows_(sheets.products, productRows);

    var summary = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm') +
      ' — ' + input.rows.length + ' store(s): ' + okCount + ' OK, ' + errCount + ' error(s); ' +
      apiCalls + ' API call(s); ' + productCount + ' product row(s).';
    writeLastRun_(summary);
    SpreadsheetApp.getActiveSpreadsheet().toast(summary, '✅ Shopify Spy finished', 15);
    if (notes.length) {
      SpreadsheetApp.getUi().alert('Some API calls failed:\n\n' + notes.join('\n'));
    }
  } catch (err) {
    var message = err && err.message ? err.message : String(err);
    try { SpreadsheetApp.getUi().alert('Shopify Spy: ' + message); } catch (e) {}
    writeLastRun_('Failed: ' + message);
  }
}

/**
 * Menu: 🧪 Sample test (fixed www.tentree.com)
 * Calls your marketplace gateway's /v1/shopify-spy/sample path with the key
 * from Settings (fixed store www.tentree.com, 5 products), writes one row in
 * Stores + its products in Products. The hub is gateway-only since the
 * 2026-12-29 guard expansion (Smart Data API v1.8.4), so the sample goes
 * through RapidAPI or API.market exactly like a normal call (a direct hub call
 * without the gateway secret would answer HTTP 401 gateway_secret_required —
 * this function never calls the hub directly).
 */
function runShopifySpySample() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheets = ensureSheets_(ss);
  try {
    var settings = readSettings_(sheets.settings);
    var provider = PROVIDERS[settings.providerKey] || PROVIDERS.rapidapi;
    if (!settings.apiKey) {
      throw new Error(sampleNeedsKeyMessage_());
    }
    SpreadsheetApp.getActiveSpreadsheet().toast('Loading the sample (fixed www.tentree.com)…', '🛍️ Shopify Spy', 10);
    var resp = callApi_(provider, settings, SAMPLE_PATH);
    if (resp.code !== 200 || !resp.body || resp.body.ok !== true) {
      throw new Error('Sample call failed: ' + apiErrorMessage_(resp, settings));
    }
    var body = resp.body;
    var result = (Array.isArray(body.results) && body.results[0]) || body;
    var domain = result.domain || body.domain || 'www.tentree.com';
    var now = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm');

    // Use the row that already has this domain, otherwise the first empty row.
    var input = readDomainRows_(sheets.stores);
    var targetRow = null;
    input.rows.forEach(function (row) {
      if (targetRow === null && normalizeKey_(row.domain) === normalizeKey_(domain)) targetRow = row.rowNumber;
    });
    if (targetRow === null) {
      targetRow = input.lastDomainRow + 1;
      sheets.stores.getRange(targetRow, STORE_FIRST_COL).setValue(domain);
    }

    var out = storeRow_(domain, result, body.complete !== false, body.warnings || [], now);
    out[1] = 'OK (sample)';
    out[22] = trimNote_(out[22] + ' Sample endpoint: fixed store www.tentree.com, 5 products, called through the ' + provider.label + ' gateway.');
    sheets.stores.getRange(targetRow, STORE_FIRST_COL, 1, STORE_COL_COUNT).setValues([out]);

    var productRows = [];
    if (Array.isArray(result.products)) {
      result.products.forEach(function (p) { productRows.push(productRow_(domain, p)); });
    }
    var productCount = writeProductRows_(sheets.products, productRows);

    var summary = now + ' — sample loaded for ' + domain + ' at Stores row ' + targetRow +
      ' (' + productCount + ' product row(s), 1 ' + provider.label + ' gateway request).';
    writeLastRun_(summary);
    SpreadsheetApp.getActiveSpreadsheet().toast(summary, '✅ Sample loaded', 15);
  } catch (err) {
    var message = err && err.message ? err.message : String(err);
    try { SpreadsheetApp.getUi().alert('Shopify Spy sample: ' + message); } catch (e) {}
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
 * Clears result columns in Stores (B:X) and every product row, keeping your
 * domain list, settings and API key.
 */
function clearShopifySpyResults() {
  var ui = SpreadsheetApp.getUi();
  var response = ui.alert('Clear results?', 'This clears the result columns in Stores (domains in column A stay) and the Products sheet rows.', ui.ButtonSet.YES_NO);
  if (response !== ui.Button.YES) return;

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheets = ensureSheets_(ss);

  var lastRow = Math.max(2, sheets.stores.getLastRow());
  sheets.stores.getRange(2, STORE_RESULT_FIRST_COL, lastRow - 1, STORE_COL_COUNT - 1).clearContent();

  var lastProductRow = sheets.products.getLastRow();
  if (lastProductRow > 1) {
    sheets.products.getRange(2, 1, lastProductRow - 1, PRODUCT_HEADERS.length).clearContent();
  }
  writeLastRun_('');
  ss.toast('Results cleared. Your domain list and settings were kept.', '🛍️ Shopify Spy', 5);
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

function callShopifySpy_(domains, settings) {
  var provider = PROVIDERS[settings.providerKey] || PROVIDERS.rapidapi;
  var params = [
    'domain=' + encodeURIComponent(domains.join(',')),
    'maxProducts=' + encodeURIComponent(String(settings.maxProducts)),
    'includeCollections=' + (settings.includeCollections ? 'true' : 'false'),
    'includeTechStack=' + (settings.includeTechStack ? 'true' : 'false'),
    'includeContacts=' + (settings.includeContacts ? 'true' : 'false'),
    'sortBy=' + encodeURIComponent(settings.sortBy || 'default')
  ];

  return callApi_(provider, settings, SPY_PATH + '?' + params.join('&'));
}

function sampleNeedsKeyMessage_() {
  return 'The sample endpoint is gateway-only now (Smart Data API v1.8.4): it needs your RapidAPI or API.market key just like a normal call. ' +
    'Paste your key in Settings!B2 (or menu → 🔑 Save API key privately…) and pick the matching Marketplace in Settings!B3. ' +
    'Free plans: RapidAPI BASIC (100 requests/month) or API.market Free Trial. ' +
    'Pay per call without a key: https://hub.celldc.top/apps/smart-data-api/x402/shopify-spy ($0.01 USDC on Base).';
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
    return 'The shopify-spy hub routes are gateway-only (Smart Data API v1.8.4): a direct call without the gateway secret returns HTTP 401 gateway_secret_required. ' +
      'Use the RapidAPI or API.market gateway URL with your key (Settings!B3 = RapidAPI or API.market, key in Settings!B2), ' +
      'or pay per call at https://hub.celldc.top/apps/smart-data-api/x402/shopify-spy ($0.01 USDC on Base).';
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

function readDomainRows_(storesSheet) {
  var lastRow = storesSheet.getLastRow();
  var rows = [];
  var lastDomainRow = 1;
  if (lastRow >= 2) {
    var values = storesSheet.getRange(2, STORE_FIRST_COL, lastRow - 1, 1).getValues();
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
    .replace(/^https?:\/\//, '')
    .replace(/\/.*$/, '')
    .replace(/^www\./, '');
}

function fmtUtc_(iso) {
  if (!iso) return '';
  var s = String(iso).trim();
  var m = s.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/);
  if (m) return m[1] + ' ' + m[2] + ' UTC';
  return s;
}

function signalsText_(signals) {
  if (!signals) return '';
  var labels = {
    discountHeavy: 'discount-heavy',
    soldOutPressure: 'sold-out pressure',
    recentlyActive: 'recently active',
    hasEmailMarketingStack: 'email marketing stack',
    hasPaidAdPixels: 'ad pixels',
    hasReviewsApp: 'reviews app'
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

function blankStoreRow_(domain, status, note, now) {
  var row = [];
  for (var i = 0; i < STORE_COL_COUNT; i++) row.push('');
  row[0] = domain;
  row[1] = status;
  row[22] = note || '';
  row[23] = now;
  return row;
}

function storeRow_(domainInput, r, complete, warnings, now) {
  var out = blankStoreRow_(domainInput, 'OK', '', now);
  if (!r) return blankStoreRow_(domainInput, 'Error', 'Empty result.', now);

  if (r.ok !== true) {
    var err = r.error || {};
    out[1] = 'Error: ' + (err.code || 'failed');
    out[22] = err.message || 'The store could not be analyzed.';
    if (r.url) out[21] = r.url;
    if (warnings && warnings.length) out[22] = out[22] + ' | ' + warnings.join(' | ');
    return out;
  }

  var s = r.storeSummary || {};
  var price = s.priceStats || {};
  var disc = s.discountStats || {};
  var avail = s.availability || {};
  var rec = s.recency || {};
  var tech = Array.isArray(s.techStackNames) ? s.techStackNames : (Array.isArray(s.techStack) ? s.techStack.map(function (t) { return t.name; }) : []);
  var emails = Array.isArray(s.businessEmails) ? s.businessEmails : [];
  var socials = Array.isArray(s.socialLinks) ? s.socialLinks.map(function (x) { return x.platform + ': ' + x.url; }) : [];

  out[1] = complete ? 'OK' : 'OK (partial)';
  out[2] = s.storeName || '';
  out[3] = s.currency || price.currency || '';
  out[4] = numOrBlank_(s.productsReturned !== undefined ? s.productsReturned : (r.products ? r.products.length : ''));
  out[5] = numOrBlank_(s.catalogSize);
  out[6] = numOrBlank_(rec.newLast30Days);
  out[7] = numOrBlank_(rec.updatedLast30Days);
  out[8] = numOrBlank_(price.avgPrice);
  out[9] = numOrBlank_(price.medianPrice);
  out[10] = numOrBlank_(price.minPrice);
  out[11] = numOrBlank_(price.maxPrice);
  out[12] = numOrBlank_(disc.discountedSharePct);
  out[13] = numOrBlank_(disc.avgDiscountPct);
  out[14] = numOrBlank_(disc.maxDiscountPct);
  out[15] = numOrBlank_(avail.soldOutSharePct);
  out[16] = fmtUtc_(rec.latestUpdatedAt);
  out[17] = tech.join(', ');
  out[18] = emails.join(', ');
  out[19] = socials.join('\n');
  out[20] = signalsText_(s.signals);
  out[21] = r.url || (s.domain ? 'https://' + s.domain : '');

  var noteParts = [];
  if (s.currencyLocalized) {
    noteParts.push('Prices are localised to ' + s.currency + ' (store base currency ' + s.baseCurrency + ').');
  }
  if (!complete) {
    noteParts.push('Partial response (complete=false): a store failed or the 24-second API budget was reached — retry later or lower Max products.');
  }
  if (warnings && warnings.length) noteParts.push(warnings.join(' | '));
  out[22] = noteParts.join(' ');
  return out;
}

function productRow_(domain, p) {
  var variants = (p.availableVariantCount !== null && p.availableVariantCount !== undefined ? p.availableVariantCount : '') +
    '/' + (p.variantCount !== null && p.variantCount !== undefined ? p.variantCount : '');
  return [
    domain || '',
    p.title || '',
    numOrBlank_(p.priceMin),
    numOrBlank_(p.priceMax),
    numOrBlank_(p.compareAtPrice),
    numOrBlank_(p.discountPct),
    p.inStock ? 'Yes' : 'No',
    variants,
    p.vendor || '',
    p.productType || '',
    fmtUtc_(p.updatedAt),
    fmtUtc_(p.createdAt),
    p.url || ''
  ];
}

function writeProductRows_(productsSheet, rows) {
  var lastRow = productsSheet.getLastRow();
  if (lastRow > 1) {
    productsSheet.getRange(2, 1, lastRow - 1, PRODUCT_HEADERS.length).clearContent();
  }
  if (!rows.length) return 0;
  var needed = rows.length + 1;
  if (productsSheet.getMaxRows() < needed) {
    productsSheet.insertRowsAfter(productsSheet.getMaxRows(), needed - productsSheet.getMaxRows());
  }
  productsSheet.getRange(2, 1, rows.length, PRODUCT_HEADERS.length).setValues(rows);
  // Re-apply number formats to the new rows (inserted rows may not inherit them).
  productsSheet.getRange(2, 3, rows.length, 3).setNumberFormat('#,##0.00');
  productsSheet.getRange(2, 6, rows.length, 1).setNumberFormat('0.0');
  productsSheet.getRange(2, 1, rows.length, PRODUCT_HEADERS.length).setWrap(false);
  return rows.length;
}
