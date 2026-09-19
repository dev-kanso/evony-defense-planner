/************************************************************
 * EVONY DEFENSE ACTION PLANNER — NODE TEST SUITE
 *
 * Ports the key validation checks from the v5.4 Apps Script's
 * runValidationTests() into a standalone Node script that runs
 * against the exact same engine.js used by the browser app.
 *
 * Run with:  node tests/run-tests.mjs
 ************************************************************/

import assert from "node:assert/strict";
import {
  computeTroopCost, computeBuffCost, resolveBuffRankingCost,
  computeAllCandidates, runSequentialRoadmap,
  computeTroopIncrement, computeBuffMilestone,
  computeGatheringHourlyPlan, computeGatheringTimePlan,
  formatDuration
} from "../js/engine.js";
import { COST_SOURCE_VERIFIED, COST_SOURCE_REFERENCE, COST_SOURCE_MISSING, TIERS } from "../js/data.js";

let pass = 0, fail = 0;
const failures = [];

function test(name, fn) {
  try {
    fn();
    pass++;
  } catch (e) {
    fail++;
    failures.push({ name, error: e.message });
  }
}

function cfg(overrides = {}) {
  return Object.assign({
    refTarget: 1000, atkImportance: 0.8, defImportance: 1.0, hpImportance: 1.0,
    debuffMult: 1.1, exposureInfluence: 0.5, costWeight: 0.5, goldWeight: 10,
    layerBalanceSensitivity: 1.0, snowballWeight: 0.4, bottleneckWeight: 0.4,
    available: { food: null, lumber: null, stone: null, ore: null, gold: null },
    maxRecommendations: 20, minScore: 0.001, roadmapSteps: 10,
    maxTroopIncrement: 500000, minTroopIncrement: 10000,
    defaultIncrementPct: 0.15, maxBuffIncrementSteps: 3,
    roadmapUsesIncrements: true
  }, overrides);
}

// ============================================================
// 1. Troop cost
// ============================================================
test("1. Troop cost: remaining x per-unit cost, burden includes gold weight", () => {
  const tierCosts = { lumber: 10, stone: 5, ore: 0, food: 2, gold: 1, trainingSeconds: 3, source: COST_SOURCE_VERIFIED, trainingSource: COST_SOURCE_VERIFIED };
  const c = computeTroopCost(100, tierCosts, 10);
  assert.equal(c.lumber, 1000);
  assert.equal(c.stone, 500);
  assert.equal(c.food, 200);
  assert.equal(c.gold, 100);
  assert.equal(c.burden, 1000 + 500 + 0 + 200 + 100 * 10);
  assert.equal(c.trainingSeconds, 300);
});

test("1b. Missing troop cost is never silently zero, treated as worst-case", () => {
  const troops = [{ tier: "T1", type: "Siege", actual: 0, goal: 1000, weight: 100 }];
  const troopCosts = { T1: { Siege: { lumber: 0, stone: 0, ore: 0, food: 0, gold: 0, trainingSeconds: null, source: COST_SOURCE_MISSING, trainingSource: COST_SOURCE_MISSING } } };
  const r = computeAllCandidates(troops, troopCosts, [], cfg());
  const c = r.all.find(x => x.tier === "T1" && x.type === "Siege");
  assert.equal(c.cost.status, COST_SOURCE_MISSING);
  assert.equal(c.normalizedCost, 1);
});

// ============================================================
// 2. Buff/Debuff Gems + Gold
// ============================================================
test("2. Buff/Debuff cost carries both Gems and Gold", () => {
  const path = { type: "Siege", stat: "Attack", category: "Buff", current: 0, target: 100, increment: 10, probability: 1, gemCostPerAction: 5, goldCostPerAction: 2000, status: COST_SOURCE_REFERENCE };
  const bc = computeBuffCost(path);
  assert.equal(bc.deterministicGemCost, 10 * 5);
  assert.equal(bc.deterministicGoldCost, 10 * 2000);
});

// ============================================================
// 3. Probability-adjusted Gem cost
// ============================================================
test("3. Probability-adjusted expected gem cost (25% costs ~4x)", () => {
  const pathA = { type: "Siege", stat: "Attack", category: "Buff", current: 0, target: 100, increment: 10, probability: 1, gemCostPerAction: 100, status: COST_SOURCE_REFERENCE };
  const pathB = { type: "Cavalry", stat: "Attack", category: "Buff", current: 0, target: 100, increment: 10, probability: 0.25, gemCostPerAction: 100, status: COST_SOURCE_REFERENCE };
  const bcA = computeBuffCost(pathA);
  const bcB = computeBuffCost(pathB);
  assert.equal(bcA.deterministicGemCost, bcB.deterministicGemCost);
  assert.ok(Math.abs((bcB.expectedGemCost / bcA.expectedGemCost) - 4) < 0.001);
});

