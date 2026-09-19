/************************************************************
 * EVONY DEFENSE ACTION PLANNER — CALCULATION ENGINE
 * Ported from Evony_Defense_Action_Planner_v5_4.gs
 *
 * Every score produced by this engine is a PLANNING HEURISTIC,
 * not an official Evony combat formula. Nothing here claims to
 * calculate real battle outcomes, and nothing here claims to be
 * an authoritative Evony cost table.
 *
 * This module is a pure function library: it never touches the
 * DOM, localStorage, or any spreadsheet. It is intentionally kept
 * calculation-only so it can be tested independently of the UI
 * (see /tests) and reused unchanged between the browser app and
 * the Node test runner.
 ************************************************************/

import {
  TYPES, STATS, MAX_TIER_TYPE_WEIGHT,
  COST_SOURCE_VERIFIED, COST_SOURCE_MISSING,
  RESOURCE_TILES, GATHERING_RESOURCES, RATE_FIELD_BY_RESOURCE
} from "./data.js";

// ============================================================
// TIME FORMATTING
// Formats a total-seconds duration into human-readable units,
// largest-to-smallest, expressing the FULL remaining duration
// (never collapsed into a single rounded/decimal unit).
// ============================================================
export function formatDuration(totalSeconds) {
  if (totalSeconds === null || totalSeconds === undefined || totalSeconds === "") {
    return "Not available";
  }
  const n = Number(totalSeconds);
  if (!Number.isFinite(n)) return "Not available";
  if (n < 0) return "Not available";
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
// INCREMENT / MILESTONE CALCULATION
// ============================================================

export function computeTroopIncrement(remaining, cfg) {
  if (!Number.isFinite(remaining) || remaining <= 0) return 0;
  const byPercent = Math.ceil(remaining * cfg.defaultIncrementPct);
  let increment = Math.min(byPercent, cfg.maxTroopIncrement);
  increment = Math.max(increment, cfg.minTroopIncrement);
  increment = Math.min(increment, remaining); // never recommend more than what's left
  return Math.max(0, Math.round(increment));
}

export function computeBuffMilestone(path, bc, cfg) {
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
      expectedMilestoneGems = null;
    }
  }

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
// COST CALCULATION — TROOPS
// ============================================================

export function computeTroopCost(remaining, tierCosts, goldWeight) {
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

  return { status: tierCosts.source, lumber, stone, ore, food, gold, trainingSeconds, burden, confidence };
}

// ============================================================
// COST CALCULATION — BUFF / DEBUFF IMPROVEMENT PATHS
// ============================================================

export function computeBuffCost(path) {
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
  const deterministicGoldCost = goldCostKnown ? actionsNeeded * goldCostPerAction : null;

  let probabilityValid = null;
  let expectedGemCost = null;
  let probabilityNote = "";
  if (path.probability === null) {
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
    status, reason, gap, actionsNeeded, overshoot,
    deterministicGemCost, expectedGemCost, deterministicGoldCost,
    probabilityValid, confidence,
    probability: path.probability, probabilityProvided: path.probability !== null
  };
}

// ============================================================
// RANKING COST RESOLUTION FOR BUFF/DEBUFF CANDIDATES
// ============================================================

export function resolveBuffRankingCost(bc, goldWeight) {
  const gw = Number.isFinite(goldWeight) ? goldWeight : 10;
  const goldComponent = (bc.deterministicGoldCost !== null && bc.deterministicGoldCost !== undefined)
    ? bc.deterministicGoldCost * gw : 0;

  if (bc.deterministicGemCost === null || bc.deterministicGemCost === undefined) {
    return { cost: null, basis: "missing" };
  }
  if (bc.probabilityValid === true) {
    return { cost: bc.expectedGemCost + goldComponent, basis: "expected" };
  }
  return { cost: null, basis: "invalid-probability" };
}

// ============================================================
// SCORING HELPERS
// ============================================================

export function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

