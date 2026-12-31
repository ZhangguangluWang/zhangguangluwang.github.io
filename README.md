# Lulu Wang · Strategy & Analytics

[Open the portfolio](https://zhangguangluwang.github.io/) · [中文版](https://zhangguangluwang.github.io/?lang=zh)

Explore three business decisions. Change the assumptions, compare the outcomes and check the results with Python or SQL.

| Case | Try this | What changes |
| --- | --- | --- |
| [Customer matching](https://zhangguangluwang.github.io/#matching) | Raise the score cutoff from 85 to 90 | One false merge is avoided. Two more pairs require review. |
| [Investment risk](https://zhangguangluwang.github.io/#investment) | Hold adoption at 70% and set first-year cost to $120,000 | The model breaks even in 59.25% of 10,000 seeded draws. The analytical probability is 59.07%. |
| [Pricing strategy](https://zhangguangluwang.github.io/#pricing) | Set demand sensitivity to 1.5 and variable cost to $55 | A price of $83 maximizes revenue. A price of $111 maximizes contribution. |

All inputs and labels are synthetic. The web implementation was developed with AI assistance. The figures illustrate the examples only.

## Explore locally

Open [index.html](index.html) in a modern browser or run a static server from this folder.

```sh
python3 -m http.server 8080 --bind 127.0.0.1
```

Visit `http://127.0.0.1:8080/`. Use `#matching`, `#investment` or `#pricing` for a specific case. Add `?lang=zh` before the fragment to start in Chinese. All calculations run in the browser. The page does not collect or transmit inputs.

## Reproduce the results

Use Node.js 20+ and Python 3.10+ with SQLite support. No additional packages are needed.

```sh
node tests/models.test.js
python3 analysis/checks.py
```

- [JavaScript models](models.js) implement the scoring decision, fixed-seed simulation and whole-dollar price search.
- [Tests](tests/models.test.js) cover label counts, boundary values, distribution checks, price optima and browser parity.
- [Python checks](analysis/checks.py) independently recalculate the examples and compare the simulation to a triangular distribution.
- [SQL example](analysis/review.sql) uses a 16-pair fixture to audit three thresholds. Precision is undefined if no records merge.

## What each result can tell us

**Customer matching.** A higher cutoff can reduce mistakes while adding work. The example starts with scores. It does not estimate those scores from raw data. A production decision would require a representative labeled sample, error costs and available review capacity.

**Investment risk.** The simulation varies a savings multiplier around a fixed adoption level. Its assumed range drives the tails. The chance of breaking even is conditional on the inputs.

**Pricing strategy.** Demand is linear within the modeled range and capped at 1,300 units. Contribution excludes fixed costs. A price decision would require evidence on demand response and costs.

## 中文说明

三个案例分别讨论客户匹配与人工复核、投资回本概率，以及定价与贡献利润。打开网页后可以调整参数，在「方法、验证和适用范围」里查看模型假设。所有数字均为演示数据。网页代码由 AI 辅助实现，计算结果可通过上方的 Python、SQL 和 JavaScript 文件复核。
