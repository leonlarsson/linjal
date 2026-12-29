import { it } from "vitest";

/**
 * A test file that takes minutes is run in several parts at once, by `vitest.config.ts`.
 * Each part takes its own share of what the file goes through, and together they take all of it.
 */
const [part, count] = (process.env.TEST_PART ?? "0/1").split("/").map(Number);

/** What this part takes of a list: every so many of it, so what's slow is shared out. */
export const inThisPart = <T>(all: readonly T[]): T[] =>
	all.filter((_, index) => index % count === part);

/** A test that isn't shared out, which the first part runs. */
export const itOnce = it.runIf(part === 0);
