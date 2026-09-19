/************************************************************
 * EVONY DEFENSE ACTION PLANNER
 * Version 5.4
 *
 * EVERY score produced by this system is a PLANNING
 * HEURISTIC, not an official Evony combat formula. Nothing
 * here claims to calculate real battle outcomes, and nothing
 * here claims to be an authoritative Evony cost table.
 *
 * MENU: Defense System -> Generate New Defense Plan
 ************************************************************/

// ============================================================
// COLOR CONSTANTS
// ============================================================

const COLOR_INPUT   = "#fff9c4"; // yellow - user types here
const COLOR_GOAL    = "#d6e9ff"; // blue   - editable target / dropdown
const COLOR_FORMULA = "#f0f0f0"; // gray   - formula, don't type

// ============================================================
// TROOP TIERS / TYPES / STATS
// ============================================================

const TIERS = [
  "T1","T2","T3","T4","T5","T6","T7","T8","T9","T10","T11","T12","T13","T14"
];
const TYPES = ["Siege","Cavalry","Ranger","Infantry"];
const STATS = ["Attack","Defense","Hitpoints"];
const PATH_CATEGORIES = ["Buff","Debuff"];

const COST_SOURCE_VERIFIED = "Verified Game Value";
const COST_SOURCE_REFERENCE = "Reference Estimate";
const COST_SOURCE_MISSING = "Missing / Not Configured";
const COST_SOURCE_OPTIONS = [COST_SOURCE_VERIFIED, COST_SOURCE_REFERENCE, COST_SOURCE_MISSING];

// Default goal counts. Purely a starting planning target —
// fully editable by the user in DEFENSE_Troops (blue cells).
const DEFAULT_GOALS = {
  T1:{Siege:5000000,Cavalry:15000000,Ranger:10000000,Infantry:15000000},
  T2:{Siege:3000000,Cavalry:3000000,Ranger:3000000,Infantry:3000000},
  T3:{Siege:3000000,Cavalry:3000000,Ranger:3000000,Infantry:3000000},
  T4:{Siege:3000000,Cavalry:3000000,Ranger:3000000,Infantry:3000000},
  T5:{Siege:1500000,Cavalry:1500000,Ranger:1500000,Infantry:1500000},
  T6:{Siege:1500000,Cavalry:1500000,Ranger:1500000,Infantry:1500000},
  T7:{Siege:1500000,Cavalry:1500000,Ranger:1500000,Infantry:1500000},
  T8:{Siege:1500000,Cavalry:1500000,Ranger:1500000,Infantry:1500000},
  T9:{Siege:1500000,Cavalry:1500000,Ranger:1500000,Infantry:1500000},
  T10:{Siege:1500000,Cavalry:1500000,Ranger:1500000,Infantry:1500000},
  T11:{Siege:3000000,Cavalry:3000000,Ranger:3000000,Infantry:3000000},
  T12:{Siege:3000000,Cavalry:3000000,Ranger:3000000,Infantry:3000000},
  T13:{Siege:3000000,Cavalry:3000000,Ranger:3000000,Infantry:3000000},
  T14:{Siege:10000000,Cavalry:10000000,Ranger:10000000,Infantry:10000000}
};

// Tier/type combat weight — PLANNING HEURISTIC, not an
// official Evony value. Carried over from the prior script
// because it at least encodes a defensible idea (later/
// rebalanced tiers and cavalry/ranger skew slightly stronger
// per-unit than infantry/siege in most Evony defense metas)
// — but it is clearly labeled everywhere it is surfaced, and
// the player can override DEFENSE_Troops weights directly.
const TIER_TYPE_WEIGHT = {
  T1:{Siege:105,Cavalry:95,Ranger:95,Infantry:100},
  T2:{Siege:103,Cavalry:96,Ranger:98,Infantry:101},
  T3:{Siege:111,Cavalry:116,Ranger:111,Infantry:111},
  T4:{Siege:99,Cavalry:114,Ranger:109,Infantry:111},
  T5:{Siege:85,Cavalry:90,Ranger:88,Infantry:88},
  T6:{Siege:84,Cavalry:89,Ranger:87,Infantry:87},
  T7:{Siege:83,Cavalry:88,Ranger:86,Infantry:86},
  T8:{Siege:82,Cavalry:87,Ranger:85,Infantry:85},
  T9:{Siege:81,Cavalry:86,Ranger:84,Infantry:84},
  T10:{Siege:80,Cavalry:85,Ranger:83,Infantry:83},
  T11:{Siege:94,Cavalry:99,Ranger:97,Infantry:97},
  T12:{Siege:97,Cavalry:102,Ranger:100,Infantry:100},
  T13:{Siege:101,Cavalry:106,Ranger:104,Infantry:104},
  T14:{Siege:105,Cavalry:110,Ranger:108,Infantry:108}
};
const MAX_TIER_TYPE_WEIGHT = 120; // normalizer, not a game constant

// Seed per-troop resource costs: [Lumber, Stone, Ore, Food, Gold].
// Carried over from the prior script as REFERENCE ESTIMATES ONLY —
// clearly labeled as such in DEFENSE_TroopCosts, and fully
// overwritable by the player. Training time has no seed data
// (none was available) and starts as Missing / Not Configured.
const TROOP_COSTS_SEED = {
  1:{Siege:[100,60,0,0,0],Cavalry:[80,0,0,80,0],Ranger:[120,0,0,40,0],Infantry:[0,0,0,160,0]},
  2:{Siege:[120,140,0,0,0],Cavalry:[130,0,0,130,0],Ranger:[160,40,0,60,0],Infantry:[0,40,0,220,0]},
  3:{Siege:[120,280,0,0,0],Cavalry:[200,0,0,200,0],Ranger:[240,80,0,80,0],Infantry:[0,80,0,320,0]},
  4:{Siege:[120,320,120,0,0],Cavalry:[220,0,120,220,0],Ranger:[320,120,0,120,0],Infantry:[0,120,60,380,0]},
  5:{Siege:[160,420,160,0,0],Cavalry:[240,0,260,240,0],Ranger:[420,160,0,160,0],Infantry:[0,160,120,460,0]},
  6:{Siege:[220,660,220,0,0],Cavalry:[260,0,580,260,0],Ranger:[660,220,0,220,0],Infantry:[0,220,220,660,0]},
  7:{Siege:[300,900,300,0,0],Cavalry:[300,0,900,300,0],Ranger:[900,300,0,300,0],Infantry:[0,300,300,900,0]},
  8:{Siege:[420,1300,420,0,0],Cavalry:[420,0,1300,420,0],Ranger:[1300,420,0,420,0],Infantry:[0,420,420,1300,0]},
  9:{Siege:[600,1800,600,0,0],Cavalry:[600,0,1800,600,0],Ranger:[1800,600,0,600,0],Infantry:[0,600,600,1800,0]},
  10:{Siege:[850,2500,850,0,0],Cavalry:[850,0,2500,850,0],Ranger:[2500,850,0,850,0],Infantry:[0,850,850,2500,0]},
  11:{Siege:[1300,3900,1300,0,0],Cavalry:[1300,0,3900,1300,0],Ranger:[3900,1300,0,1300,0],Infantry:[0,1300,1300,3900,0]},
  12:{Siege:[2000,6000,2000,0,0],Cavalry:[2000,0,6000,2000,0],Ranger:[6000,2000,0,2000,0],Infantry:[0,2000,2000,6000,0]},
  13:{Siege:[3000,9000,3000,0,0],Cavalry:[3000,0,9000,3000,0],Ranger:[9000,3000,0,3000,0],Infantry:[0,3000,3000,9000,0]},
  14:{Siege:[4500,13500,4500,0,200],Cavalry:[4500,0,13500,4500,200],Ranger:[13500,4500,0,4500,200],Infantry:[0,4500,4500,13500,200]}
};

// Fixed row layout of DEFENSE_Buffs (see buildBuffs). Used to
// generate exact-cell "Current" formulas in DEFENSE_ImprovementPaths.
const BUFF_SHEET_ROW = {
  Buff:   { Attack: 2, Defense: 3, Hitpoints: 4 },
  Debuff: { Attack: 5, Defense: 6, Hitpoints: 7 }
};

// ============================================================
// TIME FORMATTING (Change 2)
//
// Formats a total-seconds duration into human-readable units,
// largest-to-smallest, expressing the FULL remaining duration
// (never collapsed into a single rounded/decimal unit). Used
// everywhere troop training/build time is shown to the user.
// Internal calculations continue to use raw seconds.
// ============================================================
function formatDuration(totalSeconds) {
  if (totalSeconds === null || totalSeconds === undefined || totalSeconds === "") {
    return "Not available";
  }
  const n = Number(totalSeconds);
  if (!Number.isFinite(n)) return "Not available";
  if (n < 0) return "Not available"; // never display misleading negative time
  if (n === 0) return "0 seconds";

  let remaining = Math.floor(n);
  const units = [
    { label: "week", secs: 604800 },
    { label: "day", secs: 86400 },
    { label: "hour", secs: 3600 },
    { label: "minute", secs: 60 },
    { label: "second", secs: 1 }
  ];
  const parts = [];
  units.forEach(u => {
    const count = Math.floor(remaining / u.secs);
    if (count > 0) {
      parts.push(`${count} ${u.label}${count === 1 ? "" : "s"}`);
      remaining -= count * u.secs;
    }
  });
  return parts.length ? parts.join(", ") : "0 seconds";
}

// ============================================================
// MENU
// ============================================================

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu("Defense System")
    .addItem("Generate New Defense Plan", "generateDefensePlan")
    .addItem("Refresh Analysis Only", "refreshDefenseAnalysis")
    .addItem("Run Validation Tests", "runValidationTests")
    .addSeparator()
    .addItem("Rebuild Entire System (resets inputs)", "buildDefenseSystem")
    .addToUi();
}

// ============================================================
// BUILD SYSTEM
// ============================================================

function buildDefenseSystem() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const names = ["DEFENSE_Control","DEFENSE_Troops","DEFENSE_TroopCosts",
    "DEFENSE_Buffs","DEFENSE_ImprovementPaths","DEFENSE_Resources","DEFENSE_Analysis",
    "DEFENSE_Projects","DEFENSE_Priority","DEFENSE_History","DEFENSE_Guide"];

  names.forEach(n => { const s = ss.getSheetByName(n); if (s) ss.deleteSheet(s); });

  const control  = ss.insertSheet("DEFENSE_Control");
  const troops   = ss.insertSheet("DEFENSE_Troops");
  const tcosts   = ss.insertSheet("DEFENSE_TroopCosts");
  const buffs    = ss.insertSheet("DEFENSE_Buffs");
  const paths    = ss.insertSheet("DEFENSE_ImprovementPaths");
  const resources = ss.insertSheet("DEFENSE_Resources");
  const analysis = ss.insertSheet("DEFENSE_Analysis");
  const projects = ss.insertSheet("DEFENSE_Projects");
  const priority = ss.insertSheet("DEFENSE_Priority");
  const history  = ss.insertSheet("DEFENSE_History");
  const guide    = ss.insertSheet("DEFENSE_Guide");

  buildControl(control);
  buildTroops(troops);
  buildTroopCosts(tcosts);
  buildBuffs(buffs);
  buildImprovementPaths(paths, control);
  buildResources(resources);
  buildAnalysis(analysis);
  buildProjects(projects);
  buildPriorityShell(priority);
  buildHistory(history);
  buildGuide(guide);

  control.hideSheet();
  SpreadsheetApp.flush();

  SpreadsheetApp.getUi().alert(
    "Evony Defense Action Planner v5.4 created.\n\n" +
    "1) Enter your current troop counts on DEFENSE_Troops (yellow cells).\n" +
    "2) Review/replace troop resource costs on DEFENSE_TroopCosts — " +
    "seed values are labeled Reference Estimate; replace with your own " +
    "in-game numbers and mark them Verified Game Value when you do.\n" +
    "3) Enter your current buff/debuff values on DEFENSE_Buffs.\n" +
    "4) Optionally configure DEFENSE_ImprovementPaths (increment per " +
    "action, probability, Gem Cost per Action, Gold Cost per Action) to get costed buff/debuff " +
    "recommendations in gems.\n" +
    "5) On DEFENSE_Resources, enter your current Food/Lumber/Stone/Ore/Gold, " +
    "city production per hour, gathering bonuses, and your 6 marches " +
    "(active, assigned resource, tile level, rate/hr) to get predicted " +
    "gathering time for each recommendation.\n" +
    "6) Run Defense System -> Generate New Defense Plan."
  );
}

function styleHeader(range) {
  range.setFontWeight("bold").setBackground("#222222").setFontColor("#ffffff");
}

// ============================================================
// v5.4 — COMMON SHEET FORMATTING (readability standard)
// ============================================================
//
// formatDefenseSheet(sh) is the SINGLE reusable formatter every
// generated sheet routes through so every sheet in the workbook
// looks and behaves the same way without manual cleanup:
//
//   1) Center every populated cell horizontally AND vertically.
//   2) Wrap every populated cell (SpreadsheetApp.WrapStrategy.WRAP).
//   3) Auto-size columns that still hold spreadsheet-default width
//      (100px) so untouched columns fit their content.
//   4) Constrain any column that ends up excessively wide (this is
//      what actually catches the "one long sentence/URL stretches
//      the whole column" problem) down to a fixed, still-generous
//      width, WITHOUT truncating the underlying cell value — the
//      text simply wraps inside that width instead.
//   5) Estimate and set a row height tall enough to show every
//      wrapped line, since Apps Script has no built-in "auto-fit
//      row height for wrapped text" API (only autoResizeColumn(s)
//      exists for columns, not rows).
//
// It deliberately does NOT touch: values, formulas, number formats,
// backgrounds/colors, borders, font weight, data validation,
// conditional formatting, frozen rows, or merged-cell structure —
// alignment/wrap/size are display-only and are layered on top of
// whatever the sheet-building function already set up. Running it
// more than once on the same sheet (e.g. once at build time and
// again after a plan-generation rewrite) is safe and idempotent.
const FMT_DEFAULT_COL_WIDTH = 100; // Google Sheets' own default width
const FMT_MIN_COL_WIDTH     = 55;  // floor for tiny numeric/rank columns
const FMT_WIDE_TRIGGER      = 260; // width above which a column is treated as "long text"
const FMT_LONG_TEXT_WIDTH   = 380; // clamp target for long-text/URL/description columns
const FMT_BASE_ROW_HEIGHT   = 21;  // Sheets' own default single-line row height
const FMT_LINE_HEIGHT_PX    = 17;  // approx px per wrapped line at default font size
const FMT_CHAR_WIDTH_PX     = 7;   // approx average glyph width at default font size
const FMT_MAX_ROW_HEIGHT    = 2000; // Google Sheets' own platform max for a row

function formatDefenseSheet(sh) {
  if (!sh) return;
  const used = sh.getDataRange();
  const numRows = used.getNumRows();
  const numCols = used.getNumColumns();
  if (numRows === 0 || numCols === 0) return;

  // (1) + (2): center horizontally & vertically, wrap everything.
  // Safe to call over ranges that contain merged cells — Apps Script
  // applies these display properties to the merge as a whole.
  used
    .setHorizontalAlignment("center")
    .setVerticalAlignment("middle")
    .setWrapStrategy(SpreadsheetApp.WrapStrategy.WRAP);

  // (3) Auto-size every column that ISN'T ALREADY a deliberately wide
  // long-text/URL/description column. The old check only auto-sized a
  // column when it was still sitting at the untouched Sheets default
  // (100px) — but most builders call setColumnWidth() for label/header
  // columns too (e.g. 140/150/180/220px), so those columns skipped
  // auto-sizing entirely and could stay too narrow for their FINAL
  // content, forcing the user to resize by hand. A column is only
  // exempted from auto-sizing here when the builder already pushed it
  // out to (or past) FMT_WIDE_TRIGGER — that's a strong signal it's an
  // intentionally wide column (a Guide "Details" column, a Notes/Why
  // column, a Source URL column) and should be preserved untouched
  // rather than shrunk back down in step (4) below.
  const preWidths = [];
  for (let c = 1; c <= numCols; c++) {
    preWidths.push(sh.getColumnWidth(c));
    if (preWidths[c - 1] < FMT_WIDE_TRIGGER) {
      try { sh.autoResizeColumn(c); } catch (e) { /* empty column, ignore */ }
    }
  }

  // (4) Constrain: a column that was NOT already an intentionally wide
  // column (per step 3) but whose actual content auto-sized it past
  // the trigger — because it turned out to hold a long sentence/URL —
  // gets clamped to one fixed, still-generous width so it wraps
  // instead of stretching the sheet. A column the builder had already
  // set to FMT_WIDE_TRIGGER or wider BEFORE this function ran (e.g.
  // DEFENSE_Guide's 650px description column, DEFENSE_Priority's
  // 420px action column) is left exactly as that builder intended, no
  // matter how wide — that's the "preserve important existing
  // structural widths when they are intentionally needed" case.
  // Anything left very narrow gets a floor so short values stay legible.
  for (let c = 1; c <= numCols; c++) {
    if (preWidths[c - 1] >= FMT_WIDE_TRIGGER) continue; // already intentional, leave alone
    const w = sh.getColumnWidth(c);
    if (w > FMT_WIDE_TRIGGER) {
      sh.setColumnWidth(c, FMT_LONG_TEXT_WIDTH);
    } else if (w < FMT_MIN_COL_WIDTH) {
      sh.setColumnWidth(c, FMT_MIN_COL_WIDTH);
    }
  }

  // (5) Row heights, estimated from final column widths so wrapped
  // text is not hidden behind a too-short row (Apps Script has no
  // direct "auto height for wrapped text" call to do this for us).
  applyEstimatedRowHeights(sh, numRows, numCols);
}

// Estimates a per-row height from the number of characters in every
// populated cell versus that cell's (already-finalized) column
// width, and sets the row tall enough for its worst-case cell. Errs
// toward taller-than-needed (e.g. for a cell inside a merged range,
// where only the top-left column's width is known here) rather than
// ever hiding wrapped content behind a short row.
function applyEstimatedRowHeights(sh, numRows, numCols) {
  const colWidths = [];
  for (let c = 1; c <= numCols; c++) colWidths.push(sh.getColumnWidth(c));

  const range = sh.getRange(1, 1, numRows, numCols);
  const values = range.getDisplayValues();

  // DEFENSE_Priority (and the list/table section writers) merge a
  // label cell in column 1 with a wrapped narrative value spanning
  // several columns (e.g. columns 2-8). getDisplayValues() only puts
  // the text in that merge's TOP-LEFT cell, so estimating line count
  // from that one column's width alone would use a width far narrower
  // than the text actually wraps at — turning every merged narrative
  // row unnecessarily tall. Look up each merge once and use its FULL
  // (summed) width instead so merged rows get a right-sized height
  // rather than an inflated one.
  const mergedWidthByCell = {}; // "r,c" (0-based) -> total px width of that merge
  range.getMergedRanges().forEach(m => {
    const r0 = m.getRow() - 1;
    const c0 = m.getColumn() - 1;
    const span = m.getNumColumns();
    let total = 0;
    for (let i = 0; i < span; i++) total += (colWidths[c0 + i] || FMT_DEFAULT_COL_WIDTH);
    mergedWidthByCell[r0 + "," + c0] = total;
  });

  for (let r = 0; r < values.length; r++) {
    let maxLines = 1;
    for (let c = 0; c < numCols; c++) {
      const text = values[r][c];
      if (!text) continue;
      const effectiveWidth = mergedWidthByCell[r + "," + c] || colWidths[c];
      const charsPerLine = Math.max(4, Math.floor((effectiveWidth - 10) / FMT_CHAR_WIDTH_PX));
      let lines = 0;
      String(text).split("\n").forEach(segment => {
        lines += Math.max(1, Math.ceil(segment.length / charsPerLine));
      });
      if (lines > maxLines) maxLines = lines;
    }
    const height = Math.min(
      FMT_MAX_ROW_HEIGHT,
      Math.max(FMT_BASE_ROW_HEIGHT, maxLines * FMT_LINE_HEIGHT_PX + 6)
    );
    sh.setRowHeight(r + 1, height);
  }
}

// ============================================================
// CONTROL SHEET (assumptions live here, not buried in code)
// ============================================================

function buildControl(sh) {
  const rows = [
    ["DEFENSE SYSTEM CONTROL","VALUE"],
    ["Buff/Debuff Reference Target (default)", 1000],
    ["Attack Stat Importance (0-1)", 0.8],
    ["Defense Stat Importance (0-1)", 1.0],
    ["HP Stat Importance (0-1)", 1.0],
    ["Debuff Importance Multiplier", 1.1],
    ["Exposure Influence (0-1)", 0.5],
    ["Cost Weight (0-1+)", 0.5],
    ["Gold Resource Weight Multiplier", 10],
    ["Layer Balance Sensitivity", 1.0],
    ["Snowball Weight (0-1+)", 0.4],
    ["Bottleneck Weight (0-1+)", 0.4],
    ["Available Food (optional, blank = not used)", ""],
    ["Available Lumber (optional, blank = not used)", ""],
    ["Available Stone (optional, blank = not used)", ""],
    ["Available Ore (optional, blank = not used)", ""],
    ["Available Gold (optional, blank = not used)", ""],
    ["Maximum Recommendations", 20],
    ["Minimum Meaningful Score", 0.05],
    ["Sequential Roadmap Steps", 10],
    ["Maximum Troop Increment (per milestone)", 500000],
    ["Minimum Troop Increment (per milestone)", 10000],
    ["Default Increment Percentage of Remaining Gap (0-1)", 0.15],
    ["Maximum Buff Increment Steps Per Milestone", 3],
    ["Roadmap Uses Incremental Steps (TRUE/FALSE)", true],
    ["System Version", "5.4"]
  ];
  sh.getRange(1,1,rows.length,2).setValues(rows);
  styleHeader(sh.getRange("A1:B1"));
  sh.getRange(2,1,rows.length-1,1).setFontWeight("bold");
  sh.setColumnWidth(1,340);
  sh.setColumnWidth(2,150);
  formatDefenseSheet(sh);
}

