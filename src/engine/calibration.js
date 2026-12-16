import { INDUSTRY_PROFILES } from '../data/industryProfiles.js';

/**
 * Progressive confidence badge & elasticity spread (sigma) based on days_active.
 */
export function getConfidenceProfile(daysActive = 1, forceLow = false) {
  const days = Math.max(0, Number(daysActive) || 0);

  if (forceLow) {
    return {
      daysActive: days,
      badge: 'Estimate (Low)',
      sigma: 0.35,
      forcedLow: true,
    };
  }

  if (days > 60) {
    return {
      daysActive: days,
      badge: 'Trained on Your Shop',
      sigma: 0.10,
      forcedLow: false,
    };
  }

  if (days >= 15) {
    return {
      daysActive: days,
      badge: 'Calibrating',
      sigma: 0.20,
      forcedLow: false,
    };
  }

  return {
    daysActive: days,
    badge: 'Estimate',
    sigma: 0.35,
    forcedLow: false,
  };
}

/**
 * Progressive shrinkage blend between industry default and shop-observed value:
 * W = n / (n + 14), active_val = (1 - W) * industry_default + W * observed_val
 */
export function computeShrinkageBlend(industryDefault, observedVal, loggedDays = 0) {
  const n = Math.max(0, Number(loggedDays) || 0);
  const weight = n / (n + 14);
  return (1 - weight) * Number(industryDefault) + weight * Number(observedVal);
}

/**
 * Decision Memory feedback loop:
 * E_obs = ln(Q_actual / Q_counterfactual) / ln(P_new / P_0)
 * Clamped to [-3.5, -0.2]
 * Smooth update: new_effective = 0.7 * current_effective + 0.3 * clamped_E_obs
 */
export function calibrateFromDecision({ shopContext, decision, actual14dUnits, fallbackBaselineUnits = 10 }) {
  const profile = INDUSTRY_PROFILES[shopContext?.shop_type] || INDUSTRY_PROFILES.kirana;
  const eInd = profile.E_ind;
  const currentModifier = Math.max(0.3, Math.min(2.0, Number(shopContext?.shop_elasticity_modifier) || 1.0));

  const p0 = Math.max(0.01, Number(decision?.old_price) || 1);
  const pNew = Math.max(0.01, Number(decision?.new_price) || p0);
  const qActual = Math.max(0.1, Number(actual14dUnits) || 0.1);
  const qCounterfactual = Math.max(
    0.1,
    Number(decision?.q_counterfactual || decision?.predicted_band?.q_base || fallbackBaselineUnits) || 1
  );

  if (Math.abs(pNew - p0) < 0.01) {
    return {
      eObs: null,
      clampedEObs: null,
      newModifier: currentModifier,
      newEffectiveE: currentModifier * eInd,
    };
  }

  const rawEObs = Math.log(qActual / qCounterfactual) / Math.log(pNew / p0);
  const clampedEObs = Math.max(-3.5, Math.min(-0.2, rawEObs));

  const currentEffective = currentModifier * eInd;
  const newEffective = 0.7 * currentEffective + 0.3 * clampedEObs;
  const newModifier = Number(Math.max(0.3, Math.min(2.0, newEffective / eInd)).toFixed(4));

  return {
    eObs: rawEObs,
    clampedEObs,
    newModifier,
    newEffectiveE: newEffective,
  };
}
