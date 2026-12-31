import { gradientBetween, momentAt, zoomedAt, zooms } from "#/doc/gradients/gradientLoop";
import type { TGradient } from "#/doc/gradients/gradientSchema";

/** Whether two are of one shape and seed, and differ in nothing that isn't halfway already between them. */
const isDrawnAlike = (one: TGradient, other: TGradient) => {
	const ownOf = ({ shape, spots, colors }: TGradient) =>
		JSON.stringify(shape === "mesh" ? spots : shape === "bloom" ? colors.map(({ at }) => at) : 0);

	return one.shape === other.shape && one.seed === other.seed && ownOf(one) === ownOf(other);
};

/**
 * One shape to draw: as the one that's leaving or the one that's there, and how large.
 * One that opens inside another says how far it has.
 */
interface IDrawing {
	into: "scene" | "leaving";
	of: TGradient;
	size?: number;
	opened?: number;
}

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

	return {
		moment,
		/** The settings at that moment. */
		now,
		drawings: pictures.map(
			({ into, of: { shape, seed, colors, spots }, size = now.size, opened = -1 }) => ({
				into,
				gradient: { ...now, shape, seed, colors, spots, size },
				zoom: { gone: 1 - now.size / size, opened },
			}),
		),
		isBetween: pictures.length > 1,
		// One that zooms says for each place how much of it is there yet.
		come: zoomed ? 1 : by,
	};
};
