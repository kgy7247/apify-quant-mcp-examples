#!/usr/bin/env python3
"""
09 — US Congress stock trades feed (House & Senate PTR disclosures)
===================================================================
Actor: kgy7247/us-congress-stock-trades-feed  (not listed on the Apify Store yet — live now as
       POST https://us-market-sec-macro-feed-api.p.rapidapi.com/v1/congress-trades  and  x402 /x402/congress-trades)

One row per disclosed transaction: politician, party, chamber, ticker, dollar band turned into
numbers (`amountMinUsd` / `amountMaxUsd` / `estimatedUsdMid`), disclosure delay, committee
jurisdiction match, bipartisan cluster flags and a 0-100 `congressSignalScore` with named drivers.

    export APIFY_TOKEN=apify_api_xxx
    python3 examples/09_congress_stock_trades.py              # last 30 days, both chambers, ≥ $50k midpoint
    python3 examples/09_congress_stock_trades.py --input '{"committeeOverlapOnly": true, "minAmountUsd": 50000}'
    python3 examples/09_congress_stock_trades.py --input '{"bipartisanOnly": true, "transactionTypes": ["buy"], "clusterWindowDays": 21}'
    python3 examples/09_congress_stock_trades.py --input '{"tickers": ["NVDA", "MSFT", "LMT"], "lookbackDays": 90, "maxFilings": 60}'

Cost note: $0.001 start + $0.004 per row. The default run caps at 30 rows (≈ $0.12); filtered-out
rows are never charged, and `--max-charge` stops the run at your ceiling.

Needs: apify-client (pip install -r requirements.txt) + requests for the REST fallback.
"""

from __future__ import annotations

import argparse
import csv
import json
import os
import sys
from decimal import Decimal
from pathlib import Path

ACTOR = "kgy7247/us-congress-stock-trades-feed"

DEFAULT_INPUT = {
    "chambers": ["house", "senate"],
    "lookbackDays": 30,
    "maxFilings": 30,
    "transactionTypes": ["buy", "sell"],
    "assetClasses": ["stock", "fund", "option"],
    "minAmountUsd": 50000,
    "clusterWindowDays": 14,
    "sortBy": "signal",
    "maxResults": 30,
}

CSV_FIELDS = [
    "chamber", "source", "politicianName", "party", "stateDistrict", "bioguideId",
    "matchedLegislator", "committees", "ticker", "assetName", "assetClass", "sector", "sectorLabel",
    "sicDescription", "transactionType", "rawTransactionType", "transactionDate", "disclosureDate",
    "disclosureDelayDays", "amountRange", "amountMinUsd", "amountMaxUsd", "estimatedUsdMid",
    "owner", "committeeOverlap", "overlapCommittees", "overlapReason", "isBipartisanCluster",
    "clusterTraderCount", "clusterTraders", "clusterWindowDays", "congressSignalScore",
    "signalDrivers", "filingId", "filingUrl",
]

TRADE_TABLE = [
    ("politicianName", "politician"),
    ("chamber", "chamber"),
    ("party", "party"),
    ("ticker", "ticker"),
    ("transactionType", "type"),
    ("amountRange", "band"),
    ("disclosureDelayDays", "delay d"),
    ("committeeOverlap", "committee"),
    ("congressSignalScore", "score"),
]

CLUSTER_TABLE = [
    ("ticker", "ticker"),
    ("clusterTraderCount", "traders"),
    ("clusterBuyers", "who"),
    ("disclosureDate", "disclosed"),
    ("congressSignalScore", "score"),
]


# --------------------------------------------------------------------------- runner
def run_actor(actor_id: str, run_input: dict, max_charge_usd: float = 0.20) -> list[dict]:
    """Run an Actor and return its dataset rows."""
    token = _token()
    try:
        from apify_client import ApifyClient
    except ImportError:  # no SDK installed -> same call over plain HTTP
        return _run_via_rest(actor_id, run_input, max_charge_usd, token)

    client = ApifyClient(token)
    run = client.actor(actor_id).call(
        run_input=run_input,
        max_total_charge_usd=Decimal(str(max_charge_usd)),
        logger=None,  # keep the console output to the table below
    )
    if run is None:
        raise RuntimeError("run did not finish in time — open Apify Console to check it")
    run_id = _run_field(run, "id")
    dataset_id = _run_field(run, "default_dataset_id")
    rows = list(client.dataset(dataset_id).iterate_items())
    print(f"run {run_id} · {len(rows)} rows{_bill(client, run_id)}")
    return rows


def _bill(client, run_id: str) -> str:
    """' · charged {...}' when Apify has already totalled the run; empty otherwise.

    Event counts settle a few seconds after a run finishes, so a fresh run may show nothing here
    yet — Console → Runs shows the final charge for every run.
    """
    try:
        counts = _run_field(client.run(run_id).get(), "charged_event_counts") or {}
    except Exception:  # noqa: BLE001 — the run succeeded; only the counters are unavailable
        return ""
    rows_charged = sum(value for key, value in counts.items() if key != "apify-actor-start")
    return f" · charged {counts}" if rows_charged else ""


