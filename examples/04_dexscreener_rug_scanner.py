#!/usr/bin/env python3
"""
04 — DexScreener momentum & rug-risk scanner
============================================
Actor: https://apify.com/kgy7247/dexscreener-momentum-rug-scanner

Modes: `trending_boosts` (default), `new_pairs`, `search` (a symbol, a token name or a
DexScreener link / contract address).

    export APIFY_TOKEN=apify_api_xxx
    python3 examples/04_dexscreener_rug_scanner.py
    python3 examples/04_dexscreener_rug_scanner.py --input '{"mode": "new_pairs", "chains": ["solana"], "maxPairAgeHours": 12, "minLiquidityUsd": 20000}'
    python3 examples/04_dexscreener_rug_scanner.py --input '{"mode": "search", "query": "WIF"}'
    python3 examples/04_dexscreener_rug_scanner.py --input '{"mode": "trending_boosts", "maxRiskScore": 25, "minLiquidityUsd": 50000}'

Cost note: $0.001 start + $0.005 per row. The default run below asks for 25 pairs (~25 rows, ≈ $0.13),
so the default cap is 0.15 (~29 rows); Apify rejects a cap below $0.01. `--max-charge` stops the run
at your ceiling.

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

ACTOR = "kgy7247/dexscreener-momentum-rug-scanner"

DEFAULT_INPUT = {
    "mode": "trending_boosts",
    "boostSource": "top",
    "limit": 25,
    "sortBy": "liquidity",
    "oneRowPerToken": True,
    "includeRiskFactors": True,
}

CSV_FIELDS = [
    "mode", "discoveredVia", "chainId", "dexId", "baseTokenSymbol", "baseTokenName",
    "pairAddress", "pairUrl", "quoteTokenSymbol", "priceUsd", "fdvUsd", "marketCapUsd",
    "liquidityUsd", "liquidityToFdvRatio", "volumeH1Usd", "volumeH6Usd", "volumeH24Usd",
    "priceChangeH1Pct", "priceChangeH24Pct", "buysH24", "sellsH24", "sellsPerBuyH24",
    "pairCreatedAt", "pairAgeHours", "boostsActive", "boostTotalAmount",
    "riskScore", "riskLevel", "riskFlags", "riskFactors", "capturedAt",
]

TABLE = [
    ("chainId", "chain"),
    ("baseTokenSymbol", "token"),
    ("liquidityUsd", "liquidity$"),
    ("volumeH24Usd", "vol24h$"),
    ("priceChangeH24Pct", "24h%"),
    ("pairAgeHours", "age h"),
    ("riskScore", "risk"),
    ("riskLevel", "level"),
]


# --------------------------------------------------------------------------- runner
def run_actor(actor_id: str, run_input: dict, max_charge_usd: float = 0.15) -> list[dict]:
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
        print("no rows returned")
        return
    body = [[_fmt(row.get(key)) for key, _ in columns] for row in rows]
    head = [title for _, title in columns]
    widths = [max(len(head[i]), *(len(r[i]) for r in body)) for i in range(len(head))]
    print("  ".join(h.ljust(w) for h, w in zip(head, widths)))
    print("  ".join("-" * w for w in widths))
    for line in body:
        print("  ".join(c.ljust(w) for c, w in zip(line, widths)))


def _fmt(value) -> str:
    if value is None:
        return "-"
    if isinstance(value, bool):
        return "yes" if value else "no"
    if isinstance(value, float):
        return f"{value:,.4f}".rstrip("0").rstrip(".")
    return str(value)


# --------------------------------------------------------------------------- main
def main() -> None:
    parser = argparse.ArgumentParser(description="DexScreener momentum & rug-risk scanner")
    parser.add_argument("--max-charge", type=float, default=0.15, help="run cost cap in USD (default 0.15)")
    parser.add_argument("--out", default="out", help="output directory (default ./out)")
    parser.add_argument("--input", default="{}", help="JSON merged on top of the default input")
    args = parser.parse_args()

    run_input = {**DEFAULT_INPUT, **json.loads(args.input)}
    rows = run_actor(ACTOR, run_input, args.max_charge)
    print_table(rows, TABLE)

    risky = [row for row in rows if row.get("riskLevel") in ("MEDIUM", "HIGH")]
    if risky:
        print("\ntop risk flags")
        for row in sorted(risky, key=lambda r: -(r.get("riskScore") or 0))[:5]:
            flags = ", ".join(row.get("riskFlags") or [])
            print(f"  {row.get('baseTokenSymbol')} ({row.get('chainId')}) score {row.get('riskScore')}: {flags}")

    save(rows, "04_dexscreener_rug_scanner", args.out, CSV_FIELDS)


if __name__ == "__main__":
    main()
