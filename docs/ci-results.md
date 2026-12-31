# CI performance results

These are the results of the work in [#46](https://github.com/FastMartini/portfolio/issues/46), which made pull requests run only the browser tests they can affect. [ci.md](./ci.md) explains how CI works now.

## Full suite

The original run is the one stored in `scripts/ci/baseline.json`. The latest is the [first weekly run](https://github.com/FastMartini/portfolio/actions/runs/52374021899), on December 28, 2026, which tested `b2bde3b`. The recent median covers the 10 full runs before it.

| Metric | Original | Recent median | Weekly run | Change from original |
| --- | ---: | ---: | ---: | ---: |
| Elapsed seconds | 678 | 616.5 | 604 | -10.9% |
| Runner minutes | 93.65 | 84.23 | 91.05 | -2.8% |
| Test builds | 18 | 3 | 3 | -83.3% |
| Browser jobs | 12 | 12 | 12 | 0% |
| Tests | 1,219 | 1,216 | 1,216 | -0.2% |
| Failed | 0 | 0 | 0 | none |
| Skipped | 60 | 60 | 60 | 0% |
| Flaky | 1 | 1 | 2 | +1 test |

Runner minutes add up the time of every test machine. Elapsed time runs from the start of the first test job to the end of the last, without reporting or deployment.

The weekly run met every budget. It used 8.1% more runner minutes than the recent median, against a limit of 15%. Full runs of the same code vary by a few minutes, so one run does not show a trend.

Both flaky tests passed on a retry. They were the 1440px greeting tests in `tests/trailhead-hero.spec.ts`, one in Firefox and one in WebKit. The cause has not been confirmed.

## Pull requests

Full runs still run every test, so most of the savings are on pull requests that need fewer. Each row is one run, compared with the original full run. Most are trial runs, because few pull requests had used a targeted plan when these were recorded.

| Change | Elapsed minutes | Runner minutes | Tests | Runner minutes saved |
| --- | ---: | ---: | ---: | ---: |
| Documentation | 0.63 | 0.8 | 0 | 99% |
| Workflow comments or step names | 0.78 | 1.3 | 0 | 99% |
| Résumé PDF | 3.12 | 4.4 | 21 | 95% |
| Summit | 5.83 | 14.4 | 187 | 85% |
| About | 6.87 | 17.7 | 219 | 81% |
| Case Study | 8.00 | 19.2 | 216 | 79% |
| Climb interface | 7.52 | 52.0 | 534 | 44% |
| Climb scenery | 8.35 | 53.2 | 607 | 43% |
| Theme | 9.40 | 55.2 | 633 | 41% |

Changes to shared files still run the full suite. In a replay of 25 past pull requests, only one would have run fewer browser tests. The [final report](https://github.com/FastMartini/portfolio/issues/46#issuecomment-8070264453) lists the other known gaps.

## Add a result

Every run shows these numbers under "CI performance" in its summary. Add a row or a new dated section when a change to CI moves them, and link the run.
