/** A version's `parts` that leaves these out. */
export const without = (...ids: readonly string[]): Record<string, null> =>
	Object.fromEntries(ids.map((id) => [id, null]));

/** A wreath with a red bow, by its middle. */
export const WREATH = {
	rows: ["..454..", ".45r54.", "45...54", "4r...r5", "34...43", ".3rrr3.", "..rwr..", "..r.r.."],
	key: { r: ["brick", 4], w: ["brick", 6] },
} as const;
