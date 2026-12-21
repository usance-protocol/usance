# Contributing

## Before you start

Read, once and in full:

- [`docs/prd/repo-auction-market.md`](docs/prd/repo-auction-market.md): what is being built and which production systems each mechanism follows.
- [`docs/architecture.md`](docs/architecture.md): where each kind of code lives.
- [`docs/engineering-standards.md`](docs/engineering-standards.md): the coding bar.
- [`AGENTS.md`](AGENTS.md): the working rules. Written for AI agents; the lifecycle applies to everyone.

## Set up

```bash
npm install -g pnpm   # once; pnpm then runs the version pinned in package.json
pnpm install          # installs tooling and the git hooks
pnpm test
```

Use the Node.js line in `.nvmrc` (26). Node 26 no longer ships corepack, so pnpm is installed directly.

Rust and the `wasm32v1-none` target install themselves from `rust-toolchain.toml` on first use. Install the Stellar CLI at the version in the README. The tests need it: they deploy the claim token from its built Wasm, so `pnpm test` and `pnpm lint` build that contract first.

## Making a change

1. **Decide.** Non-trivial work needs an ADR in `docs/adr/`, accepted by a maintainer before code is written. See [`docs/adr/README.md`](docs/adr/README.md).
2. **Branch.** `git switch -c <type>/<short-description>` from an up-to-date `main`.
3. **Build test-first.** For a bug, write the failing test before the fix.
4. **Remove what you replace.**
5. **Verify.** `./scripts/preflight.sh`, then use the change.
6. **Open a pull request** against `main` and fill in the template.

## Contract clients

`packages/sdk/src/generated` holds TypeScript clients generated from the contracts' Wasm with the Stellar JavaScript SDK. After changing a contract's interface, run `pnpm build` and then `pnpm --filter @usance/sdk run generate`, and commit the result. Do not edit those files by hand: CI and the full preflight regenerate them and fail on any difference.

## Commit messages

[Conventional Commits](https://www.conventionalcommits.org/), checked by the `commit-msg` hook.

```
<type>(<optional scope>): <summary in the imperative, lower case, no full stop>
```

Types: `feat`, `fix`, `perf`, `refactor`, `test`, `docs`, `build`, `ci`, `chore`, `revert`.

One logical change per commit. AI tools never co-author a commit; the hook rejects attribution lines.

## Quality gates

| When         | What runs                                                                                                                                                                            |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| commit       | Prettier, `cargo fmt`, comment rules, commit lint                                                                                                                                    |
| push         | `./scripts/preflight.sh --fast`                                                                                                                                                      |
| pull request | The preflight gates for the files the change touches, plus a secret scan of its commits; documents alone run none ([ADR](docs/adr/ADR-2026-12-21-ci-scope.md))                       |
| weekly       | Everything, plus `pnpm audit` and `scripts/toolchain-check.mjs`, which fails on any GitHub advisory against the pinned pnpm or a Node line that is not a supported long-term release |

Do not bypass hooks with `--no-verify`. If a hook is wrong, fix the hook in its own pull request.

## Dependencies

Add a crate or package only in the change that uses it, at an exact version, with the reason in the pull request.

## Working with AI agents

As the person driving an agent, you are responsible for its output: you accept or reject its ADRs, you review and run what it wrote, and you make the commit.

## Security

Do not open a public issue for a vulnerability. Follow [`SECURITY.md`](SECURITY.md).
