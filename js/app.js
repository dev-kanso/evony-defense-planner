import {
  TIERS, TYPES, STATS, PATH_CATEGORIES, MAX_TIER_TYPE_WEIGHT,
  COST_SOURCE_VERIFIED, COST_SOURCE_REFERENCE, COST_SOURCE_MISSING, COST_SOURCE_OPTIONS,
  DEFAULT_GOALS, TIER_TYPE_WEIGHT, TROOP_COSTS_SEED, RESOURCE_TILES,
  GATHERING_RESOURCES, RESOURCES_MARCH_COUNT, defaultConfig
} from "./data.js";
import {
  computeAllCandidates, runSequentialRoadmap, computeGatheringHourlyPlan,
  formatDuration, confidenceLabel
} from "./engine.js";
import { saveState, loadState, clearState, exportStateAsFile, importStateFromFile } from "./storage.js";

// ============================================================
// STATE
// ============================================================

function buildDefaultState() {
  const troopsByTierType = {};
  const troopCosts = {};
  TIERS.forEach(tier => {
    troopsByTierType[tier] = {};
    troopCosts[tier] = {};
    const tierNum = Number(tier.replace("T", ""));
    TYPES.forEach(type => {
      troopsByTierType[tier][type] = {
        actual: 0,
        goal: DEFAULT_GOALS[tier][type],
        weight: TIER_TYPE_WEIGHT[tier][type]
      };
      const seed = (TROOP_COSTS_SEED[tierNum] && TROOP_COSTS_SEED[tierNum][type]) || [0, 0, 0, 0, 0];
      troopCosts[tier][type] = {
        lumber: seed[0], stone: seed[1], ore: seed[2], food: seed[3], gold: seed[4],
        trainingSeconds: null,
        source: COST_SOURCE_REFERENCE,
        trainingSource: COST_SOURCE_MISSING
      };
    });
  });

  const paths = [];
  TYPES.forEach(type => {
    STATS.forEach(stat => {
      PATH_CATEGORIES.forEach(category => {
        paths.push({
          type, stat, category,
          current: 0, target: 1000, increment: null,
          gemCostPerAction: null, goldCostPerAction: null, probability: null,
          status: COST_SOURCE_MISSING
        });
      });
    });
  });

  const marches = [];
  for (let i = 1; i <= RESOURCES_MARCH_COUNT; i++) {
    marches.push({
      id: i, active: false,
      resource: GATHERING_RESOURCES[(i - 1) % 4],
      tileLevel: 1,
      foodRate: 0, lumberRate: 0, stoneRate: 0, oreRate: 0
    });
  }

  return {
    troopsByTierType,
    troopCosts,
    paths,
    resources: {
      current: { food: 0, lumber: 0, stone: 0, ore: 0, gold: 0 },
      cityProduction: { food: 0, lumber: 0, stone: 0, ore: 0 },
      generalBonus: 0, generalGearBonus: 0, subordinateCityBonus: 0, monarchTalentBonus: 0,
      marches
    },
    cfg: defaultConfig()
  };
}

let state = loadState() || buildDefaultState();
// Guard against a saved state from an older/partial shape.
state = Object.assign(buildDefaultState(), state, {
  troopsByTierType: Object.assign(buildDefaultState().troopsByTierType, state.troopsByTierType || {}),
  troopCosts: Object.assign(buildDefaultState().troopCosts, state.troopCosts || {}),
  resources: Object.assign(buildDefaultState().resources, state.resources || {}),
  cfg: Object.assign(buildDefaultState().cfg, state.cfg || {})
});

// ============================================================
// DOM BIND HELPERS (dot-path get/set against `state`)
// ============================================================

function getPath(obj, path) {
  return path.split(".").reduce((o, k) => (o == null ? undefined : o[k]), obj);
}
function setPath(obj, path, value) {
  const keys = path.split(".");
  let cur = obj;
  for (let i = 0; i < keys.length - 1; i++) cur = cur[keys[i]];
  cur[keys[keys.length - 1]] = value;
}

