import { newId } from "#/doc/ids";
import { makeGroup, newDoc, newShape } from "#/doc/makers";
import { tracksOfMotion } from "#/doc/patternMotion";
import { makePattern } from "#/doc/patterns";
import {
	AnimationSchema,
	BackgroundSchema,
	type TDoc,
	type TGroup,
	type TKeyframe,
	type TShape,
	type TText,
	type TTrack,
} from "#/doc/schema";
import {
	filledShapeFromPathData,
	type ISubpath,
	networkOfSubpaths,
	parsePathData,
} from "#/doc/svgPath";
import { boundsOf, type IBounds, type TVec } from "#/lib/math";

import { DEFAULT_GRID, type IPatternPicture } from "../patternLink";
import type { TPatternSettings } from "../patterns";

/** Any color will do to find which parts of an outline are holes. */
const INK = "#000000";

const withIds = (keys: Omit<TKeyframe, "id">[]): TKeyframe[] =>
	keys.map((key) => ({ ...key, id: newId() }));

/**
 * A word's picture as plain data, which says everything about it but holds no shapes: the letters
 * as they were laid out with their font, and the patterns as settings. It's made on the page, where
 * the fonts are, and `docOfPlan()` makes the document of it, on the page or in a worker.
 */
export interface INamePlan {
	name: string;
	width: number;
	height: number;
	/** What lies under everything. */
	ground: string;
	/** The loop's length, in seconds. */
	duration: number;
	/** The lowest first. */
	layers: TNameLayer[];
	/** Where the word is, which is always to be seen; null when it's everywhere. */
	wordBox: IBounds | null;
	/** The moments the word reads best at, in seconds; empty when it reads as well at any. */
	clearest: number[];
}

/** Words set in a font: how they're set, their letters' outlines, and where they go. */
export interface INameText {
	text: TText;
	/** Each letter as path data in the text's own space, none touching another. */
	outlines: string[];
	/** The middle of their box in that space, which goes to `at` on the picture. */
	middle: TVec;
	at: TVec;
	/** How many times as large it's drawn as it's set, each way. */
	scale: TVec;
	rotation: number;
}

/** A setting's keyframes over the loop, by its path. */
export interface INameTrack {
	property: string;
	keys: Omit<TKeyframe, "id">[];
}

/** A pattern across the picture, or inside letters. */
export interface INamePattern {
	kind: "pattern";
	name: string;
	settings: TPatternSettings;
	/** Where it's made, which reaches past the picture for one that's moved or turned. */
	box: IBounds;
	/** Keyframes of its settings. */
	motion: INameTrack[];
	/** Keyframes of its group, which carry it as one. */
	groupMotion: INameTrack[];
	/** Shows only inside these letters, which may move by themselves. */
	inside: { letters: INameText; motion: INameTrack[] } | null;
}

/** Words of one color, or a line round them. */
export interface INameWords {
	kind: "text";
	name: string;
	letters: INameText;
	color: string | null;
	/**
	 * A line round the letters, this wide on both sides together, in the letters' own space.
	 * `coversLoops`: it's wider than their small loops are, and seen in the middle of them.
	 */
	line: { color: string; width: number; coversLoops: boolean } | null;
	motion: INameTrack[];
	/** The group it's kept in with those beside it that name the same one. */
	groupName: string | null;
}

export type TNameLayer = INamePattern | INameWords;

type TDrawnLetters = Pick<TShape, "points" | "edges" | "surfaces">;

/**
 * Letters as one shape's points, edges and holes. Each is read by itself: they don't touch, and
 * which parts of hundreds of letters lie inside which takes seconds to find all at once.
 */
const drawnLetters = (outlines: string[]): TDrawnLetters => {
	const parts = outlines.flatMap(
		(outline) => filledShapeFromPathData(outline, "", { kind: "solid", color: INK }) ?? [],
	);
	return {
		points: parts.flatMap((part) => part.points),
		edges: parts.flatMap((part) => part.edges),
		surfaces: Object.assign({}, ...parts.map((part) => part.surfaces)),
	};
};

/** A dot, beside its letter: one that's no taller than this share of the letters' size. */
const DOT = 0.3;

/** A loop as a line to each of its curves. */
const openedLoop = ({ start, pieces }: ISubpath): ISubpath[] => {
	let at = start;
	return [...pieces, { to: start, c1: null, c2: null }].flatMap((piece) => {
		const from = at;
		at = piece.to;
		const isNothing = !piece.c1 && Math.hypot(at[0] - from[0], at[1] - from[1]) < 1e-6;
		return isNothing ? [] : [{ start: from, pieces: [piece], isClosed: false }];
	});
};

/**
 * Letters for a line that's wider than their small loops are: a counter, the ring of an Å, a dot.
 * Browsers leave a hole in the middle of a small loop with a wide line round it. Each of its
 * curves a line of its own, with round ends, covers the same and leaves none.
 */
