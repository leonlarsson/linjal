import { z } from "zod";

import {
	OverprintInkSchema,
	OverprintSchema,
	type TOverprint,
	type TOverprintInk,
} from "#/doc/print/overprint";

import { withStoredColors } from "../patterns/heldColors";
import {
	heldOfLink,
	heldToLink,
	PATTERN_LINK_VERSION,
	settingsOfHeld,
	settingsToHeld,
} from "../patterns/patternLink";

/**
 * Which version of overprints a link was made for, written into every link as `v`. Links are
 * public, so when a change makes the same print draw something else, this goes up by one and
 * `overprintOfHeld()` turns an older link's print into one that draws what it drew. The patterns on
 * it are versioned by themselves: each says which version of the generator it's of (`patternV`).
 */
export const OVERPRINT_LINK_VERSION = 1;

/** A print as the end of a link (what follows `/patterns/overprint#`). */
export const overprintToLink = (print: TOverprint) =>
	heldToLink({
		v: OVERPRINT_LINK_VERSION,
		...print,
		inks: print.inks.map(({ pattern, ...ink }) => ({
			...ink,
			patternV: PATTERN_LINK_VERSION,
			pattern: settingsToHeld(pattern),
		})),
	});

/** What an ink's pattern is taken to be of where a link doesn't say: the version prints began with. */
export const FIRST_PATTERN_VERSION = 15;

const HeldInkSchema = OverprintInkSchema.omit({ pattern: true, id: true }).extend({
	id: OverprintInkSchema.shape.id.optional(),
	patternV: z.number().int().default(FIRST_PATTERN_VERSION),
	pattern: z.record(z.string(), z.unknown()),
});

/** An ink a link holds, or null when it can't be read; one without a name is given one. */
const inkOfHeld = (held: unknown, at: number): TOverprintInk | null => {
	const ink = HeldInkSchema.safeParse(held);

	if (!ink.success) {
		return null;
	}

	const { patternV, pattern, id = `ink-${at + 1}`, ...rest } = ink.data;
	const settings = settingsOfHeld(patternV, pattern);

	return settings && { ...rest, id, pattern: settings };
};

/** The print a link's JSON holds, brought up to this version; null when it holds none. */
export const overprintOfHeld = (parsed: unknown): TOverprint | null => {
	if (typeof parsed !== "object" || !parsed || !("inks" in parsed) || !Array.isArray(parsed.inks)) {
		return null;
	}

	const held = withStoredColors(parsed) as Record<string, unknown> & { inks: unknown[] };
	const inks = held.inks.map(inkOfHeld);
	// A print with one of its inks gone isn't the print that was sent, nor is one of its shapes
	// told from another's by a name they share.
	const ids = new Set(inks.map((ink) => ink?.id));

	if (inks.includes(null) || ids.size < inks.length) {
		return null;
	}

	const print = OverprintSchema.safeParse({ ...held, inks });

	return print.success ? print.data : null;
};

export const overprintFromLink = (link: string) => overprintOfHeld(heldOfLink(link));
