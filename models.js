const Models = (() => {
  'use strict';

  function check(value, min, max, field) {
    if (!Number.isFinite(value) || value < min || value > max) {
      throw new RangeError(field + ' must be between ' + min + ' and ' + max);
    }
  }

  // Each synthetic pair has a similarity score and a known match label.
  const pairs = Object.freeze([
    [99,1], [97,1], [95,1], [94,1], [92,1], [90,1], [89,0], [86,1],
    [83,1], [80,0], [79,1], [76,0], [71,0], [68,1], [63,0], [56,0]
  ].map(Object.freeze));

  function matching(threshold) {
    check(threshold, 50, 100, 'Threshold');
    let accepted = 0, correct = 0;
    for (const [score, same] of pairs) {
      if (score < threshold) continue;
      accepted++;
      correct += same;
    }
    return {
      accepted, review: pairs.length - accepted, errors: accepted - correct,
      correct, precision: accepted ? correct / accepted : null
    };
  }

  // Averaging two independent uniform draws gives a triangular distribution.
  // Reuse the same 10,000 draws so changing an assumption isolates its effect.
  function sampleMultipliers() {
    let seed = 314159;
    function uniform() {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    return Array.from({length: 10000}, () => 0.5 + (uniform() + uniform()) / 2)
      .sort((a, b) => a - b);
  }
  const multipliers = sampleMultipliers();

  function simulation(adoption, cost) {
    check(adoption, 0, 100, 'Adoption');
    check(cost, 0, 250000, 'Cost');
    const benefit = 180000 * adoption / 100;
    const net = multipliers.map(m => benefit * m - cost);
    let low = net[0], high = net[net.length - 1];
    // Keep all 32 intervals nonempty in width even at zero adoption.
    if (high - low < 1e-7) {
      low -= 16;
      high += 16;
    }
    const edges = Array.from({length: 33}, (_, i) => low + (high - low) * i / 32);
    edges[32] = high;
    const bins = edges.slice(0, 32).map((lo, i) => ({lo, hi: edges[i + 1], count: 0}));
    let bin = 0, total = 0, nonnegative = 0;
    for (const v of net) {
      // Sorted draws allow one pass. Only the last interval includes its upper bound.
      while (bin < 31 && v >= bins[bin].hi) bin++;
      bins[bin].count++;
      total += v;
      if (v >= 0) nonnegative++;
    }
    // Nearest-rank percentiles, with the break-even probability in percent.
    return {
      p10: net[999], p50: net[4999], p90: net[8999],
      chance: nonnegative / 100, mean: total / net.length, bins
    };
  }

  function pricing(price, sensitivity, unitCost) {
    check(price, 60, 150, 'Price');
    if (!Number.isInteger(price)) throw new RangeError('Price must be a whole dollar amount');
    check(sensitivity, 0.5, 3, 'Sensitivity');
    check(unitCost, 0, 100, 'Unit cost');
    const curve = [];
    let best, highestRevenue;
    // Scan whole dollars in ascending order. Treat numerical roundoff as a tie.
    function exceeds(a, b) {
      return a - b > 8 * Number.EPSILON * Math.max(1, Math.abs(a), Math.abs(b));
    }
    for (let p = 60; p <= 150; p++) {
      const volume = Math.min(1300, Math.max(0, 1000 - 10 * sensitivity * (p - 100)));
      const point = {price: p, volume, revenue: p * volume, contribution: (p - unitCost) * volume};
      curve.push(point);
      if (!best || exceeds(point.contribution, best.contribution)) best = point;
      if (!highestRevenue || exceeds(point.revenue, highestRevenue.revenue)) highestRevenue = point;
    }
    const current = curve[price - 60];
    return {
      volume: current.volume, revenue: current.revenue, contribution: current.contribution,
      bestPrice: best.price, bestRevenuePrice: highestRevenue.price,
      bestContribution: best.contribution, curve
    };
  }

  return {pairs, matching, simulation, pricing};
})();

if (typeof module !== 'undefined' && module.exports) module.exports = Models;