function syncFromDOM(root = document) {
  root.querySelectorAll("[data-bind]").forEach(el => {
    const path = el.dataset.bind;
    let value;
    if (el.type === "checkbox") value = el.checked;
    else if (el.type === "number") value = el.value === "" ? (el.dataset.nullable ? null : 0) : Number(el.value);
    else value = el.value;
    setPath(state, path, value);
  });
}

function syncToDOM(root = document) {
  root.querySelectorAll("[data-bind]").forEach(el => {
    const path = el.dataset.bind;
    const value = getPath(state, path);
    if (el.type === "checkbox") el.checked = !!value;
    else el.value = (value === null || value === undefined) ? "" : value;
  });
}

function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  Object.entries(attrs).forEach(([k, v]) => {
    if (k === "class") node.className = v;
    else if (k === "html") node.innerHTML = v;
    else if (k.startsWith("on") && typeof v === "function") node.addEventListener(k.slice(2), v);
    else if (v !== undefined && v !== null) node.setAttribute(k, v);
  });
  (Array.isArray(children) ? children : [children]).forEach(c => {
    if (c === undefined || c === null) return;
    node.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
  });
  return node;
}

function numInput(bindPath, opts = {}) {
  return el("input", {
    type: "number", "data-bind": bindPath, step: opts.step || "any",
    placeholder: opts.placeholder || "", "data-nullable": opts.nullable ? "1" : undefined,
    min: opts.min
  });
}

function selectInput(bindPath, options) {
  const sel = el("select", { "data-bind": bindPath });
  options.forEach(o => sel.appendChild(el("option", { value: o }, o)));
  return sel;
}

// ============================================================
// SECTION BUILDERS
// ============================================================

function buildTroopsSection() {
  const wrap = el("div");
  wrap.appendChild(el("p", { class: "small-note" },
    "Enter your current troop counts and goals for each tier/type. Goal defaults to a starting planning target — fully editable."));
  TIERS.forEach(tier => {
    const details = el("details", { class: "tier-block" });
    details.appendChild(el("summary", {}, tier));
    const body = el("div", { class: "table-scroll" });
    const table = el("table", { class: "grid-table" });
    table.appendChild(el("thead", {}, el("tr", {}, [
      el("th", {}, "Type"), el("th", {}, "Actual Count"), el("th", {}, "Goal Count"), el("th", {}, "Weight")
    ])));
    const tbody = el("tbody");
    TYPES.forEach(type => {
      tbody.appendChild(el("tr", {}, [
        el("td", {}, type),
        el("td", {}, numInput(`troopsByTierType.${tier}.${type}.actual`, { min: 0 })),
        el("td", {}, numInput(`troopsByTierType.${tier}.${type}.goal`, { min: 0 })),
        el("td", {}, numInput(`troopsByTierType.${tier}.${type}.weight`, { min: 0 }))
      ]));
    });
    table.appendChild(tbody);
    body.appendChild(table);
    details.appendChild(body);
    wrap.appendChild(details);
  });
  return wrap;
}

function buildTroopCostsSection() {
  const wrap = el("div");
  wrap.appendChild(el("p", { class: "small-note" },
    "Per-unit resource cost for each tier/type. Seed values are carried over as Reference Estimate — replace with your own in-game numbers and mark Verified Game Value when you do."));
  TIERS.forEach(tier => {
    const details = el("details", { class: "tier-block" });
    details.appendChild(el("summary", {}, tier));
    const body = el("div", { class: "table-scroll" });
    const table = el("table", { class: "grid-table" });
    table.appendChild(el("thead", {}, el("tr", {}, [
      el("th", {}, "Type"), el("th", {}, "Lumber"), el("th", {}, "Stone"), el("th", {}, "Ore"),
      el("th", {}, "Food"), el("th", {}, "Gold"), el("th", {}, "Training (s)"), el("th", {}, "Source")
    ])));
    const tbody = el("tbody");
    TYPES.forEach(type => {
      const base = `troopCosts.${tier}.${type}`;
      tbody.appendChild(el("tr", {}, [
        el("td", {}, type),
        el("td", {}, numInput(`${base}.lumber`, { min: 0 })),
        el("td", {}, numInput(`${base}.stone`, { min: 0 })),
        el("td", {}, numInput(`${base}.ore`, { min: 0 })),
        el("td", {}, numInput(`${base}.food`, { min: 0 })),
        el("td", {}, numInput(`${base}.gold`, { min: 0 })),
        el("td", {}, numInput(`${base}.trainingSeconds`, { min: 0, nullable: true })),
        el("td", {}, selectInput(`${base}.source`, COST_SOURCE_OPTIONS))
      ]));
    });
    table.appendChild(tbody);
    body.appendChild(table);
    details.appendChild(body);
    wrap.appendChild(details);
  });
  return wrap;
}

