/**
 * Untrusted JSON made safe to handle.
 * So later merges, `z.record` parsing and recursive walks can't be turned against it.
 */

/** The key that reaches a prototype when assigned: never copied from untrusted input. */
export const UNSAFE_KEYS: ReadonlySet<string> = new Set(["__proto__"]);

/** Deeper than this is refused: documents nest a dozen levels, and recursion must not overflow. */
export const MOST_DEPTH = 64;

export class UnsafeJsonError extends Error {}

const copy = (value: unknown, depth: number): unknown => {
	if (depth > MOST_DEPTH) {
		throw new UnsafeJsonError(
			`It's nested more than ${MOST_DEPTH} levels deep, which no document is.`,
		);
	}

	if (Array.isArray(value)) {
		return value.map((item) => copy(item, depth + 1));
	}

	if (typeof value === "object" && value !== null) {
		const result: Record<string, unknown> = {};

		for (const [key, field] of Object.entries(value)) {
			if (!UNSAFE_KEYS.has(key)) {
				result[key] = copy(field, depth + 1);
			}
		}

		return result;
	}

	return value;
};

/** A deep copy of untrusted JSON without prototype keys; throws `UnsafeJsonError` past MOST_DEPTH. */
export const safeJson = <T>(value: T): T => copy(value, 0) as T;