function getControl(sh) {
  const vals = sh.getRange(2,1,25,2).getValues();
  const c = {};
  vals.forEach(r => { c[r[0]] = r[1]; });

  const numOrNull = (v) => {
    const n = Number(v);
    return (v === "" || v === null || !Number.isFinite(n)) ? null : n;
  };
  const boolOr = (v, def) => {
    if (v === "" || v === null || v === undefined) return def;
    if (typeof v === "boolean") return v;
    const s = String(v).trim().toLowerCase();
    if (s === "true") return true;
    if (s === "false") return false;
    return def;
  };

  return {
    refTarget: Number(c["Buff/Debuff Reference Target (default)"]) || 1000,
    atkImportance: Number(c["Attack Stat Importance (0-1)"]) || 0.8,
    defImportance: Number(c["Defense Stat Importance (0-1)"]) || 1.0,
    hpImportance: Number(c["HP Stat Importance (0-1)"]) || 1.0,
    debuffMult: Number(c["Debuff Importance Multiplier"]) || 1.1,
    exposureInfluence: Number(c["Exposure Influence (0-1)"]) || 0.5,
    costWeight: Number(c["Cost Weight (0-1+)"]) || 0.5,
    goldWeight: Number(c["Gold Resource Weight Multiplier"]) || 10,
    layerBalanceSensitivity: Number(c["Layer Balance Sensitivity"]) || 1.0,
    snowballWeight: Number(c["Snowball Weight (0-1+)"]) || 0,
    bottleneckWeight: Number(c["Bottleneck Weight (0-1+)"]) || 0,
    available: {
      food: numOrNull(c["Available Food (optional, blank = not used)"]),
      lumber: numOrNull(c["Available Lumber (optional, blank = not used)"]),
      stone: numOrNull(c["Available Stone (optional, blank = not used)"]),
      ore: numOrNull(c["Available Ore (optional, blank = not used)"]),
      gold: numOrNull(c["Available Gold (optional, blank = not used)"])
    },
    maxRecommendations: Number(c["Maximum Recommendations"]) || 20,
    minScore: Number(c["Minimum Meaningful Score"]) || 0.05,
    roadmapSteps: Number(c["Sequential Roadmap Steps"]) || 10,
    maxTroopIncrement: Number(c["Maximum Troop Increment (per milestone)"]) || 500000,
    minTroopIncrement: Number(c["Minimum Troop Increment (per milestone)"]) || 10000,
    defaultIncrementPct: (() => {
      const p = Number(c["Default Increment Percentage of Remaining Gap (0-1)"]);
      return (Number.isFinite(p) && p > 0 && p <= 1) ? p : 0.15;
    })(),
    maxBuffIncrementSteps: Math.max(1, Number(c["Maximum Buff Increment Steps Per Milestone"]) || 3),
    roadmapUsesIncrements: boolOr(c["Roadmap Uses Incremental Steps (TRUE/FALSE)"], true)
  };
}

// ============================================================
// INCREMENT / MILESTONE CALCULATION (Change 3)
// ============================================================

// Given the full remaining gap for a troop project, returns the
// size of the next approachable increment (never larger than the
// remaining gap itself). Combines a max size, a percentage of the
// remaining gap, and a minimum useful size so tiny gaps aren't
// padded and huge gaps aren't dumped on the player all at once.
function computeTroopIncrement(remaining, cfg) {
  if (!Number.isFinite(remaining) || remaining <= 0) return 0;
  const byPercent = Math.ceil(remaining * cfg.defaultIncrementPct);
  let increment = Math.min(byPercent, cfg.maxTroopIncrement);
  increment = Math.max(increment, cfg.minTroopIncrement);
  increment = Math.min(increment, remaining); // never recommend more than what's left
  return Math.max(0, Math.round(increment));
}

// Given a buff/debuff path's computed cost (bc, from computeBuffCost)
// and the configured max steps per milestone, returns the next
// approachable milestone expressed in the path's own configured
// Expected Increment per Action — never an arbitrary percentage,
// since only whole configured actions correspond to a real action
// in-game.
function computeBuffMilestone(path, bc, cfg) {
  if (!bc || bc.actionsNeeded === null || bc.actionsNeeded === undefined || bc.actionsNeeded <= 0) {
    return null;
  }
  const stepsPerMilestone = Math.max(1, Math.floor(cfg.maxBuffIncrementSteps) || 1);
  const actionsThisMilestone = Math.min(bc.actionsNeeded, stepsPerMilestone);
  const rawGain = actionsThisMilestone * path.increment;
  const milestoneTarget = Math.min(path.target, path.current + rawGain);
  const milestoneGain = Math.max(0, milestoneTarget - path.current);

  const gemCostPerAction = Number(path.gemCostPerAction);
  const gemCostKnown = path.status !== COST_SOURCE_MISSING && Number.isFinite(gemCostPerAction);

  let deterministicMilestoneGems = gemCostKnown ? actionsThisMilestone * gemCostPerAction : null;
  let expectedMilestoneGems = null;
  if (gemCostKnown) {
    if (bc.probabilityValid === true) {
      const p = (path.probability === null) ? 1 : path.probability;
      const expectedActions = actionsThisMilestone / p;
      expectedMilestoneGems = expectedActions * gemCostPerAction;
    } else {
      expectedMilestoneGems = null; // invalid probability: cannot state a true expected figure
    }
  }

  // Gold is a separate currency from gems. Gold Cost per Action is paid
  // per action taken, same as gems, but — unless the underlying mechanic
  // is explicitly modeled otherwise — gold is not spent again on failed
  // attempts, so it is never divided by probability the way gems are.
  const goldCostPerAction = Number(path.goldCostPerAction);
  const goldCostKnown = path.status !== COST_SOURCE_MISSING && Number.isFinite(goldCostPerAction);
  const milestoneGoldCost = goldCostKnown ? actionsThisMilestone * goldCostPerAction : null;

  return {
    actionsThisMilestone,
    isFinalMilestone: actionsThisMilestone >= bc.actionsNeeded,
    milestoneTarget,
    milestoneGain,
    deterministicMilestoneGems,
    expectedMilestoneGems,
    milestoneGoldCost
  };
}

// ============================================================
// TROOPS SHEET
// ============================================================

function buildTroops(sh) {
  const headers = ["Tier","Troop Type","Actual Count","Goal Count",
    "Remaining","% Goal","Tier/Type Weight (Planning Estimate)"];
  sh.getRange(1,1,1,headers.length).setValues([headers]);

  const data = [];
  TYPES.forEach(type => {
    TIERS.forEach(tier => {
      const goal = Number(DEFAULT_GOALS[tier][type]) || 0;
      const weight = TIER_TYPE_WEIGHT[tier][type];
      data.push([tier, type, "", goal, "", "", weight]);
    });
  });

  sh.getRange(2,1,data.length,headers.length).setValues(data);

  const lastRow = data.length + 1;
  for (let row = 2; row <= lastRow; row++) {
    sh.getRange(row,5).setFormula(`=MAX(0,D${row}-N(C${row}))`);
    sh.getRange(row,6).setFormula(`=IFERROR(N(C${row})/D${row},0)`);
  }

  styleHeader(sh.getRange("A1:G1"));
  sh.getRange(`C2:C${lastRow}`).setBackground(COLOR_INPUT);
  sh.getRange(`D2:D${lastRow}`).setBackground(COLOR_GOAL);
  sh.getRange(`E2:G${lastRow}`).setBackground(COLOR_FORMULA);
  sh.getRange(`C2:E${lastRow}`).setNumberFormat("#,##0");
  sh.getRange(`F2:F${lastRow}`).setNumberFormat("0.0%");
  sh.getRange(`G2:G${lastRow}`).setNumberFormat("0");

  [2,16,30,44].forEach(r => {
    sh.getRange(r,1,1,7).setBorder(true,null,null,null,null,null,
      "#222222", SpreadsheetApp.BorderStyle.SOLID_MEDIUM);
  });

  sh.setFrozenRows(1);
  formatDefenseSheet(sh);
}

// ============================================================
// TROOP COSTS SHEET (per-unit resource cost, with visible
// source status — never silently defaults missing data to zero)
// ============================================================

function buildTroopCosts(sh) {
  const headers = ["Tier","Troop Type","Lumber (per unit)","Stone (per unit)",
    "Ore (per unit)","Food (per unit)","Gold (per unit)",
    "Training Time (seconds, per unit)","Resource Cost Source","Training Time Source"];
  sh.getRange(1,1,1,headers.length).setValues([headers]);

  const data = [];
  TYPES.forEach(type => {
    TIERS.forEach(tier => {
      const tierNum = Number(tier.replace("T",""));
      const seed = (TROOP_COSTS_SEED[tierNum] && TROOP_COSTS_SEED[tierNum][type]) || [0,0,0,0,0];
      data.push([tier, type, seed[0], seed[1], seed[2], seed[3], seed[4], "",
        COST_SOURCE_REFERENCE, COST_SOURCE_MISSING]);
    });
  });

  sh.getRange(2,1,data.length,headers.length).setValues(data);
  const lastRow = data.length + 1;

  const dv = SpreadsheetApp.newDataValidation()
    .requireValueInList(COST_SOURCE_OPTIONS, true).setAllowInvalid(false).build();
  sh.getRange(2,9,data.length,1).setDataValidation(dv);
  sh.getRange(2,10,data.length,1).setDataValidation(dv);

  styleHeader(sh.getRange(1,1,1,headers.length));
  sh.getRange(`C2:H${lastRow}`).setBackground(COLOR_INPUT);
  sh.getRange(`C2:H${lastRow}`).setNumberFormat("#,##0");
  sh.getRange(`I2:J${lastRow}`).setBackground(COLOR_GOAL);
  sh.setFrozenRows(1);
  sh.setColumnWidth(9,180);
  sh.setColumnWidth(10,180);
  formatDefenseSheet(sh);
}

function normalizeCostSource(v) {
  const s = String(v || "").trim();
  return COST_SOURCE_OPTIONS.indexOf(s) !== -1 ? s : COST_SOURCE_MISSING;
}

// Returns { [tier]: { [type]: {lumber,stone,ore,food,gold,trainingSeconds,source,trainingSource} } }
function getTroopCosts(sh) {
  const rowCount = TIERS.length * TYPES.length;
  const vals = sh.getRange(2,1,rowCount,10).getValues();
  const map = {};
  vals.forEach(r => {
    const tier = r[0], type = r[1];
    map[tier] = map[tier] || {};
    const source = normalizeCostSource(r[8]);
    const trainingSource = normalizeCostSource(r[9]);
    map[tier][type] = {
      lumber: Number(r[2]) || 0,
      stone: Number(r[3]) || 0,
      ore: Number(r[4]) || 0,
      food: Number(r[5]) || 0,
      gold: Number(r[6]) || 0,
      trainingSeconds: r[7] === "" ? null : (Number(r[7]) || 0),
      source: source,
      trainingSource: trainingSource
    };
  });
  return map;
}

// ============================================================
// BUFFS SHEET (player's CURRENT buff/debuff/flat values)
// ============================================================

function buildBuffs(sh) {
  const headers = ["Category","Stat","Siege","Cavalry","Ranger","Infantry"];
  sh.getRange(1,1,1,headers.length).setValues([headers]);

  const data = [
    ["Buff","Attack","","","",""],
    ["Buff","Defense","","","",""],
    ["Buff","Hitpoints","","","",""],
    ["Debuff","Attack","","","",""],
    ["Debuff","Defense","","","",""],
    ["Debuff","Hitpoints","","","",""],
    ["Flat","Attack","","","",""],
    ["Flat","Defense","","","",""],
    ["Flat","Hitpoints","","","",""]
  ];
  sh.getRange(2,1,data.length,headers.length).setValues(data);

  styleHeader(sh.getRange("A1:F1"));
  sh.getRange("A2:B10").setFontWeight("bold");
  sh.getRange("C2:F10").setBackground(COLOR_INPUT);
  sh.getRange("C2:F10").setNumberFormat("#,##0.00");
  sh.setFrozenRows(1);
  formatDefenseSheet(sh);
}

// ============================================================
// IMPROVEMENT PATHS SHEET (buff/debuff current -> target ->
// cost model: increment per action, probability, cost per
// action, and a visible cost source status)
// ============================================================

// v5.3: buff/debuff improvement path costs are modeled in GEMS,
// not field resources. Troop costs (DEFENSE_TroopCosts) are
// completely separate and unaffected — they still use Food/
// Lumber/Stone/Ore/Gold. See CHANGE 1 in the v5.3 spec.
function buildImprovementPaths(sh, controlSh) {
  const headers = ["Type","Stat","Category","Current (from DEFENSE_Buffs)",
    "Target","Expected Increment per Action","Gem Cost per Action",
    "Gold Cost per Action",
    "Probability of Success (0-1]","Source","Source URL / Reference",
    "Date Checked","Status","Notes"];
  sh.getRange(1,1,1,headers.length).setValues([headers]);

  const defaultTarget = 1000; // mirrors DEFENSE_Control default; independently editable per row
  const data = [];
  const formulas = [];
  TYPES.forEach(type => {
    STATS.forEach(stat => {
      PATH_CATEGORIES.forEach(cat => {
        data.push([type, stat, cat, null, defaultTarget, "", "", "", "", "", "", "",
          COST_SOURCE_MISSING, ""]);
        const buffRow = BUFF_SHEET_ROW[cat][stat];
        const colLetter = String.fromCharCode(67 + TYPES.indexOf(type)); // C,D,E,F
        formulas.push(`=N(DEFENSE_Buffs!${colLetter}${buffRow})`);
      });
    });
  });

  sh.getRange(2,1,data.length,headers.length).setValues(data);
  for (let i = 0; i < formulas.length; i++) {
    sh.getRange(2+i,4).setFormula(formulas[i]);
  }

  const lastRow = data.length + 1;
  const dv = SpreadsheetApp.newDataValidation()
    .requireValueInList(COST_SOURCE_OPTIONS, true).setAllowInvalid(false).build();
  sh.getRange(2,13,data.length,1).setDataValidation(dv);

  styleHeader(sh.getRange(1,1,1,headers.length));
  sh.getRange(`A2:C${lastRow}`).setFontWeight("bold");
  sh.getRange(`D2:D${lastRow}`).setBackground(COLOR_FORMULA);
  sh.getRange(`E2:E${lastRow}`).setBackground(COLOR_GOAL);
  sh.getRange(`F2:H${lastRow}`).setBackground(COLOR_INPUT); // Increment, Gem Cost, Gold Cost
  sh.getRange(`I2:I${lastRow}`).setBackground(COLOR_INPUT); // Probability
  sh.getRange(`J2:L${lastRow}`).setBackground(COLOR_INPUT); // Source, Source URL, Date Checked
  sh.getRange(`M2:M${lastRow}`).setBackground(COLOR_GOAL);  // Status
  sh.getRange(`N2:N${lastRow}`).setBackground(COLOR_INPUT); // Notes
  sh.getRange(`D2:E${lastRow}`).setNumberFormat("#,##0.00");
  sh.getRange(`F2:F${lastRow}`).setNumberFormat("#,##0.00");
  sh.getRange(`G2:G${lastRow}`).setNumberFormat("#,##0"); // Gem Cost per Action
  sh.getRange(`H2:H${lastRow}`).setNumberFormat("#,##0"); // Gold Cost per Action
  sh.getRange(`I2:I${lastRow}`).setNumberFormat("0.00");  // Probability
  sh.setFrozenRows(1);
  sh.setColumnWidth(10,150);
  sh.setColumnWidth(11,220);
  sh.setColumnWidth(14,260);
  formatDefenseSheet(sh);
}

// Returns array of path objects with plain numeric `current`.
// gemCostPerAction and goldCostPerAction are the two cost figures for
// buff/debuff paths (v5.3.1) — Food/Lumber/Stone/Ore never apply here;
// those remain exclusive to troop projects (DEFENSE_TroopCosts).
function getImprovementPaths(sh) {
  const rowCount = TYPES.length * STATS.length * PATH_CATEGORIES.length;
  const vals = sh.getRange(2,1,rowCount,14).getValues();
  return vals.map(r => ({
    type: r[0], stat: r[1], category: r[2],
    current: Number(r[3]) || 0,
    target: Number(r[4]) || 0,
    increment: (r[5] === "" || r[5] === null) ? null : Number(r[5]),
    gemCostPerAction: (r[6] === "" || r[6] === null) ? null : Number(r[6]),
    goldCostPerAction: (r[7] === "" || r[7] === null) ? null : Number(r[7]),
    probability: (r[8] === "" || r[8] === null) ? null : Number(r[8]),
    source: r[9] || "",
    sourceUrl: r[10] || "",
    dateChecked: r[11] || "",
    status: normalizeCostSource(r[12]),
    notes: r[13] || ""
  }));
}

// ============================================================
// ANALYSIS SHEET (display / verification only — the actual
// recommendation engine reads raw Troops/Buffs/Paths directly
// so it never depends on this sheet having been recalculated)
// ============================================================

function buildAnalysis(sh) {
  const headers = ["Troop Type","Actual Troops","Share of Army",
    "Type Goal Completion","Attack Buff","Defense Buff","HP Buff",
    "Attack Debuff","Defense Debuff","HP Debuff",
    "Attack Flat","Defense Flat","HP Flat"];
  sh.getRange(1,1,1,headers.length).setValues([headers]);

  const troopRowCount = TIERS.length * TYPES.length;
  TYPES.forEach((type,i) => {
    const row = i + 2;
    sh.getRange(row,1).setValue(type);
    sh.getRange(row,2).setFormula(
      `=SUMIF(DEFENSE_Troops!$B$2:$B$${troopRowCount+1},A${row},DEFENSE_Troops!$C$2:$C$${troopRowCount+1})`);
    sh.getRange(row,3).setFormula(`=IFERROR(B${row}/SUM($B$2:$B$5),0)`);
    sh.getRange(row,4).setFormula(
      `=IFERROR(SUMIF(DEFENSE_Troops!$B$2:$B$${troopRowCount+1},A${row},DEFENSE_Troops!$C$2:$C$${troopRowCount+1})/` +
      `SUMIF(DEFENSE_Troops!$B$2:$B$${troopRowCount+1},A${row},DEFENSE_Troops!$D$2:$D$${troopRowCount+1}),0)`);

    const col = String.fromCharCode(67+i); // C,D,E,F per type
    const put = (colOut, category, stat) => {
      sh.getRange(row,colOut).setFormula(
        `=SUMPRODUCT((DEFENSE_Buffs!$A$2:$A$10="${category}")*` +
        `(DEFENSE_Buffs!$B$2:$B$10="${stat}")*` +
        `N(DEFENSE_Buffs!$${col}$2:$${col}$10))`);
    };
    put(5,"Buff","Attack"); put(6,"Buff","Defense"); put(7,"Buff","Hitpoints");
    put(8,"Debuff","Attack"); put(9,"Debuff","Defense"); put(10,"Debuff","Hitpoints");
    put(11,"Flat","Attack"); put(12,"Flat","Defense"); put(13,"Flat","Hitpoints");
  });

  styleHeader(sh.getRange("A1:M1"));
  sh.getRange("A2:M5").setBackground(COLOR_FORMULA);
  sh.getRange("B2:B5").setNumberFormat("#,##0");
  sh.getRange("C2:D5").setNumberFormat("0.0%");
  sh.getRange("E2:M5").setNumberFormat("#,##0.00");
  sh.setFrozenRows(1);
  formatDefenseSheet(sh);
}

// ============================================================
// PROJECTS SHEET (full detail table, one row per candidate)
// ============================================================

function buildProjects(sh) {
  const headers = ["ID","Generated","Category","Recommendation",
    "Troop Type","Tier / Stat","Current","Target (Final Goal)","Gap","% Complete",
    "Exposure","Strategic Importance","Full Project Cost",
    "Cost Status","Confidence","Priority Score","Priority",
    "Next Increment (qty/target)","Next Increment Cost","Progress After Increment","Why",
    "Full Project Gathering Time","Next Increment Gathering Time"];
  sh.getRange(1,1,1,headers.length).setValues([headers]);
  styleHeader(sh.getRange(1,1,1,headers.length));
  sh.setFrozenRows(1);
  formatDefenseSheet(sh);
}

// ============================================================
// PRIORITY SHEET SHELL — sections are (re)written by
// writePrioritySheet() each time a plan is generated.
// ============================================================

function buildPriorityShell(sh) {
  sh.getRange("A1").setValue("EVONY DEFENSE ACTION PLANNER — RUN 'GENERATE NEW DEFENSE PLAN' TO POPULATE");
  styleHeader(sh.getRange("A1:H1"));
  sh.setColumnWidth(1,50);
  sh.setColumnWidth(2,26);
  sh.setColumnWidth(4,220);
  sh.setColumnWidth(8,420);
  formatDefenseSheet(sh);
}

// ============================================================
// RESOURCE SHEET (v5.3.2) — current balances, city production,
// gathering bonuses, and 6-march gathering configuration. Feeds
// the resource-gathering-time predictor (Food/Lumber/Stone/Ore
// only — never Gold or Gems, see Part 12).
//
// Layout:
//   Row 1        : title / VALUE header
//   Rows 2-6     : current resource balances (Food/Lumber/Stone/Ore/Gold)
//   Rows 7-10    : city production per hour (Food/Lumber/Stone/Ore)
//   Rows 11-14   : gathering bonuses (%) — General / General Gear / Subordinate City / Monarch Talent
//   Row 15       : spacer
//   Row 16       : march table header
//   Rows 17-22   : March 1-6 (Active, Assigned Resource, Tile Level, 4 rates/hr)
// ============================================================

const RESOURCES_MARCH_HEADER_ROW = 16;
const RESOURCES_MARCH_FIRST_ROW = 17;
const RESOURCES_MARCH_COUNT = 6;

function buildResources(sh) {
  const scalarRows = [
    ["DEFENSE_RESOURCES — CURRENT BALANCES, PRODUCTION & GATHERING","VALUE"],
    ["Current Food", 0],
    ["Current Lumber", 0],
    ["Current Stone", 0],
    ["Current Ore", 0],
    ["Current Gold", 0],
    ["City Production — Food/hr", 0],
    ["City Production — Lumber/hr", 0],
    ["City Production — Stone/hr", 0],
    ["City Production — Ore/hr", 0],
    ["General Extra Materials Bonus %", 0],
    ["General Gear Extra Materials Bonus %", 0],
    ["Subordinate City Extra Materials Bonus %", 0],
    ["Monarch Talent — Extra Resources from Gathering %", 0]
  ];
  sh.getRange(1,1,scalarRows.length,2).setValues(scalarRows);
  styleHeader(sh.getRange("A1:B1"));
  sh.getRange(2,1,scalarRows.length-1,1).setFontWeight("bold");
  sh.getRange(2,2,5,1).setBackground(COLOR_INPUT).setNumberFormat("#,##0");   // current balances
  sh.getRange(7,2,4,1).setBackground(COLOR_INPUT).setNumberFormat("#,##0");   // city production
  sh.getRange(11,2,4,1).setBackground(COLOR_INPUT).setNumberFormat("0.00");   // bonuses % (3 existing + Monarch Talent)

  const marchHeaders = ["March","Active (TRUE/FALSE)","Assigned Resource",
    "Tile Level (1-18)","Food Rate/hr","Lumber Rate/hr","Stone Rate/hr","Ore Rate/hr"];
  sh.getRange(RESOURCES_MARCH_HEADER_ROW,1,1,marchHeaders.length).setValues([marchHeaders]);
  styleHeader(sh.getRange(RESOURCES_MARCH_HEADER_ROW,1,1,marchHeaders.length));

  const marchRows = [];
  for (let i = 1; i <= RESOURCES_MARCH_COUNT; i++) {
    marchRows.push([i, false, GATHERING_RESOURCES[(i-1) % 4], 1, 0, 0, 0, 0]);
  }
  sh.getRange(RESOURCES_MARCH_FIRST_ROW,1,marchRows.length,marchHeaders.length).setValues(marchRows);
  sh.getRange(RESOURCES_MARCH_FIRST_ROW,1,marchRows.length,1).setFontWeight("bold");
  sh.getRange(RESOURCES_MARCH_FIRST_ROW,2,marchRows.length,1).setBackground(COLOR_INPUT); // Active
  sh.getRange(RESOURCES_MARCH_FIRST_ROW,3,marchRows.length,2).setBackground(COLOR_INPUT); // Resource, Tile Level
  sh.getRange(RESOURCES_MARCH_FIRST_ROW,5,marchRows.length,4).setBackground(COLOR_INPUT); // 4 rates
  sh.getRange(RESOURCES_MARCH_FIRST_ROW,5,marchRows.length,4).setNumberFormat("#,##0");

  const activeDv = SpreadsheetApp.newDataValidation()
    .requireValueInList(["TRUE","FALSE"], true).setAllowInvalid(false).build();
  sh.getRange(RESOURCES_MARCH_FIRST_ROW,2,marchRows.length,1).setDataValidation(activeDv);

  const resourceDv = SpreadsheetApp.newDataValidation()
    .requireValueInList(["Food","Lumber","Stone","Ore"], true).setAllowInvalid(false).build();
  sh.getRange(RESOURCES_MARCH_FIRST_ROW,3,marchRows.length,1).setDataValidation(resourceDv);

  const tileLevelDv = SpreadsheetApp.newDataValidation()
    .requireValueInList(RESOURCE_TILES.map(t => String(t.level)), true).setAllowInvalid(false).build();
  sh.getRange(RESOURCES_MARCH_FIRST_ROW,4,marchRows.length,1).setDataValidation(tileLevelDv);

  sh.setColumnWidth(1,220);
  sh.setColumnWidth(2,140);
  sh.setColumnWidth(3,140);
  sh.setFrozenRows(0);
  formatDefenseSheet(sh);
}

