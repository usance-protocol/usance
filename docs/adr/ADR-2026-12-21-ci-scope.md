# ADR: CI checks only what a change touches

- Status: Accepted
- Date: 2026-12-21
- Decided by: Signor1, 21 Dec 2026

## In plain words

Today every pull request runs every check, even one that only adds a decision record. With this change, CI looks at which files a change touches and runs only the checks for those files: a change to documents alone runs nothing, a change to one contract tests that contract and everything that uses it, and a change to shared tooling still runs everything. The checks stay required for merging, so nothing can slip past them.

## Context

- `.github/workflows/ci.yml` runs `./scripts/preflight.sh --fast` (Prettier on every file, the comment check, clippy and tests for the whole workspace) and a gitleaks scan of the full history on every pull request and every push to `main`.
- `ship-protect-main.sh` will make the two jobs "format, comments, lint, tests" and "secrets" required checks on `main` once the repository is public.
- The maintainer asked on 21 Dec 2026 that pushing a decision record should not trigger CI, and that CI should check only files related to a change.

Read on 21 Dec 2026:

- GitHub docs, Using conditions to control job execution: "A job that is skipped will report its status as "Success". It will not prevent a pull request from merging, even if it is a required check."
- GitHub's troubleshooting page on required status checks, which covers workflows skipped by `paths` filters, returned 404 and was not read. This record does not rely on that behaviour.
- `cargo metadata --no-deps` lists each workspace package with its directory and dependencies, enough to find every crate that uses a changed crate.
- `contracts/auction/src/test/setup.rs` imports the claim token's Wasm with `contractimport!`, a dependency Cargo does not see.

## References read

| Source                                        | What we adopt                                                      | What we change and why |
| --------------------------------------------- | ------------------------------------------------------------------ | ---------------------- |
| GitHub docs, Using conditions to control jobs | Skip jobs with `if:` so required checks still report success.      | Nothing.               |
| Cargo, `cargo metadata`                       | The workspace dependency graph, to test what uses a changed crate. | Nothing.               |

## Options

1. **`paths-ignore` on the workflow.** The workflow would not start for documents. Whether required checks then block the merge is undocumented in what we could read, and other changes would still run everything.
2. **One planning step, then jobs that run only for what changed.** Chosen.
3. **Keep running everything.** Simple, but slower, and not what was asked.

## Decision

1. **`scripts/ci-plan.mjs`** compares the change with its base (the pull request's base, or the previous commit of `main` on a push) and prints a plan:
   - Documents only (`*.md`, `docs/`, `LICENSE`): nothing runs.
   - Shared tooling (Cargo and pnpm manifests and lockfiles, `rust-toolchain.toml`, `.nvmrc`, the workflow, `preflight.sh`, the planner, the comment check, Prettier, commitlint and lefthook settings) or an unknown base: everything runs, as today.
   - Otherwise: Prettier and the comment check on the changed files that exist; shellcheck on changed shell scripts; rustfmt, clippy and tests on each crate with a changed file, every workspace crate that depends on it (normal, dev or build), and the auction when the claim token changes; the claim token Wasm is built only when the auction is tested.
2. **The workflow** keeps the two required job names. A first job, `changes`, runs the planner. "format, comments, lint, tests" and "secrets" run only when the plan says code changed, and are skipped otherwise, which GitHub reports as success. The secrets scan covers only the commits in the change, or the whole history when the base is unknown.
3. **File names never reach a shell as code.** The plan is passed to each step through environment variables, never through `${{ }}` inside a `run:` line.
4. **Local preflight is unchanged**: `./scripts/preflight.sh` still checks everything before a pull request.
5. **Proof.** The planner is run against past commits of this repository: a documents-only change plans nothing; a change to one library plans that library and its users; a change to `Cargo.lock` plans everything. A pull request with only a document is shown to pass both required checks as skipped.

## Consequences

- A document-only pull request merges without running any check, including the secrets scan; a secret pasted into a document would not be caught by CI. The pre-commit hook does not scan for secrets either.
- A change to one crate runs fewer tests, but always every crate that could be affected through the dependency graph.
- A wrong rule in the planner could skip a needed check. The planner falls back to everything whenever it cannot compare, and local preflight still runs everything.

## Built (21 Dec 2026)

The planner was run on the last twelve merged pull requests: every documents-only one (#12, #14, #16, #19, #20, #22) plans nothing, and every code one (#11, #13, #15, #17, #18, #21) changed a Cargo manifest or lockfile and plans everything. Single-file probes on a scratch clone:

| Change                              | Plan                                            |
| ----------------------------------- | ----------------------------------------------- |
| `contracts/libs/fenwick/src/lib.rs` | fenwick, clearing and auction; claim Wasm built |
| `contracts/rate_feed/src/median.rs` | rate feed and auction                           |
| `contracts/claim_token/src/lib.rs`  | claim token and auction (through its Wasm)      |
| `scripts/testnet/deploy.sh`         | shellcheck only                                 |
| a record in `docs/adr/`             | nothing                                         |

`actionlint` passes on the workflow. File and crate lists reach each step through environment variables and are split into arrays with `read -ra`, so a name is never run as code or expanded as a pattern.

## Open items

- Whether to scan documents for secrets after all, in CI or in a pre-commit hook.
