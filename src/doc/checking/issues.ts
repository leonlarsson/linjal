import type { z } from "zod";

type TIssue = z.core.$ZodIssue;

const deepestOf = (issues: readonly { path: PropertyKey[] }[]) =>
	Math.max(0, ...issues.map(({ path }) => path.length));

/**
 * What's wrong, by path.
 * Where something could be one of several kinds and is none, the schema only says so.
 * This says what's wrong with the kind it came closest to, the one that was read the furthest into.
 */
export const plainIssues = (
	issues: readonly TIssue[],
	above: readonly PropertyKey[] = [],
): { path: PropertyKey[]; message: string }[] =>
	issues.flatMap((issue) => {
		const path = [...above, ...issue.path];

		if (issue.code === "invalid_union" && issue.errors.length > 0) {
			const tried = issue.errors.map((errors) => plainIssues(errors, path));
			const closest = tried.reduce((best, one) => {
				const [a, b] = [deepestOf(one), deepestOf(best)];

				return a > b || (a === b && one.length < best.length) ? one : best;
			});

			return closest.some((one) => one.path.length > path.length)
				? closest
				: [{ path, message: issue.message }];
		}

		return [{ path, message: issue.message }];
	});
