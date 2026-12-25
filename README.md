# +EV Scanner v5

Static GitHub Pages research app for Jena. It upgrades the v4 scanner into one Scout → Analyst → Skeptic → Slip Builder → Grader workflow.

Live site: https://jenak5.github.io/ev_scanner/

## What it does

- Scans The Odds API for NFL, NCAAF (including bowls), NBA, NCAAB, NHL, and MLB. WNBA and soccer remain optional.
- Prices fair odds from sharp-book no-vig lines when Pinnacle or another sharp book is present, otherwise from a de-vigged multi-book median.
- Optionally blends live ESPN standings / point differential. Nothing depends on the old March 2026 hardcoded ratings.
- Pulls public ESPN injuries, news, and scoreboards, with a manual note fallback if a feed fails.
- Runs a Skeptic Pass on every flagged +EV pick: **KEEP**, **RECHECK**, or **DROP**, with 1–3 plain-English risk flags.
- Builds singles and parlays with Kelly stake sizing.
- Grades logged bets with W/L, ROI, and closing-line value (CLV % and implied-probability cents).
- Supports manual Scan Now, optional auto-refresh with credit awareness, `data/latest_scan.json` snapshots, and JSON export/import.

This app never places bets. The Odds API key stays in the browser's localStorage and is never committed.

## Local / Pages files

- `index.html` — app shell
- `app.js` — scanner, skeptic, slip, grader
- `styles.css` — layout, including phone/tablet breakpoints
- `data/latest_scan.json` — optional snapshot a scheduled job can overwrite
- `backtest.html` — historical closing-odds backtest from v4

## Snapshot format

```json
{
  "version": 5,
  "generatedAt": "2026-12-25T21:00:00Z",
  "source": "scheduled-scan",
  "pricingNote": "Pinnacle no-vig",
  "edges": [],
  "matchups": [],
  "closingLines": {
    "bet-id-or-event-key": -115
  }
}
```

If `data/latest_scan.json` is present, the UI loads it automatically when no prior scan is saved.