export function formatCostSummary(costObj) {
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

export function formatGemAmount(n) {
  if (n === null || n === undefined || !Number.isFinite(n)) return null;
  return Math.round(n).toLocaleString();
}

export function buildBuffCostSummary(bc) {
  const gemPart = buildGemCostPart(bc);
  const goldPart = buildGoldCostPart(bc);
  return `${gemPart} | ${goldPart}`;
}

export function buildGemCostPart(bc) {
  if (bc.deterministicGemCost === null || bc.deterministicGemCost === undefined) {
    return "Gem Cost: Cannot currently be calculated";
  }
  const actionsLabel = bc.actionsNeeded !== null ? ` (${bc.actionsNeeded} action${bc.actionsNeeded === 1 ? "" : "s"} needed` : "";

  if (bc.probabilityValid === false) {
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

  const assumedNote = bc.probabilityProvided ? "" : ", probability not entered — assumed guaranteed";
  return `Estimated Gems: ${formatGemAmount(bc.deterministicGemCost)}` + actionsLabel + (actionsLabel ? assumedNote + ")" : "");
}

export function buildGoldCostPart(bc) {
  if (bc.deterministicGoldCost === null || bc.deterministicGoldCost === undefined) {
    return "Gold Cost: Cannot currently be calculated";
  }
  return `Gold: ${Math.round(bc.deterministicGoldCost).toLocaleString()}`;
}

export function confidenceLabel(c) {
  if (c === null || c === undefined) return "Unknown";
  if (c >= 0.95) return "High (verified data)";
  if (c >= 0.75) return "Medium (reference estimate)";
  if (c >= 0.5) return "Low (partial or unconfirmed data)";
  return "Very Low (cost data missing)";
}

export function capitalizeResource(r) {
  return r ? r.charAt(0).toUpperCase() + r.slice(1) : "";
}

// ============================================================
// RESOURCE GATHERING ENGINE
// Ported from the Evony Resource Advisor web app's calculator.
// ============================================================

export function computeGatheringHourlyForResource(resourceKey, marches, bonusMultiplier) {
  const rateField = RATE_FIELD_BY_RESOURCE[resourceKey];
  const relevant = (marches || []).filter(m => m.active && m.resource === resourceKey);

  const marchResults = relevant.map(m => {
    const tile = RESOURCE_TILES.find(t => t.level === m.tileLevel);
    const tileAmount = tile ? tile.resources : 0;
    const speed = Number(m[rateField]) || 0;
    const clearHours = speed > 0 ? tileAmount / speed : 0;
    const returnedResources = tileAmount * bonusMultiplier;
    const effectiveHourlyIncome = clearHours > 0 ? returnedResources / clearHours : 0;
    return { id: m.id, tileLevel: m.tileLevel, tileAmount, gatheringRate: speed, clearHours, returnedResources, effectiveHourlyIncome };
  });

  const totalHourly = marchResults.reduce((sum, m) => sum + m.effectiveHourlyIncome, 0);
  return { marchResults, totalHourly, activeMarches: marchResults.length };
}

export function computeGatheringHourlyPlan(resourceState) {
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

export function computeGatheringTimePlan(required, resourceState, gatheringPlan) {
  const perResource = {};
  let maxSeconds = 0;
  let limitingResource = null;
  let blockedResource = null;

  GATHERING_RESOURCES.forEach(res => {
    const req = Number(required && required[res]) || 0;
    const current = Number(resourceState && resourceState.current && resourceState.current[res]) || 0;
    const shortfall = Math.max(0, req - current);
    const totalHourly = gatheringPlan && gatheringPlan.perResource[res] ? gatheringPlan.perResource[res].totalHourly : 0;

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

export function formatGatheringSummary(gt) {
  if (!gt) return "Predicted Gathering Time: Not available (configure your resources)";
  if (!gt.calculable) {
    const label = gt.limitingResource ? capitalizeResource(gt.limitingResource) : "one or more resources";
    return `Predicted Gathering Time: Cannot currently be calculated (missing/zero gathering+city rate for ${label})`;
  }
  if (gt.overallSeconds === 0) {
    return "Predicted Gathering Time: None needed — current resources already cover this";
  }
  return `Predicted Gathering Time: ${formatDuration(gt.overallSeconds)} | Limiting Resource: ${capitalizeResource(gt.limitingResource)}`;
}

export function buildResourceShortfallLine(gt) {
  if (!gt) return "Not available (configure your resources)";
  return GATHERING_RESOURCES.map(res => {
    const pr = gt.perResource[res];
    return `${capitalizeResource(res)}: need ${Math.round(pr.required).toLocaleString()}, ` +
      `have ${Math.round(pr.current).toLocaleString()}, shortfall ${Math.round(pr.shortfall).toLocaleString()}`;
  }).join(" | ");
}

// ============================================================
// EXPLANATIONS (plain English, generated from actual values)
// ============================================================

export function buildTroopWhy(c, typeCompletion, avgCompletion) {
  const pct = Math.round(c.percentComplete * 100);
  const gapStr = Math.round(c.gap).toLocaleString();
  const typePct = Math.round(typeCompletion[c.type] * 100);
  const avgPct = Math.round(avgCompletion * 100);
  let structural = "";
  if (typeCompletion[c.type] < avgCompletion - 0.05) {
    structural = ` Your ${c.type} layer overall is at ${typePct}% of its goals, below your army's ` +
      `average completion of ${avgPct}%, which makes this a structurally under-built layer, not just a single weak tier.`;
  } else if (typeCompletion[c.type] > avgCompletion + 0.05) {
    structural = ` Your ${c.type} layer overall is already ahead of your army's average completion (${typePct}% vs ${avgPct}%), ` +
      `so this specific tier is flagged mainly because ${c.tier} itself lags behind the rest of that layer.`;
  }
  const costNote = c.cost.burden === null
    ? " Resource cost for this item is not yet configured, so it is being treated as worst-case for ranking purposes rather than free."
    : ` Estimated cost: ${c.estimatedCostSummary} (${c.confidenceLabel}).`;
  return `${c.type} ${c.tier} is at ${pct}% of its goal (${gapStr} troops short). ` +
    `It carries a planning weight of ${c.weightNorm.toFixed(2)} (normalized) in the tier/type table, ` +
    `and represents ${Math.round(c.exposure * 100)}% of your current army by count.${structural}${costNote}`;
}

export function buildBuffWhy(c, exposure) {
  const stat = c.pathRef.stat, cat = c.pathRef.category, type = c.type;
  const pct = c.target > 0 ? Math.round((c.current / c.target) * 100) : 0;
  const role = stat === "Attack" ? "offensive power" : stat === "Defense" ? "damage mitigation" : "survivability (effective HP)";
  const catNote = cat === "Debuff"
    ? `Debuffs reduce the attacker's effectiveness against this troop type, so they contribute to defense even though they aren't a buff on your own troops.`
    : `This is a direct buff to your own troops' ${role}.`;
  let costNote;
  if (c.cost.status === "Cannot currently be calculated") {
    costNote = ` Cost cannot currently be calculated (${c.cost.reason}) — configure this improvement path's cost data to price this item.`;
  } else if (c.cost.overshoot > 0) {
    costNote = ` Estimated cost: ${c.estimatedCostSummary} (${c.confidenceLabel}). Note: the final action overshoots the target by ${c.cost.overshoot.toFixed(2)}.`;
  } else {
    costNote = ` Estimated cost: ${c.estimatedCostSummary} (${c.confidenceLabel}).`;
  }
  return `${type} ${stat} ${cat} is at ${pct}% of your configured target (${Math.round(c.target)}). ${catNote} ` +
    `${type} makes up ${Math.round(exposure * 100)}% of your current army, so improving this stat affects a meaningful share of your defense.${costNote}`;
}

// ============================================================
// CORE ENGINE — pure function of (troopsState, troopCosts,
// pathsState, cfg). Reused by both the main plan generator and
// the sequential roadmap simulation so both use identical logic.
// ============================================================

export function computeAllCandidates(troopsState, troopCosts, pathsState, cfg, resourceState, gatheringPlan) {
  const typeTotals = {};
  TYPES.forEach(t => { typeTotals[t] = { actual: 0, goal: 0 }; });
  troopsState.forEach(t => {
    typeTotals[t.type].actual += t.actual;
    typeTotals[t.type].goal += t.goal;
  });
  const totalArmy = TYPES.reduce((s, t) => s + typeTotals[t].actual, 0);

  const typeShare = {};
  const typeCompletion = {};
  TYPES.forEach(t => {
    typeShare[t] = totalArmy > 0 ? typeTotals[t].actual / totalArmy : 0;
    typeCompletion[t] = typeTotals[t].goal > 0 ? typeTotals[t].actual / typeTotals[t].goal : 0;
  });
  const avgCompletion = TYPES.reduce((s, t) => s + typeCompletion[t], 0) / TYPES.length;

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
    if (bc.gap <= 0) return;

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

  // ---- Buff burden normalization ----
  const buffBurdens = buffCandidates
    .map(c => resolveBuffRankingCost(c.cost, cfg.goldWeight))
    .filter(rc => rc.cost !== null && rc.cost !== undefined)
    .map(rc => rc.cost);
  const maxBuffBurden = Math.max(1, ...(buffBurdens.length ? buffBurdens : [1]));

  // ---- Resource demand totals (for bottleneck), troops only ----
  const demand = { food: 0, lumber: 0, stone: 0, ore: 0, gold: 0 };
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
    const layerBoost = clamp(1 + (avgCompletion - typeCompletion[c.type]) * cfg.layerBalanceSensitivity, 0.6, 1.6);
    const exposureFactor = (1 - cfg.exposureInfluence) + cfg.exposureInfluence * typeShare[c.type];
    const deficiency = c.gap / c.target;

    let normalizedCost, confidence;
    if (c.cost.burden === null) {
      normalizedCost = 1;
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

    // ---- NEXT INCREMENT ----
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

    // ---- RESOURCE GATHERING TIME ----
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
    const layerBoost = clamp(1 + (avgCompletion - typeCompletion[c.type]) * cfg.layerBalanceSensitivity, 0.6, 1.6);
    const exposureFactor = (1 - cfg.exposureInfluence) + cfg.exposureInfluence * typeShare[c.type];
    const deficiency = c.target > 0 ? c.gap / c.target : 0;

    const rankCost = resolveBuffRankingCost(c.cost, cfg.goldWeight);
    let normalizedCost;
    if (rankCost.cost !== null && rankCost.cost !== undefined) {
      normalizedCost = Math.log10(rankCost.cost + 1) / Math.log10(maxBuffBurden + 1);
    } else if (rankCost.basis === "invalid-probability") {
      normalizedCost = 1;
    } else {
      normalizedCost = 0.5;
    }
    const costDivisor = 1 + cfg.costWeight * normalizedCost;

    const snowballFactor = clamp(
      1 + cfg.snowballWeight * typeShare[c.type] * Math.max(0, (avgCompletion - typeCompletion[c.type]) + 0.1),
      1, 1.8
    );

    const bottleneckFactor = 1;
    const confidenceFactor = clamp(0.4 + 0.6 * c.cost.confidence, 0.4, 1.0);

    c.score = (deficiency * c.weightNorm * layerBoost * exposureFactor * snowballFactor * bottleneckFactor * confidenceFactor) / costDivisor;
    c.normalizedCost = normalizedCost;
    c.costBasis = rankCost.basis;
    c.confidence = c.cost.confidence;
    c.confidenceLabel = confidenceLabel(c.cost.confidence);
    c.exposure = typeShare[c.type];
    c.recommendation = `${c.pathRef.category === "Debuff" ? "Increase" : "Improve"} ${c.type} ${c.pathRef.stat} ${c.pathRef.category}`;
    c.estimatedCostSummary = buildBuffCostSummary(c.cost);
    c.why = buildBuffWhy(c, typeShare[c.type]);

    // ---- NEXT INCREMENT ----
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

    c.fullProjectGathering = null;
    c.nextIncrementGathering = null;
    c.fullProjectGatheringSummary = "Not applicable (Gems + Gold — not gathered)";
    c.nextIncrementGatheringSummary = "Not applicable (Gems + Gold — not gathered)";
  });

  let all = troopCandidates.concat(buffCandidates)
    .filter(c => c.score >= cfg.minScore)
    .sort((a, b) => b.score - a.score);

  const total = all.length;
  all.forEach((c, i) => {
    const pct = total > 0 ? i / total : 0;
    c.priority = pct < 0.15 ? "Critical" : pct < 0.5 ? "High" : pct < 0.85 ? "Medium" : "Low";
  });

  all = all.slice(0, cfg.maxRecommendations);

  const troopOnly = all.filter(c => c.category === "Troops");
  const sortedByScore = troopOnly.slice().sort((a, b) => b.score - a.score);
  const medianScore = sortedByScore.length ? sortedByScore[Math.floor(sortedByScore.length / 2)].score : 0;
  const cheap = troopOnly.filter(c => c.score >= medianScore && c.normalizedCost <= 0.5)
    .sort((a, b) => a.normalizedCost - b.normalizedCost);
  const longTerm = troopOnly.filter(c => Number(c.tier.replace("T", "")) >= 8 && c.score >= cfg.minScore)
    .sort((a, b) => b.score - a.score);

  const cannotCalculate = all.filter(c => c.cost.status === "Cannot currently be calculated");

  return { all, cheap, longTerm, cannotCalculate, typeShare, typeCompletion, avgCompletion, bottleneckResource };
}

export function sumCost(cost, goldWeight) {
  return (cost.lumber || 0) + (cost.stone || 0) + (cost.ore || 0) + (cost.food || 0) + (cost.gold || 0) * goldWeight;
}

// ============================================================
// SEQUENTIAL ROADMAP SIMULATION
// (never mutates the caller's arrays — deep-clones state first)
// ============================================================

export function runSequentialRoadmap(troops, troopCosts, paths, cfg, steps, resourceState, gatheringPlan) {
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
          confidence: top.confidenceLabel, why: top.why, incremental: true
        });
      } else {
        entry.actual = entry.goal;
        roadmap.push({
          step: i, category: top.category,
          recommendation: `${top.recommendation} — FULL PROJECT (final goal)`,
          estimatedCost: top.fullProjectCostSummary || top.estimatedCostSummary,
          gatheringSummary: top.fullProjectGatheringSummary || "",
          confidence: top.confidenceLabel, why: top.why, incremental: false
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
          confidence: top.confidenceLabel, why: top.why, incremental: true
        });
      } else {
        entry.current = entry.target;
        roadmap.push({
          step: i, category: top.category,
          recommendation: `${top.recommendation} — FULL PROJECT (final goal)`,
          estimatedCost: top.fullProjectCostSummary || top.estimatedCostSummary,
          gatheringSummary: "Not applicable (Gems + Gold — not gathered)",
          confidence: top.confidenceLabel, why: top.why, incremental: false
        });
      }
    }
  }
  return roadmap;
}