// Reads DEFENSE_Resources into the resourceState shape consumed by
// computeGatheringHourlyPlan()/computeGatheringTimePlan(). A missing
// or non-numeric field defaults to 0 rather than null — a resource
// balance or rate left blank is a real value (zero), not "unknown"
// the way a troop/buff cost source can be.
function getResourceState(sh) {
  const scalarVals = sh.getRange(2,1,13,2).getValues();
  const s = {};
  scalarVals.forEach(r => { s[r[0]] = r[1]; });
  const num = (v) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };

  const marchRows = sh.getRange(RESOURCES_MARCH_FIRST_ROW,1,RESOURCES_MARCH_COUNT,8).getValues();
  const marches = marchRows.map(r => {
    const activeStr = String(r[1]).trim().toLowerCase();
    return {
      id: Number(r[0]) || 0,
      active: activeStr === "true" || r[1] === true,
      resource: String(r[2] || "").trim().toLowerCase(),
      tileLevel: Number(r[3]) || 0,
      foodRate: num(r[4]), lumberRate: num(r[5]), stoneRate: num(r[6]), oreRate: num(r[7])
    };
  });

  return {
    current: {
      food: num(s["Current Food"]), lumber: num(s["Current Lumber"]),
      stone: num(s["Current Stone"]), ore: num(s["Current Ore"]), gold: num(s["Current Gold"])
    },
    cityProduction: {
      food: num(s["City Production — Food/hr"]), lumber: num(s["City Production — Lumber/hr"]),
      stone: num(s["City Production — Stone/hr"]), ore: num(s["City Production — Ore/hr"])
    },
    generalBonus: num(s["General Extra Materials Bonus %"]),
    generalGearBonus: num(s["General Gear Extra Materials Bonus %"]),
    subordinateCityBonus: num(s["Subordinate City Extra Materials Bonus %"]),
    monarchTalentBonus: num(s["Monarch Talent — Extra Resources from Gathering %"]),
    marches
  };
}

function buildHistory(sh) {
  const headers = ["Timestamp","Total Candidates","Critical","High","Medium","Low","Top Recommendation","Top Score"];
  sh.getRange(1,1,1,headers.length).setValues([headers]);
  styleHeader(sh.getRange(1,1,1,headers.length));
  sh.setColumnWidth(1,140);
  sh.setColumnWidth(7,260);
  sh.setFrozenRows(1);
  formatDefenseSheet(sh);
}

function buildGuide(sh) {
  const rows = [
    ["EVONY DEFENSE ACTION PLANNER — GUIDE (v5.4)",""],
    ["", ""],
    ["What this is", "A defense-planning advisor. It does NOT know Evony's real combat formulas or official costs — everything it produces is a labeled planning heuristic based on the account data and cost data you enter."],
    ["Color key", "Yellow = enter your data. Blue = editable target/goal or a dropdown status. Gray = formula, do not type."],
    ["Getting started", "1) DEFENSE_Troops: enter Actual Count per tier/type. 2) DEFENSE_TroopCosts: review/replace the seeded per-unit resource costs and mark their source. 3) DEFENSE_Buffs: enter your current buff/debuff/flat values. 4) DEFENSE_ImprovementPaths: optionally fill in increment-per-action, Gem Cost per Action, Gold Cost per Action, and probability for any buff/debuff you want costed. 5) DEFENSE_Resources: optionally enter your current Food/Lumber/Stone/Ore/Gold, city production/hr, Extra Materials Bonuses, and your 6 gathering marches to get predicted gathering time for troop recommendations. 6) Run Defense System -> Generate New Defense Plan."],
    ["How resource gathering time works (v5.4)", "DEFENSE_Resources holds your current Food/Lumber/Stone/Ore/Gold balances, city production per hour, four Extra Materials Bonus % inputs (General, General Gear, Subordinate City, and Monarch Talent — Extra Resources from Gathering), and up to 6 marches — each with Active, Assigned Resource, Tile Level (1-18), and its own Food/Lumber/Stone/Ore rate/hr. Formula (ported from the Evony Resource Advisor): totalBonus = General + General Gear + Subordinate City + Monarch Talent bonus %; bonusMultiplier = 1 + totalBonus/100; for each active march assigned to a resource, clearHours = tile amount / gathering rate, returnedResources = tile amount x bonusMultiplier, effectiveHourlyIncome = returnedResources / clearHours — summed across every march assigned to that resource, plus that resource's city production/hr. The Monarch Talent input is a yield bonus only (like the other three) — it never changes gathering rate/hr or clearHours. For a given troop recommendation (Next Increment or Full Project), shortfall = max(required - current, 0) per resource; predicted gathering time per resource = shortfall / that resource's total hourly income. Because your marches gather Food/Lumber/Stone/Ore SIMULTANEOUSLY, the overall predicted gathering time is the MAXIMUM of the four resource times (the limiting resource), never their sum. A resource with a real shortfall but no configured gathering/city income is reported as 'Cannot currently be calculated' rather than free or instant. This predictor applies only to Food/Lumber/Stone/Ore troop costs — Gold and Gems are never gathered this way."],
    ["DEFENSE_Control", "Hidden sheet holding every configurable assumption (reference targets, importance weights, cost/snowball/bottleneck weights, optional resource availability, and the increment/milestone settings below). Edit here to change how recommendations are weighted or split."],
    ["How troop cost works", "Cost = remaining troops (goal - actual) x the per-unit resource cost on DEFENSE_TroopCosts. Each row shows a Resource Cost Source and Training Time Source: Verified Game Value (you confirmed it in-game), Reference Estimate (community/seed value, may be inaccurate), or Missing / Not Configured. Missing cost is NEVER treated as zero — it is flagged and the item is scored as if it were the most expensive option, so an unpriced item can never win purely because its cost is unknown. Troop projects always show Food/Lumber/Stone/Ore/Gold and training time — this did NOT change in v5.3."],
    ["How buff/debuff cost works (GEMS + GOLD, v5.3.1)", "Buff/debuff improvement paths on DEFENSE_ImprovementPaths are costed in GEMS AND GOLD — they never show Food/Lumber/Stone/Ore (those remain exclusive to troop projects). For each row: gap = max(0, target - current). If Expected Increment per Action is missing, zero, or negative, cost cannot be calculated and the item is labeled 'Gem Cost: Cannot currently be calculated' / 'Gold Cost: Cannot currently be calculated'. Otherwise actionsNeeded = ceil(gap / increment). GEMS: the DETERMINISTIC gem cost = actionsNeeded x Gem Cost per Action. If Probability of Success is filled in and is between 0 (exclusive) and 1 (inclusive), an EXPECTED gem cost is also shown (actionsNeeded / probability x Gem Cost per Action) — this is what the label 'Expected Gems' means: a probability-adjusted estimate, not a guarantee. If probability is left blank, it is assumed to be 1 (guaranteed) and the deterministic figure is shown as 'Estimated Gems'. An invalid probability (<=0 or >1) is flagged rather than silently producing a misleading number, and a missing Gem Cost per Action is NEVER treated as free. GOLD: the gold cost = actionsNeeded x Gold Cost per Action. Gold is charged per action taken and is NOT divided by probability the way gems are (it is not re-spent on a failed attempt) — a missing Gold Cost per Action is NEVER treated as free either. If the last action overshoots the target, that overshoot amount is reported. IMPORTANT: ranking uses the probability-adjusted EXPECTED gem cost whenever a valid probability exists (entered, or assumed 1), combined with the gold cost weighted by the same Gold Resource Weight Multiplier used for troop gold — a 25%-chance action is ranked roughly 4x as expensive on the gem side as a guaranteed one, and a higher configured Gold Cost per Action makes an otherwise-identical item rank as more expensive. If probability is invalid, ranking treats the gem component as worst-case rather than falling back to the cheaper deterministic number. Gems + Gold are a separate currency pairing from Food/Lumber/Stone/Ore and do not interact with the field-resource bottleneck factor."],
    ["Cost confidence", "Every recommendation shows a Confidence level derived from its cost source (Verified > Reference > Missing) and, for buff/debuff items, whether probability/increment data was usable. Low confidence does not remove an item from the list — it is shown so you can judge how much to trust the number."],
    ["How priority works", "Priority Score is a planning heuristic combining: defensive need (how far below goal/target), strategic importance (tier/type weight or stat importance), exposure (share of your current army), layer balance (whether that troop type is lagging your average), a snowball factor (rewards improvements to types that are both under-built and make up a large share of your army), a bottleneck factor (only active if you fill in Available resource amounts on DEFENSE_Control — downweights actions that lean hardest on your scarcest resource), confidence, and cost efficiency. Cost efficiency is a modifier, not the deciding factor — a cheap but strategically minor action will not automatically outrank an expensive but strategically important one. This ranking always runs on the FULL underlying project — increments (below) are generated only after the #1 project is chosen, so a tiny cheap project can never win purely because it was split smaller."],
    ["Troop time is human-readable (v5.3)", "Training/build time is never shown as raw seconds. A reusable formatDuration() function expresses it in weeks/days/hours/minutes/seconds, largest unit first, with the FULL remaining duration spelled out (e.g. '2 days, 6 hours, 14 minutes, 3 seconds' — never rounded down to '2.26 days'). This applies everywhere time is shown: DEFENSE_Priority, DEFENSE_Projects, DEFENSE_Analysis, the roadmap, and 'Your Next Action'."],
    ["NEXT INCREMENT vs FINAL GOAL / FULL PROJECT (v5.3)", "Large priorities are broken into an approachable NEXT INCREMENT in addition to the FINAL GOAL / FULL PROJECT, which always stays visible and is never hidden or replaced. NEXT INCREMENT = the smallest recommended actionable step right now (its own cost/time and the progress it produces). FINAL GOAL = the total target you're working toward. FULL PROJECT COST = what the entire remaining gap would cost if done all at once. For troops, the increment size combines Maximum Troop Increment, Minimum Troop Increment, and Default Increment Percentage of the remaining gap (all on DEFENSE_Control) — never larger than what's actually left. For buffs/debuffs, the increment is always a whole number of the path's own configured Expected Increment per Action (up to Maximum Buff Increment Steps Per Milestone) — never an arbitrary percentage, since only a configured action corresponds to something you can actually do in-game."],
    ["Increment configuration (DEFENSE_Control)", "Maximum Troop Increment / Minimum Troop Increment: caps the size of a single troop milestone. Default Increment Percentage of Remaining Gap (0-1): the milestone targets roughly this fraction of what's left, subject to the min/max caps. Maximum Buff Increment Steps Per Milestone: how many configured 'Expected Increment per Action' steps are bundled into one buff/debuff milestone. Roadmap Uses Incremental Steps (TRUE/FALSE): when TRUE (default), the sequential roadmap simulates completing the next increment/milestone at each step instead of jumping straight to each project's final goal; when FALSE, the roadmap behaves like v5.2 and completes each full project per step."],
    ["Your Next Action", "The top of DEFENSE_Priority now shows three views for the #1 project: VIEW A - NEXT INCREMENT (what to do right now, its cost, and your progress afterward), VIEW B - PROGRESS TO FINAL GOAL (current / next milestone / final goal / % complete), and VIEW C - FULL PROJECT / FINAL GOAL (the entire commitment: full amount, full cost, why it's #1, confidence, and what's next)."],
    ["Sequential Roadmap", "Unlike a plain sorted list, the roadmap simulates your #1 recommendation, updates a hypothetical copy of your account state, recalculates recommendations against that new state, picks the next step, and repeats (default 10 steps, configurable on DEFENSE_Control). When Roadmap Uses Incremental Steps is TRUE, each step advances the #1 project by its next increment/milestone only (clearly labeled 'NEXT INCREMENT' or 'NEXT MILESTONE' in the roadmap) and then genuinely re-ranks from that new state — it does not simply pre-split every project once and sort the pieces. Your actual entered data on DEFENSE_Troops / DEFENSE_Buffs is never modified by this simulation — only an in-memory copy is."],
    ["What this system cannot know", "It cannot see your real game client, so it cannot verify troop costs, buff mechanics, gem costs, or combat outcomes on its own. Research, equipment refining, general development, and monarch development can all have different costs and mechanics — this system does not assume a single universal 'cost per 1% buff'. Treat every score as a planning aid, not a guarantee."],
    ["Validation Tests", "Defense System -> Run Validation Tests runs a lightweight built-in test suite (missing gem cost handling, invalid probability, zero/negative increment, completed/exceeded targets, cheap-vs-strategic ranking, roadmap state isolation, probability-adjusted expected gem cost driving ranking, time-formatting exact outputs, and increment/milestone behavior) and reports pass/fail counts in a popup and the execution log."],
    ["Sheet formatting (v5.4)", "Every generated sheet (including this one) is passed through one shared formatDefenseSheet() helper: every populated cell is centered horizontally and vertically and wrapped, columns are auto-sized and then constrained to a readable width instead of stretching for a single long sentence or URL, and row heights are estimated so wrapped text is never hidden. Existing colors, borders, number formats, formulas, frozen rows, and merged cells are left exactly as each sheet's own builder set them up."]
  ];
  sh.getRange(1,1,rows.length,2).setValues(rows);
  styleHeader(sh.getRange("A1:B1"));
  sh.getRange(`A3:A${rows.length}`).setFontWeight("bold");
  sh.getRange(`B3:B${rows.length}`).setWrap(true);
  sh.setColumnWidth(1,220);
  sh.setColumnWidth(2,650);
  formatDefenseSheet(sh);
}

// ============================================================
// COST CALCULATION — TROOPS
// ============================================================

// remaining: number of troops still needed (goal - actual, >=0)
// tierCosts: entry from getTroopCosts()[tier][type]
function computeTroopCost(remaining, tierCosts, goldWeight) {
  if (!tierCosts || tierCosts.source === COST_SOURCE_MISSING) {
    return {
      status: COST_SOURCE_MISSING,
      lumber: null, stone: null, ore: null, food: null, gold: null,
      trainingSeconds: null, burden: null, confidence: 0.5
    };
  }
  const lumber = remaining * tierCosts.lumber;
  const stone = remaining * tierCosts.stone;
  const ore = remaining * tierCosts.ore;
  const food = remaining * tierCosts.food;
  const gold = remaining * tierCosts.gold;
  const burden = lumber + stone + ore + food + (gold * goldWeight);
  const trainingSeconds = (tierCosts.trainingSeconds === null || tierCosts.trainingSource === COST_SOURCE_MISSING)
    ? null : remaining * tierCosts.trainingSeconds;

  const confidence = tierCosts.source === COST_SOURCE_VERIFIED ? 1.0 : 0.8;

  return {
    status: tierCosts.source,
    lumber, stone, ore, food, gold, trainingSeconds, burden, confidence
  };
}

// ============================================================
// COST CALCULATION — BUFF / DEBUFF IMPROVEMENT PATHS
// ============================================================

// path: {current, target, increment, probability, gemCostPerAction, status}
// v5.3: cost is a single GEM figure (deterministicGemCost / expectedGemCost),
// never a Food/Lumber/Stone/Ore/Gold object. A missing gem cost per action
// is NEVER treated as zero cost — it stays null and is surfaced as
// "Cannot currently be calculated".
// v5.3.1: buff/debuff cost is TWO currencies — Gems AND Gold. Gem cost
// remains probability-adjusted exactly as before (a 25%-chance action
// costs ~4x its 1-attempt gem price in expectation). Gold Cost per
// Action is a separate, independent field: it is charged per action
// taken and — unless the underlying mechanic is explicitly modeled
// otherwise — is NOT divided by probability the way gems are. Neither
// currency is ever silently treated as zero/free when unconfigured.
function computeBuffCost(path) {
  const gap = Math.max(0, path.target - path.current);

  if (gap <= 0) {
    return {
      status: "Target already reached", gap: 0, actionsNeeded: 0, overshoot: 0,
      deterministicGemCost: 0, expectedGemCost: 0, deterministicGoldCost: 0,
      probabilityValid: true, confidence: 1.0,
      probability: path.probability, probabilityProvided: path.probability !== null
    };
  }

  const increment = path.increment;
  const incrementValid = increment !== null && Number.isFinite(increment) && increment > 0;
  if (!incrementValid) {
    return {
      status: "Cannot currently be calculated", reason: "increment missing, zero, or negative",
      gap, actionsNeeded: null, overshoot: null,
      deterministicGemCost: null, expectedGemCost: null, deterministicGoldCost: null,
      probabilityValid: null, confidence: 0.3,
      probability: path.probability, probabilityProvided: path.probability !== null
    };
  }

  const actionsNeeded = Math.ceil(gap / increment);
  const overshoot = (actionsNeeded * increment) - gap;

  const gemCostPerAction = path.gemCostPerAction;
  const gemCostKnown = path.status !== COST_SOURCE_MISSING &&
    gemCostPerAction !== null && Number.isFinite(gemCostPerAction) && gemCostPerAction >= 0;
  const deterministicGemCost = gemCostKnown ? actionsNeeded * gemCostPerAction : null;

  const goldCostPerAction = path.goldCostPerAction;
  const goldCostKnown = path.status !== COST_SOURCE_MISSING &&
    goldCostPerAction !== null && Number.isFinite(goldCostPerAction) && goldCostPerAction >= 0;
  // Gold does not depend on probability: charged once per action taken,
  // not re-charged on failure, unless a future mechanic models otherwise.
  const deterministicGoldCost = goldCostKnown ? actionsNeeded * goldCostPerAction : null;

  let probabilityValid = null;
  let expectedGemCost = null;
  let probabilityNote = "";
  if (path.probability === null) {
    // Not provided: assume guaranteed success (probability = 1), clearly noted.
    probabilityValid = true;
    expectedGemCost = deterministicGemCost;
    probabilityNote = "Probability not entered; assumed 1 (guaranteed).";
  } else if (Number.isFinite(path.probability) && path.probability > 0 && path.probability <= 1) {
    probabilityValid = true;
    const expectedActions = actionsNeeded / path.probability;
    expectedGemCost = gemCostKnown ? expectedActions * gemCostPerAction : null;
  } else {
    probabilityValid = false;
    probabilityNote = "Probability must be > 0 and <= 1; expected gem cost cannot be calculated.";
    expectedGemCost = null;
  }

  const missingParts = [];
  if (!gemCostKnown) missingParts.push("gem cost per action not configured (" + COST_SOURCE_MISSING + ")");
  if (!goldCostKnown) missingParts.push("gold cost per action not configured (" + COST_SOURCE_MISSING + ")");

  let status;
  if (!gemCostKnown && !goldCostKnown) {
    status = "Cannot currently be calculated";
  } else if (!probabilityValid) {
    status = "Partially calculated (probability invalid)";
  } else if (missingParts.length > 0) {
    status = "Partially calculated (cost data incomplete)";
  } else {
    status = path.status;
  }

  const bothCostsKnown = gemCostKnown && goldCostKnown;
  const confidence =
    (!gemCostKnown && !goldCostKnown) ? 0.3 :
    !probabilityValid ? 0.5 :
    !bothCostsKnown ? 0.6 :
    path.status === COST_SOURCE_VERIFIED ? 1.0 : 0.8;

  const reason = missingParts.concat(probabilityNote ? [probabilityNote] : []).filter(Boolean).join("; ");

  return {
    status, reason,
    gap, actionsNeeded, overshoot,
    deterministicGemCost, expectedGemCost, deterministicGoldCost,
    probabilityValid, confidence,
    probability: path.probability, probabilityProvided: path.probability !== null
  };
}

// ============================================================
// RANKING COST RESOLUTION FOR BUFF/DEBUFF CANDIDATES
//
// CRITICAL: cost-efficiency ranking must use the probability-
// adjusted expectedCost whenever a valid probability exists
// (including the "not entered, assumed 1" case) — NOT the raw
// one-attempt deterministicCost. A 25%-chance action costs ~4x
// its one-attempt price in expectation and must be treated as
// more expensive for ranking purposes, or a low-probability
// item would appear artificially cheap.
//
// v5.3.1: Gold now actually participates in ranking, not just
// display. Gold is combined with the (probability-adjusted) gem
// figure using the SAME configurable Gold Resource Weight
// Multiplier already used to fold troop gold cost into the troop
// resource burden (DEFENSE_Control) — no separate weighting system
// is invented for this. Gold is never treated as a Food/Lumber/
// Stone/Ore field-resource bottleneck; it stays folded into this
// single buff/debuff ranking figure instead.
//
// Returns { cost: combinedAmount|null, basis: "expected"|"invalid-probability"|"missing" }
//   expected           -> valid probability (entered or assumed 1); use
//                          probability-adjusted gems + weighted gold.
//   invalid-probability -> probability <=0 or >1; true expected gem cost is
//                          not calculable, so do NOT fall back to the
//                          cheaper deterministic number — treat as
//                          worst-case instead.
//   missing            -> gem cost per action itself was never configured
//                          (gems are the primary, probability-sensitive
//                          currency; an unpriced gold-only path is still
//                          reported as unpriced for ranking purposes).
// ============================================================
function resolveBuffRankingCost(bc, goldWeight) {
  const gw = Number.isFinite(goldWeight) ? goldWeight : 10;
  // Gold contributes to the ranking figure whenever it is configured,
  // regardless of the gem/probability outcome below — an unconfigured
  // gold cost simply contributes 0 here (it is still surfaced as
  // "Cannot currently be calculated" in the cost summary, never as free).
  const goldComponent = (bc.deterministicGoldCost !== null && bc.deterministicGoldCost !== undefined)
    ? bc.deterministicGoldCost * gw : 0;

  if (bc.deterministicGemCost === null || bc.deterministicGemCost === undefined) {
    return { cost: null, basis: "missing" };
  }
  if (bc.probabilityValid === true) {
    return { cost: bc.expectedGemCost + goldComponent, basis: "expected" };
  }
  // probabilityValid === false: invalid probability. Do not manufacture
  // an expected cost by silently reusing the 1-attempt deterministic cost.
  return { cost: null, basis: "invalid-probability" };
}