test("3b. Expected (probability-adjusted) gem cost actually drives ranking", () => {
  const pathA = { type: "Siege", stat: "Attack", category: "Buff", current: 0, target: 100, increment: 10, probability: 1, gemCostPerAction: 100, status: COST_SOURCE_REFERENCE };
  const pathB = { type: "Cavalry", stat: "Attack", category: "Buff", current: 0, target: 100, increment: 10, probability: 0.25, gemCostPerAction: 100, status: COST_SOURCE_REFERENCE };
  const r = computeAllCandidates([], {}, [pathA, pathB], cfg());
  const candA = r.all.find(c => c.type === "Siege");
  const candB = r.all.find(c => c.type === "Cavalry");
  assert.ok(candA && candB);
  assert.ok(candB.normalizedCost > candA.normalizedCost, "lower-probability candidate must be normalized as more expensive");
});

// ============================================================
// 4. No resource currencies for Buff/Debuff
// ============================================================
test("4. Buff/Debuff candidates never carry Food/Lumber/Stone/Ore", () => {
  const path = { type: "Siege", stat: "Attack", category: "Buff", current: 0, target: 100, increment: 10, probability: 1, gemCostPerAction: 5, goldCostPerAction: 100, status: COST_SOURCE_REFERENCE };
  const r = computeAllCandidates([], {}, [path], cfg());
  const c = r.all[0];
  assert.equal(c.fullProjectGathering, null);
  assert.equal(c.fullProjectGatheringSummary, "Not applicable (Gems + Gold — not gathered)");
});

// ============================================================
// 5. Six marches / 6. Four independent gathering rates / 7. Assigned resource selects rate / 8. Tile values
// ============================================================
test("5-8. Six marches, four rates, assigned resource selects rate, tile values", () => {
  const resourceState = {
    current: { food: 0, lumber: 0, stone: 0, ore: 0, gold: 0 },
    cityProduction: { food: 0, lumber: 0, stone: 0, ore: 0 },
    generalBonus: 0, generalGearBonus: 0, subordinateCityBonus: 0, monarchTalentBonus: 0,
    marches: [
      { id: 1, active: true, resource: "food", tileLevel: 1, foodRate: 40000, lumberRate: 0, stoneRate: 0, oreRate: 0 },
      { id: 2, active: true, resource: "lumber", tileLevel: 1, foodRate: 0, lumberRate: 40000, stoneRate: 0, oreRate: 0 },
      { id: 3, active: true, resource: "stone", tileLevel: 1, foodRate: 0, lumberRate: 0, stoneRate: 40000, oreRate: 0 },
      { id: 4, active: true, resource: "ore", tileLevel: 1, foodRate: 0, lumberRate: 0, stoneRate: 0, oreRate: 40000 },
      { id: 5, active: false, resource: "food", tileLevel: 1, foodRate: 40000, lumberRate: 0, stoneRate: 0, oreRate: 0 },
      { id: 6, active: true, resource: "food", tileLevel: 2, foodRate: 50000, lumberRate: 0, stoneRate: 0, oreRate: 0 }
    ]
  };
  const plan = computeGatheringHourlyPlan(resourceState);
  // tile level 1 = 40000 resources; at rate 40000/hr -> clearHours = 1 -> hourly income = 40000
  // tile level 2 = 100000 resources; at rate 50000/hr -> clearHours = 2 -> hourly income = 50000
  assert.equal(plan.perResource.food.totalHourly, 40000 + 50000); // march 1 + march 6 (march 5 inactive, excluded)
  assert.equal(plan.perResource.lumber.totalHourly, 40000);
  assert.equal(plan.perResource.stone.totalHourly, 40000);
  assert.equal(plan.perResource.ore.totalHourly, 40000);
  assert.equal(plan.perResource.food.activeMarches, 2);
});