function buildPathsSection() {
  const wrap = el("div");
  wrap.appendChild(el("p", { class: "small-note" },
    "Buff/Debuff improvement paths are costed in Gems + Gold only — never Food/Lumber/Stone/Ore. Fill in Increment per Action, Gem/Gold Cost per Action, and Probability to get costed recommendations."));
  const body = el("div", { class: "table-scroll" });
  const table = el("table", { class: "grid-table" });
  table.appendChild(el("thead", {}, el("tr", {}, [
    el("th", {}, "Type"), el("th", {}, "Stat"), el("th", {}, "Category"),
    el("th", {}, "Current"), el("th", {}, "Target"), el("th", {}, "Increment/Action"),
    el("th", {}, "Gem Cost/Action"), el("th", {}, "Gold Cost/Action"), el("th", {}, "Probability (0-1]"),
    el("th", {}, "Status")
  ])));
  const tbody = el("tbody");
  state.paths.forEach((p, i) => {
    const base = `paths.${i}`;
    tbody.appendChild(el("tr", {}, [
      el("td", {}, p.type), el("td", {}, p.stat), el("td", {}, p.category),
      el("td", {}, numInput(`${base}.current`, { min: 0 })),
      el("td", {}, numInput(`${base}.target`, { min: 0 })),
      el("td", {}, numInput(`${base}.increment`, { min: 0, nullable: true })),
      el("td", {}, numInput(`${base}.gemCostPerAction`, { min: 0, nullable: true })),
      el("td", {}, numInput(`${base}.goldCostPerAction`, { min: 0, nullable: true })),
      el("td", {}, numInput(`${base}.probability`, { min: 0, nullable: true, step: "0.01" })),
      el("td", {}, selectInput(`${base}.status`, COST_SOURCE_OPTIONS))
    ]));
  });
  table.appendChild(tbody);
  body.appendChild(table);
  wrap.appendChild(body);
  return wrap;
}

function buildResourcesSection() {
  const wrap = el("div");

  wrap.appendChild(el("h3", {}, "Current Balances"));
  wrap.appendChild(el("div", { class: "field-row" }, [
    fieldBlock("Food", "resources.current.food"),
    fieldBlock("Lumber", "resources.current.lumber"),
    fieldBlock("Stone", "resources.current.stone"),
    fieldBlock("Ore", "resources.current.ore"),
    fieldBlock("Gold", "resources.current.gold")
  ]));

  wrap.appendChild(el("h3", {}, "City Production (per hour)"));
  wrap.appendChild(el("div", { class: "field-row" }, [
    fieldBlock("Food/hr", "resources.cityProduction.food"),
    fieldBlock("Lumber/hr", "resources.cityProduction.lumber"),
    fieldBlock("Stone/hr", "resources.cityProduction.stone"),
    fieldBlock("Ore/hr", "resources.cityProduction.ore")
  ]));

  wrap.appendChild(el("h3", {}, "Extra Materials Bonuses (%, additive)"));
  wrap.appendChild(el("div", { class: "field-row" }, [
    fieldBlock("General Bonus %", "resources.generalBonus"),
    fieldBlock("General Gear Bonus %", "resources.generalGearBonus"),
    fieldBlock("Subordinate City Bonus %", "resources.subordinateCityBonus"),
    fieldBlock("Monarch Talent Bonus %", "resources.monarchTalentBonus")
  ]));

  wrap.appendChild(el("h3", {}, "Marches (six, gathering simultaneously)"));
  const body = el("div", { class: "table-scroll" });
  const table = el("table", { class: "grid-table" });
  table.appendChild(el("thead", {}, el("tr", {}, [
    el("th", {}, "March"), el("th", {}, "Active"), el("th", {}, "Resource"), el("th", {}, "Tile Lvl"),
    el("th", {}, "Food/hr"), el("th", {}, "Lumber/hr"), el("th", {}, "Stone/hr"), el("th", {}, "Ore/hr")
  ])));
  const tbody = el("tbody");
  state.resources.marches.forEach((m, i) => {
    const base = `resources.marches.${i}`;
    const activeCb = el("input", { type: "checkbox", "data-bind": `${base}.active` });
    const tileSelect = el("select", { "data-bind": `${base}.tileLevel` });
    RESOURCE_TILES.forEach(t => tileSelect.appendChild(el("option", { value: t.level }, `Lvl ${t.level}`)));
    tbody.appendChild(el("tr", {}, [
      el("td", {}, String(m.id)),
      el("td", {}, activeCb),
      el("td", {}, selectInput(`${base}.resource`, GATHERING_RESOURCES)),
      el("td", {}, tileSelect),
      el("td", {}, numInput(`${base}.foodRate`, { min: 0 })),
      el("td", {}, numInput(`${base}.lumberRate`, { min: 0 })),
      el("td", {}, numInput(`${base}.stoneRate`, { min: 0 })),
      el("td", {}, numInput(`${base}.oreRate`, { min: 0 }))
    ]));
  });
  table.appendChild(tbody);
  body.appendChild(table);
  wrap.appendChild(body);
  wrap.appendChild(el("p", { class: "small-note" },
    "Only the rate for a march's Assigned Resource is used. Marches gather simultaneously, so overall gathering time is set by the slowest (limiting) resource — never the sum of all four."));
  return wrap;
}