def _run_field(run, name: str):
    """Read a field from an apify-client Run model (v2 or v3) or a plain dict."""
    camel = "".join(word.title() if i else word for i, word in enumerate(name.split("_")))
    if isinstance(run, dict):
        return run.get(name, run.get(camel))
    return getattr(run, name, None)


def _run_via_rest(actor_id: str, run_input: dict, max_charge_usd: float, token: str) -> list[dict]:
    import requests

    url = f"https://api.apify.com/v2/acts/{actor_id.replace('/', '~')}/run-sync-get-dataset-items"
    response = requests.post(
        url,
        params={"maxTotalChargeUsd": max_charge_usd, "clean": "true", "format": "json"},
        headers={"Authorization": f"Bearer {token}"},
        json=run_input,
        timeout=300,
    )
    response.raise_for_status()
    return response.json()


def _token() -> str:
    token = os.environ.get("APIFY_TOKEN", "").strip()
    if not token:
        sys.exit(
            "APIFY_TOKEN is not set.\n"
            "Create one at https://console.apify.com/account/integrations, then:\n"
            "  export APIFY_TOKEN=apify_api_xxx"
        )
    return token


# --------------------------------------------------------------------------- output
def save(rows: list[dict], stem: str, out_dir: str, csv_fields: list[str]) -> None:
    out = Path(out_dir)
    out.mkdir(parents=True, exist_ok=True)
    (out / f"{stem}.json").write_text(json.dumps(rows, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    flat = [
        {key: json.dumps(value, ensure_ascii=False) if isinstance(value, (list, dict)) else value
         for key, value in row.items()}
        for row in rows
    ]
    with open(out / f"{stem}.csv", "w", newline="", encoding="utf-8") as fh:
        writer = csv.DictWriter(fh, fieldnames=csv_fields, extrasaction="ignore")
        writer.writeheader()
        writer.writerows(flat)
    print(f"saved {len(rows)} rows -> {out / (stem + '.json')} / {out / (stem + '.csv')}")


def print_table(rows: list[dict], columns: list[tuple[str, str]]) -> None:
    if not rows:
        print("  (no rows)")
        return
    body = [[_fmt(row.get(key), key) for key, _ in columns] for row in rows]
    head = [title for _, title in columns]
    widths = [max(len(head[i]), *(len(r[i]) for r in body)) for i in range(len(head))]
    print("  " + "  ".join(h.ljust(w) for h, w in zip(head, widths)))
    print("  " + "  ".join("-" * w for w in widths))
    for line in body:
        print("  " + "  ".join(c.ljust(w) for c, w in zip(line, widths)))


def _fmt(value, key: str = "") -> str:
    if value is None:
        return "-"
    if isinstance(value, bool):
        return "yes" if value else "no"
    if isinstance(value, float):
        return f"{value:,.4f}".rstrip("0").rstrip(".")
    text = str(value)
    if key == "clusterBuyers" and len(text) > 64:
        return text[:61].rstrip() + "..."
    return text


def _cluster_buyers(row: dict) -> str:
    """'Name (Party, $mid)', ... from the clusterTraders list."""
    traders = row.get("clusterTraders") or []
    return "; ".join(
        f"{t.get('name')} ({t.get('party')}, ${int(t.get('amountMidUsd') or 0):,})" for t in traders
    )


# --------------------------------------------------------------------------- main
def main() -> None:
    parser = argparse.ArgumentParser(description="US Congress stock trades feed")
    parser.add_argument("--max-charge", type=float, default=0.20, help="run cost cap in USD (default 0.20)")
    parser.add_argument("--out", default="out", help="output directory (default ./out)")
    parser.add_argument("--input", default="{}", help="JSON merged on top of the default input")
    args = parser.parse_args()

    run_input = {**DEFAULT_INPUT, **json.loads(args.input)}
    rows = run_actor(ACTOR, run_input, args.max_charge)

    print(f"\ntrades ({len(rows)})  —  ranked by congressSignalScore")
    print_table(sorted(rows, key=lambda r: -(r.get("congressSignalScore") or 0))[:15], TRADE_TABLE)

    clusters = [row for row in rows if row.get("isBipartisanCluster")]
    if clusters:
        seen: set[str] = set()
        unique_clusters = []
        for row in sorted(clusters, key=lambda r: -(r.get("congressSignalScore") or 0)):
            if row.get("ticker") in seen:
                continue
            seen.add(row.get("ticker"))
            unique_clusters.append({
                **row,
                "disclosureDate": row.get("disclosureDate"),
                "clusterBuyers": _cluster_buyers(row),
            })
        print(f"\nbipartisan cluster buys ({len(unique_clusters)} ticker(s))")
        print_table(unique_clusters, CLUSTER_TABLE)

    save(rows, "09_congress_stock_trades", args.out, CSV_FIELDS)


if __name__ == "__main__":
    main()
