import type { z } from "zod";

/** Every setting something can hold, by the type of schema it's read with. */
interface IDef {
	type: string;
	shape?: Record<string, z.ZodType>;
	element?: z.ZodType;
	innerType?: z.ZodType;
	valueType?: z.ZodType;
	options?: readonly z.ZodType[];
	in?: z.ZodType;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
	typeof value === "object" && value !== null && !Array.isArray(value);

/** How many letters must be put in, taken out or changed to make one word the other. */
const distanceBetween = (one: string, other: string) => {
	let row = Array.from({ length: other.length + 1 }, (_, i) => i);

	for (let i = 1; i <= one.length; i++) {
		const next = [i];

		for (let k = 1; k <= other.length; k++) {
			next[k] = Math.min(
				(row[k] ?? 0) + 1,
				(next[k - 1] ?? 0) + 1,
				(row[k - 1] ?? 0) + (one[i - 1] === other[k - 1] ? 0 : 1),
			);
		}

		row = next;
	}

	return row[other.length] ?? 0;
};

/** The one of some names that was most likely meant; undefined when none is near. */
export const nearestName = (name: string, names: readonly string[]) => {
	const near = names
		.map((one) => ({ one, far: distanceBetween(name.toLowerCase(), one.toLowerCase()) }))
		.sort((a, b) => a.far - b.far)[0];

	return near && near.far <= Math.max(1, Math.floor(name.length / 3)) ? near.one : undefined;
};

export interface IUnknownKey {
	path: string;
	/** What was most likely meant, where something is spelled nearly so. */
	meant?: string;
}

/**
 * The settings in some JSON that its schema has no name for: they're read past in silence, so a word
 * that's misspelled does nothing and nobody is told. The schema itself is walked, so it knows every
 * setting there is.
 */
export const unknownKeysIn = (schema: z.ZodType, value: unknown, path = ""): IUnknownKey[] => {
	const def = schema._zod.def as unknown as IDef;
	const inside = (inner: z.ZodType | undefined, held: unknown, name: string | number) =>
		inner ? unknownKeysIn(inner, held, path === "" ? `${name}` : `${path}.${name}`) : [];

	if (def.options) {
		const fits = def.options.filter((option) => option.safeParse(value).success);
		const found = fits.map((option) => unknownKeysIn(option, value, path));

		return found.reduce((best, one) => (one.length < best.length ? one : best), found[0] ?? []);
	}

	if (def.innerType || def.in) {
		return unknownKeysIn((def.innerType ?? def.in) as z.ZodType, value, path);
	}

	if (def.element && Array.isArray(value)) {
		return value.flatMap((item, i) => inside(def.element, item, i));
	}

	if (def.valueType && isRecord(value)) {
		return Object.entries(value).flatMap(([name, held]) => inside(def.valueType, held, name));
	}

	if (def.shape && isRecord(value)) {
		const names = Object.keys(def.shape);

		return Object.entries(value).flatMap(([name, held]) => {
			const known = def.shape?.[name];

			return known
				? inside(known, held, name)
				: [
						{
							path: path === "" ? name : `${path}.${name}`,
							meant: nearestName(
								name,
								names.filter((one) => !(one in value)),
							),
						},
					];
		});
	}

	return [];
};
