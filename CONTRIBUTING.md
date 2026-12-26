# Contributing to vibewatt

Thanks for helping. vibewatt is small. Its value is that its numbers are right,
so most of this guide is about keeping them right.

## Before you start

- Read [AGENTS.md](AGENTS.md). Its "Non-negotiables" section lists the rules that
  produce wrong numbers when broken. They apply to people as much as to agents.
- For anything bigger than a bug fix, open an issue first so we can agree on the
  approach. [docs/PLAN.md](docs/PLAN.md) is the spec and shows what is planned.

## Your first contribution

Issues labelled
[good first issue](https://github.com/MMALI3287/vibewatt/labels/good%20first%20issue)
are scoped for someone new to the code. Each one names the files to touch and
the acceptance criteria. Comment on the issue before you start so two people do
not build the same thing. Questions go to
[Discussions](https://github.com/MMALI3287/vibewatt/discussions).

**AI-assisted contributions are welcome.** You are responsible for every line:
review it, run the checks and be ready to explain it. Pull requests that look
generated and unreviewed, or that skip the template, are closed without review.

When adding another usage provider, follow the [provider integration checklist](docs/PROVIDER-INTEGRATION.md) so source discovery, response identity, reporting, filters and archive handling are reviewed together.

## Set up

You need [uv](https://docs.astral.sh/uv/) and Python 3.11+ and Node.js 22.12+ (CI uses Node 24).

```bash
git clone https://github.com/MMALI3287/vibewatt.git
cd vibewatt
uv sync                     # Python package and dev tools
cd web && npm ci && cd ..   # frontend
```

Build once with `npm run build` in `web/`. Run the dashboard against your own logs with `uv run vibewatt serve`, or develop
the frontend with `cd web && npm run dev` next to it.

## Try the dashboard with synthetic data

No agent account, subscription, credentials or personal logs are needed for this
route. The demo redirects inherited configuration and provider paths into its
temporary directory and runs there to avoid loading project-local configuration.
After the setup above, run these commands from the repository root:

```bash
cd web
npm run build
cd ..
uv run python scripts/demo_server.py
```

Open <http://127.0.0.1:8779> in your browser. Keep the command running while you
explore the dashboard; press **Ctrl+C** in that terminal to stop it. To use a
different port, pass it as the only argument, for example
`uv run python scripts/demo_server.py 8780`, and open that port instead.

The demo generates six weeks of made-up **Claude Code** transcripts. It isolates
the standard configuration/provider paths and the SQLite store in a new temporary directory,
turns on offline mode and disables quota fetching. Its displayed usage is
synthetic, not activity from your accounts. Each launch seeds a fresh temporary
store, and the directory is removed when the server exits (including Ctrl+C or a
startup failure); pass `--keep-data` to keep it and print its path for debugging.
Do not use the demo store to retain real usage history.

These servers have different purposes:

| Command (from the repository root) | Default address | Data |
| --- | --- | --- |
| `uv run python scripts/demo_server.py` | `http://127.0.0.1:8779` | Synthetic contributor demo |
| `uv run python web/e2e/fixture_server.py` | `http://127.0.0.1:8778` | Isolated end-to-end test fixtures |
| `uv run vibewatt serve` | `http://127.0.0.1:8777` | Your local usage store; ordinary startup can sync your logs |

Use the demo command for this quickstart. The fixture server belongs to browser
tests; the normal `serve` command is for your own usage data.

## Checks

Every PR must pass these.

```bash
uv run ruff check . && uv run ruff format --check .
uv run pytest -q
cd web
npm run build && npm run test
npx playwright install chromium   # once
npx playwright test
```

Tests never read your real `~/.claude` and never touch the network. If you change
the API, run `npm run gen:api` in `web/` and commit `web/openapi.json` and
`web/src/api/schema.d.ts`; a test fails when they drift.

### Focused test commands

These narrow a run while you work; they are not a replacement for the full gates above before a PR.

| If you change | Related tests | Focused run (from the repo root) |
|---|---|---|
| CLI output, flags, pipes | [test_agent_cli.py](tests/test_agent_cli.py), [test_cli_pipe.py](tests/test_cli_pipe.py), [test_terminal.py](tests/test_terminal.py) | `uv run pytest tests/test_agent_cli.py tests/test_cli_pipe.py tests/test_terminal.py -q` |
| Pricing, cost, dates | [test_dated_pricing.py](tests/test_dated_pricing.py), [test_codex_pricing.py](tests/test_codex_pricing.py), [test_pricing_completeness.py](tests/test_pricing_completeness.py), [test_repricing.py](tests/test_repricing.py), [test_parser_pricing_tz.py](tests/test_parser_pricing_tz.py) | `uv run pytest tests/test_dated_pricing.py tests/test_codex_pricing.py tests/test_pricing_completeness.py tests/test_repricing.py tests/test_parser_pricing_tz.py -q` |
| Ingestion and dedup | [test_ingest.py](tests/test_ingest.py), [test_dedup_store.py](tests/test_dedup_store.py), [test_dedup_geo.py](tests/test_dedup_geo.py), [test_codex_ingest.py](tests/test_codex_ingest.py), [test_copilot.py](tests/test_copilot.py), [test_antigravity.py](tests/test_antigravity.py) | `uv run pytest tests/test_ingest.py tests/test_dedup_store.py tests/test_dedup_geo.py tests/test_codex_ingest.py tests/test_copilot.py tests/test_antigravity.py -q` |
| Store, export/import | [test_store.py](tests/test_store.py), [test_transfer.py](tests/test_transfer.py) | `uv run pytest tests/test_store.py tests/test_transfer.py -q` |
| API and dashboard data | [test_api.py](tests/test_api.py), [test_analysis_api.py](tests/test_analysis_api.py), [test_dashboard_metadata.py](tests/test_dashboard_metadata.py), [test_mutation_guards.py](tests/test_mutation_guards.py), [test_security_api.py](tests/test_security_api.py) | `uv run pytest tests/test_api.py tests/test_analysis_api.py tests/test_dashboard_metadata.py tests/test_mutation_guards.py tests/test_security_api.py -q` |
| Analysis, alerts, Wrapped | [test_analysis.py](tests/test_analysis.py), [test_analysis_wrapped.py](tests/test_analysis_wrapped.py), [test_alerts.py](tests/test_alerts.py), [test_phase6_services.py](tests/test_phase6_services.py), [test_wrapped.py](tests/test_wrapped.py) | `uv run pytest tests/test_analysis.py tests/test_analysis_wrapped.py tests/test_alerts.py tests/test_phase6_services.py tests/test_wrapped.py -q` |
| Frontend code | `web/src/**/*.test.tsx` | `cd web && npm run test` |
| One browser flow | [core-views.spec.ts](web/e2e/core-views.spec.ts), [design.spec.ts](web/e2e/design.spec.ts), [phase6.spec.ts](web/e2e/phase6.spec.ts), and the rest of [web/e2e](web/e2e) | `cd web && npx playwright test e2e/core-views.spec.ts` |

The tests build on the synthetic fixtures in `tests/fixtures/`, never on your real logs, and they make no network calls (see [provider fixtures](docs/PROVIDER-FIXTURES.md) before adding one).

### No-network test contract

The Python suite rejects outbound socket and DNS calls before they reach the
network. A failure names the test and reports `external network blocked`; do not
disable the guard or add an allow-network marker. Replace provider and client
requests with synthetic fixture responses, patching the narrow request method at
the service boundary. Loopback traffic is reserved for tests that genuinely need
an in-process server or subprocess listener.

### First PR from a fork? Three different gates

A fork PR passes three separate decisions, and they are easy to confuse:

1. **Execution approval.** GitHub holds workflow runs from a first-time
   contributor's fork until a maintainer approves them. The PR shows the
   checks as `action_required` (or "Waiting for approval") and no jobs have
   run yet. Nothing is wrong with your PR, and closing/reopening it does not
   help — a maintainer has to approve the run.
2. **Code-review approval.** A maintainer approves the change itself. This
   says the change looks right; it does not run anything.
3. **Passing required CI.** The required `ci-ok` job — the aggregator that runs
   the Linux steps — finishes green. Only this proves the checks actually ran
   and passed. A review-bot status such as CodeRabbit's says the code was
   reviewed; it is not evidence that any test ran.

Whether later PRs from the same account run without execution approval
depends on this repository's configured fork approval policy; it is not
automatic in every case.

**When a check fails:** open the PR's **Checks** tab, select the failed
job and step, and read the exact error before changing anything. Run the
same checks locally first — formatting is the common one:

```bash
uv run ruff format .
uv run ruff check . && uv run ruff format --check .
```

Keep the actual local output in the PR (the commands you ran and what they
showed). "Tests pass" without the results gives a reviewer nothing to
verify. The full local checklist is the Checks section above.

### Supported Python compatibility gate

The required Linux baseline remains Python 3.11. CI additionally runs the
offline Python pytest suite and installed-project import/CLI-help smokes
on stable CPython 3.12, 3.13, and 3.14. Frontend and platform checks stay
on the existing baseline. The native compatibility jobs are release/manual
gates — they run before releases or on explicit request, not on every PR;
the required check on a PR is `ci-ok` itself. Update the extra matrix only when a
Python release is stable and dependency support has been independently checked.
Do not advertise support for a version whose hosted checks fail.

Per-run times are recorded by the GitHub Actions `python-compat` jobs;
the duration of this change's first run is **pending hosted CI**, not
an independently measured local result.

## Making a change

- **Bug fixes start with a failing test** that reproduces the bug. Fixtures go in
  `tests/fixtures/`.
- **Provider fixtures are wholly synthetic.** Follow the
  [safe provider-fixture guide](docs/PROVIDER-FIXTURES.md); real logs stay local.
- **Removals are recorded.** If you delete a file, table, flag or dependency, say
  why in the same PR, under the relevant phase in `docs/PLAN.md`.
- **New dependencies need a reason** in the PR description. The standard library
  comes first.
- **Numbers that only cover local logs are labelled local-only.** Plan
  utilization is the only account-wide figure.

## Commits and pull requests

- Branch from `master`: `feat/<slug>`, `fix/<slug>`, `chore/<slug>` or `docs/<slug>`.
- Use [Conventional Commits](https://www.conventionalcommits.org/) subjects, for
  example `fix: keep the newest days in the daily chart`. The body explains why.
- Keep a PR to one change. Describe what you verified and how.

## Reporting problems

Open an issue with the output of `vibewatt doctor`, your OS and what you expected
to see. Run `vibewatt --version` in the same environment as the failing command
and include its output. `--mask-projects` hides project names if you share a
screenshot. Never paste your `~/.claude/.credentials.json`, an API key or raw logs.

## License

By contributing you agree that your contribution is licensed under the
[MIT License](LICENSE).

## CI cost policy

Routine PRs and pushes to `master` use one Linux job named `ci-ok`.
Changed files select the checks. Documentation skips dependency setup;
`docs/PLAN.md` still runs Python tests because a contract test reads it.
Frontend changes run the build, unit tests and browser suite. Runtime backend
changes also run browser tests. Dependency floors run when Python dependencies
change. npm audit runs when frontend dependencies change. Unknown inputs run
every Linux check. A missing Git comparison also runs every Linux check.

Draft PRs wait for `ready_for_review`. New commits cancel older runs for that
PR. Windows, macOS and Python 3.12 through 3.14 run before a version tag can
publish. They can also be requested through CI's `full` dispatch input.
Compatibility jobs wait for Linux to pass. The Windows wheel gate uses the
same artifacts Linux checked instead of rebuilding the frontend.

## Release verification

Run `uv build` after the frontend build. The build hook rejects missing hashed JS
or CSS and the wheel excludes source maps. `uv build` rebuilds the wheel from the
sdist, which must carry the same assets. CI installs that wheel in a fresh venv on
Windows and Linux and runs `scripts/check_wheel.py --browser` with Node absent
from the server PATH. The browser controller uses the build host's Node.

The dependency floor gate is `uv run --isolated --no-project --resolution
lowest-direct --with-editable . --with "pytest>=8" --with httpx2 python -m pytest -q`.
## Publishing a release

1. Set the same version in `pyproject.toml`, `vibewatt/__init__.py` and
   `web/package.json` (`npm version X.Y.Z --no-git-tag-version`), then `uv lock`.
2. Add a `## X.Y.Z (date)` section to `CHANGELOG.md`.
3. Merge to `master`, then push the tag `vX.Y.Z` from that commit.

`.github/workflows/release.yml` refuses a tag that does not match all three
versions or has no changelog section. It builds and checks the wheel and sdist,
publishes them to PyPI through trusted publishing (no token is stored) and
creates the GitHub release with the changelog section and SHA-256 sums.

`scripts/demo_server.py` serves synthetic data for README screenshots.