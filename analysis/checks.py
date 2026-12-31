"""Reproduce three synthetic scenarios using Python and in-memory SQLite."""

import sqlite3
from contextlib import closing
from pathlib import Path


def check_matching():
    query = Path(__file__).with_name("review.sql").read_text(encoding="utf-8")
    with closing(sqlite3.connect(":memory:")) as db:
        rows = db.execute(query).fetchall()

    # Precision is undefined when no pair is accepted.
    assert rows == [
        (85, 8, 8, 1, 7, 0.875),
        (90, 6, 10, 0, 6, 1.0),
        (100, 0, 16, 0, 0, None),
    ]
    print("Matching on 16 labeled pairs")
    for cutoff, accepted, review, errors, _, precision in rows:
        rate = "n/a" if precision is None else f"{precision:.1%}"
        print(f"  Cutoff {cutoff:3d}   accepted {accepted}   review {review:2d}"
              f"   errors {errors}   precision {rate}")


def break_even(adoption_pct, cost):
    """Probability of nonnegative net benefit with a triangular multiplier."""
    benefit = 180_000 * adoption_pct / 100
    if benefit == 0:
        return 1.0 if cost == 0 else 0.0
    # Integrate the density above the required multiplier on [0.5, 1.5].
    x = cost / benefit
    if x <= 0.5:
        return 1.0
    if x <= 1:
        return 1 - 2 * (x - 0.5) ** 2
    if x < 1.5:
        return 2 * (1.5 - x) ** 2
    return 0.0


def sample_break_even(adoption_pct, cost):
    """Reproduce the demo's fixed uniform draws with integer modular arithmetic."""
    state = 314159

    def uniform():
        nonlocal state
        state = (1664525 * state + 1013904223) % (2**32)
        return state / (2**32)

    benefit = 180_000 * adoption_pct / 100
    draws = (0.5 + (uniform() + uniform()) / 2 for _ in range(10_000))
    return sum(benefit * draw >= cost for draw in draws) / 10_000


def check_simulation():
    assert break_even(0, 0) == 1
    assert break_even(0, 1) == 0
    assert break_even(50, 45_000) == 1
    assert break_even(50, 90_000) == 0.5
    assert break_even(50, 112_500) == 0.125
    assert break_even(50, 135_000) == 0
    exact = break_even(70, 120_000)
    simulated = sample_break_even(70, 120_000)
    assert simulated == 0.5925
    gap_pp = 100 * abs(simulated - exact)
    assert gap_pp <= 1.0, f"Difference exceeds one percentage point: {gap_pp}"
    print("Break-even at 70% adoption and $120,000 cost")
    print(f"  Exact {exact:.2%}   simulated {simulated:.2%}"
          f"   difference {gap_pp:.2f} percentage points")


def volume(price):
    # At sensitivity 1.5, each dollar above $100 reduces demand by 15 units.
    return max(0, min(1_300, 1_000 - 15 * (price - 100)))


def check_pricing():
    cost = 55
    assert volume(60) == 1_300
    assert volume(150) == 250
    assert volume(100) * (100 - cost) == 45_000
    # Ascending prices make max() keep the lower price on ties.
    prices = range(60, 151)
    sales = {p: p * volume(p) for p in prices}
    contribution = {p: sales[p] - cost * volume(p) for p in prices}
    revenue_price = max(prices, key=sales.get)
    contribution_price = max(prices, key=contribution.get)
    assert (revenue_price, sales[revenue_price]) == (83, 104_165)
    assert (contribution_price, contribution[contribution_price]) == (111, 46_760)
    print("Pricing at sensitivity 1.5 and $55 unit cost")
    print(f"  Maximum revenue ${sales[revenue_price]:,} at ${revenue_price}")
    print(f"  Maximum contribution ${contribution[contribution_price]:,} at ${contribution_price}")


if __name__ == "__main__":
    check_matching()
    check_simulation()
    check_pricing()