function fieldBlock(labelText, bindPath, opts = {}) {
  const wrap = el("div");
  wrap.appendChild(el("label", {}, labelText));
  wrap.appendChild(numInput(bindPath, opts));
  return wrap;
}

function buildPlanningSettingsSection() {
  const wrap = el("div");
  wrap.appendChild(el("div", { class: "field-row" }, [
    fieldBlock("Attack Importance (0-1)", "cfg.atkImportance"),
    fieldBlock("Defense Importance (0-1)", "cfg.defImportance"),
    fieldBlock("HP Importance (0-1)", "cfg.hpImportance"),
    fieldBlock("Debuff Importance Multiplier", "cfg.debuffMult")
  ]));
  wrap.appendChild(el("div", { class: "field-row" }, [
    fieldBlock("Exposure Influence (0-1)", "cfg.exposureInfluence"),
    fieldBlock("Cost Weight (0-1+)", "cfg.costWeight"),
    fieldBlock("Gold Resource Weight Multiplier", "cfg.goldWeight"),
    fieldBlock("Layer Balance Sensitivity", "cfg.layerBalanceSensitivity")
  ]));
  wrap.appendChild(el("div", { class: "field-row" }, [
    fieldBlock("Snowball Weight (0-1+)", "cfg.snowballWeight"),
    fieldBlock("Bottleneck Weight (0-1+)", "cfg.bottleneckWeight"),
    fieldBlock("Maximum Recommendations", "cfg.maxRecommendations"),
    fieldBlock("Minimum Meaningful Score", "cfg.minScore", { step: "0.001" })
  ]));
  wrap.appendChild(el("div", { class: "field-row" }, [
    fieldBlock("Sequential Roadmap Steps", "cfg.roadmapSteps"),
    fieldBlock("Maximum Troop Increment", "cfg.maxTroopIncrement"),
    fieldBlock("Minimum Troop Increment", "cfg.minTroopIncrement"),
    fieldBlock("Default Increment % of Gap (0-1)", "cfg.defaultIncrementPct", { step: "0.01" })
  ]));
  wrap.appendChild(el("div", { class: "field-row" }, [
    fieldBlock("Max Buff Increment Steps/Milestone", "cfg.maxBuffIncrementSteps")
  ]));
  wrap.appendChild(el("h3", {}, "Available Resources (optional — enables the bottleneck factor)"));
  wrap.appendChild(el("div", { class: "field-row" }, [
    fieldBlock("Available Food", "cfg.available.food", { nullable: true }),
    fieldBlock("Available Lumber", "cfg.available.lumber", { nullable: true }),
    fieldBlock("Available Stone", "cfg.available.stone", { nullable: true }),
    fieldBlock("Available Ore", "cfg.available.ore", { nullable: true }),
    fieldBlock("Available Gold", "cfg.available.gold", { nullable: true })
  ]));
  const label = el("label", {}, "Roadmap uses incremental steps");
  const cb = el("input", { type: "checkbox", "data-bind": "cfg.roadmapUsesIncrements" });
  const row = el("div", {}, [cb, el("span", {}, " Simulate the next increment/milestone per roadmap step (unchecked = complete full projects per step)")]);
  wrap.appendChild(label);
  wrap.appendChild(row);
  return wrap;
}