// ============================================================
// 9. Extra Materials bonuses / 10. Monarch Talent bonus
// ============================================================
test("9-10. Extra Materials bonuses (additive) + Monarch Talent bonus affect yield, not speed", () => {
  const marches = [{ id: 1, active: true, resource: "food", tileLevel: 1, foodRate: 40000, lumberRate: 0, stoneRate: 0, oreRate: 0 }];
  const base = computeGatheringHourlyPlan({
    current: {}, cityProduction: {}, generalBonus: 0, generalGearBonus: 0, subordinateCityBonus: 0, monarchTalentBonus: 0, marches
  });
  const boosted = computeGatheringHourlyPlan({
    current: {}, cityProduction: {}, generalBonus: 10, generalGearBonus: 5, subordinateCityBonus: 5, monarchTalentBonus: 10, marches
  });
  assert.equal(boosted.totalBonus, 30);
  assert.equal(boosted.bonusMultiplier, 1.3);
  // clearHours unchanged (rate unchanged) but returned resources scale with bonus -> hourly income scales too
  assert.equal(boosted.perResource.food.totalHourly, base.perResource.food.totalHourly * 1.3);
});

// ============================================================
// 11. Current-resource shortfall / 12. Simultaneous gathering / 13. Limiting resource
// ============================================================
test("11-13. Shortfall, simultaneous gathering (max, not sum), limiting resource", () => {
  const resourceState = {
    current: { food: 1000, lumber: 0, stone: 0, ore: 0, gold: 0 },
    cityProduction: { food: 0, lumber: 0, stone: 0, ore: 0 },
    generalBonus: 0, generalGearBonus: 0, subordinateCityBonus: 0, monarchTalentBonus: 0,
    marches: [
      { id: 1, active: true, resource: "food", tileLevel: 1, foodRate: 40000, lumberRate: 0, stoneRate: 0, oreRate: 0 },
      { id: 2, active: true, resource: "lumber", tileLevel: 1, foodRate: 0, lumberRate: 10000, stoneRate: 0, oreRate: 0 }
    ]
  };
  const plan = computeGatheringHourlyPlan(resourceState);
  const gt = computeGatheringTimePlan({ food: 9000, lumber: 20000, stone: 0, ore: 0 }, resourceState, plan);
  // food shortfall = 8000 @ 40000/hr = 0.2h = 720s ; lumber shortfall = 20000 @ 10000/hr = 2h = 7200s
  assert.equal(gt.perResource.food.shortfall, 8000);
  assert.equal(gt.perResource.lumber.shortfall, 20000);
  assert.equal(gt.limitingResource, "lumber");
  assert.equal(gt.overallSeconds, 7200); // MAX of the two, never the sum (which would be 7920)
});

test("13b. Missing gathering rate with real shortfall is reported as not calculable, never free/instant", () => {
  const resourceState = {
    current: { food: 0, lumber: 0, stone: 0, ore: 0, gold: 0 },
    cityProduction: { food: 0, lumber: 0, stone: 0, ore: 0 },
    generalBonus: 0, generalGearBonus: 0, subordinateCityBonus: 0, monarchTalentBonus: 0, marches: []
  };
  const plan = computeGatheringHourlyPlan(resourceState);
  const gt = computeGatheringTimePlan({ food: 1000, lumber: 0, stone: 0, ore: 0 }, resourceState, plan);
  assert.equal(gt.calculable, false);
  assert.equal(gt.limitingResource, "food");
  assert.equal(gt.overallSeconds, null);
});

// ============================================================
// 14. Increment gathering time / 15. Full-project gathering time
// ============================================================
test("14-15. Increment vs full-project gathering both computed from the same resource state", () => {
  const resourceState = {
    current: { food: 0, lumber: 0, stone: 0, ore: 0, gold: 0 },
    cityProduction: { food: 100000, lumber: 100000, stone: 100000, ore: 100000 },
    generalBonus: 0, generalGearBonus: 0, subordinateCityBonus: 0, monarchTalentBonus: 0, marches: []
  };
  const plan = computeGatheringHourlyPlan(resourceState);
  const troops = [{ tier: "T1", type: "Infantry", actual: 0, goal: 1000, weight: 100 }];
  const troopCosts = { T1: { Infantry: { lumber: 0, stone: 0, ore: 0, food: 160, gold: 0, trainingSeconds: null, source: COST_SOURCE_VERIFIED, trainingSource: COST_SOURCE_MISSING } } };
  const r = computeAllCandidates(troops, troopCosts, [], cfg(), resourceState, plan);
  const c = r.all[0];
  assert.ok(c.fullProjectGathering.overallSeconds >= 0);
  assert.ok(c.nextIncrementGathering.overallSeconds <= c.fullProjectGathering.overallSeconds);
});

