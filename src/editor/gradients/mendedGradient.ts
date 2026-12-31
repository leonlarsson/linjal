import { GradientSchema, type TGradient } from "#/doc/gradients/gradientSchema";
import { isRecord } from "#/lib/isRecord";

/** One thing in an object or a list, by its name or number. */
const partOf = (owner: unknown, key: PropertyKey): unknown =>
	isRecord(owner) || Array.isArray(owner) ? Reflect.get(owner, key) : undefined;

/**
 * A gradient from a link that asks for more than there is: a number past its range goes to the end of it.
 * A list or a text that's too long is cut off, and ids there are two of are given anew.
 * Null where anything else is wrong with it.
 */
export const mendedGradient = (held: object): TGradient | null => {
	const next = structuredClone(held);
	const { error } = GradientSchema.safeParse(held);

	for (const issue of error?.issues ?? []) {
		const key = issue.path.at(-1);
		const owner = issue.path.slice(0, -1).reduce(partOf, next);

		if (key === undefined || typeof owner !== "object" || owner === null) {
			return null;
		}

		const value = partOf(owner, key);

		if (issue.code === "too_big" && issue.origin === "number") {
			Reflect.set(owner, key, issue.maximum);
		} else if (issue.code === "too_small" && issue.origin === "number") {
			Reflect.set(owner, key, issue.minimum);
		} else if (issue.code === "too_big" && (Array.isArray(value) || typeof value === "string")) {
			Reflect.set(owner, key, value.slice(0, Number(issue.maximum)));
		} else if (issue.code === "custom" && Array.isArray(value)) {
			Reflect.set(
				owner,
				key,
				value.map((one, i) => ({ ...one, id: `n${i + 1}` })),
			);
		} else {
			return null;
		}
	}

	return GradientSchema.safeParse(next).data ?? null;
};
