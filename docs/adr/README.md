# Architectural Decision Records

An ADR records one significant decision: the context, the options, what was chosen and what it costs.

## When one is required

A new contract, a change to a contract interface, storage layout or maths, a new dependency, a new folder convention, a change to build or CI, or anything that moves funds.

## Rules

- File name: `ADR-<YYYY-MM-DD>-<topic>.md`, from [`template.md`](template.md).
- Status moves `Proposed` -> `Accepted` or `Rejected`. Only a maintainer moves it, and records their name and the date.
- Every mechanism names the reference implementation it follows and what was read (Directive 1 in `AGENTS.md`).
- An accepted decision is never edited. A new ADR supersedes it.
- Keep it to two pages.
