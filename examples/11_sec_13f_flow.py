#!/usr/bin/env python3
"""
11 — SEC 13F institutional flow feed (what famous funds bought and sold)
========================================================================
Actor: kgy7247/sec-13f-institutional-flow-feed  (not listed on the Apify Store yet — live now as
       POST https://us-market-sec-macro-feed-api.p.rapidapi.com/v1/sec-13f  and  x402 /x402/sec-13f)

One row per institutional position change between two 13F filings: fund, ticker / CUSIP, action
(`NEW` / `ADD` / `TRIM` / `EXIT` / `HOLD`), share change, the estimated dollar flow (share change
× quarter-end price, so a price rally is not mistaken for a buy), portfolio weight and a 0-100
`convictionScore` with a `consensusAction` across every selected fund.

    export APIFY_TOKEN=apify_api_xxx
    python3 examples/11_sec_13f_flow.py
    python3 examples/11_sec_13f_flow.py --input '{"tickers": ["NVDA", "MSFT", "AAPL"], "maxResults": 50}'
    python3 examples/11_sec_13f_flow.py --input '{"actions": ["NEW", "ADD"], "addThresholdPct": 50, "minPositionUsd": 50000000, "sortBy": "flow"}'
    python3 examples/11_sec_13f_flow.py --input '{"presetFunds": ["berkshire", "scion", "duquesne"], "reportPeriod": "2026Q3"}'

Cost note: $0.001 start + $0.005 per row. The default run caps at 30 rows (≈ $0.15) and
`--max-charge` stops the run at your ceiling; rows are pushed highest-conviction first.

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

ACTOR = "kgy7247/sec-13f-institutional-flow-feed"

DEFAULT_INPUT = {
    "presetFunds": [
        "berkshire", "bridgewater", "renaissance", "citadel", "tiger_global",
        "coatue", "appaloosa", "pershing_square", "third_point", "baupost",
    ],
    "reportPeriod": "latest",
    "actions": ["NEW", "ADD", "TRIM", "EXIT"],
    "addThresholdPct": 25,
    "maxResults": 30,
    "sortBy": "conviction",
}

CSV_FIELDS = [
    "recordType", "fundKey", "fundName", "fundLegalName", "fundCik", "fundManager",
    "reportPeriod", "priorPeriod", "filingDate", "accessionNumber", "filingUrl", "priorFilingUrl",
    "cusip", "issuerName", "titleOfClass", "putCall", "ticker", "action", "currentShares",
    "priorShares", "shareChange", "shareChangePct", "currentValueUsd", "priorValueUsd",
    "valueChangeUsd", "estimatedFlowUsd", "portfolioWeightPct", "priorPortfolioWeightPct",
    "weightChangePctPts", "positionRank", "priorPositionRank", "convictionScore", "consensusAction",
    "fundsReporting", "fundsAccumulating", "fundsDistributing", "fundsHolding", "netFlowUsd",
    "convictionDrivers", "source",
]

POSITION_TABLE = [
    ("fundName", "fund"),
    ("ticker", "ticker"),
    ("action", "action"),
    ("shareChangePct", "chg%"),
    ("estimatedFlowUsd", "est flow$"),
    ("portfolioWeightPct", "wt%"),
    ("convictionScore", "conv"),
    ("consensusAction", "consensus"),
]

MONEY_KEYS = {"estimatedFlowUsd", "netFlowUsd", "currentValueUsd", "priorValueUsd", "valueChangeUsd"}


# --------------------------------------------------------------------------- runner
def run_actor(actor_id: str, run_input: dict, max_charge_usd: float = 0.2) -> list[dict]:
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
    if isinstance(value, (int, float)) and key in MONEY_KEYS:
        return _money(value)
    if isinstance(value, float):
        return f"{value:,.4f}".rstrip("0").rstrip(".")
    text = str(value)
    if key in ("fundName", "issuerName") and len(text) > 26:
        return text[:23].rstrip() + "..."
    return text


def _money(value) -> str:
    sign = "-" if value < 0 else ""
    amount = abs(float(value))
    if amount >= 1e9:
        return f"{sign}${amount / 1e9:,.2f}B"
    if amount >= 1e6:
        return f"{sign}${amount / 1e6:,.1f}M"
    if amount >= 1e3:
        return f"{sign}${amount / 1e3:,.0f}K"
    return f"{sign}${amount:,.0f}"


# --------------------------------------------------------------------------- main
def main() -> None:
    parser = argparse.ArgumentParser(description="SEC 13F institutional flow feed")
    parser.add_argument("--max-charge", type=float, default=0.2, help="run cost cap in USD (default 0.2)")
    parser.add_argument("--out", default="out", help="output directory (default ./out)")
    parser.add_argument("--input", default="{}", help="JSON merged on top of the default input")
    args = parser.parse_args()

    run_input = {**DEFAULT_INPUT, **json.loads(args.input)}
    rows = run_actor(ACTOR, run_input, args.max_charge)

    print(f"\npositions ({len(rows)})  —  ranked by convictionScore")
    print_table(rows[:25], POSITION_TABLE)

    consensus = {}
    for row in rows:
        label = row.get("consensusAction") or "UNKNOWN"
        consensus[label] = consensus.get(label, 0) + 1
    print("\nconsensus:", ", ".join(f"{k} {v}" for k, v in sorted(consensus.items())) or "-")

    save(rows, "11_sec_13f_flow", args.out, CSV_FIELDS)


if __name__ == "__main__":
    main()
