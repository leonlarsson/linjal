import { z } from "zod";

import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import {
	SlicePieceSchema,
	SliceSchema,
	type TSlice,
	type TSlicePiece,
	type TSliceSize,
} from "#/doc/slice/slice";

import { withStoredColors } from "../patterns/heldColors";
import {
	heldOfLink,
	heldToLink,
	PATTERN_LINK_VERSION,
	settingsOfHeld,
	settingsToHeld,
} from "../patterns/patternLink";

/**
 * Which version of slices a link was made for, written into every link as `v`. Links are public,
 * so when a change makes the same picture draw something else, this goes up by one and
 * `sliceOfHeld()` turns an older link's into one that draws what it drew. The patterns in it are
 * versioned by themselves: each says which version of the generator it's of (`patternV`).
 */
export const SLICE_LINK_VERSION = 1;

/** What a link that names only a kind is read as, each as text: worked out once, as every link asks. */
const unsaidOf = new Map<string, Record<string, string>>();

const unsaidIn = (kind: TPatternSettings["kind"]) => {
	const unsaid =
		unsaidOf.get(kind) ??
		Object.fromEntries(
			Object.entries(settingsOfHeld(PATTERN_LINK_VERSION, { kind }) ?? {}).map(([key, value]) => [
				key,
				JSON.stringify(value),
			]),
		);
	unsaidOf.set(kind, unsaid);

	return unsaid;
};

/**
 * A pattern's settings without those that are as a link that leaves them out has them, so a picture
 * of several pieces is still a link to send.
 */
const shortened = (pattern: TPatternSettings) => {
	const unsaid = unsaidIn(pattern.kind);

	return Object.fromEntries(
		Object.entries(settingsToHeld(pattern)).filter(
			([key, value]) => key === "kind" || JSON.stringify(value) !== unsaid[key],
		),
	);
};

/**
 * How large a piece's pattern is made where a link doesn't say: as large as the picture it lies
 * across, or with a place of its own the usual size.
 */
const unsaidSizeOf = ({ frame }: { frame?: unknown }, picture: TSliceSize): TSliceSize =>
	frame ? SlicePieceSchema.shape.patternSize.parse(undefined) : picture;

const isSameSize = (one: TSliceSize, other: TSliceSize) =>
	one.width === other.width && one.height === other.height;

/** A picture as the end of a link (what follows `/patterns/slice#`), without what goes without saying. */
export const sliceToLink = (slice: TSlice) =>
	heldToLink({
		v: SLICE_LINK_VERSION,
		...slice,
		cuts: slice.cuts.map(({ shape, ...cut }) =>
			shape.kind === "straight" ? cut : { ...cut, shape },
		),
		pieces: slice.pieces.map(({ pattern, patternSize, frame, ...piece }) => ({
			...piece,
			...(isSameSize(patternSize, unsaidSizeOf({ frame }, slice)) ? {} : { patternSize }),
			...(frame && { frame }),
			...(pattern && { patternV: PATTERN_LINK_VERSION, pattern: shortened(pattern) }),
		})),
	});

/** What a piece's pattern is taken to be of where a link doesn't say: the version slices began with. */
const FIRST_PATTERN_VERSION = 15;

const HeldPieceSchema = SlicePieceSchema.omit({ pattern: true }).extend({
	patternV: z.number().int().default(FIRST_PATTERN_VERSION),
	pattern: z.record(z.string(), z.unknown()).nullable().default(null),
});

/** A piece a link holds, or null when it can't be read. */
const pieceOfHeld = (held: unknown): TSlicePiece | null => {
	const piece = HeldPieceSchema.safeParse(held);

	if (!piece.success) {
		return null;
	}

	const { patternV, pattern, ...rest } = piece.data;

	if (!pattern) {
		return { ...rest, pattern: null };
	}

	const settings = settingsOfHeld(patternV, pattern);

	return settings && { ...rest, pattern: settings };
};

/** The picture a link's JSON holds, brought up to this version; null when it holds none. */
export const sliceOfHeld = (parsed: unknown): TSlice | null => {
	if (
		typeof parsed !== "object" ||
		!parsed ||
		!("pieces" in parsed) ||
		!Array.isArray(parsed.pieces)
	) {
		return null;
	}

	const held = withStoredColors(parsed) as Record<string, unknown> & { pieces: unknown[] };
	// With one of its pieces gone it isn't the picture that was sent: the schema turns it away.
	const slice = SliceSchema.safeParse({ ...held, pieces: held.pieces.map(pieceOfHeld) });

	if (!slice.success) {
		return null;
	}

	const { width, height, pieces } = slice.data;
	const saysSize = (at: number) => "patternSize" in (held.pieces[at] as object);

	return {
		...slice.data,
		pieces: pieces.map((piece, at) =>
			saysSize(at) ? piece : { ...piece, patternSize: unsaidSizeOf(piece, { width, height }) },
		),
	};
};

export const sliceFromLink = (link: string) => sliceOfHeld(heldOfLink(link));
