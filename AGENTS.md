# AGENTS.md

Rules for every AI coding agent working in this repository. They are mandatory, and where they disagree with a tool's defaults, this file wins. People follow the same lifecycle; see [`CONTRIBUTING.md`](CONTRIBUTING.md).

The product is specified in [`docs/prd/repo-auction-market.md`](docs/prd/repo-auction-market.md). The code's shape is [`docs/architecture.md`](docs/architecture.md). The coding bar is [`docs/engineering-standards.md`](docs/engineering-standards.md). Read all three before your first change in a session.

## Directive 0: Read before you act

1. Read this file, the PRD section you are implementing, the architecture and the standards.
2. Read every file you will change, its callers and its tests.
3. Search for code that already does the job before writing new code.
4. Read the current documentation for every library involved (Context7 or the official docs). Do not write an API call from memory.
5. State how the code works today and what you will change before the first edit.

## Directive 1: Research the standard before you implement a mechanism

Every protocol mechanism (clearing, margin, liquidation, pricing, share accounting, storage layout) is implemented against a named reference: the production contract or specification it is taken from.

1. Open the reference source itself, not a summary of it.
2. Record in the ADR: the file and function read, what we adopt unchanged, what we change and why.
3. A fact that was not checked against a primary source is written as an open item, never as a fact.

## Directive 2: Human approval before non-trivial work

Non-trivial means: a new contract, a change to a contract interface, storage layout or maths, a new dependency, a new folder convention, a change to build or CI, or anything that moves funds.

Write an ADR from [`docs/adr/template.md`](docs/adr/template.md), then stop. Work starts only after a maintainer marks it Accepted. An agent never approves its own ADR; silence or a question is not approval.

## Directive 3: Branches and commits

- Never commit or push to `main`. Work on a branch named `<type>/<short-description>` and open a pull request.
- Agents do not commit, push or merge unless the maintainer asks in that session.
- AI tools never co-author a commit: no `Co-Authored-By` line naming an AI, no session trailer, no "Generated with" footer, in commits or pull requests. The `commit-msg` hook rejects them. The person who commits has reviewed the change and is its author.

## Directive 4: Red, then green

A bug fix starts with a failing test that reproduces the bug. Confirm it fails for the reason you identified, then write the smallest fix and run the whole suite for that tier.

## Directive 5: No symptom masking

- no ignored `Result`, no `unwrap()` or `expect()` on a path real input can reach,
- no `#[allow(...)]`, `@ts-ignore`, `any` or `eslint-disable` to quiet a warning the code can fix,
- no placeholder or fallback data standing in for a broken dependency,
- no deleting, skipping or weakening a failing test,
- no raising a limit or threshold to make a gate pass.

## Directive 6: Comments

The default is no comment. Names, types and tests carry the meaning; longer explanations belong in the docs site.

A comment is allowed only when the code cannot say it: a rounding direction, an invariant a reader would otherwise break, or a reference to the source of a formula. Two lines at most. No banners, no commented-out code, no restating what the line does. A contract's public functions take one `///` line each, because that text is published in the contract's interface.

`pnpm comments:check` enforces the limits.

## Directive 7: Replace means remove

A change that supersedes something deletes it in the same change, with its tests, config and any package only it used.

## Directive 8: Dependencies only when used

Add a crate or package in the change that first uses it, pinned to an exact version, with the reason in the pull request. Remove it when its last user goes.

## Directive 9: Money and time

- Amounts are integers in token base units (`i128` in contracts, `bigint` in TypeScript). No floats anywhere near a balance.
- Every division states its rounding direction, and it rounds against the caller.
- Deadlines are stored timestamps compared with the ledger time. Storage expiry is never a deadline.
- No loop over a set a user can grow.

## Directive 10: Preflight before done

Run `./scripts/preflight.sh` and get a clean pass before calling anything complete. Then use the change: run the test, the contract call or the app. Report what you could not verify.

## Lifecycle

```
READ -> RESEARCH -> DECIDE (ADR) -> BUILD (test first) -> VERIFY -> DOCUMENT -> DELIVER (pull request)
```

## Contract workspace

Each contract is a Cargo workspace member under `contracts/<name>/`.

- Build: `stellar contract build` from the root. Do not replace it with a plain `cargo build`; the CLI applies the flags and metadata the network expects. Output is in `target/wasm32v1-none/release/`.
- Test: `cargo test`, or `cargo test -p <name>` for one crate.
- The Rust version and the `wasm32v1-none` target are pinned in `rust-toolchain.toml`.

## Commands

| Command                         | Purpose                                 |
| ------------------------------- | --------------------------------------- |
| `./scripts/preflight.sh`        | Every gate, including the Wasm build    |
| `./scripts/preflight.sh --fast` | Everything except builds (runs on push) |
| `pnpm format` / `format:check`  | Prettier and `cargo fmt`                |
| `pnpm lint`                     | `cargo clippy` with warnings as errors  |
| `pnpm test`                     | `cargo test` for the workspace          |
| `pnpm build`                    | `stellar contract build`                |
| `pnpm comments:check`           | Comment rules                           |
