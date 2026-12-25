# Continuous integration

The [Pages workflow](../.github/workflows/pages.yml) verifies every pull request and deploys `main`.

## Which checks run

| Change | Checks |
| --- | --- |
| Only `README.md`, `AGENTS.md`, `GLOSSARY.md` or Markdown in `docs/` | Static checks |
| Only workflow comments or step names | Static checks |
| Anything else, or a diff CI cannot read | Static checks and the full browser suite |

Static checks cover workflow syntax, local documentation links, types, lint and test discovery. Pushes to `main` and manual runs always use the full browser suite, except when refreshing snapshots.

The `plan` job makes this decision in `scripts/ci/plan.mjs`. The `verify` job fails if a job is skipped without the plan allowing it.

## Manual runs

Start the workflow from the Actions tab and choose a mode.

- `validate` runs the full suite on any branch.
- `refresh-baselines` regenerates the Linux snapshots.
- `deploy` runs the full suite on `main`, then publishes the site.

Only `deploy` and pushes to `main` can publish.