// ============================================================
// RESULTS RENDERING
// ============================================================

function toTroopsArray() {
  const out = [];
  TIERS.forEach(tier => TYPES.forEach(type => {
    const t = state.troopsByTierType[tier][type];
    out.push({ tier, type, actual: Number(t.actual) || 0, goal: Number(t.goal) || 0, weight: Number(t.weight) || 50 });
  }));
  return out;
}

function runPlan() {
  syncFromDOM();
  saveState(state);

  const troops = toTroopsArray();
  const troopCosts = state.troopCosts;
  const paths = state.paths.map(p => ({ ...p }));
  const resourceState = state.resources;
  const gatheringPlan = computeGatheringHourlyPlan(resourceState);
  const cfg = state.cfg;

  const result = computeAllCandidates(troops, troopCosts, paths, cfg, resourceState, gatheringPlan);
  const roadmap = runSequentialRoadmap(troops, troopCosts, paths, cfg, cfg.roadmapSteps, resourceState, gatheringPlan);

  renderResults(result, roadmap);
  document.getElementById("results").scrollIntoView({ behavior: "smooth", block: "start" });
}

function renderResults(result, roadmap) {
  const container = document.getElementById("results");
  container.innerHTML = "";

  if (!result.all.length) {
    container.appendChild(el("div", { class: "empty-state panel" }, [
      el("h2", {}, "No recommendation yet"),
      el("p", {}, "Enter at least one current troop count, or a buff/debuff current and target value, then generate your plan.")
    ]));
    return;
  }

  const top = result.all[0];
  container.appendChild(buildNextActionHero(top));
  container.appendChild(buildTabs(top, result));
  container.appendChild(buildRoadmap(roadmap));
}

function buildNextActionHero(top) {
  const hero = el("div", { class: "hero" });
  hero.appendChild(el("div", { class: "eyebrow" }, "#1 NEXT ACTION"));
  const h2 = el("h2", {}, top.recommendation);
  h2.appendChild(el("span", { class: `badge ${top.priority}` }, top.priority));
  hero.appendChild(h2);

  const incQtyLabel = top.category === "Troops"
    ? (top.nextIncrementQty > 0 ? `+${top.nextIncrementQty.toLocaleString()} troops` : "Full amount (small gap)")
    : (top.milestone ? `+${Math.round(top.milestone.milestoneGain).toLocaleString()} toward target` : "Not available");

  const gatheringLine = top.category === "Troops"
    ? (top.nextIncrementGatheringSummary || "Not available")
    : "Not applicable (Gems + Gold — not gathered)";

  const grid = el("div", { class: "kv-grid" }, [
    kv("Current", numFmt(top.current)),
    kv("Next Increment", incQtyLabel),
    kv("Result After Increment", numFmt(top.nextIncrementProgressAfter)),
    kv("Increment Cost", top.nextIncrementCostSummary || "Not available"),
    kv("Gathering Time", gatheringLine),
    kv("Confidence", top.confidenceLabel)
  ]);
  hero.appendChild(grid);

  hero.appendChild(el("h3", {}, "Why this is #1"));
  hero.appendChild(el("div", { class: "why-box" }, top.why));

  return hero;
}

function kv(label, value) {
  return el("div", { class: "kv" }, [
    el("div", { class: "label" }, label),
    el("div", { class: "value" }, String(value))
  ]);
}

function numFmt(n) {
  if (n === null || n === undefined || !Number.isFinite(n)) return "—";
  return Math.round(n).toLocaleString();
}

