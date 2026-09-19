/************************************************************
 * EVONY DEFENSE ACTION PLANNER — DATA
 * Ported from Evony_Defense_Action_Planner_v5_4.gs
 *
 * These are the SAME data structures/values that shipped in the
 * v5.4 Google Apps Script. Nothing here has been invented — every
 * seed value, tier/type weight, and resource-tile amount is copied
 * verbatim from the source file. Values marked "Reference Estimate"
 * in the source remain fully user-editable in this web version too.
 ************************************************************/

export const TIERS = [
  "T1","T2","T3","T4","T5","T6","T7","T8","T9","T10","T11","T12","T13","T14"
];
export const TYPES = ["Siege","Cavalry","Ranger","Infantry"];
export const STATS = ["Attack","Defense","Hitpoints"];
export const PATH_CATEGORIES = ["Buff","Debuff"];

export const COST_SOURCE_VERIFIED = "Verified Game Value";
export const COST_SOURCE_REFERENCE = "Reference Estimate";
export const COST_SOURCE_MISSING = "Missing / Not Configured";
export const COST_SOURCE_OPTIONS = [COST_SOURCE_VERIFIED, COST_SOURCE_REFERENCE, COST_SOURCE_MISSING];

// Default goal counts. Purely a starting planning target — fully editable.
export const DEFAULT_GOALS = {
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

// Tier/type combat weight — PLANNING HEURISTIC, not an official Evony value.
export const TIER_TYPE_WEIGHT = {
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
export const MAX_TIER_TYPE_WEIGHT = 120; // normalizer, not a game constant

// Seed per-troop resource costs: [Lumber, Stone, Ore, Food, Gold].
// REFERENCE ESTIMATES ONLY — fully overwritable by the player.
export const TROOP_COSTS_SEED = {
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

// Resource Advisor tile table — levels 1-18.
export const RESOURCE_TILES = [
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

export const GATHERING_RESOURCES = ["food", "lumber", "stone", "ore"];
export const RATE_FIELD_BY_RESOURCE = {
  food: "foodRate", lumber: "lumberRate", stone: "stoneRate", ore: "oreRate"
};

export const RESOURCES_MARCH_COUNT = 6;

// Default planning-settings config — mirrors DEFENSE_Control defaults.
export function defaultConfig() {
  return {
    refTarget: 1000,
    atkImportance: 0.8,
    defImportance: 1.0,
    hpImportance: 1.0,
    debuffMult: 1.1,
    exposureInfluence: 0.5,
    costWeight: 0.5,
    goldWeight: 10,
    layerBalanceSensitivity: 1.0,
    snowballWeight: 0.4,
    bottleneckWeight: 0.4,
    available: { food: null, lumber: null, stone: null, ore: null, gold: null },
    maxRecommendations: 20,
    minScore: 0.05,
    roadmapSteps: 10,
    maxTroopIncrement: 500000,
    minTroopIncrement: 10000,
    defaultIncrementPct: 0.15,
    maxBuffIncrementSteps: 3,
    roadmapUsesIncrements: true
  };
}
