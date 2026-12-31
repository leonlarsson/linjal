import {
	gradientBetween,
	meetAlike,
	momentAt,
	zoomedAt,
	zooms,
} from "#/doc/gradients/gradientLoop";
import type { TGradient, TSecondShape } from "#/doc/gradients/gradientSchema";

import { SECOND } from "./shapes/common";
import { meltingOf, type TUniforms } from "./uniforms";

/** Whether two are of one shape and seed, and differ in nothing that isn't halfway already between them. */
const isDrawnAlike = (one: TGradient, other: TGradient) => {
	const ownOf = ({ shape, spots, colors }: TGradient) =>
		JSON.stringify(shape === "mesh" ? spots : shape === "bloom" ? colors.map(({ at }) => at) : 0);

	return (
		one.shape === other.shape &&
		one.seed === other.seed &&
		ownOf(one) === ownOf(other) &&
		meetAlike(one, other)
	);
};

/**
 * One picture to draw: as the one that's leaving or the one that's there, and how large.
 * One that opens inside another says how far it has.
 */
interface IDrawing {
	into: "scene" | "leaving";
	of: TGradient;
	size?: number;
	opened?: number;
}

/** What a shape is drawn into: a whole picture, or one of the two that meet in it. */
export interface IDrawn {
	into: "scene" | "leaving";
	part: "whole" | "own" | "second";
	gradient: TGradient;
	zoom: { gone: number; opened: number };
	/** Where it is in the picture, for a second shape. */
	melts?: TUniforms;
	/** How large it's drawn against the picture. */
	fineness: number;
}

/** A second shape as a gradient by itself: it goes along as the first is sized, turned and moved. */
export const besideOwn = (
	gradient: TGradient,
	{ shape, seed, size, turn }: TSecondShape,
): TGradient => ({
	...gradient,
	shape,
	seed,
	size: gradient.size * size,
	turn: gradient.turn + turn,
	spots: [],
});

/** The shapes a gradient is drawn from at a moment of its loop, and how far the last of them has come. */
export const drawingsAt = (gradient: TGradient, time: number) => {
	const moment = momentAt(gradient, time);
	const { from, to, by } = moment;
	const now = to ? gradientBetween(from, to, by) : from;
	const isOneShape = !to || isDrawnAlike(from, to);
	// Where its loop begins it's only itself.
	const zoomed =
		zooms(gradient) && time % 1 !== 0 ? zoomedAt(gradient.size, gradient.zoom, time) : null;
	const pictures: IDrawing[] = zoomed
		? [
				{ into: "leaving", of: from, size: zoomed.outer },
				{ into: "scene", of: from, size: zoomed.inner, opened: zoomed.opened },
			]
		: isOneShape
			? [{ into: "scene", of: from }]
			: [
					{ into: "leaving", of: from },
					{ into: "scene", of: to },
				];
	const meetings: { into: IDrawing["into"]; second: TSecondShape }[] = [];
	const drawings = pictures.flatMap(({ into, of, size = now.size, opened = -1 }): IDrawn[] => {
		const { shape, seed, colors, spots } = of;
		const own = { ...now, shape, seed, colors, spots, size };
		const gone = 1 - now.size / size;
		const [second] = isOneShape ? now.moreShapes : of.moreShapes;

		if (!second) {
			return [{ into, part: "whole", gradient: own, zoom: { gone, opened }, fineness: 1 }];
		}

		meetings.push({ into, second });

		return [
			{ into, part: "own", gradient: own, zoom: { gone, opened }, fineness: 1 },
			{
				into,
				part: "second",
				gradient: besideOwn(own, second),
				zoom: { gone, opened: SECOND },
				melts: meltingOf(second),
				// Of what's under the first only its rise and fall are seen.
				fineness: second.meets === "under" ? 0.5 : 1,
			},
		];
	});

	return {
		moment,
		/** The settings at that moment. */
		now,
		drawings,
		/** The pictures two shapes meet in. */
		meetings,
		isBetween: pictures.length > 1,
		// One that zooms says for each place how much of it is there yet.
		come: zoomed ? 1 : by,
	};
};