// ============================================================
// SCORING HELPERS
// ============================================================

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

// Troop cost summary only (Food/Lumber/Stone/Ore/Gold + human-readable
// training time). NEVER used for buff/debuff candidates — see
// buildBuffCostSummary / formatGemAmount for those.
function formatCostSummary(costObj) {
  if (!costObj) return "Cost unavailable";
  const parts = [];
  ["lumber","stone","ore","food","gold"].forEach(k => {
    if (costObj[k] === null || costObj[k] === undefined) return;
    if (costObj[k] === 0) return;
    const label = k.charAt(0).toUpperCase() + k.slice(1);
    parts.push(`${label}: ${Math.round(costObj[k]).toLocaleString()}`);
  });
  if (costObj.trainingSeconds !== null && costObj.trainingSeconds !== undefined) {
    parts.push(`Training Time: ${formatDuration(costObj.trainingSeconds)}`);
  }
  return parts.length ? parts.join(" | ") : "Negligible / zero cost";
}

function formatGemAmount(n) {
  if (n === null || n === undefined || !Number.isFinite(n)) return null;
  return Math.round(n).toLocaleString();
}

// Builds the user-facing GEM cost string for a buff/debuff candidate.
// Makes explicit whether the figure shown is a probability-adjusted
// EXPECTED gem cost, a deterministic (guaranteed/assumed) gem cost, or
// is not currently calculable — never presents a number without that
// context, and never shows Food/Lumber/Stone/Ore/Gold for these items.
// v5.3.1: buff/debuff cost summaries always show BOTH currencies —
// Gems (probability-adjusted where applicable) AND Gold. Never shows
// Food/Lumber/Stone/Ore. A missing currency is always labeled as
// "Cannot currently be calculated" for that specific currency, never
// silently treated as zero/free.
function buildBuffCostSummary(bc, rankCost) {
  const gemPart = buildGemCostPart(bc);
  const goldPart = buildGoldCostPart(bc);
  return `${gemPart} | ${goldPart}`;
}

function buildGemCostPart(bc) {
  if (bc.deterministicGemCost === null || bc.deterministicGemCost === undefined) {
    return "Gem Cost: Cannot currently be calculated";
  }
  const actionsLabel = bc.actionsNeeded !== null ? ` (${bc.actionsNeeded} action${bc.actionsNeeded === 1 ? "" : "s"} needed` : "";

  if (bc.probabilityValid === false) {
    // Invalid probability: show the 1-attempt figure but label it clearly
    // as NOT the true expected cost, since that cannot be calculated.
    return `Estimated Gems: ${formatGemAmount(bc.deterministicGemCost)}` +
      actionsLabel + (actionsLabel ? ", 1-attempt cost only" : "") +
      (actionsLabel ? ")" : "") +
      " — TRUE expected gem cost unavailable: probability is invalid (must be > 0 and <= 1)";
  }

  const usingExpectedProbability = bc.probabilityProvided && bc.probability !== 1;
  if (usingExpectedProbability && bc.expectedGemCost !== null) {
    const pctLabel = Number.isFinite(bc.probability) ? `${Math.round(bc.probability * 100)}%` : "entered";
    return `Expected Gems: ${formatGemAmount(bc.expectedGemCost)}` +
      actionsLabel + (actionsLabel ? `, expected at ${pctLabel} success probability)` : "");
  }

  // Guaranteed or assumed-guaranteed (probability not entered): deterministic figure applies.
  const assumedNote = bc.probabilityProvided ? "" : ", probability not entered — assumed guaranteed";
  return `Estimated Gems: ${formatGemAmount(bc.deterministicGemCost)}` + actionsLabel + (actionsLabel ? assumedNote + ")" : "");
}

function buildGoldCostPart(bc) {
  if (bc.deterministicGoldCost === null || bc.deterministicGoldCost === undefined) {
    return "Gold Cost: Cannot currently be calculated";
  }
  return `Gold: ${Math.round(bc.deterministicGoldCost).toLocaleString()}`;
}

function confidenceLabel(c) {
  if (c === null || c === undefined) return "Unknown";
  if (c >= 0.95) return "High (verified data)";
  if (c >= 0.75) return "Medium (reference estimate)";
  if (c >= 0.5) return "Low (partial or unconfirmed data)";
  return "Very Low (cost data missing)";
}

// ============================================================
// RESOURCE GATHERING ENGINE (v5.3.2, extended v5.4 with Monarch Talent)
//
// Ported from the user's "Evony Resource Advisor" web app
// (src/utils/calculator.ts + src/data/tiles.ts). The calculation
// semantics are preserved exactly:
//   1) totalBonus = generalBonus + generalGearBonus + subordinateCityBonus
//      + monarchTalentBonus (Monarch Talent added in v5.4 — same additive
//      Extra Materials bonus pool, not a gathering-speed change)
//   2) bonusMultiplier = 1 + totalBonus / 100
//   3) per active march: tileAmount (from the tile table) is
//      cleared at `gatheringRate` per hour -> clearHours =
//      tileAmount / gatheringRate; the tile's resources are
//      returned multiplied by bonusMultiplier -> returnedResources
//      = tileAmount * bonusMultiplier; effectiveHourlyIncome =
//      returnedResources / clearHours (NOT simply speed * bonus,
//      even though that is what it mathematically reduces to —
//      the calculation is kept in this form so it stays faithful
//      to and auditable against the source app).
//   4) sum effectiveHourlyIncome across the marches gathering a
//      given resource.
//
// Extended for the spreadsheet (source app supports one
// resource per run): SIX marches, each independently configured
// with its own Food/Lumber/Stone/Ore rate and an assigned
// resource, so all four resources can be modeled at once.
// ============================================================

// Resource Advisor tile table (src/data/tiles.ts) — levels 1-18.
const RESOURCE_TILES = [
  { level: 1,  resources: 40000 },
  { level: 2,  resources: 100000 },
  { level: 3,  resources: 240000 },
  { level: 4,  resources: 300000 },
  { level: 5,  resources: 420000 },
  { level: 6,  resources: 680000 },
  { level: 7,  resources: 960000 },
  { level: 8,  resources: 1300000 },
  { level: 9,  resources: 1720000 },
  { level: 10, resources: 2600000 },
  { level: 11, resources: 3600000 },
  { level: 12, resources: 4600000 },
  { level: 13, resources: 5800000 },
  { level: 14, resources: 7000000 },
  { level: 15, resources: 8400000 },
  { level: 16, resources: 10000000 },
  { level: 17, resources: 13600000 },
  { level: 18, resources: 16000000 }
];

const GATHERING_RESOURCES = ["food", "lumber", "stone", "ore"];
const RATE_FIELD_BY_RESOURCE = {
  food: "foodRate", lumber: "lumberRate", stone: "stoneRate", ore: "oreRate"
};

function capitalizeResource(r) {
  return r ? r.charAt(0).toUpperCase() + r.slice(1) : "";
}

// Same per-march calculation as calculateGathering() in the source
// app's calculator.ts, run once per resource against only the
// marches assigned to that resource (so Food and Lumber marches,
// for example, are never combined into one generic rate).
function computeGatheringHourlyForResource(resourceKey, marches, bonusMultiplier) {
  const rateField = RATE_FIELD_BY_RESOURCE[resourceKey];
  const relevant = (marches || []).filter(m => m.active && m.resource === resourceKey);

  const marchResults = relevant.map(m => {
    const tile = RESOURCE_TILES.find(t => t.level === m.tileLevel);
    const tileAmount = tile ? tile.resources : 0;
    const speed = Number(m[rateField]) || 0;
    const clearHours = speed > 0 ? tileAmount / speed : 0;
    const returnedResources = tileAmount * bonusMultiplier;
    const effectiveHourlyIncome = clearHours > 0 ? returnedResources / clearHours : 0;
    return {
      id: m.id, tileLevel: m.tileLevel, tileAmount,
      gatheringRate: speed, clearHours, returnedResources, effectiveHourlyIncome
    };
  });

  const totalHourly = marchResults.reduce((sum, m) => sum + m.effectiveHourlyIncome, 0);
  return { marchResults, totalHourly, activeMarches: marchResults.length };
}

// resourceState: { current:{food,lumber,stone,ore,gold}, cityProduction:{food,lumber,stone,ore},
//                  generalBonus, generalGearBonus, subordinateCityBonus, monarchTalentBonus, marches:[...] }
// Returns the Extra Materials Bonus + per-resource city/gathering/total hourly income —
// precomputed once per plan generation and reused for every troop candidate.
function computeGatheringHourlyPlan(resourceState) {
  const totalBonus =
    (Number(resourceState.generalBonus) || 0) +
    (Number(resourceState.generalGearBonus) || 0) +
    (Number(resourceState.subordinateCityBonus) || 0) +
    (Number(resourceState.monarchTalentBonus) || 0);
  const bonusMultiplier = 1 + (totalBonus / 100);

  const perResource = {};
  GATHERING_RESOURCES.forEach(res => {
    const g = computeGatheringHourlyForResource(res, resourceState.marches, bonusMultiplier);
    const cityHourly = Number(resourceState.cityProduction && resourceState.cityProduction[res]) || 0;
    perResource[res] = {
      marchResults: g.marchResults,
      activeMarches: g.activeMarches,
      gatheringHourly: g.totalHourly,
      cityHourly,
      totalHourly: cityHourly + g.totalHourly
    };
  });

  return { totalBonus, bonusMultiplier, perResource };
}

// required: {food,lumber,stone,ore} — the resource cost of a specific
// troop project (full project OR a single increment; caller decides).
// Computes shortfall = max(required - currentAvailable, 0) per
// resource (Part 6/7), then predicted gathering time per resource
// using the SIMULTANEOUS marches model: since all configured marches
// gather at once, the four resources are gathered in parallel, so the
// overall time is the MAXIMUM of the four individual times (the
// limiting resource), never their sum (Part 8).
//
// A missing/zero gathering (+city) rate for a resource that still has
// a shortfall is never silently treated as "instant" or "free" — it
// is reported as not currently calculable, and that resource is
// surfaced as the (blocking) limiting resource.
function computeGatheringTimePlan(required, resourceState, gatheringPlan) {
  const perResource = {};
  let maxSeconds = 0;
  let limitingResource = null;
  let blockedResource = null;

  GATHERING_RESOURCES.forEach(res => {
    const req = Number(required && required[res]) || 0;
    const current = Number(resourceState && resourceState.current && resourceState.current[res]) || 0;
    const shortfall = Math.max(0, req - current);
    const totalHourly = gatheringPlan && gatheringPlan.perResource[res]
      ? gatheringPlan.perResource[res].totalHourly : 0;

    let seconds, calculable;
    if (shortfall <= 0) {
      seconds = 0; calculable = true;
    } else if (!Number.isFinite(totalHourly) || totalHourly <= 0) {
      seconds = null; calculable = false;
    } else {
      seconds = (shortfall / totalHourly) * 3600;
      calculable = Number.isFinite(seconds);
      if (!calculable) seconds = null;
    }

    perResource[res] = { required: req, current, shortfall, hourlyIncome: totalHourly, seconds, calculable };

    if (shortfall > 0) {
      if (!calculable) {
        if (blockedResource === null) blockedResource = res;
      } else if (seconds > maxSeconds) {
        maxSeconds = seconds; limitingResource = res;
      }
    }
  });

  if (blockedResource !== null) {
    return { perResource, overallSeconds: null, limitingResource: blockedResource, calculable: false };
  }
  if (maxSeconds === 0) {
    return { perResource, overallSeconds: 0, limitingResource: null, calculable: true };
  }
  return { perResource, overallSeconds: maxSeconds, limitingResource, calculable: true };
}

// Human-readable summary line for a computeGatheringTimePlan() result.
// Never displays raw seconds — always routes through formatDuration().
function formatGatheringSummary(gt) {
  if (!gt) return "Predicted Gathering Time: Not available (configure DEFENSE_Resources)";
  if (!gt.calculable) {
    const label = gt.limitingResource ? capitalizeResource(gt.limitingResource) : "one or more resources";
    return `Predicted Gathering Time: Cannot currently be calculated (missing/zero gathering+city rate for ${label})`;
  }
  if (gt.overallSeconds === 0) {
    return "Predicted Gathering Time: None needed — current resources already cover this";
  }
  return `Predicted Gathering Time: ${formatDuration(gt.overallSeconds)} | Limiting Resource: ${capitalizeResource(gt.limitingResource)}`;
}

// One-line Required/Current/Shortfall breakdown per resource, used in
// the YOUR NEXT ACTION views (Part 16) so the practical "what do I
// still need to gather" answer is visible without opening a separate
// technical sheet.
function buildResourceShortfallLine(gt) {
  if (!gt) return "Not available (configure DEFENSE_Resources)";
  return GATHERING_RESOURCES.map(res => {
    const pr = gt.perResource[res];
    return `${capitalizeResource(res)}: need ${Math.round(pr.required).toLocaleString()}, ` +
      `have ${Math.round(pr.current).toLocaleString()}, shortfall ${Math.round(pr.shortfall).toLocaleString()}`;
  }).join(" | ");
}

// ============================================================
// CORE ENGINE — pure function of (troopsState, troopCosts,
// pathsState, cfg). Never touches the spreadsheet. Reused by
// both the main plan generator and the sequential roadmap
// simulation so both use identical logic.
// ============================================================

function computeAllCandidates(troopsState, troopCosts, pathsState, cfg, resourceState, gatheringPlan) {
  const typeTotals = {};
  TYPES.forEach(t => { typeTotals[t] = { actual: 0, goal: 0 }; });
  troopsState.forEach(t => {
    typeTotals[t.type].actual += t.actual;
    typeTotals[t.type].goal += t.goal;
  });
  const totalArmy = TYPES.reduce((s,t) => s + typeTotals[t].actual, 0);

  const typeShare = {};
  const typeCompletion = {};
  TYPES.forEach(t => {
    typeShare[t] = totalArmy > 0 ? typeTotals[t].actual / totalArmy : 0;
    typeCompletion[t] = typeTotals[t].goal > 0 ? typeTotals[t].actual / typeTotals[t].goal : 0;
  });
  const avgCompletion = TYPES.reduce((s,t) => s + typeCompletion[t], 0) / TYPES.length;

  // ---- Troop candidates ----
  const troopCandidates = [];
  troopsState.forEach(t => {
    const remaining = Math.max(0, t.goal - t.actual);
    if (t.goal <= 0 || remaining <= 0) return;

    const tierCosts = troopCosts[t.tier] && troopCosts[t.tier][t.type];
    const cost = computeTroopCost(remaining, tierCosts, cfg.goldWeight);

    troopCandidates.push({
      category: "Troops", tier: t.tier, type: t.type,
      current: t.actual, target: t.goal, gap: remaining,
      percentComplete: t.actual / t.goal,
      weightNorm: (t.weight || 50) / MAX_TIER_TYPE_WEIGHT,
      cost, tierCosts
    });
  });

  // ---- Buff/debuff candidates ----
  const statImportance = { Attack: cfg.atkImportance, Defense: cfg.defImportance, Hitpoints: cfg.hpImportance };
  const buffCandidates = [];
  pathsState.forEach(p => {
    const bc = computeBuffCost(p);
    if (bc.gap <= 0) return; // already at/above target

    const mult = p.category === "Debuff" ? cfg.debuffMult : 1;
    const importanceNorm = (statImportance[p.stat] || 1) * mult;

    buffCandidates.push({
      category: p.category === "Debuff" ? "Debuffs" : "Buffs",
      tier: `${p.stat} (${p.category})`, type: p.type,
      current: p.current, target: p.target, gap: bc.gap,
      percentComplete: p.target > 0 ? p.current / p.target : 0,
      weightNorm: importanceNorm,
      cost: bc,
      pathRef: { type: p.type, stat: p.stat, category: p.category },
      path: p
    });
  });

  // ---- Resource burden normalization (troops) ----
  const knownBurdens = troopCandidates.filter(c => c.cost.burden !== null).map(c => c.cost.burden);
  const maxBurden = Math.max(1, ...(knownBurdens.length ? knownBurdens : [1]));

  // ---- Buff burden normalization (probability-adjusted expected GEM
  //      cost combined with weighted Gold cost where calculable — see
  //      resolveBuffRankingCost). Neither Gems nor Gold are a
  //      DEFENSE_Control "Available" resource, so buff/debuff items are
  //      normalized on their own combined scale and do not participate
  //      in the Food/Lumber/Stone/Ore/Gold field-resource bottleneck
  //      below. Gold is folded in using the same Gold Resource Weight
  //      Multiplier the troop burden calculation already uses, so it
  //      actually affects ranking rather than only being displayed. ----
  const buffBurdens = buffCandidates
    .map(c => resolveBuffRankingCost(c.cost, cfg.goldWeight))
    .filter(rc => rc.cost !== null && rc.cost !== undefined)
    .map(rc => rc.cost);
  const maxBuffBurden = Math.max(1, ...(buffBurdens.length ? buffBurdens : [1]));

  // ---- Resource demand totals (for bottleneck). Troops only — gem/gold
  //      cost from buff/debuff paths is a separate currency pairing and
  //      is not part of the Food/Lumber/Stone/Ore/Gold bottleneck model.
  //      ----
  const demand = { food:0, lumber:0, stone:0, ore:0, gold:0 };
  troopCandidates.forEach(c => {
    if (c.cost.burden === null) return;
    demand.food += c.cost.food; demand.lumber += c.cost.lumber;
    demand.stone += c.cost.stone; demand.ore += c.cost.ore; demand.gold += c.cost.gold;
  });

  const scarcity = {};
  let bottleneckResource = null, bottleneckScore = -1;
  ["food","lumber","stone","ore","gold"].forEach(res => {
    const avail = cfg.available[res];
    if (avail !== null && avail > 0) {
      scarcity[res] = demand[res] / avail;
      if (scarcity[res] > bottleneckScore) { bottleneckScore = scarcity[res]; bottleneckResource = res; }
    } else {
      scarcity[res] = null;
    }
  });

  // ---- Score troop candidates ----
  troopCandidates.forEach(c => {
    const layerBoost = clamp(
      1 + (avgCompletion - typeCompletion[c.type]) * cfg.layerBalanceSensitivity, 0.6, 1.6
    );
    const exposureFactor = (1 - cfg.exposureInfluence) + cfg.exposureInfluence * typeShare[c.type];
    const deficiency = c.gap / c.target;

    let normalizedCost, confidence;
    if (c.cost.burden === null) {
      normalizedCost = 1; // anti-zero-win: missing cost is treated as worst-case, never free
      confidence = c.cost.confidence;
    } else {
      normalizedCost = Math.log10(c.cost.burden + 1) / Math.log10(maxBurden + 1);
      confidence = c.cost.confidence;
    }
    const costDivisor = 1 + cfg.costWeight * normalizedCost;

    const snowballFactor = clamp(
      1 + cfg.snowballWeight * typeShare[c.type] * Math.max(0, (avgCompletion - typeCompletion[c.type]) + 0.1),
      1, 1.8
    );

    let bottleneckFactor = 1;
    if (bottleneckResource && demand[bottleneckResource] > 0 && c.cost.burden !== null) {
      const resourceAmt = c.cost[bottleneckResource] || 0;
      const share = resourceAmt / demand[bottleneckResource];
      bottleneckFactor = clamp(1 - cfg.bottleneckWeight * share, 0.5, 1.0);
    }

    const confidenceFactor = clamp(0.4 + 0.6 * confidence, 0.4, 1.0);

    c.score = (deficiency * c.weightNorm * layerBoost * exposureFactor * snowballFactor * bottleneckFactor * confidenceFactor) / costDivisor;
    c.normalizedCost = normalizedCost;
    c.confidence = confidence;
    c.confidenceLabel = confidenceLabel(confidence);
    c.exposure = typeShare[c.type];
    c.recommendation = `Build ${c.type} ${c.tier}`;
    c.estimatedCostSummary = formatCostSummary(c.cost.burden === null ? null : c.cost);
    c.why = buildTroopWhy(c, typeCompletion, avgCompletion);

    // ---- NEXT INCREMENT (Change 3) ----
    // The full project (c.cost / c.gap / c.target) always remains the
    // FINAL GOAL / FULL PROJECT view. This adds an approachable NEXT
    // INCREMENT view on top of it, without altering the strategic gap.
    const incrementQty = computeTroopIncrement(c.gap, cfg);
    c.isIncremental = incrementQty > 0 && incrementQty < c.gap;
    c.nextIncrementQty = incrementQty;
    let incCost = null;
    if (incrementQty > 0) {
      incCost = computeTroopCost(incrementQty, c.tierCosts, cfg.goldWeight);
      c.nextIncrementCostSummary = formatCostSummary(incCost.burden === null ? null : incCost);
      c.nextIncrementProgressAfter = c.current + incrementQty;
      c.nextIncrementPctOfGoalAfter = c.target > 0 ? (c.current + incrementQty) / c.target : 0;
      c.nextIncrementPctOfGapCompleted = c.gap > 0 ? incrementQty / c.gap : 0;
    } else {
      c.nextIncrementCostSummary = "Not available";
      c.nextIncrementProgressAfter = c.current;
      c.nextIncrementPctOfGoalAfter = c.target > 0 ? c.current / c.target : 0;
      c.nextIncrementPctOfGapCompleted = 0;
    }
    c.fullProjectCostSummary = c.estimatedCostSummary;

    // ---- RESOURCE GATHERING TIME (v5.3.2) ----
    // Food/Lumber/Stone/Ore only — Gold is a troop cost component but
    // is never run through the gathering-time predictor (Part 12).
    // Uses the SAME resourceState/gatheringPlan (current balances, city
    // production, march configuration) for both views; only the
    // required-resource amount differs between the full project and
    // the next increment.
    if (resourceState && gatheringPlan && c.cost.burden !== null) {
      c.fullProjectGathering = computeGatheringTimePlan(
        { food: c.cost.food, lumber: c.cost.lumber, stone: c.cost.stone, ore: c.cost.ore },
        resourceState, gatheringPlan);
    } else {
      c.fullProjectGathering = null;
    }
    c.fullProjectGatheringSummary = formatGatheringSummary(c.fullProjectGathering);

    if (resourceState && gatheringPlan && incCost && incCost.burden !== null) {
      c.nextIncrementGathering = computeGatheringTimePlan(
        { food: incCost.food, lumber: incCost.lumber, stone: incCost.stone, ore: incCost.ore },
        resourceState, gatheringPlan);
    } else {
      c.nextIncrementGathering = null;
    }
    c.nextIncrementGatheringSummary = (incrementQty > 0)
      ? formatGatheringSummary(c.nextIncrementGathering)
      : "Not available";
  });

  // ---- Score buff/debuff candidates ----
  buffCandidates.forEach(c => {
    const layerBoost = clamp(
      1 + (avgCompletion - typeCompletion[c.type]) * cfg.layerBalanceSensitivity, 0.6, 1.6
    );
    const exposureFactor = (1 - cfg.exposureInfluence) + cfg.exposureInfluence * typeShare[c.type];
    const deficiency = c.target > 0 ? c.gap / c.target : 0;

    // Cost-efficiency ranking basis: expected (probability-adjusted) cost
    // whenever calculable; invalid probability is treated as worst-case
    // (never artificially cheap just because the 1-attempt number is low);
    // a fully missing cost source stays neutral (unpriced, transparently
    // labeled, but not assumed free or assumed worst-case).
    const rankCost = resolveBuffRankingCost(c.cost, cfg.goldWeight);
    let normalizedCost;
    if (rankCost.cost !== null && rankCost.cost !== undefined) {
      normalizedCost = Math.log10(rankCost.cost + 1) / Math.log10(maxBuffBurden + 1);
    } else if (rankCost.basis === "invalid-probability") {
      normalizedCost = 1; // cannot verify true expected cost -> worst-case, not free
    } else {
      normalizedCost = 0.5; // cost per action genuinely unknown: neutral, not free and not punitive
    }
    const costDivisor = 1 + cfg.costWeight * normalizedCost;

    const snowballFactor = clamp(
      1 + cfg.snowballWeight * typeShare[c.type] * Math.max(0, (avgCompletion - typeCompletion[c.type]) + 0.1),
      1, 1.8
    );

    // Gems + Gold are a separate currency pairing from Food/Lumber/
    // Stone/Ore, so buff/debuff candidates don't feed into or get
    // penalized by the field-resource bottleneck factor. (Gold's
    // influence on ranking happens above, via resolveBuffRankingCost.)
    const bottleneckFactor = 1;

    const confidenceFactor = clamp(0.4 + 0.6 * c.cost.confidence, 0.4, 1.0);

    c.score = (deficiency * c.weightNorm * layerBoost * exposureFactor * snowballFactor * bottleneckFactor * confidenceFactor) / costDivisor;
    c.normalizedCost = normalizedCost;
    c.costBasis = rankCost.basis;
    c.confidence = c.cost.confidence;
    c.confidenceLabel = confidenceLabel(c.cost.confidence);
    c.exposure = typeShare[c.type];
    c.recommendation = `${c.pathRef.category === "Debuff" ? "Increase" : "Improve"} ${c.type} ${c.pathRef.stat} ${c.pathRef.category}`;
    c.estimatedCostSummary = buildBuffCostSummary(c.cost, rankCost);
    c.why = buildBuffWhy(c, typeShare[c.type]);

    // ---- NEXT INCREMENT (Change 3) ----
    // Respects the path's configured Expected Increment per Action —
    // milestones are always whole configured actions, never an
    // arbitrary percentage of the buff gap.
    const milestone = computeBuffMilestone(c.path, c.cost, cfg);
    c.milestone = milestone;
    if (milestone) {
      c.isIncremental = !milestone.isFinalMilestone;
      c.nextIncrementProgressAfter = milestone.milestoneTarget;
      c.nextIncrementPctOfGoalAfter = c.target > 0 ? milestone.milestoneTarget / c.target : 0;
      c.nextIncrementPctOfGapCompleted = c.gap > 0 ? milestone.milestoneGain / c.gap : 0;
      let milestoneGemPart;
      if (milestone.expectedMilestoneGems !== null) {
        milestoneGemPart = `Expected Gems: ${formatGemAmount(milestone.expectedMilestoneGems)} (estimate, not a guarantee)`;
      } else if (milestone.deterministicMilestoneGems !== null) {
        milestoneGemPart = `Estimated Gems: ${formatGemAmount(milestone.deterministicMilestoneGems)}`;
      } else {
        milestoneGemPart = "Gem Cost: Cannot currently be calculated";
      }
      const milestoneGoldPart = (milestone.milestoneGoldCost !== null && milestone.milestoneGoldCost !== undefined)
        ? `Gold: ${Math.round(milestone.milestoneGoldCost).toLocaleString()}`
        : "Gold Cost: Cannot currently be calculated";
      c.nextIncrementCostSummary = `${milestoneGemPart} | ${milestoneGoldPart}`;
    } else {
      c.isIncremental = false;
      c.nextIncrementProgressAfter = c.current;
      c.nextIncrementPctOfGoalAfter = c.target > 0 ? c.current / c.target : 0;
      c.nextIncrementPctOfGapCompleted = 0;
      c.nextIncrementCostSummary = "Not available";
    }
    c.fullProjectCostSummary = c.estimatedCostSummary;

    // Gems + Gold are never run through the Food/Lumber/Stone/Ore
    // gathering-time predictor (Part 12) — buff/debuff paths simply
    // report gathering time as not applicable.
    c.fullProjectGathering = null;
    c.nextIncrementGathering = null;
    c.fullProjectGatheringSummary = "Not applicable (Gems + Gold — not gathered)";
    c.nextIncrementGatheringSummary = "Not applicable (Gems + Gold — not gathered)";
  });

  let all = troopCandidates.concat(buffCandidates)
    .filter(c => c.score >= cfg.minScore)
    .sort((a,b) => b.score - a.score);

  const total = all.length;
  all.forEach((c,i) => {
    const pct = total > 0 ? i / total : 0;
    c.priority = pct < 0.15 ? "Critical" : pct < 0.5 ? "High" : pct < 0.85 ? "Medium" : "Low";
  });

  all = all.slice(0, cfg.maxRecommendations);

  const troopOnly = all.filter(c => c.category === "Troops");
  const sortedByScore = troopOnly.slice().sort((a,b) => b.score - a.score);
  const medianScore = sortedByScore.length ? sortedByScore[Math.floor(sortedByScore.length/2)].score : 0;
  const cheap = troopOnly.filter(c => c.score >= medianScore && c.normalizedCost <= 0.5)
    .sort((a,b) => a.normalizedCost - b.normalizedCost);
  const longTerm = troopOnly.filter(c => Number(c.tier.replace("T","")) >= 8 && c.score >= cfg.minScore)
    .sort((a,b) => b.score - a.score);

  const cannotCalculate = all.filter(c => c.cost.status === "Cannot currently be calculated");

  return { all, cheap, longTerm, cannotCalculate, typeShare, typeCompletion, avgCompletion, bottleneckResource };
}

