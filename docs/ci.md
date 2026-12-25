# Continuous integration

The [Pages workflow](../.github/workflows/pages.yml) verifies every pull request and deploys `main`.

## Which checks run

| Change | Checks |
| --- | --- |
| Only `README.md`, `AGENTS.md`, `GLOSSARY.md` or Markdown in `docs/` | Static checks |
| Only workflow comments or step names | Static checks |
| Only About, Climb, the Summit, the theme, Case Study pages and images, or a mix of them, with or without the edits above | Static checks, essential Chromium tests and the suites for each changed area |
| Only the résumé PDF, with or without the edits in the first two rows | Static checks and one Chromium job that checks the résumé links and opens the PDF |
| The résumé PDF and any of the areas above | The checks for each |
| Anything else, or a diff CI cannot read | Static checks and the full browser suite |

Static checks cover workflow syntax, local documentation links, types, lint and test discovery. Pushes to `main` and manual runs always use the full browser suite, except when refreshing snapshots.

The `plan` job makes this decision in `scripts/ci/plan.mjs`. `scripts/ci/select.mjs` maps each area to its files and test suites. Files that also affect other parts of the site, such as `components/about/about.css` or `components/climb/climb.css`, belong to no area. Most new component files belong to no area until you add them. Changing any of these runs the full suite. `scripts/ci/changes.mjs` lists the areas allowed to run fewer tests. If one misses a regression, remove it from that list to restore the full suite. The `verify` job fails if a job is skipped without the plan allowing it.

## Manual runs

Start the workflow from the Actions tab and choose a mode.

- `validate` runs the full suite on any branch.
- `refresh-baselines` regenerates the Linux snapshots.
- `deploy` runs the full suite on `main`, then publishes the site.

Only `deploy` and pushes to `main` can publish.
