# Continuous integration

The [Pages workflow](../.github/workflows/pages.yml) verifies every pull request and deploys `main`. [CI performance results](./ci-results.md) records how long runs take and what the targeted runs save.

## Which checks run

| Change | Checks |
| --- | --- |
| Only `README.md`, `AGENTS.md`, `GLOSSARY.md` or Markdown in `docs/` | Static checks |
| Only workflow comments or step names | Static checks |
| Only About, Climb, the Summit, the theme, Case Study pages and images, or a mix of them, with or without the edits above | Static checks, essential Chromium tests and the suites for each changed area |
| Only the résumé PDF, with or without the edits in the first two rows | Static checks and one Chromium job that checks the résumé links and opens the PDF |
| The résumé PDF and any of the areas above | The checks for each |
| Anything else, or a diff CI cannot read | Static checks and the full browser suite |

Static checks cover workflow syntax, local documentation links, types, lint and test discovery. Pushes to `main`, weekly runs and manual runs always use the full browser suite, except when refreshing snapshots.

The "Choose which tests to run" job makes this decision in `scripts/ci/plan.mjs`. `scripts/ci/select.mjs` maps each area to its files and test suites. Files that also affect other parts of the site, such as `components/about/about.css` or `components/climb/climb.css`, belong to no area. Most new component files belong to no area until you add them. Changing any of these runs the full suite. `scripts/ci/changes.mjs` lists the areas allowed to run fewer tests. If one misses a regression, remove it from that list to restore the full suite. The "All required checks passed" job fails if a job is skipped without the plan allowing it.

Tests tagged `@detailed` check scenery geometry, rendering while scrolling, animation playback and extra snapshot sizes. Full runs always include them. A Climb or theme change skips them only when every changed file in those areas is listed in `interfaceFiles` in `scripts/ci/select.mjs`, such as the Waypoint panel or the color tokens. The untagged tests in the same suites still run and cover both themes at desktop and mobile sizes. Tag a new test `@detailed` if only a scenery or animation change can break it, and leave at least one test in the suite untagged. Otherwise CI falls back to the full suite.

## Weekly run

Every Monday the full suite runs on `main`, in all three browsers and with every site configuration, to catch anything targeted pull requests missed. If a test fails, find the pull request that broke it and open its last run in the Actions tab. The run summary lists the suites that were selected. If the failing suite is missing, or the failing test is tagged `@detailed` and those were omitted, the targeted run missed the regression. In that case, remove the area of the changed files from `targetedAreas` in `scripts/ci/changes.mjs`. Add it back once a test catches the regression and the area selects that test. GitHub disables scheduled runs after 60 days without repository activity. You can turn them back on in the Actions tab.

## Names in the Actions tab

Weekly and manual runs have titles that say what they do, such as "Weekly full test (no deploy)". Pull request runs show the pull request title, and pushes to `main` show the commit message. The Chrome jobs use Chromium, and the Safari jobs use WebKit, the engine Safari is built on. If you rename a job, update `scripts/ci/job-names.mjs` too.

## Manual runs

Start the workflow from the Actions tab and choose a mode.

- `validate` runs the full suite on any branch.
- `refresh-baselines` regenerates the Linux snapshots.
- `deploy` runs the full suite on `main`, then publishes the site.

Only `deploy` and pushes to `main` can publish. Weekly runs, `validate` and `refresh-baselines` run in separate concurrency groups from deployments, so they cannot cancel one.

## Check a release commit

Before you create a GitHub release, check that its exact commit passed the full suite:

```sh
git fetch origin --tags
node scripts/ci/release-check.mjs origin/main
```

You can pass any commit, tag or branch. The command needs the GitHub CLI and changes nothing. It accepts a push, weekly, `validate` or `deploy` run of that commit if the plan was full and every job passed. Pull request runs don't count, because they test a merge commit. If no run qualifies, the command fails and prints how to start one. Commits from before this check was added cannot pass it, so release a newer one.