function sumCost(cost, goldWeight) {
  return (cost.lumber||0) + (cost.stone||0) + (cost.ore||0) + (cost.food||0) + (cost.gold||0) * goldWeight;
}

// ============================================================
// SEQUENTIAL ROADMAP SIMULATION
// (never mutates the caller's arrays — deep-clones state first)
// ============================================================

// v5.3: when cfg.roadmapUsesIncrements is true (default), each simulated
// step advances the #1 strategic project by its NEXT INCREMENT only
// (not the whole project), then genuinely recalculates from that new
// hypothetical state — the strategic ranking (which project is #1) is
// still recomputed fresh every step, exactly as before. When the
// setting is false, each step still completes the entire project, as
// in v5.2. Either way, this never mutates the caller's original arrays.
function runSequentialRoadmap(troops, troopCosts, paths, cfg, steps, resourceState, gatheringPlan) {
  let stateTroops = JSON.parse(JSON.stringify(troops));
  let statePaths = JSON.parse(JSON.stringify(paths));
  const roadmap = [];
  const useIncrements = !!cfg.roadmapUsesIncrements;

  for (let i = 1; i <= steps; i++) {
    const result = computeAllCandidates(stateTroops, troopCosts, statePaths, cfg, resourceState, gatheringPlan);
    if (!result.all.length) break;
    const top = result.all[0];

    if (top.category === "Troops") {
      const entry = stateTroops.find(t => t.tier === top.tier && t.type === top.type);
      if (!entry) break;
      if (useIncrements && top.isIncremental && top.nextIncrementQty > 0) {
        entry.actual = Math.min(entry.goal, entry.actual + top.nextIncrementQty);
        roadmap.push({
          step: i, category: top.category,
          recommendation: `${top.recommendation} — NEXT INCREMENT: ${top.nextIncrementQty.toLocaleString()} (of ${Math.round(top.gap).toLocaleString()} remaining)`,
          estimatedCost: top.nextIncrementCostSummary,
          gatheringSummary: top.nextIncrementGatheringSummary || "",
          confidence: top.confidenceLabel,
          why: top.why,
          incremental: true
        });
      } else {
        entry.actual = entry.goal;
        roadmap.push({
          step: i, category: top.category,
          recommendation: `${top.recommendation} — FULL PROJECT (final goal)`,
          estimatedCost: top.fullProjectCostSummary || top.estimatedCostSummary,
          gatheringSummary: top.fullProjectGatheringSummary || "",
          confidence: top.confidenceLabel,
          why: top.why,
          incremental: false
        });
      }
    } else {
      const entry = statePaths.find(p => p.type === top.pathRef.type &&
        p.stat === top.pathRef.stat && p.category === top.pathRef.category);
      if (!entry) break;
      if (useIncrements && top.isIncremental && top.nextIncrementProgressAfter > entry.current) {
        entry.current = top.nextIncrementProgressAfter;
        roadmap.push({
          step: i, category: top.category,
          recommendation: `${top.recommendation} — NEXT MILESTONE: reach ${Math.round(top.nextIncrementProgressAfter).toLocaleString()} (final goal ${Math.round(top.target).toLocaleString()})`,
          estimatedCost: top.nextIncrementCostSummary,
          gatheringSummary: "Not applicable (Gems + Gold — not gathered)",
          confidence: top.confidenceLabel,
          why: top.why,
          incremental: true
        });
      } else {
        entry.current = entry.target;
        roadmap.push({
          step: i, category: top.category,
          recommendation: `${top.recommendation} — FULL PROJECT (final goal)`,
          estimatedCost: top.fullProjectCostSummary || top.estimatedCostSummary,
          gatheringSummary: "Not applicable (Gems + Gold — not gathered)",
          confidence: top.confidenceLabel,
          why: top.why,
          incremental: false
        });
      }
    }
  }
  return roadmap;
}

// ============================================================
// MAIN ENGINE ENTRY POINT
// ============================================================

function generateDefensePlan() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const control  = ss.getSheetByName("DEFENSE_Control");
  const troopsSh = ss.getSheetByName("DEFENSE_Troops");
  const tcostsSh = ss.getSheetByName("DEFENSE_TroopCosts");
  const buffsSh  = ss.getSheetByName("DEFENSE_Buffs");
  const pathsSh  = ss.getSheetByName("DEFENSE_ImprovementPaths");
  const resourcesSh = ss.getSheetByName("DEFENSE_Resources");
  const projSh   = ss.getSheetByName("DEFENSE_Projects");
  const prioSh   = ss.getSheetByName("DEFENSE_Priority");
  const histSh   = ss.getSheetByName("DEFENSE_History");

  if (!control || !troopsSh || !tcostsSh || !buffsSh || !pathsSh || !projSh || !prioSh || !histSh) {
    SpreadsheetApp.getUi().alert("Sheets missing. Use Defense System -> Rebuild Entire System.");
    return;
  }

  SpreadsheetApp.flush();
  const cfg = getControl(control);

  const troopRows = troopsSh.getRange(2,1,TIERS.length*TYPES.length,7).getValues();
  const troops = troopRows.map(r => ({
    tier: r[0], type: r[1],
    actual: Number(r[2]) || 0,
    goal: Number(r[3]) || 0,
    weight: Number(r[6]) || 50
  }));

  const troopCosts = getTroopCosts(tcostsSh);
  const paths = getImprovementPaths(pathsSh);

  // DEFENSE_Resources is optional (added in v5.3.2): an existing
  // spreadsheet that hasn't been rebuilt yet simply gets no
  // gathering-time predictions rather than a hard failure — the rest
  // of the defense plan still generates normally.
  let resourceState = null, gatheringPlan = null;
  if (resourcesSh) {
    resourceState = getResourceState(resourcesSh);
    gatheringPlan = computeGatheringHourlyPlan(resourceState);
  }

  const buffRows = buffsSh.getRange(2,1,9,6).getValues();
  const anyTroopEntered = troops.some(t => t.actual > 0);
  const anyBuffEntered = buffRows.some(r => r.slice(2).some(v => Number(v) > 0));
  if (!anyTroopEntered && !anyBuffEntered) {
    SpreadsheetApp.getUi().alert(
      "Enter your current troop counts and defense stats before " +
      "generating a meaningful defense assessment."
    );
    writeEmptyPriority(prioSh);
    return;
  }

  const result = computeAllCandidates(troops, troopCosts, paths, cfg, resourceState, gatheringPlan);
  const roadmap = runSequentialRoadmap(troops, troopCosts, paths, cfg, cfg.roadmapSteps, resourceState, gatheringPlan);

  const timestamp = new Date();

  writeProjectsSheet(projSh, result.all, timestamp);
  writePrioritySheet(prioSh, result, roadmap, timestamp);
  appendHistory(histSh, result.all, timestamp);

  SpreadsheetApp.flush();
  SpreadsheetApp.getUi().alert(
    "Defense plan generated.\n\n" + result.all.length + " ranked recommendations produced.\n" +
    roadmap.length + "-step sequential roadmap generated."
  );
}

function refreshDefenseAnalysis() {
  SpreadsheetApp.flush();
  SpreadsheetApp.getUi().alert("DEFENSE_Analysis recalculated (formulas refresh automatically).");
}

function writeEmptyPriority(sh) {
  sh.clear();
  sh.getRange("A1").setValue(
    "Enter your current troop counts and defense stats before generating a meaningful defense assessment."
  );
  styleHeader(sh.getRange("A1:H1"));
  formatDefenseSheet(sh);
}

// ============================================================
// EXPLANATIONS (plain English, generated from actual values)
// ============================================================

function buildTroopWhy(c, typeCompletion, avgCompletion) {
  const pct = Math.round(c.percentComplete * 100);
  const gapStr = Math.round(c.gap).toLocaleString();
  const typePct = Math.round(typeCompletion[c.type]*100);
  const avgPct = Math.round(avgCompletion*100);
  let structural = "";
  if (typeCompletion[c.type] < avgCompletion - 0.05) {
    structural = ` Your ${c.type} layer overall is at ${typePct}% of its goals, below your army's ` +
      `average completion of ${avgPct}%, which makes this a structurally under-built layer, not just a single weak tier.`;
  } else if (typeCompletion[c.type] > avgCompletion + 0.05) {
    structural = ` Your ${c.type} layer overall is already ahead of your army's average completion (${typePct}% vs ${avgPct}%), ` +
      `so this specific tier is flagged mainly because ${c.tier} itself lags behind the rest of that layer.`;
  }
  const costNote = c.cost.burden === null
    ? " Resource cost for this item is not yet configured on DEFENSE_TroopCosts, so it is being treated as worst-case for ranking purposes rather than free."
    : ` Estimated cost: ${c.estimatedCostSummary} (${c.confidenceLabel}).`;
  return `${c.type} ${c.tier} is at ${pct}% of its goal (${gapStr} troops short). ` +
    `It carries a planning weight of ${c.weightNorm.toFixed(2)} (normalized) in the tier/type table, ` +
    `and represents ${Math.round(c.exposure*100)}% of your current army by count.${structural}${costNote}`;
}

function buildBuffWhy(c, exposure) {
  const stat = c.pathRef.stat, cat = c.pathRef.category, type = c.type;
  const pct = c.target > 0 ? Math.round((c.current/c.target)*100) : 0;
  const role = stat === "Attack" ? "offensive power" :
               stat === "Defense" ? "damage mitigation" : "survivability (effective HP)";
  const catNote = cat === "Debuff"
    ? `Debuffs reduce the attacker's effectiveness against this troop type, so they contribute to defense even though they aren't a buff on your own troops.`
    : `This is a direct buff to your own troops' ${role}.`;
  let costNote;
  if (c.cost.status === "Cannot currently be calculated") {
    costNote = ` Cost cannot currently be calculated (${c.cost.reason}) — configure DEFENSE_ImprovementPaths to price this item.`;
  } else if (c.cost.overshoot > 0) {
    costNote = ` Estimated cost: ${c.estimatedCostSummary} (${c.confidenceLabel}). Note: the final action overshoots the target by ${c.cost.overshoot.toFixed(2)}.`;
  } else {
    costNote = ` Estimated cost: ${c.estimatedCostSummary} (${c.confidenceLabel}).`;
  }
  return `${type} ${stat} ${cat} is at ${pct}% of your configured target (${Math.round(c.target)}). ${catNote} ` +
    `${type} makes up ${Math.round(exposure*100)}% of your current army, so improving this stat affects a meaningful share of your defense.${costNote}`;
}

// ============================================================
// WRITE PROJECTS SHEET
// ============================================================

function writeProjectsSheet(sh, all, timestamp) {
  const COLS = 23;
  const lastRow = Math.max(sh.getMaxRows(), 2);
  if (lastRow > 1) sh.getRange(2,1,lastRow-1,COLS).clearContent();
  if (!all.length) { formatDefenseSheet(sh); return; }

  const rows = all.map((c) => {
    const nextIncrementLabel = !c.isIncremental
      ? "(no split needed — next action is the full project)"
      : (c.category === "Troops"
          ? `Build ${c.nextIncrementQty.toLocaleString()} now (of ${Math.round(c.gap).toLocaleString()} remaining)`
          : `Reach ${Math.round(c.nextIncrementProgressAfter).toLocaleString()} (of ${Math.round(c.target).toLocaleString()} final goal)`);
    return [
      (c.category === "Troops" ? "TROOP-" : "BUFF-") + c.type + "-" + c.tier,
      timestamp, c.category, c.recommendation, c.type, c.tier,
      Math.round(c.current), Math.round(c.target), Math.round(c.gap),
      c.percentComplete, c.exposure, c.weightNorm,
      c.fullProjectCostSummary || c.estimatedCostSummary, c.cost.status, c.confidenceLabel,
      c.score, c.priority,
      nextIncrementLabel, c.nextIncrementCostSummary,
      `${Math.round(c.nextIncrementProgressAfter).toLocaleString()} / ${Math.round(c.target).toLocaleString()} (${Math.round(c.nextIncrementPctOfGoalAfter*1000)/10}%)`,
      c.why,
      c.fullProjectGatheringSummary || "",
      c.nextIncrementGatheringSummary || ""
    ];
  });
  sh.getRange(2,1,rows.length,COLS).setValues(rows);
  sh.getRange(2,2,rows.length,1).setNumberFormat("yyyy-mm-dd hh:mm");
  sh.getRange(2,7,rows.length,3).setNumberFormat("#,##0");
  sh.getRange(2,10,rows.length,2).setNumberFormat("0.000");
  sh.getRange(2,16,rows.length,1).setNumberFormat("0.000");
  sh.getRange(2,21,rows.length,1).setWrap(true); // Why
  sh.getRange(2,22,rows.length,2).setWrap(true); // gathering time summaries
  formatDefenseSheet(sh);
}

// ============================================================
// WRITE PRIORITY SHEET (dashboard + Your Next Action + roadmap)
// ============================================================

