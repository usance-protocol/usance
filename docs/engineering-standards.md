# Engineering standards

The bar for code in this repository. Tier-specific sections are added by the change that brings the tier in; today this covers the principles and the contracts.

## Principles

- **Keep it simple.** The simplest design that satisfies the PRD wins. Cleverness needs a measured reason.
- **Build what is specified.** No options, hooks or abstractions for a future that is not in the PRD.
- **One source of truth.** A rule is written once. If two places need it, it moves to a shared module.
- **Make wrong states impossible to express.** Prefer a type or an enum over a comment or a convention.
- **Fail loudly and specifically.** Every failure is a named error. Nothing is swallowed.
- **Small changes.** One logical change per commit and per pull request.

## Contracts

### Safety rules

- Integer arithmetic only, `i128` for amounts. Use checked operations or the fixed-point helpers; an overflow is an error, never a wrap.
- Every `mul_div` names its rounding. Debt rounds up, claims and refunds round down.
- Token and price decimals are read from the token and the feed and asserted, never assumed.
- Every state-changing function starts with `require_auth` on the acting address, or is documented as permissionless.
- Checks, effects, interactions: validate, write state, then call other contracts.
- No iteration over a collection users can grow. Bounded loops state their bound.
- Deadlines compare stored timestamps with `>=` or `<`. Consecutive ledgers can share a timestamp.
- Persistent storage for anything of value, extended when touched. Temporary storage only for data that is safe to lose.
- Errors are a `#[contracterror]` enum. No panics with strings on paths input can reach.
- Public functions never trust a caller-supplied figure the contract can compute or read itself.

### Style

- `cargo fmt` and `cargo clippy -- -D warnings` clean.
- Names say what a value is and its unit: `rate_ticks`, `amount_base`, `expiry_ts`.
- A function does one thing. If it needs a comment to separate its parts, split it.
- No `unsafe`. No `unwrap` or `expect` outside tests.

### Tests

- Unit tests beside the code, one behaviour per test, named for the behaviour.
- Every error variant has a test that triggers it.
- Pure algorithms get property tests against a simple reference model.
- Every PRD invariant has a test named after it.
- Scenario tests drive the contracts the way a user would, end to end.
- A test that needs real ledger behaviour runs against Testnet and records its transaction hashes.

## Web app

- Styling comes only from the role tokens in `brand/tokens/tokens.css`; no hex value in a component. Radius 0 everywhere, enforced by `scripts/check-radius.mjs`.
- Features read data through one function per feature that chooses the sample or live source; sample data is labelled on screen and never shipped as real.
- Server components fetch; components never hold secrets. Upstream answers are parsed with Zod before use.
- Every async view has a loading state (a `<Suspense>` fallback) and an error state (`error.tsx`).
- Tests are few and strong: refusal of bad upstream data, configuration that cannot be wrong, and end-to-end runs per page as pages land.

## Comments

See Directive 6 in [`AGENTS.md`](../AGENTS.md). In short: none by default, two lines at most, only for what the code cannot say.

## Commits and pull requests

- Conventional Commits: `<type>(<scope>): <summary>`, imperative, lower case.
- A pull request states what changed, why, how it was verified, and what was removed.
- CI must be green. Hooks are never bypassed.