// ============================================================
// 16. Human-readable durations
// ============================================================
test("16. Human-readable duration formatting (exact outputs)", () => {
  assert.equal(formatDuration(45), "45 seconds");
  assert.equal(formatDuration(755), "12 minutes, 35 seconds");
  assert.equal(formatDuration(15428), "4 hours, 17 minutes, 8 seconds");
  assert.equal(formatDuration(195243), "2 days, 6 hours, 14 minutes, 3 seconds");
  assert.equal(formatDuration(0), "0 seconds");
  assert.equal(formatDuration(-5), "Not available");
  assert.equal(formatDuration(null), "Not available");
});

// ============================================================
// 17. Full-project ranking (cheap-but-trivial never auto-outranks strategic)
// ============================================================
test("17. Cheap-but-trivial item does not automatically outrank strategic item", () => {
  const troops = [
    { tier: "T1", type: "Siege", actual: 999999, goal: 1000000, weight: 10 },
    { tier: "T14", type: "Cavalry", actual: 0, goal: 1000000, weight: 110 }
  ];
  const troopCosts = {
    T1: { Siege: { lumber: 1, stone: 1, ore: 0, food: 0, gold: 0, trainingSeconds: null, source: COST_SOURCE_VERIFIED, trainingSource: COST_SOURCE_MISSING } },
    T14: { Cavalry: { lumber: 4500, stone: 0, ore: 13500, food: 4500, gold: 200, trainingSeconds: null, source: COST_SOURCE_VERIFIED, trainingSource: COST_SOURCE_MISSING } }
  };
  const r = computeAllCandidates(troops, troopCosts, [], cfg());
  const cheapC = r.all.find(c => c.tier === "T1");
  const strategicC = r.all.find(c => c.tier === "T14");
  assert.ok(!cheapC || !strategicC || strategicC.score >= cheapC.score);
});

// ============================================================
// 18. Next-increment selection
// ============================================================
test("18. Next-increment selection respects min/max/percentage and never exceeds remaining gap", () => {
  const c = cfg();
  assert.equal(computeTroopIncrement(0, c), 0);
  assert.equal(computeTroopIncrement(1000, c), 1000); // 15% of 1000=150, raised to min 10000, then capped back down to the 1000 remaining
  assert.equal(computeTroopIncrement(10000000, c), c.maxTroopIncrement); // 15% of 10M = 1.5M, capped to max 500000
  assert.equal(computeTroopIncrement(5000, c), 5000); // smaller than min -> never exceeds remaining gap itself
});

test("18b. Buff milestone never exceeds Maximum Buff Increment Steps Per Milestone", () => {
  const path = { type: "Siege", stat: "Attack", category: "Buff", current: 0, target: 1000, increment: 10, probability: 1, gemCostPerAction: 5, goldCostPerAction: 100, status: COST_SOURCE_REFERENCE };
  const bc = computeBuffCost(path);
  const m = computeBuffMilestone(path, bc, cfg({ maxBuffIncrementSteps: 3 }));
  assert.equal(m.actionsThisMilestone, 3);
  assert.equal(m.milestoneGain, 30);
});

// ============================================================
// 19. Sequential roadmap
// ============================================================
test("19. Sequential roadmap never mutates original input arrays", () => {
  const troops = [{ tier: "T1", type: "Siege", actual: 0, goal: 1000, weight: 100 }];
  const troopsSnapshot = JSON.parse(JSON.stringify(troops));
  const troopCosts = { T1: { Siege: { lumber: 1, stone: 0, ore: 0, food: 0, gold: 0, trainingSeconds: null, source: COST_SOURCE_REFERENCE, trainingSource: COST_SOURCE_MISSING } } };
  const paths = [{ type: "Siege", stat: "Attack", category: "Buff", current: 0, target: 100, increment: 10, probability: 1, gemCostPerAction: 1, status: COST_SOURCE_REFERENCE }];
  const pathsSnapshot = JSON.parse(JSON.stringify(paths));
  runSequentialRoadmap(troops, troopCosts, paths, cfg(), 5);
  assert.equal(JSON.stringify(troops), JSON.stringify(troopsSnapshot));
  assert.equal(JSON.stringify(paths), JSON.stringify(pathsSnapshot));
});