function buildTabs(top, result) {
  const wrap = el("div", { class: "panel" });
  const tabs = el("div", { class: "tabs" });
  const panels = el("div");

  const tabDefs = [
    { id: "next", label: "Next Action", build: () => buildNextActionPanel(top) },
    { id: "progress", label: "Progress", build: () => buildProgressPanel(top) },
    { id: "full", label: "Full Project", build: () => buildFullProjectPanel(top) },
    { id: "list", label: `All Recommendations (${result.all.length})`, build: () => buildAllListPanel(result) }
  ];

  tabDefs.forEach((t, i) => {
    const btn = el("button", { class: `tab-btn${i === 0 ? " active" : ""}` }, t.label);
    btn.addEventListener("click", () => {
      tabs.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      panels.querySelectorAll(".tab-panel").forEach(p => p.classList.remove("active"));
      panels.querySelector(`[data-panel="${t.id}"]`).classList.add("active");
    });
    tabs.appendChild(btn);

    const panel = el("div", { class: `tab-panel${i === 0 ? " active" : ""}`, "data-panel": t.id }, t.build());
    panels.appendChild(panel);
  });

  wrap.appendChild(tabs);
  wrap.appendChild(panels);
  return wrap;
}

function buildNextActionPanel(top) {
  const incQtyLabel = top.category === "Troops"
    ? (top.nextIncrementQty > 0 ? top.nextIncrementQty.toLocaleString() : "Not available")
    : (top.milestone ? `${top.milestone.actionsThisMilestone} action(s)` : "Not available");
  return el("div", {}, [
    el("div", { class: "kv-grid" }, [
      kv("Recommendation", top.recommendation),
      kv("Current Value", numFmt(top.current)),
      kv("Next Increment", incQtyLabel),
      kv("Result After Increment", numFmt(top.nextIncrementProgressAfter)),
      kv("Increment Cost", top.nextIncrementCostSummary || "Not available"),
      kv("Gathering Time", top.category === "Troops" ? (top.nextIncrementGatheringSummary || "Not available") : "Not applicable (Gems + Gold)"),
      kv("Limiting Resource", top.nextIncrementGathering ? capitalize(top.nextIncrementGathering.limitingResource || "None — fully covered") : "Not applicable")
    ]),
    el("h3", {}, "Why"),
    el("div", { class: "why-box" }, top.why)
  ]);
}

function buildProgressPanel(top) {
  const pctGoal = top.target > 0 ? clampPct(top.current / top.target) : 0;
  return el("div", {}, [
    el("div", { class: "kv-grid" }, [
      kv("Current", numFmt(top.current)),
      kv("Next Milestone", numFmt(top.nextIncrementProgressAfter)),
      kv("Final Goal", numFmt(top.target)),
      kv("Remaining Gap", numFmt(top.gap))
    ]),
    el("div", { class: "small-note" }, `${Math.round(pctGoal * 100)}% complete toward final goal`),
    el("div", { class: "progress-track" }, el("div", { class: "progress-fill", style: `width:${pctGoal * 100}%` }))
  ]);
}

function buildFullProjectPanel(top) {
  return el("div", {}, [
    el("div", { class: "kv-grid" }, [
      kv("Final Goal", numFmt(top.target)),
      kv("Full Project Cost", top.fullProjectCostSummary || "Not available"),
      kv("Full Gathering Time", top.category === "Troops" ? (top.fullProjectGatheringSummary || "Not available") : "Not applicable (Gems + Gold)"),
      kv("Confidence", top.confidenceLabel),
      kv("Category", top.category)
    ]),
    el("h3", {}, "Strategic Reason"),
    el("div", { class: "why-box" }, top.why),
    el("p", { class: "small-note" }, "This ranking always runs on the full underlying project — the next increment above is generated only after the #1 project is chosen, so a tiny cheap project can never win purely because it was split smaller.")
  ]);
}

