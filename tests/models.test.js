'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const models = require('../models.js');

function close(value, expected, tolerance = 1e-7) {
  assert.ok(Number.isFinite(value) && Math.abs(value - expected) <= tolerance,
    value + ' differs from ' + expected + ' by more than ' + tolerance);
}

test('Browser and CommonJS interfaces produce identical scenarios', () => {
  const source = fs.readFileSync(path.resolve(__dirname, '..', 'models.js'), 'utf8');
  const browser = vm.runInNewContext(source + '\nModels', Object.create(null));
  for (const [name, args] of [['matching', [85]], ['simulation', [70, 120000]], ['pricing', [100, 1.5, 55]]]) {
    assert.deepEqual(structuredClone(browser[name](...args)), models[name](...args));
  }
});

test('The score threshold includes equality and partitions the sample at every setting', () => {
  const matches = [68, 79, 83, 86, 90, 92, 94, 95, 97, 99];
  const nonmatches = [56, 63, 71, 76, 80, 89];
  assert.equal(models.pairs.length, 16);
  assert.deepEqual(models.pairs.filter(p => p[1] === 1).map(p => p[0]).reverse(), matches);
  assert.deepEqual(models.pairs.filter(p => p[1] === 0).map(p => p[0]).reverse(), nonmatches);
  for (let t = 50; t <= 100; t += 0.5) {
    const correct = matches.filter(v => v >= t).length;
    const errors = nonmatches.filter(v => v >= t).length;
    const accepted = correct + errors;
    assert.deepEqual(models.matching(t), {
      accepted, review: 16 - accepted, errors, correct, precision: accepted ? correct / accepted : null
    });
  }
  assert.deepEqual(models.matching(85), {accepted: 8, review: 8, errors: 1, correct: 7, precision: 0.875});
  assert.deepEqual(models.matching(90), {accepted: 6, review: 10, errors: 0, correct: 6, precision: 1});
  assert.equal(models.matching(100).precision, null);
});

test('Seeded percentiles, mean, break-even count and each histogram interval agree with an integer reference', () => {
  // Reconstruct the draws using integer modular arithmetic instead of a 32-bit multiply.
  let state = 314159n;
  function next() {
    state = (1664525n * state + 1013904223n) % (2n ** 32n);
    return state;
  }
  const net = Array.from({length: 10000}, () => {
    const factor = Number((2n ** 32n) + next() + next()) / (2 ** 33);
    return 126000 * factor - 120000;
  });
  const r = models.simulation(70, 120000);
  assert.equal(r.chance, 59.25);
  assert.equal(r.chance, net.filter(x => x >= 0).length / 100);
  close(r.mean, net.reduce((a, b) => a + b, 0) / 10000);
  net.sort((a, b) => a - b);
  for (const rank of [10, 50, 90]) close(r['p' + rank], net[rank * 100 - 1]);
  assert.equal(r.bins.length, 32);
  close(r.bins[0].lo, net[0]);
  close(r.bins.at(-1).hi, net.at(-1));
  const span = (net.at(-1) - net[0]) / 32;
  for (const [i, bin] of r.bins.entries()) {
    close(bin.hi - bin.lo, span);
    if (i) assert.equal(bin.lo, r.bins[i - 1].hi);
    const count = net.filter(x => x >= bin.lo && (i === 31 ? x <= bin.hi : x < bin.hi)).length;
    assert.equal(bin.count, count);
  }
  models.simulation(25, 200000);
  assert.deepEqual(models.simulation(70, 120000), r);
});

test('Zero adoption has positive-width histogram bins and treats exact break-even as success', () => {
  for (const cost of [0, 1, 250000]) {
    const r = models.simulation(0, cost);
    for (const v of [r.p10, r.p50, r.p90, r.mean]) close(v, -cost);
    assert.equal(r.chance, cost ? 0 : 100);
    assert.equal(r.bins.length, 32);
    assert.ok(r.bins.every(b => b.lo < b.hi));
    assert.equal(r.bins.reduce((a, b) => a + b.count, 0), 10000);
    assert.ok(r.bins.some(b => b.count === 10000 && b.lo <= -cost && -cost < b.hi));
  }
});