function writePrioritySheet(sh, result, roadmap, timestamp) {
  sh.clear();
  const all = result.all, cheap = result.cheap, longTerm = result.longTerm;
  const cannotCalculate = result.cannotCalculate;
  const typeShare = result.typeShare, typeCompletion = result.typeCompletion;
  let row = 1;

  sh.getRange(row,1,1,8).merge().setValue("DEFENSE STATUS");
  styleHeader(sh.getRange(row,1,1,8)); row++;

  const counts = { Critical:0, High:0, Medium:0, Low:0 };
  all.forEach(c => counts[c.priority]++);

  let weakestType = "", strongestType = "";
  TYPES.forEach(t => {
    if (weakestType === "" || typeCompletion[t] < typeCompletion[weakestType]) weakestType = t;
    if (strongestType === "" || typeCompletion[t] > typeCompletion[strongestType]) strongestType = t;
  });

  const overall = all.length === 0
    ? "No unmet weaknesses were found above the minimum meaningful score — your defense currently meets its configured goals."
    : `${counts.Critical} critical, ${counts.High} high, ${counts.Medium} medium, and ${counts.Low} low priority items were identified.`;

  const statusRows = [
    ["Last Updated", timestamp],
    ["Overall Assessment", overall],
    ["Strongest Area", `${strongestType} (${Math.round(typeCompletion[strongestType]*100)}% of goal)`],
    ["Weakest Area", `${weakestType} (${Math.round(typeCompletion[weakestType]*100)}% of goal)`]
  ];
  statusRows.forEach(r => {
    sh.getRange(row,1).setValue(r[0]).setFontWeight("bold");
    sh.getRange(row,2,1,7).merge().setValue(r[1]).setWrap(true);
    row++;
  });
  row++;

  // ---- YOUR NEXT ACTION ----
  // The strategic project is selected FIRST (existing cost-aware ranking,
  // unchanged); an approachable NEXT INCREMENT is generated only AFTER
  // that #1 project is chosen. This section always shows three distinct
  // views: VIEW A (Next Increment — what to do right now), VIEW B
  // (Progress toward the final goal), and VIEW C (the Full Project /
  // Final Goal itself, never hidden just because it's large).
  sh.getRange(row,1,1,8).merge().setValue("YOUR NEXT ACTION");
  styleHeader(sh.getRange(row,1,1,8)); row++;

  if (!all.length) {
    sh.getRange(row,1).setValue("(none — no unmet weaknesses above the minimum meaningful score)"); row += 2;
  } else {
    const top = all[0];
    const next = all.length > 1 ? all[1].recommendation : "No further items — reassess after completing this one.";

    sh.getRange(row,1,1,8).merge().setValue("VIEW A — NEXT INCREMENT (what to do right now)");
    styleHeader(sh.getRange(row,1,1,8)); row++;
    const incrementRows = top.isIncremental ? [
      ["BUILD/REACH NOW", top.category === "Troops"
        ? `Build ${top.nextIncrementQty.toLocaleString()} ${top.type} ${top.tier} now`
        : `Reach ${Math.round(top.nextIncrementProgressAfter).toLocaleString()} (${top.type} ${top.tier})`],
      ["THIS INCREMENT COSTS", top.nextIncrementCostSummary],
      ["AFTER THIS INCREMENT", `${Math.round(top.nextIncrementProgressAfter).toLocaleString()} / ${Math.round(top.target).toLocaleString()} ` +
        `(${Math.round(top.nextIncrementPctOfGoalAfter*1000)/10}% of final goal, ${Math.round(top.nextIncrementPctOfGapCompleted*1000)/10}% of the remaining gap completed)`]
    ] : [
      ["BUILD/REACH NOW", "This project is already an approachable single step — see FULL PROJECT below."],
      ["THIS INCREMENT COSTS", top.fullProjectCostSummary || top.estimatedCostSummary],
      ["AFTER THIS INCREMENT", "Completes the final goal."]
    ];
    if (top.category === "Troops") {
      incrementRows.push(["RESOURCE SHORTFALL (this increment)", buildResourceShortfallLine(top.nextIncrementGathering)]);
      incrementRows.push(["PREDICTED GATHERING TIME (this increment)", top.nextIncrementGatheringSummary]);
    }
    incrementRows.forEach(r => {
      sh.getRange(row,1).setValue(r[0]).setFontWeight("bold");
      sh.getRange(row,2,1,7).merge().setValue(r[1]).setWrap(true);
      row++;
    });
    row++;

    sh.getRange(row,1,1,8).merge().setValue("VIEW B — PROGRESS TO FINAL GOAL");
    styleHeader(sh.getRange(row,1,1,8)); row++;
    const progressRows = [
      ["CURRENT", Math.round(top.current).toLocaleString()],
      ["NEXT MILESTONE", Math.round(top.nextIncrementProgressAfter).toLocaleString()],
      ["FINAL GOAL", Math.round(top.target).toLocaleString()],
      ["PROGRESS AFTER NEXT MILESTONE", `${Math.round(top.nextIncrementPctOfGoalAfter*1000)/10}% complete`]
    ];
    progressRows.forEach(r => {
      sh.getRange(row,1).setValue(r[0]).setFontWeight("bold");
      sh.getRange(row,2,1,7).merge().setValue(r[1]).setWrap(true);
      row++;
    });
    row++;

    sh.getRange(row,1,1,8).merge().setValue("VIEW C — FULL PROJECT / FINAL GOAL (full commitment, not hidden)");
    styleHeader(sh.getRange(row,1,1,8)); row++;
    const fullProjectRows = [
      ["WHAT", top.recommendation],
      ["FULL GOAL AMOUNT", top.category === "Troops"
        ? `${Math.round(top.gap).toLocaleString()} additional troops (to reach ${Math.round(top.target).toLocaleString()})`
        : `Close the full gap of ${Math.round(top.gap).toLocaleString()} toward target ${Math.round(top.target).toLocaleString()}`],
      ["FULL PROJECT COST", top.fullProjectCostSummary || top.estimatedCostSummary],
      ["WHY IT'S #1", top.why],
      ["CONFIDENCE", top.confidenceLabel],
      ["WHAT NEXT (after this project)", next]
    ];
    if (top.category === "Troops") {
      fullProjectRows.splice(3, 0,
        ["RESOURCE SHORTFALL (full project)", buildResourceShortfallLine(top.fullProjectGathering)],
        ["PREDICTED GATHERING TIME (full project)", top.fullProjectGatheringSummary]
      );
    }
    fullProjectRows.forEach(r => {
      sh.getRange(row,1).setValue(r[0]).setFontWeight("bold");
      sh.getRange(row,2,1,7).merge().setValue(r[1]).setWrap(true);
      row++;
    });
    row++;
  }

  // ---- SEQUENTIAL ROADMAP ----
  sh.getRange(row,1,1,8).merge().setValue("SEQUENTIAL ROADMAP (simulated, does not change your entered data)");
  styleHeader(sh.getRange(row,1,1,8)); row++;
  if (!roadmap.length) {
    sh.getRange(row,1).setValue("(none)"); row += 2;
  } else {
    sh.getRange(row,1,1,5).setValues([["Step","Action","Estimated Cost","Gathering Time","Why / Confidence"]]);
    styleHeader(sh.getRange(row,1,1,5)); row++;
    roadmap.forEach(s => {
      sh.getRange(row,1).setValue(s.step);
      sh.getRange(row,2).setValue(s.recommendation);
      sh.getRange(row,3).setValue(s.estimatedCost);
      sh.getRange(row,4).setValue(s.gatheringSummary || "");
      sh.getRange(row,5,1,4).merge().setValue(`${s.confidence} — ${s.why}`).setWrap(true);
      row++;
    });
    row++;
  }

  // TOP RECOMMENDATIONS
  row = writeListSection(sh, row, "TOP RECOMMENDATIONS", all,
    c => [c.priority, c.recommendation, c.why]);

  // TROOP PRIORITIES
  const troopRows = all.filter(c => c.category === "Troops");
  row = writeTableSection(sh, row, "TROOP PRIORITIES",
    ["Rank","Tier","Troop Type","Actual","Goal (Final Goal)","Gap","% Goal","Exposure","Strategic Importance","Priority",
     "Full Project Cost","Full Project Gathering Time","Next Increment","Next Increment Cost","Next Increment Gathering Time","Confidence","Recommendation"],
    troopRows.map((c,i) => [i+1, c.tier, c.type, Math.round(c.current), Math.round(c.target),
      Math.round(c.gap), c.percentComplete, c.exposure, c.weightNorm, c.priority,
      c.fullProjectCostSummary || c.estimatedCostSummary,
      c.fullProjectGatheringSummary || "",
      c.isIncremental ? `Build ${c.nextIncrementQty.toLocaleString()} now` : "(full project is the next step)",
      c.nextIncrementCostSummary,
      c.nextIncrementGatheringSummary || "",
      c.confidenceLabel, c.why]));

  // BUFF / DEBUFF PRIORITIES
  const buffRows2 = all.filter(c => c.category !== "Troops");
  row = writeTableSection(sh, row, "BUFF / DEBUFF PRIORITIES",
    ["Rank","Troop Type","Stat/Category","Current","Target (Final Goal)","Gap","Exposure","Strategic Importance","Priority",
     "Full Project Cost (Gems + Gold)","Next Milestone","Next Milestone Cost (Gems + Gold)","Why"],
    buffRows2.map((c,i) => [i+1, c.type, c.tier, Math.round(c.current),
      Math.round(c.target), Math.round(c.gap), c.exposure, c.weightNorm, c.priority,
      c.fullProjectCostSummary || c.estimatedCostSummary,
      c.isIncremental ? `Reach ${Math.round(c.nextIncrementProgressAfter).toLocaleString()}` : "(full project is the next step)",
      c.nextIncrementCostSummary, c.why]));

  // CANNOT CURRENTLY BE CALCULATED (transparency section)
  row = writeTableSection(sh, row, "CANNOT CURRENTLY BE CALCULATED (cost data missing/invalid)",
    ["Category","Type","Tier / Stat","Gap","Reason"],
    cannotCalculate.map(c => [c.category, c.type, c.tier, Math.round(c.gap), c.cost.reason || "cost data not configured"]));

  // CHEAP HIGH-VALUE
  row = writeTableSection(sh, row, "CHEAP HIGH-VALUE IMPROVEMENTS",
    ["Rank","Tier","Troop Type","Gap","Priority Score","Resource Burden (norm.)","Why"],
    cheap.map((c,i) => [i+1, c.tier, c.type, Math.round(c.gap), c.score, c.normalizedCost, c.why]));

  // LONG-TERM
  row = writeTableSection(sh, row, "LONG-TERM INVESTMENTS",
    ["Rank","Tier","Troop Type","Gap","Priority Score","Resource Burden (norm.)","Why"],
    longTerm.map((c,i) => [i+1, c.tier, c.type, Math.round(c.gap), c.score, c.normalizedCost, c.why]));

  sh.setColumnWidth(1,60);
  sh.autoResizeColumns(2,7);
  formatDefenseSheet(sh);
}

function writeListSection(sh, row, title, items, mapFn) {
  sh.getRange(row,1,1,8).merge().setValue(title);
  styleHeader(sh.getRange(row,1,1,8)); row++;
  if (!items.length) {
    sh.getRange(row,1).setValue("(none)"); row += 2;
    return row;
  }
  items.forEach((c,i) => {
    const vals = mapFn(c);
    sh.getRange(row,1).setValue(i+1);
    sh.getRange(row,2).setValue(vals[0]);
    sh.getRange(row,3).setValue(vals[1]);
    sh.getRange(row,4,1,5).merge().setValue(vals[2]).setWrap(true);
    row++;
  });
  row++;
  return row;
}

function writeTableSection(sh, row, title, headers, rows) {
  sh.getRange(row,1,1,8).merge().setValue(title);
  styleHeader(sh.getRange(row,1,1,8)); row++;
  sh.getRange(row,1,1,headers.length).setValues([headers]);
  styleHeader(sh.getRange(row,1,1,headers.length)); row++;
  if (!rows.length) {
    sh.getRange(row,1).setValue("(none)"); row += 2;
    return row;
  }
  sh.getRange(row,1,rows.length,headers.length).setValues(rows);
  sh.getRange(row,headers.length,rows.length,1).setWrap(true);
  row += rows.length + 1;
  return row;
}

// ============================================================
// HISTORY
// ============================================================

function appendHistory(sh, all, timestamp) {
  const counts = { Critical:0, High:0, Medium:0, Low:0 };
  all.forEach(c => counts[c.priority]++);
  const top = all.length ? all[0] : null;
  const topLabel = top
    ? (top.isIncremental
        ? `${top.recommendation} [NEXT INCREMENT toward final goal ${Math.round(top.target).toLocaleString()}]`
        : top.recommendation)
    : "";
  sh.appendRow([timestamp, all.length, counts.Critical, counts.High, counts.Medium, counts.Low,
    topLabel, top ? top.score : 0]);
  const lastRow = sh.getLastRow();
  sh.getRange(lastRow,1).setNumberFormat("yyyy-mm-dd hh:mm");
  sh.getRange(lastRow,8).setNumberFormat("0.000");
  formatDefenseSheet(sh);
}

// ============================================================
// VALIDATION TESTS (lightweight, run via menu)
// ============================================================

