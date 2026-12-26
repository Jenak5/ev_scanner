# +EV Scanner v5

Static GitHub Pages research app for Jena. It upgrades the v4 scanner into one Scout → Analyst → Skeptic → Slip Builder → Grader workflow.

Live site: https://jenak5.github.io/ev_scanner/

## What it does

- **Free ESPN Live Mode is the default.** Scan Now works with no API key: live DraftKings spread/moneyline/total from ESPN public JSON, compared with ESPN's win-probability predictor and live standings.
- Optional multi-book upgrades in Settings: SharpAPI (free key, DraftKings + FanDuel) and The Odds API (Pinnacle/sharp consensus).
- Default coverage is NFL, NCAAF (including bowls), NBA, NCAAB, NHL, and MLB. WNBA and soccer remain optional.
- Multi-book fair odds come from sharp-book no-vig lines when Pinnacle or another sharp book is present, otherwise from a de-vigged multi-book median.
- Optionally blends live ESPN standings / point differential. Nothing depends on the old March 2026 hardcoded ratings.
- Pulls public ESPN injuries, news, and scoreboards, with a manual note fallback if a feed fails.
- Runs a Skeptic Pass on every flagged +EV pick: **KEEP**, **RECHECK**, or **DROP**, with 1–3 plain-English risk flags.
- Builds singles and parlays with Kelly stake sizing.
- Grades logged bets with W/L, ROI, and closing-line value (CLV % and implied-probability cents).
- **Leak-Finder** on the Grade tab buckets graded picks by league, home/away, favorite/underdog, market, Skeptic verdict, and edge band. Each bucket shows N, W-L, ROI/units, average edge/CLV, and Actionable Leak / Watch / Working. Alerts stay conservative until 12 graded straight bets.
- **Steam Guard ("Unless")** in the Skeptic Pass stores opening / earliest-seen prices in localStorage and uses ESPN open/close when present. Default trigger is 5¢ implied or 2.0 spread/total points against the bettor (configurable in SET). Plays with no movement history are not auto-dropped.
- Supports manual Scan Now, optional auto-refresh with credit awareness, `data/latest_scan.json` snapshots, and JSON export/import.

This app never places bets. Optional SharpAPI and Odds API keys stay in the browser's localStorage and are never committed.

## Local / Pages files

- `index.html` — app shell
- `analytics.js` — Leak-Finder buckets and Steam Guard math
- `app.js` — scanner, skeptic, slip, grader
- `styles.css` — layout, including phone/tablet breakpoints
- `tests/analytics.test.js` — unit tests (`node --test tests/analytics.test.js`)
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