test("19b. Sequential roadmap actually recalculates step to step (not a static sort)", () => {
  const troops = [
    { tier: "T1", type: "Siege", actual: 0, goal: 100, weight: 100 },
    { tier: "T2", type: "Siege", actual: 0, goal: 100, weight: 100 }
  ];
  const troopCosts = {
    T1: { Siege: { lumber: 1, stone: 0, ore: 0, food: 0, gold: 0, trainingSeconds: null, source: COST_SOURCE_REFERENCE, trainingSource: COST_SOURCE_MISSING } },
    T2: { Siege: { lumber: 1, stone: 0, ore: 0, food: 0, gold: 0, trainingSeconds: null, source: COST_SOURCE_REFERENCE, trainingSource: COST_SOURCE_MISSING } }
  };
  const roadmap = runSequentialRoadmap(troops, troopCosts, [], cfg(), 3);
  assert.ok(roadmap.length >= 2);
  assert.notEqual(roadmap[0].recommendation, roadmap[1].recommendation);
});

// ---- Additional edge cases carried over from the source test suite ----
test("Completed target -> zero gem cost, zero actions", () => {
  const path = { type: "Siege", stat: "Attack", category: "Buff", current: 1000, target: 1000, increment: 10, probability: 1, gemCostPerAction: 5, status: COST_SOURCE_REFERENCE };
  const bc = computeBuffCost(path);
  assert.equal(bc.actionsNeeded, 0);
  assert.equal(bc.status, "Target already reached");
  assert.equal(bc.deterministicGemCost, 0);
});

test("Exceeded target -> gap clamped to 0, not negative", () => {
  const path = { type: "Siege", stat: "Attack", category: "Buff", current: 1500, target: 1000, increment: 10, probability: 1, gemCostPerAction: 5, status: COST_SOURCE_REFERENCE };
  const bc = computeBuffCost(path);
  assert.equal(bc.gap, 0);
});

test("Invalid probability does not produce Infinity/NaN and is flagged", () => {
  const path = { type: "Siege", stat: "Attack", category: "Buff", current: 0, target: 100, increment: 10, probability: 0, gemCostPerAction: 5, status: COST_SOURCE_REFERENCE };
  const bc = computeBuffCost(path);
  assert.equal(bc.probabilityValid, false);
  assert.equal(bc.expectedGemCost, null);
});

test("Zero/negative increment -> cannot be calculated", () => {
  const path1 = { type: "Siege", stat: "Attack", category: "Buff", current: 0, target: 100, increment: 0, probability: 1, gemCostPerAction: 5, status: COST_SOURCE_REFERENCE };
  const path2 = { type: "Siege", stat: "Attack", category: "Buff", current: 0, target: 100, increment: -5, probability: 1, gemCostPerAction: 5, status: COST_SOURCE_REFERENCE };
  assert.equal(computeBuffCost(path1).status, "Cannot currently be calculated");
  assert.equal(computeBuffCost(path2).status, "Cannot currently be calculated");
});

test("Gold cost is never divided by probability (unlike gems)", () => {
  const guaranteed = { type: "Siege", stat: "Attack", category: "Buff", current: 0, target: 100, increment: 10, probability: 1, gemCostPerAction: 100, goldCostPerAction: 5000, status: COST_SOURCE_REFERENCE };
  const lowOdds = { type: "Cavalry", stat: "Attack", category: "Buff", current: 0, target: 100, increment: 10, probability: 0.25, gemCostPerAction: 100, goldCostPerAction: 5000, status: COST_SOURCE_REFERENCE };
  const bcG = computeBuffCost(guaranteed);
  const bcL = computeBuffCost(lowOdds);
  assert.equal(bcG.deterministicGoldCost, bcL.deterministicGoldCost);
  assert.equal(bcG.deterministicGoldCost, 10 * 5000);
});

test("Blank troop data does not throw and still produces candidates", () => {
  const troops = TIERS.map(tier => ({ tier, type: "Infantry", actual: 0, goal: 1000, weight: 100 }));
  const troopCosts = {};
  TIERS.forEach(tier => { troopCosts[tier] = { Infantry: { lumber: 1, stone: 1, ore: 1, food: 1, gold: 0, trainingSeconds: null, source: COST_SOURCE_REFERENCE, trainingSource: COST_SOURCE_MISSING } }; });
  const r = computeAllCandidates(troops, troopCosts, [], cfg());
  assert.equal(r.all.length, TIERS.length);
});

// ============================================================
// Report
// ============================================================
console.log(`\nEvony Defense Action Planner — Node Test Suite`);
console.log(`${pass}/${pass + fail} passed.`);
if (failures.length) {
  console.log("\nFAILED:");
  failures.forEach(f => console.log(`  - ${f.name}\n    ${f.error}`));
  process.exit(1);
} else {
  console.log("All checks passed.");
  process.exit(0);
}