function buildAllListPanel(result) {
  const wrap = el("div", { class: "table-scroll" });
  const table = el("table", { class: "grid-table" });
  table.appendChild(el("thead", {}, el("tr", {}, [
    el("th", {}, "#"), el("th", {}, "Priority"), el("th", {}, "Recommendation"), el("th", {}, "Category"),
    el("th", {}, "Gap"), el("th", {}, "Cost"), el("th", {}, "Confidence")
  ])));
  const tbody = el("tbody");
  result.all.forEach((c, i) => {
    tbody.appendChild(el("tr", {}, [
      el("td", {}, String(i + 1)),
      el("td", {}, el("span", { class: `badge ${c.priority}` }, c.priority)),
      el("td", {}, c.recommendation),
      el("td", {}, c.category),
      el("td", {}, numFmt(c.gap)),
      el("td", {}, c.estimatedCostSummary),
      el("td", {}, c.confidenceLabel)
    ]));
  });
  table.appendChild(tbody);
  wrap.appendChild(table);
  return wrap;
}

function buildRoadmap(roadmap) {
  const wrap = el("div", { class: "panel" });
  wrap.appendChild(el("h2", {}, "Sequential Roadmap"));
  wrap.appendChild(el("p", { class: "small-note" },
    "Simulates your #1 recommendation, updates a hypothetical copy of your account state, recalculates, picks the next step, and repeats. Your entered data is never modified by this simulation."));
  if (!roadmap.length) {
    wrap.appendChild(el("p", {}, "No further steps — nothing left to recommend."));
    return wrap;
  }
  roadmap.forEach(r => {
    wrap.appendChild(el("div", { class: "roadmap-item" }, [
      el("div", { class: "roadmap-step" }, String(r.step)),
      el("div", { class: "roadmap-body" }, [
        el("div", { class: "title" }, r.recommendation),
        el("div", { class: "meta" }, `${r.estimatedCost} — ${r.confidence}`),
        r.gatheringSummary ? el("div", { class: "meta" }, r.gatheringSummary) : null
      ])
    ]));
  });
  return wrap;
}

function capitalize(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }
function clampPct(p) { return Math.max(0, Math.min(1, p)); }

// ============================================================
// PAGE ASSEMBLY
// ============================================================

function buildSection(id, title, hint, builder) {
  const details = el("details", { class: "section", id: `section-${id}` });
  const summary = el("summary", {}, [title, el("span", { class: "section-hint" }, hint || "")]);
  details.appendChild(summary);
  const body = el("div", { class: "section-body" }, builder());
  details.appendChild(body);
  return details;
}

function init() {
  const form = document.getElementById("planner-form");
  form.appendChild(buildSection("goals-troops", "Current Troops & Goals", "56 tier/type rows", buildTroopsSection));
  form.appendChild(buildSection("troop-costs", "Troop Costs", "per-unit resource cost", buildTroopCostsSection));
  form.appendChild(buildSection("paths", "Defense Goals — Buffs / Debuffs", "24 stat rows, Gems + Gold only", buildPathsSection));
  form.appendChild(buildSection("resources", "Resource Inventory & Gathering", "balances, production, 6 marches", buildResourcesSection));
  form.appendChild(buildSection("settings", "Planning Settings", "advanced — optional", buildPlanningSettingsSection));

  syncToDOM();

  document.getElementById("generate-btn").addEventListener("click", runPlan);
  document.getElementById("save-btn").addEventListener("click", () => {
    syncFromDOM();
    saveState(state);
    flashNotice("Setup saved locally in this browser.");
  });
  document.getElementById("reset-btn").addEventListener("click", () => {
    if (!confirm("Reset all inputs to defaults? This clears your locally saved setup.")) return;
    clearState();
    state = buildDefaultState();
    document.getElementById("planner-form").innerHTML = "";
    init();
  });
  document.getElementById("export-btn").addEventListener("click", () => {
    syncFromDOM();
    exportStateAsFile(state);
  });
  document.getElementById("import-input").addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) return;
    importStateFromFile(file, (parsed, err) => {
      if (err) { alert("Could not read that file as valid JSON."); return; }
      state = Object.assign(buildDefaultState(), parsed);
      saveState(state);
      document.getElementById("planner-form").innerHTML = "";
      init();
      flashNotice("Configuration imported.");
    });
    e.target.value = "";
  });
}

function flashNotice(msg) {
  const bar = document.getElementById("notice-bar");
  bar.textContent = msg;
  bar.style.display = "block";
  clearTimeout(flashNotice._t);
  flashNotice._t = setTimeout(() => { bar.style.display = "none"; }, 3000);
}

init();