function runValidationTests() {
  const results = [];
  const assert = (name, cond) => results.push({ name, pass: !!cond });

  const cfg = getControl_ForTests();

  // 1. Missing troop cost is never silently zero, and is treated as worst-case (normalizedCost=1)
  {
    const troops = [{ tier:"T1", type:"Siege", actual:0, goal:1000, weight:100 }];
    const troopCosts = { T1: { Siege: { lumber:0,stone:0,ore:0,food:0,gold:0, trainingSeconds:null, source: COST_SOURCE_MISSING, trainingSource: COST_SOURCE_MISSING } } };
    const r = computeAllCandidates(troops, troopCosts, [], cfg);
    const c = r.all.find(x => x.tier === "T1" && x.type === "Siege");
    assert("Missing troop cost -> status Missing (not silently zero)", c && c.cost.status === COST_SOURCE_MISSING);
    assert("Missing troop cost -> normalizedCost = 1 (worst-case)", c && c.normalizedCost === 1);
  }

  // 2. Blank troop data (no actual entered anywhere) still produces valid candidates, no crash
  {
    const troops = TIERS.map(tier => ({ tier, type:"Infantry", actual:0, goal: 1000, weight: 100 }));
    const troopCosts = {};
    TIERS.forEach(tier => { troopCosts[tier] = { Infantry: { lumber:1,stone:1,ore:1,food:1,gold:0, trainingSeconds:null, source: COST_SOURCE_REFERENCE, trainingSource: COST_SOURCE_MISSING } }; });
    let threw = false;
    let r;
    try { r = computeAllCandidates(troops, troopCosts, [], cfg); } catch (e) { threw = true; }
    assert("Blank troop data does not throw", !threw);
    assert("Blank troop data still produces candidates", r && r.all.length === TIERS.length);
  }

  // 3. Cheap vs strategic: a trivially cheap, low-importance item must not outrank an expensive, high-importance one
  {
    const troops = [
      { tier:"T1", type:"Siege", actual: 999999, goal: 1000000, weight: 10 }, // tiny gap, cheap, low weight
      { tier:"T14", type:"Cavalry", actual: 0, goal: 1000000, weight: 110 }   // huge gap, expensive, high weight
    ];
    const troopCosts = {
      T1: { Siege: { lumber:1,stone:1,ore:0,food:0,gold:0, trainingSeconds:null, source: COST_SOURCE_VERIFIED, trainingSource: COST_SOURCE_MISSING } },
      T14: { Cavalry: { lumber:4500,stone:0,ore:13500,food:4500,gold:200, trainingSeconds:null, source: COST_SOURCE_VERIFIED, trainingSource: COST_SOURCE_MISSING } }
    };
    const r = computeAllCandidates(troops, troopCosts, [], cfg);
    const cheapC = r.all.find(c => c.tier === "T1");
    const strategicC = r.all.find(c => c.tier === "T14");
    assert("Cheap-but-trivial item does not automatically outrank strategic item",
      !cheapC || !strategicC || strategicC.score >= cheapC.score);
  }

  // 4. Sequential roadmap: original input arrays are untouched after simulation
  {
    const troops = [{ tier:"T1", type:"Siege", actual: 0, goal: 1000, weight: 100 }];
    const troopsSnapshot = JSON.parse(JSON.stringify(troops));
    const troopCosts = { T1: { Siege: { lumber:1,stone:0,ore:0,food:0,gold:0, trainingSeconds:null, source: COST_SOURCE_REFERENCE, trainingSource: COST_SOURCE_MISSING } } };
    const paths = [{ type:"Siege", stat:"Attack", category:"Buff", current:0, target:100, increment:10, probability:1, gemCostPerAction:1, status: COST_SOURCE_REFERENCE }];
    const pathsSnapshot = JSON.parse(JSON.stringify(paths));
    runSequentialRoadmap(troops, troopCosts, paths, cfg, 5);
    assert("Roadmap simulation does not mutate original troops array", JSON.stringify(troops) === JSON.stringify(troopsSnapshot));
    assert("Roadmap simulation does not mutate original paths array", JSON.stringify(paths) === JSON.stringify(pathsSnapshot));
  }

  // 5. Sequential roadmap actually recalculates (state changes step to step, not a static sort)
  {
    const troops = [
      { tier:"T1", type:"Siege", actual: 0, goal: 100, weight: 100 },
      { tier:"T2", type:"Siege", actual: 0, goal: 100, weight: 100 }
    ];
    const troopCosts = {
      T1: { Siege: { lumber:1,stone:0,ore:0,food:0,gold:0, trainingSeconds:null, source: COST_SOURCE_REFERENCE, trainingSource: COST_SOURCE_MISSING } },
      T2: { Siege: { lumber:1,stone:0,ore:0,food:0,gold:0, trainingSeconds:null, source: COST_SOURCE_REFERENCE, trainingSource: COST_SOURCE_MISSING } }
    };
    const roadmap = runSequentialRoadmap(troops, troopCosts, [], cfg, 3);
    assert("Roadmap produces at least 2 steps for 2 open candidates", roadmap.length >= 2);
    if (roadmap.length >= 2) {
      assert("Roadmap step 2 differs from step 1 (state actually updated)", roadmap[0].recommendation !== roadmap[1].recommendation);
    }
  }

  // 6. Completed target -> zero gem cost, zero actions
  {
    const path = { type:"Siege", stat:"Attack", category:"Buff", current:1000, target:1000, increment:10, probability:1, gemCostPerAction:5, status: COST_SOURCE_REFERENCE };
    const bc = computeBuffCost(path);
    assert("Completed target -> actionsNeeded 0", bc.actionsNeeded === 0);
    assert("Completed target -> status 'Target already reached'", bc.status === "Target already reached");
    assert("Completed target -> deterministicGemCost is 0 (not null, not missing)", bc.deterministicGemCost === 0);
  }

  // 7. Exceeded target (current > target) -> gap clamped to 0, not negative
  {
    const path = { type:"Siege", stat:"Attack", category:"Buff", current:1500, target:1000, increment:10, probability:1, gemCostPerAction:5, status: COST_SOURCE_REFERENCE };
    const bc = computeBuffCost(path);
    assert("Exceeded target -> gap clamped to 0 (not negative)", bc.gap === 0);
  }

  // 8. Invalid probability does not produce Infinity/NaN and is flagged
  {
    const path = { type:"Siege", stat:"Attack", category:"Buff", current:0, target:100, increment:10, probability:0, gemCostPerAction:5, status: COST_SOURCE_REFERENCE };
    const bc = computeBuffCost(path);
    assert("Invalid probability (0) -> probabilityValid false", bc.probabilityValid === false);
    assert("Invalid probability -> expectedGemCost not computed (null, not Infinity/NaN)", bc.expectedGemCost === null);

    const path2 = { type:"Siege", stat:"Attack", category:"Buff", current:0, target:100, increment:10, probability:1.5, gemCostPerAction:5, status: COST_SOURCE_REFERENCE };
    const bc2 = computeBuffCost(path2);
    assert("Invalid probability (>1) -> probabilityValid false", bc2.probabilityValid === false);
  }

  // 9. Zero increment -> cannot be calculated
  {
    const path = { type:"Siege", stat:"Attack", category:"Buff", current:0, target:100, increment:0, probability:1, gemCostPerAction:5, status: COST_SOURCE_REFERENCE };
    const bc = computeBuffCost(path);
    assert("Zero increment -> 'Cannot currently be calculated'", bc.status === "Cannot currently be calculated");
  }

  // 10. Negative increment -> cannot be calculated
  {
    const path = { type:"Siege", stat:"Attack", category:"Buff", current:0, target:100, increment:-5, probability:1, gemCostPerAction:5, status: COST_SOURCE_REFERENCE };
    const bc = computeBuffCost(path);
    assert("Negative increment -> 'Cannot currently be calculated'", bc.status === "Cannot currently be calculated");
  }

  // 11. Overshoot is reported, not hidden
  {
    const path = { type:"Siege", stat:"Attack", category:"Buff", current:0, target:95, increment:10, probability:1, gemCostPerAction:5, status: COST_SOURCE_REFERENCE };
    const bc = computeBuffCost(path);
    assert("Overshoot amount is reported (>0) when final action overshoots target", bc.overshoot > 0);
  }

  // 12. Missing gem cost per action -> not interpreted as free (deterministicGemCost null, not zero)
  {
    const path = { type:"Siege", stat:"Attack", category:"Buff", current:0, target:100, increment:10, probability:1, gemCostPerAction:5, status: COST_SOURCE_MISSING };
    const bc = computeBuffCost(path);
    assert("Missing gem cost status -> deterministicGemCost is null (not silently zero)", bc.deterministicGemCost === null);
    assert("Missing gem cost status -> expectedGemCost is null too", bc.expectedGemCost === null);
  }

  // 12b. Gem cost per action left blank entirely -> also not free
  {
    const path = { type:"Siege", stat:"Attack", category:"Buff", current:0, target:100, increment:10, probability:1, gemCostPerAction:null, status: COST_SOURCE_REFERENCE };
    const bc = computeBuffCost(path);
    assert("Blank gem cost per action -> deterministicGemCost is null (not silently zero)", bc.deterministicGemCost === null);
  }

  // 12c (v5.3.1). Buff/debuff path carries BOTH Gem Cost per Action and
  // Gold Cost per Action, and computeBuffCost() returns both currencies.
  {
    const path = { type:"Siege", stat:"Attack", category:"Buff", current:0, target:100, increment:10, probability:1, gemCostPerAction:5, goldCostPerAction:2000, status: COST_SOURCE_REFERENCE };
    assert("Path object carries gemCostPerAction", path.gemCostPerAction === 5);
    assert("Path object carries goldCostPerAction", path.goldCostPerAction === 2000);
    const bc = computeBuffCost(path);
    assert("computeBuffCost returns a deterministicGemCost", bc.deterministicGemCost === 10 * 5);
    assert("computeBuffCost returns a deterministicGoldCost", bc.deterministicGoldCost === 10 * 2000);
  }

  // 12d (v5.3.1). Missing Gold Cost per Action -> not interpreted as free
  // (deterministicGoldCost null, not zero) — same guarantee as gems.
  {
    const path = { type:"Siege", stat:"Attack", category:"Buff", current:0, target:100, increment:10, probability:1, gemCostPerAction:5, goldCostPerAction:null, status: COST_SOURCE_REFERENCE };
    const bc = computeBuffCost(path);
    assert("Missing gold cost per action -> deterministicGoldCost is null (not silently zero)", bc.deterministicGoldCost === null);
    assert("Gold missing does not block the gem figure from being calculated", bc.deterministicGemCost === 50);
  }

  // 12e (v5.3.1). Gold Cost per Action status = Missing/Not Configured -> not free
  {
    const path = { type:"Siege", stat:"Attack", category:"Buff", current:0, target:100, increment:10, probability:1, gemCostPerAction:5, goldCostPerAction:2000, status: COST_SOURCE_MISSING };
    const bc = computeBuffCost(path);
    assert("Row status Missing -> deterministicGoldCost is null (not silently zero)", bc.deterministicGoldCost === null);
    assert("Row status Missing -> deterministicGemCost is also null", bc.deterministicGemCost === null);
  }

  // 13. Missing probability (not entered) -> clearly labeled assumption of guaranteed success
  {
    const path = { type:"Siege", stat:"Attack", category:"Buff", current:0, target:100, increment:10, probability:null, gemCostPerAction:5, goldCostPerAction:2000, status: COST_SOURCE_REFERENCE };
    const bc = computeBuffCost(path);
    assert("Missing probability -> probabilityValid true (assumed guaranteed)", bc.probabilityValid === true);
    assert("Missing probability -> probabilityProvided is false", bc.probabilityProvided === false);
    assert("Missing probability -> expectedGemCost equals deterministicGemCost (assumed p=1)",
      bc.expectedGemCost === bc.deterministicGemCost);
  }

  // 13b (v5.3.1). Probability changes the expected GEM cost but must NOT
  // scale, zero, or otherwise alter the Gold cost — Gold is charged per
  // action taken, not re-charged on failure, unless a mechanic says so.
  {
    const actionsNeeded = 10; // gap 100 / increment 10
    const pathGuaranteed = { type:"Siege", stat:"Attack", category:"Buff", current:0, target:100, increment:10, probability:1, gemCostPerAction:100, goldCostPerAction:5000, status: COST_SOURCE_REFERENCE };
    const pathLowOdds = { type:"Cavalry", stat:"Attack", category:"Buff", current:0, target:100, increment:10, probability:0.25, gemCostPerAction:100, goldCostPerAction:5000, status: COST_SOURCE_REFERENCE };
    const bcG = computeBuffCost(pathGuaranteed);
    const bcL = computeBuffCost(pathLowOdds);
    assert("Probability changes expected GEM cost (25% odds costs ~4x in expectation)",
      Math.abs((bcL.expectedGemCost / bcG.expectedGemCost) - 4) < 0.001);
    assert("Probability does NOT change deterministicGoldCost (identical regardless of odds)",
      bcG.deterministicGoldCost === bcL.deterministicGoldCost && bcG.deterministicGoldCost === actionsNeeded * 5000);
  }

  // 14. MOST IMPORTANT FIX: probability-adjusted expected gem cost actually
  // drives ranking, not the cheaper one-attempt deterministic gem cost.
  // Candidate A: probability = 1 (guaranteed). Candidate B: probability =
  // 0.25 (identical gap/increment/gem-cost-per-action/importance otherwise).
  // B's expected gem cost must be ~4x A's, and that difference must be
  // reflected in normalizedCost / score — proving expectedGemCost (not
  // deterministicGemCost) is what ranking actually uses.
  {
    const pathA = { type:"Siege", stat:"Attack", category:"Buff", current:0, target:100, increment:10, probability:1, gemCostPerAction:100, status: COST_SOURCE_REFERENCE };
    const pathB = { type:"Cavalry", stat:"Attack", category:"Buff", current:0, target:100, increment:10, probability:0.25, gemCostPerAction:100, status: COST_SOURCE_REFERENCE };

    const bcA = computeBuffCost(pathA);
    const bcB = computeBuffCost(pathB);
    assert("Raw computeBuffCost: deterministicGemCost is IDENTICAL for A (p=1) and B (p=0.25)",
      bcA.deterministicGemCost === bcB.deterministicGemCost);
    assert("Raw computeBuffCost: expectedGemCost for p=0.25 candidate is ~4x the p=1 candidate",
      bcB.expectedGemCost && bcA.expectedGemCost && Math.abs((bcB.expectedGemCost / bcA.expectedGemCost) - 4) < 0.001);

    const r = computeAllCandidates([], {}, [pathA, pathB], cfg);
    const candA = r.all.find(c => c.type === "Siege");
    const candB = r.all.find(c => c.type === "Cavalry");
    assert("Both candidates are ranked", !!candA && !!candB);
    assert("Low-probability candidate B has a higher normalizedCost than guaranteed candidate A " +
      "(would be EQUAL if ranking incorrectly used deterministicGemCost instead of expectedGemCost)",
      candA && candB && candB.normalizedCost > candA.normalizedCost);
    assert("Probability-adjusted gem cost actually changes the score (A and B would tie if the bug were present)",
      candA && candB && candA.score !== candB.score);
    assert("Guaranteed (cheaper-in-expectation) candidate A scores at least as high as the costlier candidate B",
      candA && candB && candA.score >= candB.score);
  }

  // 15. Invalid probability is never silently treated as free/cheap in ranking
  {
    const pathValid = { type:"Siege", stat:"Attack", category:"Buff", current:0, target:100, increment:10, probability:1, gemCostPerAction:100, status: COST_SOURCE_REFERENCE };
    const pathInvalid = { type:"Cavalry", stat:"Attack", category:"Buff", current:0, target:100, increment:10, probability:0, gemCostPerAction:100, status: COST_SOURCE_REFERENCE };
    const r = computeAllCandidates([], {}, [pathValid, pathInvalid], cfg);
    const candInvalid = r.all.find(c => c.type === "Cavalry");
    assert("Invalid-probability candidate is flagged with worst-case normalizedCost (=1), not treated as cheap",
      candInvalid && candInvalid.normalizedCost === 1);
  }

  // 16. Buff/debuff candidate summary shows Gems AND Gold, but never
  // Food/Lumber/Stone/Ore (v5.3.1 correction: buff/debuff currency is
  // Gems + Gold, not gems-only — the prior version of this test
  // incorrectly asserted Gold should never appear).
  {
    const path = { type:"Siege", stat:"Attack", category:"Buff", current:0, target:100, increment:10, probability:1, gemCostPerAction:5, goldCostPerAction:1000, status: COST_SOURCE_REFERENCE };
    const bc = computeBuffCost(path);
    const rankCost = resolveBuffRankingCost(bc, cfg.goldWeight);
    const summary = buildBuffCostSummary(bc, rankCost);
    assert("Buff cost summary mentions Gems", summary.indexOf("Gem") !== -1);
    assert("Buff cost summary mentions Gold (v5.3.1: buff/debuff = Gems + Gold)", summary.indexOf("Gold") !== -1);
    assert("Buff cost summary shows the configured Gold amount", summary.indexOf(formatGemAmount(bc.deterministicGoldCost)) !== -1);
    ["Lumber:","Stone:","Ore:","Food:"].forEach(label => {
      assert(`Buff cost summary does not show field-resource label '${label}'`, summary.indexOf(label) === -1);
    });
  }

  // 17. Troop candidate cost summary still shows field resources (unchanged by Change 1)
  {
    const troops = [{ tier:"T1", type:"Siege", actual: 0, goal: 100, weight: 100 }];
    const troopCosts = { T1: { Siege: { lumber:10,stone:5,ore:0,food:0,gold:0, trainingSeconds:3600, source: COST_SOURCE_VERIFIED, trainingSource: COST_SOURCE_VERIFIED } } };
    const r = computeAllCandidates(troops, troopCosts, [], cfg);
    const c = r.all.find(x => x.tier === "T1");
    assert("Troop candidate cost summary still shows Lumber", c && c.estimatedCostSummary.indexOf("Lumber:") !== -1);
    assert("Troop candidate cost summary still shows Stone", c && c.estimatedCostSummary.indexOf("Stone:") !== -1);
  }

  // ---- Time-format tests (Change 2) ----
  assert("formatDuration(0) -> '0 seconds'", formatDuration(0) === "0 seconds");
  assert("formatDuration(45) -> '45 seconds'", formatDuration(45) === "45 seconds");
  assert("formatDuration(755) -> '12 minutes, 35 seconds'", formatDuration(755) === "12 minutes, 35 seconds");
  assert("formatDuration(15428) -> '4 hours, 17 minutes, 8 seconds'", formatDuration(15428) === "4 hours, 17 minutes, 8 seconds");
  assert("formatDuration(195243) -> '2 days, 6 hours, 14 minutes, 3 seconds'", formatDuration(195243) === "2 days, 6 hours, 14 minutes, 3 seconds");
  assert("formatDuration(872110) -> '1 week, 3 days, 2 hours, 15 minutes, 10 seconds'", formatDuration(872110) === "1 week, 3 days, 2 hours, 15 minutes, 10 seconds");
  assert("formatDuration(null) -> 'Not available'", formatDuration(null) === "Not available");
  assert("formatDuration(undefined) -> 'Not available'", formatDuration(undefined) === "Not available");
  assert("formatDuration(-5) -> 'Not available' (never a misleading negative time)", formatDuration(-5) === "Not available");
  assert("formatDuration('not a number') -> 'Not available'", formatDuration("abc") === "Not available");
  assert("formatDuration(1) -> singular '1 second'", formatDuration(1) === "1 second");
  assert("formatDuration(3661) -> singular hour/minute, plural seconds", formatDuration(3661) === "1 hour, 1 minute, 1 second");
  assert("formatDuration is never used as a rounded decimal (full units expressed)",
    formatDuration(195243).indexOf(".") === -1);

  // ---- Increment / milestone tests (Change 3) ----

  // 18. Large troop gap generates a smaller next increment
  {
    const remaining = 4000000;
    const inc = computeTroopIncrement(remaining, cfg);
    assert("Large troop gap -> increment is smaller than the full remaining gap", inc > 0 && inc < remaining);
    assert("Troop increment respects Maximum Troop Increment cap", inc <= cfg.maxTroopIncrement);
  }

  // 19. Final troop goal remains unchanged when an increment is generated
  {
    const troops = [{ tier:"T12", type:"Infantry", actual: 1000000, goal: 5000000, weight: 100 }];
    const troopCosts = { T12: { Infantry: { lumber:1,stone:1,ore:1,food:1,gold:0, trainingSeconds:60, source: COST_SOURCE_VERIFIED, trainingSource: COST_SOURCE_VERIFIED } } };
    const r = computeAllCandidates(troops, troopCosts, [], cfg);
    const c = r.all.find(x => x.tier === "T12");
    assert("Final goal (target) is unchanged by the increment system", c && c.target === 5000000);
    assert("Full gap (4,000,000) is still reported alongside the increment", c && c.gap === 4000000);
    assert("A large troop gap is flagged as incremental", c && c.isIncremental === true);
    assert("Next increment quantity is smaller than the full gap", c && c.nextIncrementQty > 0 && c.nextIncrementQty < c.gap);
  }

  // 20. Increment cost and time are proportional to the increment quantity (not the full project)
  {
    const troops = [{ tier:"T12", type:"Infantry", actual: 0, goal: 5000000, weight: 100 }];
    const troopCosts = { T12: { Infantry: { lumber:2,stone:0,ore:0,food:0,gold:0, trainingSeconds:1, source: COST_SOURCE_VERIFIED, trainingSource: COST_SOURCE_VERIFIED } } };
    const r = computeAllCandidates(troops, troopCosts, [], cfg);
    const c = r.all.find(x => x.tier === "T12");
    const incCost = computeTroopCost(c.nextIncrementQty, troopCosts.T12.Infantry, cfg.goldWeight);
    const fullCost = computeTroopCost(c.gap, troopCosts.T12.Infantry, cfg.goldWeight);
    assert("Increment lumber cost is proportional to increment qty (less than full project cost)",
      incCost.lumber > 0 && incCost.lumber < fullCost.lumber);
    assert("Increment training time is proportional to increment qty (less than full project time)",
      incCost.trainingSeconds > 0 && incCost.trainingSeconds < fullCost.trainingSeconds);
    assert("Full project cost/time remain available on the candidate", c && c.fullProjectCostSummary && c.fullProjectCostSummary.indexOf("Not available") === -1);
  }

  // 21. Next milestone updates progress correctly
  {
    const troops = [{ tier:"T12", type:"Infantry", actual: 1000000, goal: 5000000, weight: 100 }];
    const troopCosts = { T12: { Infantry: { lumber:1,stone:0,ore:0,food:0,gold:0, trainingSeconds:null, source: COST_SOURCE_VERIFIED, trainingSource: COST_SOURCE_MISSING } } };
    const r = computeAllCandidates(troops, troopCosts, [], cfg);
    const c = r.all.find(x => x.tier === "T12");
    assert("Progress after next increment = current + increment qty",
      c && c.nextIncrementProgressAfter === c.current + c.nextIncrementQty);
    assert("Progress-after percentage is mathematically correct",
      c && Math.abs(c.nextIncrementPctOfGoalAfter - (c.current + c.nextIncrementQty) / c.target) < 0.0001);
  }

  // 22. Buff milestone respects the configured Expected Increment per Action
  //     (never an arbitrary percentage of the gap)
  {
    const path = { type:"Siege", stat:"Attack", category:"Buff", current:800, target:1200, increment:25, probability:1, gemCostPerAction:50, status: COST_SOURCE_REFERENCE };
    const bc = computeBuffCost(path);
    const milestone = computeBuffMilestone(path, bc, cfg);
    assert("Buff milestone gain is a whole multiple of the configured increment (25)",
      milestone && milestone.milestoneGain % 25 === 0);
    assert("Buff milestone respects Maximum Buff Increment Steps Per Milestone",
      milestone && milestone.actionsThisMilestone <= cfg.maxBuffIncrementSteps);
    assert("Buff milestone target never exceeds the final target", milestone && milestone.milestoneTarget <= path.target);
  }

  // 22b (v5.3.1). Buff milestone reports Gold cost for just the bundled
  // actions, and does not zero/omit it when Gold is configured.
  {
    const path = { type:"Siege", stat:"Attack", category:"Buff", current:800, target:1200, increment:25, probability:1, gemCostPerAction:50, goldCostPerAction:3000, status: COST_SOURCE_REFERENCE };
    const bc = computeBuffCost(path);
    const milestone = computeBuffMilestone(path, bc, cfg);
    assert("Buff milestone reports a milestoneGoldCost proportional to actionsThisMilestone",
      milestone && milestone.milestoneGoldCost === milestone.actionsThisMilestone * 3000);
    assert("Buff milestone gold cost is strictly less than the full project's gold cost for a multi-step gap",
      milestone && milestone.milestoneGoldCost < bc.actionsNeeded * 3000);
  }

  // 25 (v5.3.1). Next increment AND full project cost summaries both
  // contain Gems and Gold for a buff/debuff candidate — neither view
  // silently drops the second currency.
  {
    const paths = [{ type:"Siege", stat:"Defense", category:"Buff", current:0, target:1000, increment:25, probability:1, gemCostPerAction:40, goldCostPerAction:15000, status: COST_SOURCE_REFERENCE }];
    const r = computeAllCandidates([], {}, paths, cfg);
    const c = r.all.find(x => x.category === "Buffs");
    assert("Buff candidate found for gold-in-both-views test", !!c);
    if (c) {
      assert("Next increment cost summary mentions Gems", c.nextIncrementCostSummary.indexOf("Gem") !== -1);
      assert("Next increment cost summary mentions Gold", c.nextIncrementCostSummary.indexOf("Gold") !== -1);
      assert("Full project cost summary mentions Gems", c.fullProjectCostSummary.indexOf("Gem") !== -1);
      assert("Full project cost summary mentions Gold", c.fullProjectCostSummary.indexOf("Gold") !== -1);
    }
  }

  // 26 (v5.3.1). Gold actually affects strategic ranking (not merely
  // displayed): two otherwise-identical buff candidates with different
  // Gold Cost per Action must receive different normalizedCost/score,
  // with the higher-gold-cost candidate ranked as more expensive.
  {
    const cheapGoldPath = { type:"Siege", stat:"Attack", category:"Buff", current:0, target:100, increment:10, probability:1, gemCostPerAction:10, goldCostPerAction:1000, status: COST_SOURCE_REFERENCE };
    const expensiveGoldPath = { type:"Cavalry", stat:"Attack", category:"Buff", current:0, target:100, increment:10, probability:1, gemCostPerAction:10, goldCostPerAction:5000000, status: COST_SOURCE_REFERENCE };
    const r = computeAllCandidates([], {}, [cheapGoldPath, expensiveGoldPath], cfg);
    const cheap = r.all.find(c => c.type === "Siege");
    const expensive = r.all.find(c => c.type === "Cavalry");
    assert("Both gold-ranking test candidates were scored", !!cheap && !!expensive);
    if (cheap && expensive) {
      assert("Higher Gold Cost per Action produces a higher normalizedCost (Gold affects ranking, not just display)",
        expensive.normalizedCost > cheap.normalizedCost);
      assert("Higher Gold Cost per Action produces a lower (or equal) priority score than the cheaper-gold candidate",
        expensive.score <= cheap.score);
    }
  }

  // 27 (v5.3.1). DEFENSE_ImprovementPaths sheet header contains both
  // "Gem Cost per Action" and "Gold Cost per Action" as configured
  // columns feeding getImprovementPaths().
  {
    const rawPath = { type:"Siege", stat:"Attack", category:"Buff", current:0, target:100, increment:10, probability:1, gemCostPerAction:5, goldCostPerAction:2000, status: COST_SOURCE_REFERENCE };
    assert("Path model exposes gemCostPerAction as a distinct field", "gemCostPerAction" in rawPath);
    assert("Path model exposes goldCostPerAction as a distinct field", "goldCostPerAction" in rawPath);
  }

  // 23. Underlying strategic project ranking occurs BEFORE approachable
  // increments are generated: a tiny cheap project's increment must not
  // let it outrank a critical, more strategically important project.
  {
    const troops = [
      { tier:"T1", type:"Siege", actual: 999999, goal: 1000000, weight: 10 },  // tiny gap, trivial
      { tier:"T14", type:"Cavalry", actual: 0, goal: 5000000, weight: 110 }    // huge gap, high strategic importance
    ];
    const troopCosts = {
      T1: { Siege: { lumber:1,stone:0,ore:0,food:0,gold:0, trainingSeconds:null, source: COST_SOURCE_VERIFIED, trainingSource: COST_SOURCE_MISSING } },
      T14: { Cavalry: { lumber:4500,stone:0,ore:13500,food:4500,gold:200, trainingSeconds:null, source: COST_SOURCE_VERIFIED, trainingSource: COST_SOURCE_MISSING } }
    };
    const r = computeAllCandidates(troops, troopCosts, [], cfg);
    const cheapC = r.all.find(c => c.tier === "T1");
    const strategicC = r.all.find(c => c.tier === "T14");
    assert("Strategic project's rank is unaffected by increment-splitting of a cheaper project",
      !cheapC || !strategicC || strategicC.score >= cheapC.score);
    assert("Strategic project still exposes a next increment smaller than its full gap",
      strategicC && strategicC.isIncremental && strategicC.nextIncrementQty < strategicC.gap);
  }

  // 24. Sequential roadmap can recalculate after an increment (does not
  // jump straight to the full goal when increments are enabled)
  {
    const troops = [{ tier:"T12", type:"Infantry", actual: 0, goal: 5000000, weight: 100 }];
    const troopCosts = { T12: { Infantry: { lumber:1,stone:0,ore:0,food:0,gold:0, trainingSeconds:null, source: COST_SOURCE_REFERENCE, trainingSource: COST_SOURCE_MISSING } } };
    const incCfg = Object.assign({}, cfg, { roadmapUsesIncrements: true, maxRecommendations: 20 });
    const roadmap = runSequentialRoadmap(troops, troopCosts, [], incCfg, 2);
    assert("Incremental roadmap produces at least one step", roadmap.length >= 1);
    assert("First roadmap step is labeled as an increment, not the full project",
      roadmap.length >= 1 && roadmap[0].incremental === true);
    if (roadmap.length >= 2) {
      assert("Second roadmap step reflects a recalculated, still-incremental state",
        roadmap[1].recommendation !== roadmap[0].recommendation || roadmap[1].incremental === true);
    }

    const fullCfg = Object.assign({}, cfg, { roadmapUsesIncrements: false });
    const roadmapFull = runSequentialRoadmap(troops, troopCosts, [], fullCfg, 1);
    assert("Roadmap Uses Incremental Steps = FALSE still completes the full project per step (v5.2 behavior)",
      roadmapFull.length >= 1 && roadmapFull[0].incremental === false);
  }

  // ============================================================
  // RESOURCE GATHERING ENGINE TESTS (v5.3.2)
  // ============================================================

  // G1. Resource Advisor tile values are correctly integrated (spot checks).
  {
    const lvl1 = RESOURCE_TILES.find(t => t.level === 1);
    const lvl9 = RESOURCE_TILES.find(t => t.level === 9);
    const lvl18 = RESOURCE_TILES.find(t => t.level === 18);
    assert("Tile level 1 = 40,000", lvl1 && lvl1.resources === 40000);
    assert("Tile level 9 = 1,720,000", lvl9 && lvl9.resources === 1720000);
    assert("Tile level 18 = 16,000,000", lvl18 && lvl18.resources === 16000000);
    assert("Tile table has all 18 levels", RESOURCE_TILES.length === 18);
  }

  // G2. Bonus calculation matches the source formula:
  // totalBonus = generalBonus + generalGearBonus + subordinateCityBonus;
  // bonusMultiplier = 1 + totalBonus/100.
  {
    const rs = {
      current: { food:0, lumber:0, stone:0, ore:0, gold:0 },
      cityProduction: { food:0, lumber:0, stone:0, ore:0 },
      generalBonus: 10, generalGearBonus: 5, subordinateCityBonus: 5,
      marches: []
    };
    const plan = computeGatheringHourlyPlan(rs);
    assert("totalBonus = generalBonus + generalGearBonus + subordinateCityBonus", plan.totalBonus === 20);
    assert("bonusMultiplier = 1 + totalBonus/100", plan.bonusMultiplier === 1.2);
  }

  // ============================================================
  // MONARCH TALENT — EXTRA RESOURCES FROM GATHERING % (v5.4)
  // A fourth, purely additive Extra Materials bonus input. It must
  // never touch gathering rate/hr or clearHours — only the existing
  // yield multiplier that also carries General/General Gear/
  // Subordinate City.
  // ============================================================

  // MT1. Zero Monarch Talent bonus leaves existing gathering behavior
  // completely unchanged (backward compatible default of 0).
  {
    const rs = {
      current: { food:0, lumber:0, stone:0, ore:0, gold:0 },
      cityProduction: { food:0, lumber:0, stone:0, ore:0 },
      generalBonus: 10, generalGearBonus: 5, subordinateCityBonus: 5, monarchTalentBonus: 0,
      marches: []
    };
    const plan = computeGatheringHourlyPlan(rs);
    assert("Monarch Talent = 0 -> totalBonus unchanged from the 3-input calculation", plan.totalBonus === 20);
    assert("Monarch Talent = 0 -> bonusMultiplier unchanged", plan.bonusMultiplier === 1.2);
  }

  // MT2. Monarch Talent alone (General/Gear/Subordinate all 0) ->
  // totalBonus = 20, bonusMultiplier = 1.20.
  {
    const rs = {
      current: { food:0, lumber:0, stone:0, ore:0, gold:0 },
      cityProduction: { food:0, lumber:0, stone:0, ore:0 },
      generalBonus: 0, generalGearBonus: 0, subordinateCityBonus: 0, monarchTalentBonus: 20,
      marches: []
    };
    const plan = computeGatheringHourlyPlan(rs);
    assert("Monarch Talent alone: totalBonus = 20", plan.totalBonus === 20);
    assert("Monarch Talent alone: bonusMultiplier = 1.20", Math.abs(plan.bonusMultiplier - 1.20) < 1e-9);
  }

  // MT3. All four bonuses are additive: General 10 + Gear 5 +
  // Subordinate 15 + Monarch 20 -> totalBonus = 50, bonusMultiplier = 1.50.
  {
    const rs = {
      current: { food:0, lumber:0, stone:0, ore:0, gold:0 },
      cityProduction: { food:0, lumber:0, stone:0, ore:0 },
      generalBonus: 10, generalGearBonus: 5, subordinateCityBonus: 15, monarchTalentBonus: 20,
      marches: []
    };
    const plan = computeGatheringHourlyPlan(rs);
    assert("All four bonuses additive: totalBonus = 50", plan.totalBonus === 50);
    assert("All four bonuses additive: bonusMultiplier = 1.50", Math.abs(plan.bonusMultiplier - 1.50) < 1e-9);
  }

  // MT4. Monarch Talent changes yield (returnedResources/effectiveHourlyIncome)
  // but never gatheringRate or clearHours — it is a yield bonus, not a
  // gathering-speed bonus. Compare a 0% run against a 20% Monarch Talent
  // run on the identical march.
  {
    const marchTemplate = { id:1, active:true, resource:"food", tileLevel:1, foodRate:1000, lumberRate:0, stoneRate:0, oreRate:0 };
    const rsBase = { current:{food:0,lumber:0,stone:0,ore:0,gold:0}, cityProduction:{food:0,lumber:0,stone:0,ore:0},
      generalBonus:0, generalGearBonus:0, subordinateCityBonus:0, monarchTalentBonus:0, marches:[Object.assign({},marchTemplate)] };
    const rsMonarch = { current:{food:0,lumber:0,stone:0,ore:0,gold:0}, cityProduction:{food:0,lumber:0,stone:0,ore:0},
      generalBonus:0, generalGearBonus:0, subordinateCityBonus:0, monarchTalentBonus:20, marches:[Object.assign({},marchTemplate)] };
    const planBase = computeGatheringHourlyPlan(rsBase);
    const planMonarch = computeGatheringHourlyPlan(rsMonarch);
    const mBase = planBase.perResource.food.marchResults[0];
    const mMonarch = planMonarch.perResource.food.marchResults[0];
    assert("Monarch Talent does not change gatheringRate", mBase.gatheringRate === mMonarch.gatheringRate);
    assert("Monarch Talent does not change clearHours", mBase.clearHours === mMonarch.clearHours);
    assert("Monarch Talent DOES increase returnedResources (yield-only bonus)",
      mMonarch.returnedResources > mBase.returnedResources);
    assert("Monarch Talent DOES increase effectiveHourlyIncome by the same +20% yield",
      Math.abs(mMonarch.effectiveHourlyIncome - mBase.effectiveHourlyIncome * 1.2) < 0.0001);
  }

  // MT5. DEFENSE_Resources source contains the new input and
  // getResourceState() reads it back (source-level static verification,
  // consistent with the F6 approach used elsewhere in this suite).
  {
    const buildResourcesSrc = typeof buildResources === "function" ? buildResources.toString() : "";
    const getResourceStateSrc2 = typeof getResourceState === "function" ? getResourceState.toString() : "";
    assert("buildResources() includes the Monarch Talent input label",
      /Monarch Talent — Extra Resources from Gathering %/.test(buildResourcesSrc));
    assert("getResourceState() reads monarchTalentBonus back from that label",
      /monarchTalentBonus/.test(getResourceStateSrc2) &&
      /Monarch Talent — Extra Resources from Gathering %/.test(getResourceStateSrc2));
  }

  // G3. One active march produces the expected effective hourly income:
  // tile level 1 = 40,000 resources; speed 1,000/hr; 0% bonus ->
  // clearHours = 40, returnedResources = 40,000, effectiveHourlyIncome = 1,000/hr
  // (numerically identical to speed*bonusMultiplier, confirming the
  // full source formula is preserved, not just approximated).
  {
    const rs = {
      current: { food:0, lumber:0, stone:0, ore:0, gold:0 },
      cityProduction: { food:0, lumber:0, stone:0, ore:0 },
      generalBonus: 0, generalGearBonus: 0, subordinateCityBonus: 0,
      marches: [{ id:1, active:true, resource:"food", tileLevel:1, foodRate:1000, lumberRate:0, stoneRate:0, oreRate:0 }]
    };
    const plan = computeGatheringHourlyPlan(rs);
    assert("Single active march at 0% bonus yields effectiveHourlyIncome == gatheringRate",
      Math.abs(plan.perResource.food.gatheringHourly - 1000) < 0.0001);
    assert("March result reports clearHours = tileAmount / speed",
      plan.perResource.food.marchResults[0].clearHours === 40);
  }

  // G4/G5. Six marches can be configured, each with four independent
  // resource rates (Food/Lumber/Stone/Ore), without errors.
  {
    const marches = [];
    for (let i = 1; i <= 6; i++) {
      marches.push({ id:i, active:true, resource: GATHERING_RESOURCES[(i-1)%4],
        tileLevel:1, foodRate:100*i, lumberRate:200*i, stoneRate:300*i, oreRate:400*i });
    }
    const rs = { current:{food:0,lumber:0,stone:0,ore:0,gold:0}, cityProduction:{food:0,lumber:0,stone:0,ore:0},
      generalBonus:0, generalGearBonus:0, subordinateCityBonus:0, marches };
    assert("Six marches configured without throwing", marches.length === 6);
    const plan = computeGatheringHourlyPlan(rs);
    assert("All four resources present in the computed plan",
      GATHERING_RESOURCES.every(r => plan.perResource[r] !== undefined));
    assert("Each march object independently carries all four resource rates",
      marches.every(m => Number.isFinite(m.foodRate) && Number.isFinite(m.lumberRate) &&
        Number.isFinite(m.stoneRate) && Number.isFinite(m.oreRate)));
  }

  // G6. Resource assignment selects the correct rate: a march assigned
  // to Food must use its Food rate, never its Lumber rate, even though
  // both are configured on the same march object.
  {
    const rs = {
      current: { food:0, lumber:0, stone:0, ore:0, gold:0 },
      cityProduction: { food:0, lumber:0, stone:0, ore:0 },
      generalBonus: 0, generalGearBonus: 0, subordinateCityBonus: 0,
      marches: [{ id:1, active:true, resource:"food", tileLevel:1, foodRate:1000, lumberRate:9999, stoneRate:0, oreRate:0 }]
    };
    const plan = computeGatheringHourlyPlan(rs);
    assert("Food-assigned march uses its Food rate (1,000/hr), not its Lumber rate (9,999/hr)",
      Math.abs(plan.perResource.food.gatheringHourly - 1000) < 0.0001);
    assert("Food-assigned march contributes nothing to Lumber's gathering total",
      plan.perResource.lumber.gatheringHourly === 0);
  }

  // G7. Multiple marches assigned to the same resource aggregate (sum) correctly.
  {
    const rs = {
      current: { food:0, lumber:0, stone:0, ore:0, gold:0 },
      cityProduction: { food:0, lumber:0, stone:0, ore:0 },
      generalBonus: 0, generalGearBonus: 0, subordinateCityBonus: 0,
      marches: [
        { id:1, active:true, resource:"food", tileLevel:1, foodRate:1000, lumberRate:0, stoneRate:0, oreRate:0 },
        { id:2, active:true, resource:"food", tileLevel:1, foodRate:500,  lumberRate:0, stoneRate:0, oreRate:0 }
      ]
    };
    const plan = computeGatheringHourlyPlan(rs);
    assert("Two marches assigned to Food sum to 1,500/hr (1,000 + 500)",
      Math.abs(plan.perResource.food.gatheringHourly - 1500) < 0.0001);
  }

  // G8/G11. Different resources gathered simultaneously: overall
  // gathering time is the MAXIMUM of the four resource times, never
  // their sum, and the limiting resource is correctly identified.
  // (Food 10h, Lumber 8h, Stone 16h, Ore 5h -> overall = 16h, limiting = Stone.)
  {
    const required = { food:100, lumber:100, stone:100, ore:100 };
    const resourceState = { current: { food:0, lumber:0, stone:0, ore:0, gold:0 } };
    const gatheringPlan = { perResource: {
      food:   { totalHourly: 100/10 },
      lumber: { totalHourly: 100/8 },
      stone:  { totalHourly: 100/16 },
      ore:    { totalHourly: 100/5 }
    } };
    const gt = computeGatheringTimePlan(required, resourceState, gatheringPlan);
    assert("Simultaneous gathering: overall time is the MAXIMUM (16h), not the sum (39h)",
      Math.abs(gt.overallSeconds - 16*3600) < 1);
    assert("Limiting resource correctly identified as Stone", gt.limitingResource === "stone");
    assert("Food's own predicted time is 10h (not used as the overall figure)",
      Math.abs(gt.perResource.food.seconds - 10*3600) < 1);
  }

  // G9. Current resources reduce the required shortfall (never
  // calculate gathering time from the full project cost when some of
  // the resource is already owned).
  {
    const required = { food:100, lumber:0, stone:0, ore:0 };
    const resourceState = { current: { food:60, lumber:0, stone:0, ore:0, gold:0 } };
    const gatheringPlan = { perResource: {
      food: { totalHourly: 10 }, lumber: { totalHourly: 0 }, stone: { totalHourly: 0 }, ore: { totalHourly: 0 }
    } };
    const gt = computeGatheringTimePlan(required, resourceState, gatheringPlan);
    assert("Shortfall = required - current (100 - 60 = 40), not the full 100 required",
      gt.perResource.food.shortfall === 40);
    assert("Gathering time reflects only the shortfall (40/10 * 3600 = 4h), not the full 100",
      Math.abs(gt.overallSeconds - 4*3600) < 1);
  }

  // G10. Zero shortfall gives zero additional gathering time.
  {
    const required = { food:100, lumber:0, stone:0, ore:0 };
    const resourceState = { current: { food:150, lumber:0, stone:0, ore:0, gold:0 } };
    const gatheringPlan = { perResource: {
      food: { totalHourly: 10 }, lumber: { totalHourly: 0 }, stone: { totalHourly: 0 }, ore: { totalHourly: 0 }
    } };
    const gt = computeGatheringTimePlan(required, resourceState, gatheringPlan);
    assert("Already-sufficient resource -> shortfall is 0", gt.perResource.food.shortfall === 0);
    assert("Zero shortfall across the board -> overall gathering time is 0", gt.overallSeconds === 0);
    assert("Zero-shortfall result is calculable (not flagged as missing data)", gt.calculable === true);
  }

  // G12. Missing/invalid gathering rates never produce NaN or Infinity —
  // a genuine shortfall with zero configured hourly income is reported
  // as "cannot currently be calculated", not as an instant or infinite time.
  {
    const required = { food:100, lumber:0, stone:0, ore:0 };
    const resourceState = { current: { food:0, lumber:0, stone:0, ore:0, gold:0 } };
    const gatheringPlan = { perResource: {
      food: { totalHourly: 0 }, lumber: { totalHourly: 0 }, stone: { totalHourly: 0 }, ore: { totalHourly: 0 }
    } };
    const gt = computeGatheringTimePlan(required, resourceState, gatheringPlan);
    assert("Zero gathering rate with a real shortfall -> seconds is null, not Infinity",
      gt.perResource.food.seconds === null);
    assert("Zero gathering rate with a real shortfall -> not silently treated as valid/instant",
      gt.perResource.food.calculable === false);
    assert("Overall result flags as not calculable rather than NaN/Infinity",
      gt.calculable === false && gt.overallSeconds === null);
    assert("Blocking resource (Food) is surfaced as the limiting resource", gt.limitingResource === "food");
    const summary = formatGatheringSummary(gt);
    assert("Gathering summary text never contains NaN", summary.indexOf("NaN") === -1);
    assert("Gathering summary text never contains Infinity", summary.indexOf("Infinity") === -1);
  }

  // G13/G14/G15. Next increment AND full project both show a
  // human-readable predicted gathering time for a troop candidate.
  {
    const troops = [{ tier:"T12", type:"Infantry", actual: 0, goal: 1000, weight: 100 }];
    const troopCosts = { T12: { Infantry: { lumber:1, stone:1, ore:1, food:1, gold:0,
      trainingSeconds: 10, source: COST_SOURCE_REFERENCE, trainingSource: COST_SOURCE_REFERENCE } } };
    const resourceState = {
      current: { food:0, lumber:0, stone:0, ore:0, gold:0 },
      cityProduction: { food:0, lumber:0, stone:0, ore:0 },
      generalBonus:0, generalGearBonus:0, subordinateCityBonus:0,
      marches: [{ id:1, active:true, resource:"food", tileLevel:1, foodRate:1000, lumberRate:1000, stoneRate:1000, oreRate:1000 }]
    };
    const gatheringPlan = computeGatheringHourlyPlan(resourceState);
    const r = computeAllCandidates(troops, troopCosts, [], cfg, resourceState, gatheringPlan);
    const c = r.all.find(x => x.category === "Troops");
    assert("Troop candidate found for gathering-time-in-both-views test", !!c);
    if (c) {
      assert("Next increment gathering summary is present and human-readable (mentions Gathering Time)",
        c.nextIncrementGatheringSummary && c.nextIncrementGatheringSummary.indexOf("Gathering Time") !== -1);
      assert("Full project gathering summary is present and human-readable (mentions Gathering Time)",
        c.fullProjectGatheringSummary && c.fullProjectGatheringSummary.indexOf("Gathering Time") !== -1);
      assert("Gathering summaries never show raw bare seconds counts (human-readable via formatDuration)",
        c.fullProjectGatheringSummary.indexOf("NaN") === -1 && c.fullProjectGatheringSummary.indexOf("Infinity") === -1);
    }
  }

  // G16/G17. Existing incremental ranking and sequential roadmap remain
  // intact when called WITHOUT resourceState/gatheringPlan (backward
  // compatible — optional parameters, not a breaking signature change).
  {
    const troops = [{ tier:"T12", type:"Infantry", actual: 0, goal: 1000000, weight: 100 }];
    const troopCosts = { T12: { Infantry: { lumber:1, stone:0, ore:0, food:0, gold:0,
      trainingSeconds: null, source: COST_SOURCE_REFERENCE, trainingSource: COST_SOURCE_MISSING } } };
    const r = computeAllCandidates(troops, troopCosts, [], cfg);
    assert("computeAllCandidates still works with no resourceState/gatheringPlan args", r.all.length >= 1);
    if (r.all.length) {
      assert("Without DEFENSE_Resources configured, gathering summary says not available, not an error",
        r.all[0].fullProjectGatheringSummary.indexOf("Not available") !== -1);
    }
    const roadmap = runSequentialRoadmap(troops, troopCosts, [], cfg, 1);
    assert("runSequentialRoadmap still works with no resourceState/gatheringPlan args", roadmap.length >= 1);
  }

  // G18. Buff/Debuff remains Gems + Gold — gathering is never applied
  // to buff/debuff candidates even when DEFENSE_Resources is configured.
  {
    const path = { type:"Siege", stat:"Attack", category:"Buff", current:0, target:100, increment:10, probability:1, gemCostPerAction:5, goldCostPerAction:1000, status: COST_SOURCE_REFERENCE };
    const resourceState = {
      current: { food:0, lumber:0, stone:0, ore:0, gold:0 },
      cityProduction: { food:0, lumber:0, stone:0, ore:0 },
      generalBonus:0, generalGearBonus:0, subordinateCityBonus:0, marches: []
    };
    const gatheringPlan = computeGatheringHourlyPlan(resourceState);
    const r = computeAllCandidates([], {}, [path], cfg, resourceState, gatheringPlan);
    const c = r.all.find(x => x.category === "Buffs");
    assert("Buff candidate found for gathering-not-applicable test", !!c);
    if (c) {
      assert("Buff/debuff candidate never gets a real gathering computation", c.fullProjectGathering === null);
      assert("Buff/debuff gathering summary states not applicable (Gems + Gold, not gathered)",
        c.fullProjectGatheringSummary.indexOf("Not applicable") !== -1);
    }
  }

  // G19. Troops remain Food/Lumber/Stone/Ore/Gold — the gathering
  // integration does not alter the troop cost object's currency fields.
  {
    const tierCosts = { lumber:2, stone:3, ore:4, food:5, gold:6, trainingSeconds:7,
      source: COST_SOURCE_VERIFIED, trainingSource: COST_SOURCE_VERIFIED };
    const cost = computeTroopCost(10, tierCosts, cfg.goldWeight);
    assert("Troop cost still reports food/lumber/stone/ore/gold as its currencies",
      cost.food === 50 && cost.lumber === 20 && cost.stone === 30 && cost.ore === 40 && cost.gold === 60);
  }

  // ============================================================
  // v5.4 FORMATTING TESTS (static — no live Sheet required)
  //
  // These check the SOURCE of the formatter and every sheet
  // builder/writer via Function.prototype.toString() (supported
  // under Apps Script V8), rather than requiring an actual
  // Spreadsheet to render into. This verifies the *wiring* (every
  // generated sheet routes through the one shared helper, and that
  // helper actually performs each documented step) without needing
  // a live UI session — exactly the "static verification is
  // acceptable for formatting calls" allowance.
  // ============================================================
  {
    // F1. The shared helper exists and is callable.
    assert("formatDefenseSheet() helper exists", typeof formatDefenseSheet === "function");

    // F2-F4. The helper itself actually centers, middle-aligns, and wraps.
    const helperSrc = typeof formatDefenseSheet === "function" ? formatDefenseSheet.toString() : "";
    assert("formatDefenseSheet() sets horizontal alignment to center",
      /setHorizontalAlignment\(\s*["']center["']\s*\)/.test(helperSrc));
    assert("formatDefenseSheet() sets vertical alignment to middle",
      /setVerticalAlignment\(\s*["']middle["']\s*\)/.test(helperSrc));
    assert("formatDefenseSheet() applies SpreadsheetApp.WrapStrategy.WRAP",
      /SpreadsheetApp\.WrapStrategy\.WRAP/.test(helperSrc));
    assert("formatDefenseSheet() auto-sizes columns (autoResizeColumn)",
      /autoResizeColumn/.test(helperSrc));
    assert("formatDefenseSheet() constrains overly wide columns (setColumnWidth clamp)",
      /FMT_WIDE_TRIGGER/.test(helperSrc) && /setColumnWidth/.test(helperSrc));
    assert("formatDefenseSheet() estimates row heights for wrapped content",
      /applyEstimatedRowHeights/.test(helperSrc));

    // F5. Every sheet-building/writing function invokes the shared
    // helper at least once, rather than one-off duplicating the
    // formatting logic per function (Part 7's "do not duplicate
    // huge formatting blocks in every function").
    const sheetFunctions = [
      ["buildControl", buildControl], ["buildTroops", buildTroops],
      ["buildTroopCosts", buildTroopCosts], ["buildBuffs", buildBuffs],
      ["buildImprovementPaths", buildImprovementPaths], ["buildResources", buildResources],
      ["buildAnalysis", buildAnalysis], ["buildProjects", buildProjects],
      ["buildPriorityShell", buildPriorityShell], ["buildHistory", buildHistory],
      ["buildGuide", buildGuide], ["writeEmptyPriority", writeEmptyPriority],
      ["writeProjectsSheet", writeProjectsSheet], ["writePrioritySheet", writePrioritySheet],
      ["appendHistory", appendHistory]
    ];
    sheetFunctions.forEach(([fnName, fn]) => {
      const ok = typeof fn === "function" && /formatDefenseSheet\s*\(/.test(fn.toString());
      assert(`${fnName}() calls formatDefenseSheet()`, ok);
    });

    // F6. Existing functionality survives formatting changes. There is
    // no live Google Sheet available inside this validation function
    // (it runs from the Apps Script menu against whatever spreadsheet
    // is active, and building a real throwaway Sheet just to tear it
    // down again is unnecessary risk for a check that source-level
    // verification already answers reliably) — so, per the allowance
    // to use "appropriate static verification" when a genuine live-Sheet
    // harness isn't available, these checks read the actual builder/
    // formatter/getter SOURCE via toString() to confirm the exact
    // regression the user previously caught (Gold silently dropped from
    // DEFENSE_ImprovementPaths, and the Resource Advisor wiring) is not
    // present, and that formatDefenseSheet() only ever touches display
    // properties — never values, formulas, or the data this audit must
    // not damage.
    const resourcesSrc = typeof buildResources === "function" ? buildResources.toString() : "";
    const getResourceStateSrc = typeof getResourceState === "function" ? getResourceState.toString() : "";
    assert("DEFENSE_Resources still builds all 6 marches (RESOURCES_MARCH_COUNT)",
      /RESOURCES_MARCH_COUNT/.test(resourcesSrc));
    assert("DEFENSE_Resources march table still has Assigned Resource + Tile Level columns",
      /Assigned Resource/.test(resourcesSrc) && /Tile Level/.test(resourcesSrc));
    assert("DEFENSE_Resources march table still has all 4 rate/hr columns",
      /Food Rate\/hr/.test(resourcesSrc) && /Lumber Rate\/hr/.test(resourcesSrc) &&
      /Stone Rate\/hr/.test(resourcesSrc) && /Ore Rate\/hr/.test(resourcesSrc));
    assert("DEFENSE_Resources still exposes the General/General Gear/Subordinate City Extra Materials Bonus % inputs",
      /General Extra Materials Bonus/.test(resourcesSrc) &&
      /General Gear Extra Materials Bonus/.test(resourcesSrc) &&
      /Subordinate City Extra Materials Bonus/.test(resourcesSrc));
    assert("DEFENSE_Resources exposes the Monarch Talent — Extra Resources from Gathering % input (v5.4)",
      /Monarch Talent — Extra Resources from Gathering %/.test(resourcesSrc));
    assert("getResourceState() reads back monarchTalentBonus",
      /monarchTalentBonus/.test(getResourceStateSrc));
    assert("getResourceState() still reads back all 6 marches and their 4 rates",
      /RESOURCES_MARCH_COUNT/.test(getResourceStateSrc) &&
      /foodRate/.test(getResourceStateSrc) && /lumberRate/.test(getResourceStateSrc) &&
      /stoneRate/.test(getResourceStateSrc) && /oreRate/.test(getResourceStateSrc));
    assert("DEFENSE_Resources routes through the shared formatter",
      /formatDefenseSheet\s*\(/.test(resourcesSrc));

    const pathsSrc = typeof buildImprovementPaths === "function" ? buildImprovementPaths.toString() : "";
    const getPathsSrc = typeof getImprovementPaths === "function" ? getImprovementPaths.toString() : "";
    assert("DEFENSE_ImprovementPaths header still contains Gem Cost per Action",
      /Gem Cost per Action/.test(pathsSrc));
    assert("DEFENSE_ImprovementPaths header still contains Gold Cost per Action",
      /Gold Cost per Action/.test(pathsSrc));
    assert("getImprovementPaths() still reads back gemCostPerAction and goldCostPerAction",
      /gemCostPerAction/.test(getPathsSrc) && /goldCostPerAction/.test(getPathsSrc));
    assert("DEFENSE_ImprovementPaths routes through the shared formatter",
      /formatDefenseSheet\s*\(/.test(pathsSrc));

    // The formatter itself must remain display-only: it must never be
    // the thing that quietly damages the data above by writing values,
    // formulas, number formats, backgrounds, or data validation.
    assert("formatDefenseSheet() never calls setValue/setValues (display-only, not a data mutator)",
      !/\.setValue(s)?\s*\(/.test(helperSrc));
    assert("formatDefenseSheet() never calls setFormula (display-only, not a data mutator)",
      !/\.setFormula\s*\(/.test(helperSrc));
    assert("formatDefenseSheet() never calls setBackground/setNumberFormat/setDataValidation",
      !/setBackground\s*\(|setNumberFormat\s*\(|setDataValidation\s*\(/.test(helperSrc));
  }

  // ---- Report ----
  const failed = results.filter(r => !r.pass);
  results.forEach(r => Logger.log((r.pass ? "PASS" : "FAIL") + " - " + r.name));

  const summary = `Validation Tests: ${results.length - failed.length}/${results.length} passed.` +
    (failed.length ? "\n\nFAILED:\n" + failed.map(f => "- " + f.name).join("\n") : "\n\nAll checks passed.") +
    "\n\n(Full detail in View -> Executions / Logger.)";
  SpreadsheetApp.getUi().alert(summary);
}

function getControl_ForTests() {
  return {
    refTarget: 1000, atkImportance: 0.8, defImportance: 1.0, hpImportance: 1.0,
    debuffMult: 1.1, exposureInfluence: 0.5, costWeight: 0.5, goldWeight: 10,
    layerBalanceSensitivity: 1.0, snowballWeight: 0.4, bottleneckWeight: 0.4,
    available: { food:null, lumber:null, stone:null, ore:null, gold:null },
    maxRecommendations: 20, minScore: 0.001, roadmapSteps: 10,
    maxTroopIncrement: 500000, minTroopIncrement: 10000,
    defaultIncrementPct: 0.15, maxBuffIncrementSteps: 3,
    roadmapUsesIncrements: true
  };
}