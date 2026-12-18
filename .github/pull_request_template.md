## Summary

What this changes and why.

## Decision

- ADR: `docs/adr/...` (accepted by: ) or **not required** because:

## Checks

- [ ] I read the code, callers and tests for everything I changed.
- [ ] Each mechanism follows its named reference; differences are in the ADR.
- [ ] Tests cover the behaviour and every new error path. Bug fixes were red before green.
- [ ] Amounts are integers in base units; every division states its rounding.
- [ ] No unbounded loops; deadlines are stored timestamps.
- [ ] Comments follow Directive 6.
- [ ] Replaced code, config and packages are removed.
- [ ] `./scripts/preflight.sh` passed.

## How this was verified

Commands run, and contract IDs or transaction hashes where the change touches the chain.

## Removed

Code, files, config and packages this PR deletes.
