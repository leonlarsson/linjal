import { makeGroup, newShapeOf } from "#/doc/makers";
import type { IPatternMade } from "#/doc/patterns/shared/patternMade";
import { type TShape } from "#/doc/schema/shape";
import { type IBounds, seededRandom, type TVec } from "#/lib/math";

import { type TPattern } from "../patternSchema";

import { middleOf } from "./outlines";
import { backdropOf, NO_STROKE, outlinesParts } from "./outlinesShape";
import { markColorsOf } from "./shares";
import { type IWrap, plainPeriods, roomShown } from "./wrap";

/** What's shown of a tile that repeats and whole turns of what's on it round that. */
const wholeTurnsRound = (wrap: IWrap, [across, down]: TVec): IBounds => {
	const { tile } = wrap;
	const room = roomShown(wrap, 8);

	return {
		minX: tile.minX + Math.floor((room.minX - tile.minX) / across) * across,
		minY: tile.minY + Math.floor((room.minY - tile.minY) / down) * down,
		maxX: tile.minX + Math.ceil((room.maxX - tile.minX) / across) * across,
		maxY: tile.minY + Math.ceil((room.maxY - tile.minY) / down) * down,
	};
};

/** Stripes across and down in see-through colours, so where they cross is a third colour. */
export const plaidIn = (options: TPattern, wrap?: IWrap): IPatternMade => {
	const { box, size, stray, colors, variant } = options;
	const random = seededRandom(options.seed);
	const group = makeGroup("Plaid");
	const marks = markColorsOf(colors);
	const unit = Math.max(size, 3);
	const sett: { width: number; color: number }[] =
		variant === "tartan"
			? (() => {
					const half = Array.from({ length: 3 + Math.floor(random() * 3) }, (_, i) => ({
						width: unit * (0.2 + random() * (0.6 + stray * 1.6)),
						color: i % marks.length,
					}));
					const gaps = half.flatMap((stripe) => [
						stripe,
						{ width: unit * (0.3 + random() * 0.9), color: -1 },
					]);

					return [...gaps, ...[...gaps].reverse()];
				})()
			: [
					{ width: unit, color: 0 },
					{ width: unit, color: -1 },
				];
	const repeat = sett.reduce((sum, stripe) => sum + stripe.width, 0);
	const opacity = variant === "tartan" ? 0.6 : 0.5;
	const shapes: TShape[] = [backdropOf(options, group.id, wrap)];
	const lineLengths = new Map<string, number>();
	const periods = wrap && plainPeriods(wrap);
	const room = wrap ? wholeTurnsRound(wrap, periods as TVec) : box;

	for (const isAcross of [true, false]) {
		const [from, to] = isAcross ? [room.minY, room.maxY] : [room.minX, room.maxX];
		const period = periods?.[isAcross ? 1 : 0];
		const grown = period ? period / repeat / Math.max(Math.round(period / repeat), 1) : 1;
		const byColor = new Map<number, TVec[][]>();

		for (let start = from; start < to - 1e-6; start += repeat * grown) {
			let at = start;

			for (const stripe of sett) {
				const end = Math.min(at + stripe.width * grown, to);

				if (stripe.color >= 0 && end - at > 0.2) {
					const outline: TVec[] = isAcross
						? [
								[room.minX, at],
								[room.maxX, at],
								[room.maxX, end],
								[room.minX, end],
							]
						: [
								[at, room.minY],
								[end, room.minY],
								[end, room.maxY],
								[at, room.maxY],
							];
					byColor.set(stripe.color, [...(byColor.get(stripe.color) ?? []), outline]);
				}

				at += stripe.width * grown;

				if (at >= to) {
					break;
				}
			}
		}

		for (const [color, outlines] of byColor) {
			const { points, edges } = outlinesParts(outlines);
			const shape = newShapeOf({
				name: `${isAcross ? "Across" : "Down"} ${color + 1}`,
				groupId: group.id,
				points,
				edges,
				origin: middleOf(box),
				fill: { kind: "solid", color: marks[color % marks.length] },
				stroke: NO_STROKE,
				opacity,
			} as Partial<TShape>);
			shapes.push(shape);

			if (periods) {
				lineLengths.set(shape.id, periods[isAcross ? 0 : 1]);
			}
		}
	}

	return { shapes, groups: [group], lineLengths };
};
