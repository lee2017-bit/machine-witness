// Did the corrective action work? Compare near-miss rates before and after it,
// per hour of exposure, with an exact conditional test for two Poisson rates:
// given n = before + after events, under "no change" the after-count follows
// Binomial(n, tAfter / (tBefore + tAfter)). A small lower-tail p-value means the
// after-rate is lower than chance would explain.

export function binomialCdf(x, n, p) {
  if (x < 0) return 0;
  if (x >= n) return 1;
  if (p <= 0) return 1;
  if (p >= 1) return 0;
  const lf = [0];
  for (let i = 1; i <= n; i++) lf[i] = lf[i - 1] + Math.log(i);
  let sum = 0;
  for (let k = 0; k <= x; k++) {
    sum += Math.exp(lf[n] - lf[k] - lf[n - k] + k * Math.log(p) + (n - k) * Math.log(1 - p));
  }
  return Math.min(1, sum);
}

export const VERDICT = {
  EFFECTIVE: 'effective',
  NOT_EFFECTIVE: 'not_effective',
  MONITORING: 'monitoring',
  INSUFFICIENT: 'insufficient_data',
};

export const DEFAULTS = {
  windowDays: 14, // compare 14 days before vs up to 14 days after
  minAfterDays: 7, // no verdict before a week of evidence
  minEvents: 5, // fewer than this in total: say so instead of guessing
  alpha: 0.05,
  minReduction: 0.3, // a statistically real but tiny drop is not "fixed"
};

/**
 * @param {{beforeCount:number, beforeHours:number, afterCount:number, afterHours:number, afterDays:number}} input
 */
export function assessEffectiveness(input, opts = {}) {
  const o = { ...DEFAULTS, ...opts };
  const { beforeCount, beforeHours, afterCount, afterHours, afterDays } = input;
  const beforeRate = beforeHours > 0 ? beforeCount / beforeHours : 0;
  const afterRate = afterHours > 0 ? afterCount / afterHours : 0;
  const reduction = beforeRate > 0 ? 1 - afterRate / beforeRate : 0;
  const n = beforeCount + afterCount;
  const pShare = afterHours / (beforeHours + afterHours || 1);
  const pValue = n > 0 ? binomialCdf(afterCount, n, pShare) : 1;
  const base = {
    beforeCount,
    afterCount,
    beforeRatePer100h: round(beforeRate * 100),
    afterRatePer100h: round(afterRate * 100),
    reduction: round(reduction),
    pValue: round(pValue, 4),
  };

  if (afterDays < o.minAfterDays) {
    return { ...base, verdict: VERDICT.MONITORING, reason: `Only ${afterDays} of ${o.minAfterDays} days of after-action evidence so far.` };
  }
  if (n < o.minEvents) {
    return { ...base, verdict: VERDICT.INSUFFICIENT, reason: `Only ${n} events in both windows; too few to tell a real change from chance.` };
  }
  if (pValue < o.alpha && reduction >= o.minReduction) {
    return { ...base, verdict: VERDICT.EFFECTIVE, reason: `Rate fell ${pct(reduction)} (${fmtP(base.pValue)}). The drop is larger than chance explains.` };
  }
  if (afterDays < o.windowDays) {
    return { ...base, verdict: VERDICT.MONITORING, reason: `No clear drop yet (${pct(reduction)}, ${fmtP(base.pValue)}); keep watching until day ${o.windowDays}.` };
  }
  return { ...base, verdict: VERDICT.NOT_EFFECTIVE, reason: `After ${afterDays} days the rate ${change(reduction)} (${fmtP(base.pValue)}). The action did not measurably reduce near misses.` };
}

function round(v, d = 2) {
  const f = 10 ** d;
  return Math.round(v * f) / f;
}

function change(reduction) {
  if (Math.abs(reduction) < 0.05) return 'is unchanged';
  return reduction > 0 ? `fell only ${pct(reduction)}` : `rose ${pct(-reduction)}`;
}

function fmtP(p) {
  return p < 0.001 ? 'p<0.001' : `p=${p}`;
}

function pct(r) {
  return `${Math.round(r * 100)}%`;
}
