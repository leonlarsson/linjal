# Contributing to Linjal

Thanks for wanting to help. Linjal is made by one person, so here's how to help in a way that fits.

## Ideas and bugs: open an issue

Have an idea for a feature, or found something broken? [Open an issue](https://github.com/leonlarsson/linjal/issues/new). Say what you were trying to do and what happened, and add a screenshot or a pattern link if you can. That's the most useful thing you can do, and it's how features get onto the list.

Please don't build a new feature as a pull request without asking in an issue first. The app has a plan and a look of its own, and a feature that doesn't fit is hard to say no to after someone has spent hours on it.

## Pull requests: small fixes

Pull requests are welcome for small, clear fixes: a typo, a bug with an obvious cause, a broken link. Keep one fix per pull request.

1. Fork the repo and make a branch.
2. Make the change. Run `pnpm install`, then `pnpm dev` to see it at http://localhost:3100.
3. Before you open the pull request, run `pnpm check`, `pnpm typecheck` and `pnpm test`.
4. Open the pull request and fill in its checklist. Add a screenshot if anything looks different.

## Working with an AI agent

Using Claude, Codex, Cursor or another agent is fine. The rules it must follow are in [AGENTS.md](AGENTS.md); Claude Code reads it by itself through `CLAUDE.md`, and most other agents read `AGENTS.md` directly. If yours doesn't, start by telling it: *"Read AGENTS.md and follow it."*

Two things matter most:

- **No AI attribution.** Commits and pull requests are in your name only: no `Co-Authored-By:` line for an AI, no "Generated with" line.
- **You're responsible for the change.** Look at what it did in the browser, and make sure you understand what you're sending, even if you didn't write it.

## Pattern links

Links to the patterns page are public, and other apps make them, so a change must never alter what an existing link draws. If a change makes the same settings draw something different, read *Links are versioned* in [docs/code/pattern-pages.md](docs/code/pattern-pages.md#links-are-versioned) first. A test (`src/editor/patterns/patternFingerprints.test.ts`) fails if a drawing changes.

## License

Linjal's code is under the [PolyForm Noncommercial License 1.0.0](LICENSE.md). By sending a contribution, you agree that it's licensed under the same terms, and that the author may also license it under other terms, including commercially, as part of Linjal.
