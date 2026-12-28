import { makeGroup, newShapeOf } from "#/doc/makers";
import type { IPatternMade } from "#/doc/patterns/shared/patternMade";
import { type TShape } from "#/doc/schema/shape";
import { seededRandom, TAU, type TVec } from "#/lib/math";

import { type TPattern } from "../patternSchema";

import { gathered } from "./linePaint";
import { circlesOf, markOutline } from "./markShapes";
import { middleOf } from "./outlines";
import { backdropOf, NO_STROKE, outlinesParts } from "./outlinesShape";
import { markColorsOf } from "./shares";
import { distanceAcross, type IWrap, nearestCopy, roundsShown } from "./wrap";

/** Marks of an outline (or a mix of them) strewn about without touching, turned every way. */
export const confettiIn = (options: TPattern, wrap?: IWrap): IPatternMade => {
	const { box, size, stray, colors, markShape } = options;
	const random = seededRandom(options.seed);
	const group = makeGroup("Confetti");
	const wanted = Math.min(Math.max(Math.round(options.count), 1), 800);
	const marks = markColorsOf(colors);
	const placed: { at: TVec; radius: number; turn: number; pick: number; color: number }[] = [];
	// On a tile that repeats, none so large that it touches its own copy.
	const largest = wrap ? nearestCopy(wrap) / 2.6 : Number.POSITIVE_INFINITY;

	for (let tries = 0; placed.length < wanted && tries < wanted * 30; tries++) {
		const radius = Math.min(
			Math.max((size / 2) * (1 + (random() - 0.5) * 1.2 * stray), 1),
			largest,
		);
		const inset = wrap ? 0 : radius * 1.3;
		const at: TVec = [
			box.minX + inset + random() * Math.max(box.maxX - box.minX - inset * 2, 0),
			box.minY + inset + random() * Math.max(box.maxY - box.minY - inset * 2, 0),
		];
		const [turn, pick, color] = [random() * TAU, random(), Math.floor(random() * marks.length)];

		if (
			placed.every(
				(other) =>
					(wrap
						? distanceAcross(wrap, at, other.at)
						: Math.hypot(at[0] - other.at[0], at[1] - other.at[1])) >
					(radius + other.radius) * 1.3,
			)
		) {
			placed.push({ at, radius, turn, pick, color });
		}
	}

	const shapes = marks.flatMap((color, which) => {
		const own = placed.filter((mark) => mark.color === which);
		const mine = wrap
			? roundsShown(wrap, own, ({ radius }) => radius * 1.5, options.lineWidth * 2)
			: own;
		const circles: { at: TVec; radius: number }[] = [];
		const outlines: TVec[][] = [];

		for (const { at, radius, turn, pick } of mine) {
			const outline = markOutline(markShape, at, radius, turn, pick);

			if (outline) {
				outlines.push(outline);
			} else {
				circles.push({ at, radius });
			}
		}

		if (circles.length + outlines.length === 0) {
			return [];
		}

		return [
			newShapeOf({
				name: `Confetti ${which + 1}`,
				groupId: group.id,
				...gathered([circlesOf(circles), outlinesParts(outlines)]),
				origin: middleOf(box),
				fill: { kind: "solid", color },
				stroke: NO_STROKE,
			} as Partial<TShape>),
		];
	});

	return { shapes: [backdropOf(options, group.id, wrap), ...shapes], groups: [group] };
};
