# Agent rules

## Code changes go through Codex (gpt-6-luna, high effort)

Every code modification in this repo (new features, fixes, refactors, tests) must be implemented by Codex using the `gpt-6-luna` model at `high` reasoning effort. Don't edit source files directly.

- From Claude Code: delegate to the Codex plugin (`/codex:rescue` or the `codex:codex-rescue` agent) with `--write --model gpt-6-luna --effort high`.
- From the Codex CLI: `codex -m gpt-6-luna -c model_reasoning_effort=high`.

**If you are Codex running this task** (launched by the Codex plugin or `codex exec`), you *are* the implementer: edit files directly, never start another `codex` process.

The orchestrating agent can still read code, plan, run commands, and review Codex's diff before committing. Docs and config-only edits (like this file) are exempt.
