# Evony Defense Action Planner

A static, browser-only web version of the **Evony Defense Action Planner v5.4** Google Apps
Script. It answers one question: *what should I improve next, and what will it cost?*

Live site: https://warden-cmyk.github.io/evony-defense-planner/
Part of: [Evony Tools](https://warden-cmyk.github.io/evony-tools/)

Every score this tool produces is a **planning heuristic**, not an official Evony combat
formula, and nothing here is an authoritative Evony cost table — seed/reference values are
carried over from the source spreadsheet and are fully editable.

## What it does

1. Enter your current troop counts/goals, buff/debuff current & target values, and resource
   situation (balances, city production, Extra Materials bonuses, and up to six gathering
   marches).
2. The engine ranks your **full strategic projects** first (never individual tiny increments
   in isolation), picks the highest-priority one, then breaks it into an approachable
   **next increment** — so you leave the page knowing exactly what to do next.
3. Three views for the #1 project: **Next Action**, **Progress to final goal**, and
   **Full Project** (the entire commitment). A **Sequential Roadmap** simulates completing
   that recommendation and re-ranks from the new hypothetical state, repeating for several
   steps.

Buff/Debuff improvements are costed in **Gems + Gold only** (never Food/Lumber/Stone/Ore).
Troop improvements use Food/Lumber/Stone/Ore/Gold + training time. Resource gathering time
accounts for six simultaneous marches (so overall time is set by the *slowest* resource, not
the sum of all four) and four additive Extra Materials Bonus % inputs (General, General Gear,
Subordinate City, and Monarch Talent).

## Running locally

No build step, no dependencies, no backend. From the repository root, serve it statically, e.g.:

```
python3 -m http.server 8000
# then open http://localhost:8000/
```

Or open `index.html` directly in a browser (module imports work fine over `file://` in most
browsers, but a local server avoids any CORS edge cases).

## Where things live

- `index.html` — page shell.
- `css/styles.css` — page-specific styles.
- `assets/theme.css` — shared Evony Tools design system (dark slate + gold), vendored so this repository deploys independently.
- `js/data.js` — data tables ported verbatim from the v5.4 script (tiers, types, seed troop
  costs, tier/type weights, resource tiles). No values were invented; everything editable in
  the source stays editable here.
- `js/engine.js` — the calculation engine. **Pure functions only** — no DOM, no
  localStorage, no spreadsheet calls — so it can be tested independently of the UI and reused
  unchanged by both the browser app and the Node test suite.
- `js/storage.js` — localStorage save/load/reset and JSON export/import. No account, no
  server; everything lives in your browser.
- `js/app.js` — builds the input form from `data.js`, wires it to the engine, and renders the
  Next Action / Progress / Full Project / Roadmap views.
- `tests/run-tests.mjs` — Node test suite exercising `engine.js` directly.

## Testing

```
node tests/run-tests.mjs
```

Runs 23 checks ported from the original Apps Script's `runValidationTests()`: troop cost
math, Buff/Debuff Gems+Gold costing, probability-adjusted expected gem cost driving ranking,
six marches with four independent gathering rates, tile values, Extra Materials + Monarch
Talent bonuses, current-resource shortfall, simultaneous (max-of-four, not sum) gathering
time, human-readable duration formatting, full-project ranking, next-increment selection, and
sequential roadmap state isolation/recalculation.

## Deployment

Plain static site — no build step. It deploys directly from the repository root with GitHub
Pages (Settings → Pages → *Deploy from a branch* → `main` / `/ (root)`), and is served at
`https://warden-cmyk.github.io/evony-defense-planner/`. All asset references (`css/`, `js/`,
`assets/`) are relative, so the page works correctly at that path. The `.nojekyll` file makes
GitHub Pages serve the folders as-is.

## Source of truth

Ported from `source/Evony_Defense_Action_Planner_v5_4.gs`, kept in this repository for reference. The calculation semantics (troop
cost, buff/debuff Gems+Gold cost with probability-adjusted ranking, resource gathering with
six marches and Extra Materials bonuses, next-increment/milestone sizing, and the sequential
roadmap simulation) are preserved exactly; only the Google Sheets/Apps Script-specific
plumbing (menus, sheet building, cell formatting) was left behind, since none of that applies
to a static web page.
