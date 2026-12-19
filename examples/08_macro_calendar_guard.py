#!/usr/bin/env python3
"""
08 — Macro economic calendar guard (FOMC / CPI pause alerts)
============================================================
Actor: kgy7247/macro-economic-calendar-guard  (not listed on the Apify Store yet — live now as
       POST https://us-market-sec-macro-feed-api.p.rapidapi.com/v1/macro-calendar  and  x402 /x402/macro-calendar)

Rows are `macro_event` (one release with minutesUntil, the ±N-minute High-impact risk window,
tradingAction PAUSE_NEW_ENTRIES / CAUTION / NORMAL, forecast vs actual and the beat/miss surprise)
plus one `surprise_index` row per currency summarising how far released data drifted from consensus.

    export APIFY_TOKEN=apify_api_xxx
    python3 examples/08_macro_calendar_guard.py
    python3 examples/08_macro_calendar_guard.py --input '{"currencies": ["USD", "EUR"], "impacts": ["High"], "windowDays": 3, "pastDays": 0}'
    python3 examples/08_macro_calendar_guard.py --input '{"onlyHighRiskWindow": true, "impacts": ["High"], "riskWindowMinutes": 45, "includeSurpriseIndex": false}'
    python3 examples/08_macro_calendar_guard.py --input '{"currencies": ["USD"], "windowDays": 0, "pastDays": 7, "sortBy": "surprise"}'

For a bot-side pause flag, poll the `onlyHighRiskWindow` mode every few minutes: an empty dataset
means no High-impact release sits inside the window right now. The run summary in the key-value
store (`SUMMARY`) carries `recommendedAction` and `nextHighImpactEvent`.

Cost note: $0.001 start + $0.0015 per row. The default run below asks for at most 40 events plus
surprise-index rows (≈ $0.06); `--max-charge` stops the run at your ceiling.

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

ACTOR = "kgy7247/macro-economic-calendar-guard"

DEFAULT_INPUT = {
    "currencies": [],
    "impacts": ["High", "Medium"],
    "windowDays": 3,
    "pastDays": 1,
    "riskWindowMinutes": 30,
    "includeReleased": True,
    "includeSurpriseIndex": True,
    "sortBy": "risk",
    "maxEvents": 40,
}

CSV_FIELDS = [
    "recordType", "eventId", "title", "currency", "country", "impact", "sourceImpact",
    "impactSource", "eventTimeUtc", "eventTimeEastern", "timeConfirmed", "allDay", "minutesUntil",
    "status", "highRiskWindow", "tradingAction", "forecast", "previous", "actual", "forecastSource",
    "actualSource", "actualMatchConfidence", "surpriseDelta", "surpriseDeltaPct", "surpriseDirection",
    "surpriseNote", "isMaterialSurprise", "sources", "sourceUrl", "dedupeKey",
    "windowDays", "pastDays", "surpriseIndex", "weightedSurprisePct", "meanSurprisePct",
    "releasedEvents", "beats", "misses", "inline", "materialSurprises", "highImpactReleased",
    "largestSurprises", "reading",
]

EVENT_TABLE = [
    ("currency", "ccy"),
    ("title", "title"),
    ("impact", "impact"),
    ("minutesUntil", "min"),
    ("status", "status"),
    ("highRiskWindow", "risk win"),
    ("tradingAction", "action"),
    ("forecast", "forecast"),
    ("actual", "actual"),
    ("surpriseDirection", "surprise"),
]

SURPRISE_INDEX_TABLE = [
    ("currency", "ccy"),
    ("surpriseIndex", "index"),
    ("weightedSurprisePct", "wtd%"),
    ("releasedEvents", "released"),
    ("beats", "beat"),
    ("misses", "miss"),
    ("inline", "inline"),
    ("reading", "reading"),
]

ACTION_PRIORITY = {"PAUSE_NEW_ENTRIES": 0, "CAUTION": 1, "NORMAL": 2}


# --------------------------------------------------------------------------- runner
def run_actor(actor_id: str, run_input: dict, max_charge_usd: float = 0.10) -> list[dict]:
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
    if key == "title" and len(text) > 44:
        return text[:41].rstrip() + "..."
    return text


# --------------------------------------------------------------------------- main
def main() -> None:
    parser = argparse.ArgumentParser(description="Macro economic calendar guard")
    parser.add_argument("--max-charge", type=float, default=0.10, help="run cost cap in USD (default 0.10)")
    parser.add_argument("--out", default="out", help="output directory (default ./out)")
    parser.add_argument("--input", default="{}", help="JSON merged on top of the default input")
    args = parser.parse_args()

    run_input = {**DEFAULT_INPUT, **json.loads(args.input)}
    rows = run_actor(ACTOR, run_input, args.max_charge)

    events = [row for row in rows if row.get("recordType") == "macro_event"]
    index_rows = [row for row in rows if row.get("recordType") == "surprise_index"]

    events.sort(key=lambda r: ACTION_PRIORITY.get(r.get("tradingAction"), 3))
    pause_count = sum(1 for row in events if row.get("tradingAction") == "PAUSE_NEW_ENTRIES")
    caution_count = sum(1 for row in events if row.get("tradingAction") == "CAUTION")

    print(f"\ncalendar events ({len(events)})  —  {pause_count} pause window(s), {caution_count} caution")
    print_table(events[:15], EVENT_TABLE)

    if index_rows:
        print(f"\nsurprise index ({len(index_rows)})")
        print_table(sorted(index_rows, key=lambda r: -(r.get("surpriseIndex") or 0)), SURPRISE_INDEX_TABLE)

    save(rows, "08_macro_calendar_guard", args.out, CSV_FIELDS)


if __name__ == "__main__":
    main()
