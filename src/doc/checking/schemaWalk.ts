import type { z } from "zod";

/** Reading the document's schema itself: what the code that knows no setting by name goes by. */

export interface ISchemaDef {
	type: string;
	innerType?: z.ZodType;
	shape?: Record<string, z.ZodType>;
	element?: z.ZodType;
	items?: z.ZodType[];
	options?: z.ZodType[];
	valueType?: z.ZodType;
	/** What something that's changed as it's read is read as in the end. */
	out?: z.ZodType;
}

export const defOf = (schema: z.ZodType) => schema.def as unknown as ISchemaDef;

/** The schema inside its defaults and its "or null". */
export const innerOf = (schema: z.ZodType): z.ZodType => {
	let current = schema;

	for (let next = defOf(current).innerType; next; next = defOf(current).innerType) {
		current = next;
	}

	return current;
};

/** A number's range as its schema gives it, open where it gives none. */
export interface INumberRange {
	min: number;
	max: number;
}

/**
 * Every number a schema holds, by its path, with `*` for any item of a list and any name in a
 * record, and each one's range. The schemas in `roots` go by a name of their own instead of
 * where they were met: a paint is the same thing wherever it is.
 */
export const numbersIn = (schema: z.ZodType, roots: Map<z.ZodType, string> = new Map()) => {
	const numbers = new Map<string, INumberRange>();
	/** Where each of `roots` was met, by path. */
	const rootsAt = new Map<string, string>();
	const walk = (given: z.ZodType, path: string) => {
		const own = innerOf(given);
		const root = roots.get(own);

		if (root !== undefined) {
			rootsAt.set(path, root);

			return;
		}

		walkInto(own, path);
	};
	const walkInto = (own: z.ZodType, path: string) => {
		const def = defOf(own);
		const at = (key: string) => (path ? `${path}.${key}` : key);

		switch (def.type) {
			case "number": {
				const { minValue, maxValue } = own as z.ZodNumber;
				numbers.set(path, {
					min: minValue ?? Number.NEGATIVE_INFINITY,
					max: maxValue ?? Number.POSITIVE_INFINITY,
				});

				return;
			}
			case "object":
				for (const [key, field] of Object.entries(def.shape ?? {})) {
					walk(field, at(key));
				}

				return;
			case "array":
				walk(def.element as z.ZodType, at("*"));

				return;
			case "record":
				walk(def.valueType as z.ZodType, at("*"));

				return;
			case "tuple":
				for (const item of def.items ?? []) {
					walk(item, at("*"));
				}

				return;
			case "pipe":
				walk(def.out as z.ZodType, path);

				return;
			case "union":
				for (const option of def.options ?? []) {
					walk(option, path);
				}

				return;
			default:
		}
	};
	// Called on a root itself, it's walked: only one met on the way is left to its own name.
	walkInto(innerOf(schema), roots.get(innerOf(schema)) ?? "");

	return { numbers, rootsAt };
};