test('Seeded break-even probability follows the triangular tail across adoption and cost ranges', () => {
  function tail(x) {
    if (x <= 0.5) return 1;
    if (x >= 1.5) return 0;
    if (x <= 1) return 1 - 2 * (x - 0.5) ** 2;
    return 2 * (1.5 - x) ** 2;
  }
  for (const adoption of [1, 25, 50, 70, 99.5, 100]) {
    const baseline = adoption * 1800;
    let previous = 100;
    for (let cost = 0; cost <= 250000; cost += 5000) {
      const r = models.simulation(adoption, cost);
      assert.ok(r.chance <= previous && r.chance >= 0);
      previous = r.chance;
      close(r.chance, 100 * tail(cost / baseline), 1);
      close(r.mean, baseline - cost, baseline * 0.01);
      assert.ok(r.p10 <= r.p50 && r.p50 <= r.p90);
      assert.equal(r.bins.reduce((s, b) => s + b.count, 0), 10000);
    }
  }
});

test('Whole-dollar pricing agrees with an integer reference at every price and sensitivity step', () => {
  for (let tenths = 5; tenths <= 30; tenths++) {
    for (const cost of [0, 45, 55, 77, 100]) {
      const expected = Array.from({length: 91}, (_, i) => {
        const price = i + 60;
        const volume = Math.min(1300, Math.max(0, 1000 + tenths * (100 - price)));
        const revenue = price * volume;
        return {price, volume, revenue, contribution: revenue - cost * volume};
      });
      const maximum = Math.max(...expected.map(r => r.contribution));
      const revenueMax = Math.max(...expected.map(r => r.revenue));
      const bestPrice = expected.find(r => r.contribution === maximum).price;
      const bestRevenuePrice = expected.find(r => r.revenue === revenueMax).price;
      const curve = models.pricing(100, tenths / 10, cost).curve;
      assert.equal(curve.length, 91);
      expected.forEach((x, i) => {
        const r = models.pricing(x.price, tenths / 10, cost);
        assert.equal(curve[i].price, x.price);
        for (const key of ['volume', 'revenue', 'contribution']) {
          close(curve[i][key], x[key]);
          close(r[key], x[key]);
        }
        assert.equal(r.bestPrice, bestPrice);
        assert.equal(r.bestRevenuePrice, bestRevenuePrice);
        close(r.bestContribution, maximum);
      });
    }
  }
});

test('Pricing preserves fractional volume, caps, negative contribution, ties and distinct optima', () => {
  const sample = models.pricing(100, 1.5, 55);
  assert.deepEqual([sample.volume, sample.revenue, sample.contribution], [1000, 100000, 45000]);
  assert.deepEqual([sample.bestPrice, sample.bestRevenuePrice, sample.bestContribution], [111, 83, 46760]);
  const fractional = models.pricing(101, 1.55, 20.75);
  close(fractional.volume, 984.5);
  close(fractional.contribution, 984.5 * 80.25);
  assert.equal(models.pricing(60, 3, 100).volume, 1300);
  assert.equal(models.pricing(60, 3, 100).contribution, -52000);
  assert.equal(models.pricing(150, 3, 0).volume, 0);
  const tie = models.pricing(100, 1, 1);
  assert.equal(tie.curve[40].contribution, tie.curve[41].contribution);
  assert.equal(tie.bestPrice, 100);
});

test('Invalid inputs never silently become valid scenarios', () => {
  for (const x of [null, undefined, NaN, Infinity, '80', 49, 101]) {
    assert.throws(() => models.matching(x), RangeError);
  }
  for (const args of [[-1, 0], [101, 0], [80, -1], [80, 250001], [80, NaN]]) {
    assert.throws(() => models.simulation(...args), RangeError);
  }
  for (const args of [[59, 2, 0], [151, 2, 0], [69.5, 2, 0], [90, 0.49, 0], [90, 3.1, 0], [90, 1, -1], [90, 1, 101]]) {
    assert.throws(() => models.pricing(...args), RangeError);
  }
});
