# Agent rules

## Code changes go through a Claude Sonnet subagent

Every code modification in this repo (new features, fixes, refactors, tests) must be implemented by a separate Claude Sonnet session. Don't edit source files directly from the orchestrating session.

- From Claude Code: spawn an agent (`general-purpose`, `model: sonnet`) with the full task, and tell it explicitly that it is the implementer and may edit files.
- Don't delegate to Codex.

**If you are the Sonnet subagent running this task**, you *are* the implementer: edit files directly and don't spawn another implementer.

The orchestrating agent can still read code, plan, run commands, and review the subagent's diff (typecheck, tests) before committing. Docs and config-only edits (like this file) are exempt.