const lettersForWideLine = ({ outlines, text }: INameText): TDrawnLetters => {
	const subpaths = outlines.flatMap((outline) => {
		const loops = parsePathData(outline).map((loop) => {
			const { minY, maxY } = boundsOf([loop.start, ...loop.pieces.map(({ to }) => to)]);
			return { loop, height: maxY - minY };
		});
		const tallest = Math.max(...loops.map(({ height }) => height));
		return loops.flatMap(({ loop, height }) =>
			height < tallest || height < text.size * DOT ? openedLoop(loop) : [loop],
		);
	});
	return { ...networkOfSubpaths(subpaths, { closesOpenSubpaths: false }), surfaces: {} };
};

/** The document of a word's picture: real text, real pattern groups, and their keyframes. */
export const docOfPlan = (plan: INamePlan): TDoc => {
	const shapes: TShape[] = [];
	const groups: TGroup[] = [];
	const tracks: TTrack[] = [];
	// Bands round a word are all the one outline, which is read once.
	const drawn = new Map<string[], TDrawnLetters>();
	const drawnForWideLine = new Map<string[], TDrawnLetters>();
	const shapeOfText = (letters: INameText, name: string, hasWideLine = false) => {
		const { text, outlines, middle, at, scale, rotation } = letters;
		const known = hasWideLine ? drawnForWideLine : drawn;
		const made =
			known.get(outlines) ?? (hasWideLine ? lettersForWideLine(letters) : drawnLetters(outlines));
		known.set(outlines, made);
		const shape = newShape({
			name,
			text,
			...made,
			origin: middle,
			transform: {
				x: at[0] - middle[0],
				y: at[1] - middle[1],
				rotation,
				scaleX: scale[0],
				scaleY: scale[1],
			},
		});
		shape.fill = null;
		shape.stroke.enabled = false;
		return shape;
	};
	const move = (ownerId: string, motion: INameTrack[]) => {
		for (const { property, keys } of motion) {
			tracks.push({ id: newId(), shapeId: ownerId, property, keys: withIds(keys) });
		}
	};
	const addPattern = ({ name, settings, box, motion, groupMotion, inside }: INamePattern) => {
		const made = makePattern({ ...settings, box });
		const [top] = made.groups;
		if (!top) {
			return;
		}
		// The letters are the mask of a group round the pattern's own, which can then be moved or
		// turned without them.
		let parentId: string | null = null;
		if (inside) {
			const clip = makeGroup(plan.name, { isClipped: true });
			const mask = shapeOfText(inside.letters, plan.name);
			mask.groupId = clip.id;
			// Out of sight under the pattern. A mask with no fill would let its letters' holes through.
			mask.fill = { kind: "solid", color: plan.ground };
			groups.push(clip);
			shapes.push(mask);
			move(mask.id, inside.motion);
			parentId = clip.id;
		}
		groups.push({ ...top, parentId, name }, ...made.groups.slice(1));
		shapes.push(...made.shapes);
		tracks.push(
			...tracksOfMotion(
				{
					duration: plan.duration,
					tracks: motion.map(({ property, keys }) => ({ property, keys: withIds(keys) })),
				},
				top.id,
			),
		);
		move(top.id, groupMotion);
	};
	let group: TGroup | null = null;
	const addWords = ({ name, letters, color, line, motion, groupName }: INameWords) => {
		if (groupName === null) {
			group = null;
		} else if (group?.name !== groupName) {
			group = makeGroup(groupName);
			groups.push(group);
		}
		const shape = shapeOfText(letters, name, line?.coversLoops);
		shape.groupId = group?.id ?? null;
		shape.fill = color ? { kind: "solid", color } : null;
		if (line) {
			shape.stroke = {
				...shape.stroke,
				enabled: true,
				width: line.width,
				paint: { kind: "solid", color: line.color },
				join: "round",
				cap: "round",
			};
		}
		shapes.push(shape);
		move(shape.id, motion);
	};
	for (const layer of plan.layers) {
		if (layer.kind === "pattern") {
			addPattern(layer);
		} else {
			addWords(layer);
		}
	}
	return newDoc({
		name: plan.name,
		width: plan.width,
		height: plan.height,
		background: BackgroundSchema.parse({ color: plan.ground }),
		shapes,
		groups,
		animation: { ...AnimationSchema.parse({}), duration: plan.duration, tracks },
	});
};

/**
 * The pattern of a word's picture without the word, as the patterns page shows one: its settings,
 * and their keyframes. Null for a picture that has none.
 */
export const patternOfPlan = (plan: INamePlan): IPatternPicture | null => {
	const pattern = plan.layers.flatMap((one) => (one.kind === "pattern" ? [one] : [])).at(-1);
	if (!pattern) {
		return null;
	}
	return {
		settings: pattern.settings,
		grid: DEFAULT_GRID,
		width: plan.width,
		height: plan.height,
		motion: {
			duration: plan.duration,
			tracks: pattern.motion.map(({ property, keys }) => ({ property, keys: withIds(keys) })),
		},
	};
};
