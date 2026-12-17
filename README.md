# apify-quant-mcp-examples

Runnable examples for a set of **crypto / equity market-data Actors on Apify** — squeeze and
funding scanners, Hyperliquid whale tracking, DexScreener rug-risk screening, liquidation
clusters, and SEC Form 4 insider buying.

Every example talks to the public [Apify API](https://docs.apify.com/api/v2) or the
[Apify MCP server](https://mcp.apify.com), so the same Actors can be run from a cron job, a Python
strategy loop, n8n, Claude Desktop, Cursor, or any other MCP client.

- `examples/` — five Python scripts (official `apify-client` SDK, with a plain `requests` fallback)
  that run an Actor, print a table and save **JSON + CSV**.
- `n8n/` — two importable n8n workflows (whale alerts, insider cluster-buy alerts).
- `samples/` — **real rows** captured from live runs, so you can see the schema before spending
  a cent.

> Nothing here is financial advice. These Actors read public market data; they do not place
> orders, do not touch anyone's account, and never ask for exchange API keys.

---

## The Actors

| # | Actor | What one row is | Price | Status |
| --- | --- | --- | --- | --- |
| 1 | [crypto-futures-squeeze-scanner](https://apify.com/kgy7247/crypto-futures-squeeze-scanner) | one symbol × exchange: Bollinger squeeze percentile, funding rate + APR, open interest & 24h OI change, ATR, Donchian breakout | $0.001 start + **$0.002 / row** | live |
| 3 | [hyperliquid-whale-funding-scanner](https://apify.com/kgy7247/hyperliquid-whale-funding-scanner) | `whale_position` (a leaderboard wallet's open position), `market_funding` (HL vs Binance vs Bybit APR + arb spread), `whale_consensus` | $0.001 start + **$0.002 / row** | live |
| 4 | [dexscreener-momentum-rug-scanner](https://apify.com/kgy7247/dexscreener-momentum-rug-scanner) | one DEX pair: price, liquidity, volume windows, buy/sell flow, pair age, boosts and a 0–100 **rug-risk score** with per-factor evidence | $0.001 start + **$0.0015 / row** | live |
| 5 | [crypto-liquidation-cluster-scanner](https://apify.com/kgy7247/crypto-liquidation-cluster-scanner) | `liquidation_summary`, `liquidation_cluster` (estimated/confirmed liquidation zones), `exchange_liquidation`, `liquidation_print` | $0.001 start + **$0.0025 / row** | live |
| 6 | [sec-form4-insider-trading-feed](https://apify.com/kgy7247/sec-form4-insider-trading-feed) | one SEC Form 4 line: insider, role, code, shares, price, value, 10b5-1 flag, lateness, signal score — plus `insider_cluster` rows | $0.001 start + **$0.005 / row** | **launching Dec 18, 2026** |

All five are pay-per-event Actors: you pay for the rows you actually receive. A run that returns
nothing costs only the $0.001 start event, and symbols an exchange cannot serve are not charged.

### Why these prices matter

| Market | This repo | Typical competitors on Apify Store |
| --- | --- | --- |
| DexScreener pairs | $0.0015 / row | $0.0015–$0.005 / row (+ $0.005–$0.05 start) |
| Liquidation clusters | $0.0025 / row | ~$0.005–$0.01 / row (Coinglass-style) |
| SEC Form 4 | $0.005 / row | $0.025 / row |
| Hyperliquid whales | $0.002 / row | few direct equivalents — most whale feeds are subscription products |

---

## Quick start (2 minutes, free)

1. **Create an Apify account** — no credit card needed. The **free plan includes $5 of usage per
   month**, which is enough to test all five Actors properly:

   | Actor | Rows for $5 | Roughly |
   | --- | --- | --- |
   | 1 — futures squeeze | ~2,400 rows | 240 runs of 10 symbols |
   | 3 — Hyperliquid whales | ~2,400 rows | ~80 whale snapshots (30 rows each) |
   | 4 — DexScreener | ~3,300 rows | 130 runs of 25 pairs |
   | 5 — liquidation clusters | ~2,000 rows | ~200 single-coin liquidation maps |
   | 6 — SEC Form 4 | ~1,000 rows | ~20 market-wide scans |

2. **Copy your API token** from [Console → Integrations](https://console.apify.com/account/integrations)
   and export it:

   ```bash
   export APIFY_TOKEN=apify_api_xxxxxxxxxxxxxxxx
   ```

3. **Install and run an example**:

   ```bash
   git clone https://github.com/kgy7247/apify-quant-mcp-examples.git
   cd apify-quant-mcp-examples
   python3 -m venv .venv && source .venv/bin/activate
   pip install -r requirements.txt

   python3 examples/01_crypto_futures_squeeze.py
   ```

   ```
   run tiLZRsj1luheShOu9 · 10 rows
   venue   symbol  price      fundingAPR%  OI 24h%  BB pct  atr%  squeeze
   ------  ------  ---------  -----------  -------  ------  ----  -------
   okx     SOL     57.04      9.67         -0.38    50.4    2.31  no
   gateio  SOL     57.05      5.25         2.35     50.4    2.28  no
   okx     BTC     45,694.2   10.54        1.13     63.7    2.44  no
   ...
   saved 10 rows -> out/01_crypto_futures_squeeze.json / out/01_crypto_futures_squeeze.csv
   ```

4. **Cap the cost of every run.** Each script takes `--max-charge` (USD) and passes it to Apify as
   `maxTotalChargeUsd`, so a run can never cost more than you allow:

   ```bash
   python3 examples/05_liquidation_clusters.py --max-charge 0.05
   ```

### Sharing your own inputs

`--input` merges any JSON on top of the script's defaults, so you only pass what changes:

```bash
python3 examples/01_crypto_futures_squeeze.py \
  --input '{"symbols": ["INJ", "SEI", "TIA"], "exchanges": ["okx"], "timeframe": "1h", "squeezeOnly": true}'

python3 examples/04_dexscreener_rug_scanner.py \
  --input '{"mode": "new_pairs", "chains": ["solana"], "maxPairAgeHours": 6, "minLiquidityUsd": 20000}'

python3 examples/06_sec_form4_cluster_buys.py \
  --input '{"onlyClusterBuys": true, "clusterWindowDays": 7}'
```

---

## Use the Actors from an AI agent (MCP)

Each Actor is MCP-compatible: it has an input schema, an output schema and a dataset schema, so an
agent can call it with natural language and read the rows back. Two ways to connect.

### Claude Desktop

`claude_desktop_config.json` — macOS `~/Library/Application Support/Claude/`, Windows
`%APPDATA%\Claude\`:

```json
{
  "mcpServers": {
    "apify": {
      "url": "https://mcp.apify.com?tools=kgy7247/crypto-futures-squeeze-scanner,kgy7247/hyperliquid-whale-funding-scanner,kgy7247/dexscreener-momentum-rug-scanner,kgy7247/crypto-liquidation-cluster-scanner,kgy7247/sec-form4-insider-trading-feed",
      "headers": {
        "Authorization": "Bearer YOUR_APIFY_TOKEN"
      }
    }
  }
}
```

If your Claude Desktop build is unhappy with a remote server, use the local stdio server instead
(needs Node.js) — it takes the same token from the environment:

```json
{
  "mcpServers": {
    "apify": {
      "command": "npx",
      "args": [
        "-y",
        "@apify/actors-mcp-server",
        "--tools",
        "kgy7247/crypto-futures-squeeze-scanner,kgy7247/hyperliquid-whale-funding-scanner,kgy7247/dexscreener-momentum-rug-scanner,kgy7247/crypto-liquidation-cluster-scanner,kgy7247/sec-form4-insider-trading-feed"
      ],
      "env": { "APIFY_TOKEN": "YOUR_APIFY_TOKEN" }
    }
  }
}
```

You can also skip the JSON entirely: install the **Apify plugin / custom connector** in Claude
Desktop and sign in with OAuth — same `https://mcp.apify.com` server, no token in a file.

### Cursor

`.cursor/mcp.json` (project) or `~/.cursor/mcp.json` (global):

```json
{
  "mcpServers": {
    "apify": {
      "url": "https://mcp.apify.com?tools=kgy7247/crypto-futures-squeeze-scanner,kgy7247/hyperliquid-whale-funding-scanner,kgy7247/dexscreener-momentum-rug-scanner,kgy7247/crypto-liquidation-cluster-scanner,kgy7247/sec-form4-insider-trading-feed",
      "headers": {
        "Authorization": "Bearer ${env:APIFY_TOKEN}"
      }
    }
  }
}
```

### What the agent sees

Listing an Actor in the `tools` query parameter exposes it as a tool named
`{username}--{actor-name}`, for example:

| Tool name | Actor |
| --- | --- |
| `kgy7247--crypto-futures-squeeze-scanner` | 1 |
| `kgy7247--hyperliquid-whale-funding-scanner` | 3 |
| `kgy7247--dexscreener-momentum-rug-scanner` | 4 |
| `kgy7247--crypto-liquidation-cluster-scanner` | 5 |
| `kgy7247--sec-form4-insider-trading-feed` | 6 |

Prompts that work as-is:

> *Use kgy7247--crypto-futures-squeeze-scanner on BTC, ETH and SOL across OKX and Gate.io with
> `squeezeOnly: true` and `squeezeThreshold: 15`. List the coins whose funding APR is above 20%
> and whose open interest grew in the last 24 hours.*

> *Call kgy7247--hyperliquid-whale-funding-scanner in `both` mode with `whaleLimit: 10`. Which coins
> do the top Hyperliquid whales hold net short right now, and where is the widest funding spread
> against Binance or Bybit?*

> *Use kgy7247--dexscreener-momentum-rug-scanner on `new_pairs` for Solana, maximum age 12 hours,
> minimum liquidity $20,000. Show only rows below risk score 25, sorted by 1-hour volume.*

> *Run kgy7247--crypto-liquidation-cluster-scanner for BTC and ETH with a 120-minute lookback. Give
> me the three closest confirmed liquidation zones on each side and how much notional sits there.*

> *Use kgy7247--sec-form4-insider-trading-feed with `onlyClusterBuys: true` for the last 7 days and
> summarise each cluster: company, tickers, how many insiders, total value, and whether the buys
> were 10b5-1 plan trades or open-market.*

Two things to tell the agent (or set yourself) when you care about spend:

- **Cost cap** — `callOptions.maxTotalChargeUsd` on an MCP run (e.g. `0.05`) works exactly like
  `--max-charge` in the Python examples.
- **Row limits** — ask for a small `limit` / `whaleLimit` / `clusterLimit` first; the defaults are
  sized for a useful picture, not for a cheap test.

Billing note: MCP runs draw on the same Apify account and the same $5 monthly free credit, and the
agent sees the run IDs so you can audit every call in Console → Runs.

---

## The Python examples

| Script | Actor | Default input | Output |
| --- | --- | --- | --- |
| `examples/01_crypto_futures_squeeze.py` | 1 | BTC/ETH/SOL/XRP/DOGE × OKX + Gate.io, 4h | `out/01_crypto_futures_squeeze.{json,csv}` |
| `examples/03_hyperliquid_whales_funding.py` | 3 | top 5 leaderboard whales, ≤3 positions each | `out/03_hyperliquid_whales_funding.{json,csv}` |
| `examples/04_dexscreener_rug_scanner.py` | 4 | 25 trending-boost pairs, one row per token | `out/04_dexscreener_rug_scanner.{json,csv}` |
| `examples/05_liquidation_clusters.py` | 5 | BTC/ETH/SOL, 60-minute window, 4 zones each | `out/05_liquidation_clusters.{json,csv}` |
| `examples/06_sec_form4_cluster_buys.py` | 6 | market-wide open-market buys ≥ $50k, cluster rows on | `out/06_sec_form4_insider_trades.{json,csv}` |

Each script is standalone: copy one file into your own project and it still works. They need
`apify-client`; if it is not installed they fall back to `requests` and the
`run-sync-get-dataset-items` endpoint, which returns the rows in the same call.

```python
# the two lines that matter, if you want to write your own
from apify_client import ApifyClient
client = ApifyClient(os.environ["APIFY_TOKEN"])
run = client.actor("kgy7247/dexscreener-momentum-rug-scanner").call(
    run_input={"mode": "new_pairs", "chains": ["solana"], "maxPairAgeHours": 6},
    max_total_charge_usd=0.05,
)
rows = list(client.dataset(run.default_dataset_id).iterate_items())
```

### Where the data comes from

No exchange accounts, no API keys, no proxies: every Actor reads public endpoints and computes the
metrics itself.

| Actor | Public sources |
| --- | --- |
| 1 | OKX `www.okx.com`, Gate.io `api.gateio.ws` (defaults), Binance `fapi.binance.com`, Bybit `api.bybit.com` |
| 3 | Hyperliquid `stats-data.hyperliquid.xyz` leaderboard + `api.hyperliquid.xyz/info` (`clearinghouseState`, `metaAndAssetCtxs`, `predictedFundings`) |
| 4 | DexScreener `api.dexscreener.com` (boosts, token profiles, token batches, search) |
| 5 | OKX and Gate.io forced-liquidation feeds, Hyperliquid book/OI/funding, mark-price candles |
| 6 | SEC EDGAR latest-filings feed + Form 4 XML, at ≤ 6 requests/s |

---

## n8n workflows

Two workflows live in `n8n/` and import as-is (**Workflows → Import from File**):

| File | Trigger | What it does |
| --- | --- | --- |
| `n8n/hyperliquid_whale_alert.json` | every 15 minutes | runs Actor 3 in `whales` mode, keeps `whale_position` rows with notional ≥ $5,000,000, posts one Slack message per position (coin, side, size, entry → mark, liquidation distance, funding APR, explorer link) |
| `n8n/sec_form4_cluster_buy_alert.json` | `*/30 13-21 * * 1-5` (US market hours) | runs Actor 6 with `onlyClusterBuys: true`, keeps the `insider_cluster` rows, posts company, buyer count, total value, who bought, and a link to the company's Form 4 list |

### After importing

1. **Credential** — both workflows use **Header Auth**. Create a credential of type *Header Auth*
   named `Apify API token` with:

   | Field | Value |
   | --- | --- |
   | Name | `Authorization` |
   | Value | `Bearer YOUR_APIFY_TOKEN` |

   Then pick it in the *Run …* HTTP Request node (the import leaves a placeholder).
2. **Slack** — set your channel in the *Post to Slack* node (the placeholder is `C0000000000` /
   `#trading-alerts`), and pick your Slack credential.
3. **Cost cap** — the cap is in the request URL (`?maxTotalChargeUsd=0.10` and `0.25`). Edit it to
   taste; the workflow still runs, it just stops pushing rows at the cap.
4. **Test** — press *Execute Workflow* once, check the Slack message, then switch the workflow to
   **Active**.

Prefer polling to blocking? Replace `run-sync-get-dataset-items` with `runs` (returns a run
object), then add a *Wait* + *HTTP Request* on
`https://api.apify.com/v2/actor-runs/{runId}` until `status` is `SUCCEEDED`, and read
`defaultDatasetId`. The same shape works in Make, Zapier or a cron job — the run-sync endpoint is
a plain JSON array.

---

## samples/

Real rows, captured from live runs on **2026-12-17** (KST evening). Nothing here is synthetic: the
numbers are what the Actors returned that day, so you can inspect every field before running
anything.

| File | Actor | Rows | Captured in |
| --- | --- | --- | --- |
| `samples/01_crypto_futures_squeeze.json` | 1 | 6 (BTC/ETH/SOL × OKX + Gate.io) | run of 5 symbols × 2 exchanges |
| `samples/03_hyperliquid_whales_funding.json` | 3 | 5 (2 whale positions, 2 funding rows, 1 consensus) | `both` mode run, 14 rows total |
| `samples/04_dexscreener_rug_scanner.json` | 4 | 3 (LOW / MEDIUM / HIGH risk) | `trending_boosts`, top feed |
| `samples/05_liquidation_clusters.json` | 5 | 5 (one of each `recordType`) | default 20-symbol-format run, 172 rows |
| `samples/06_sec_form4_cluster_buys.json` | 6 | 3 (a buy, a sale, a cluster) | market-wide run, 45 trades + 1 cluster |

Wallet addresses in `samples/03` are public Hyperliquid leaderboard addresses, and the names,
companies and filings in `samples/06` come from public SEC filings. They are part of the data, not
anyone's private information.

---

## Things the Actors honestly cannot do

- **Liquidation history is short.** Neither OKX nor Gate.io serves a 24-hour liquidation archive, so
  Actor 5 reports `coverageMinutes` on every row and `liquidationUsdPerHour` so symbols with
  different windows stay comparable. Hyperliquid has no public liquidation feed at all — it
  contributes open interest, funding and book depth only.
- **"New pairs" is a firehose feed, not a chain scan.** Actor 4 hydrates the newest DexScreener
  token profiles and boosts, so tokens nobody boosted will not appear. Solana fills the list easily;
  Base, Ethereum and BSC are thinner.
- **Binance and Bybit refuse Apify's US runner IPs** (HTTP 451 / 403). Actor 1 keeps them as opt-in
  exchanges: select them and they are reported `unavailable` in the run summary, uncharged, while
  OKX and Gate.io keep going.
- **The risk score is a screen, not a verdict.** Actor 4 measures thin liquidity, brand-new pairs,
  paid boosts, sell pressure and price extremes. It does not read contracts, holders or taxes and
  never claims a token is a scam.
- **Cluster zones are a model.** Actor 5 estimates zones from leverage tiers, anchors and open
  interest; a zone is `confirmed` only when real liquidations already printed inside the band.

---

## Repo layout

```
README.md
LICENSE                       MIT
requirements.txt
.gitignore
examples/
  01_crypto_futures_squeeze.py
  03_hyperliquid_whales_funding.py
  04_dexscreener_rug_scanner.py
  05_liquidation_clusters.py
  06_sec_form4_cluster_buys.py
n8n/
  hyperliquid_whale_alert.json
  sec_form4_cluster_buy_alert.json
samples/
  01_crypto_futures_squeeze.json
  03_hyperliquid_whales_funding.json
  04_dexscreener_rug_scanner.json
  05_liquidation_clusters.json
  06_sec_form4_cluster_buys.json
```

Your API token is never part of this repository: every script reads `APIFY_TOKEN` from the
environment, and the n8n workflows use an n8n credential.

## License

MIT — see [LICENSE](LICENSE). Market data belongs to the venues that publish it (OKX, Gate.io,
Binance, Bybit, Hyperliquid, DexScreener, SEC EDGAR); this repository only contains the code and
the sample rows it produced.
