import { rectShape } from "#/doc/makers";
import { type TShape } from "#/doc/schema/shape";
import { lightnessOf, parseColor, toHex } from "#/lib/color";
import { mod, TAU } from "#/lib/math";

import { type TPattern } from "../patternSchema";
import { NO_STROKE } from "../shared/outlinesShape";

import { type ILay } from "./guillocheLines";
import { type TShine } from "./guillocheParts";

/** In how many steps a light goes from nothing to its strongest. */
const SHINE_STEPS = 5;

const SHINE_ON_PAPER = 0.8;

/** Shares of a box rounded, so a last digit, which browsers differ in, is never part of them. */
const millionths = (value: number) => Math.round(value * 1e6) / 1e6;

/**
 * A light across the picture.
 * On a dark ground it's white that brightens what's bright and leaves the dark nearly as it is.
 * So the lines gleam as cut metal does.
 */
export const shineShape = (
	{ strength, width, angle, place }: TShine,
	{ box, flowShift, colors }: TPattern,
	groupId: string,
): TShape => {
	const isOnPaper = lightnessOf(colors[0]) >= 0.5;
	const light = isOnPaper ? parseColor(colors[0]) : { r: 255, g: 255, b: 255 };
	const most = strength * (isOnPaper ? SHINE_ON_PAPER : 1);
	const turn = (angle * TAU) / 360;
	const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
	const [wide, tall] = [box.maxX - box.minX, box.maxY - box.minY];
	const reach = Math.abs(cos) * wide + Math.abs(sin) * tall;
	const round = Math.max(1, width);
	const middle = mod(place + flowShift * round, round);
	const lightAt = (share: number) => {
		const away = Math.abs(mod(share - middle + round / 2, round) - round / 2) / (width / 2);

		return away < 1 ? most * (0.5 + 0.5 * Math.cos(away * Math.PI)) : 0;
	};
	const turns = [-round, 0, round].flatMap((lap) =>
		Array.from(
			{ length: SHINE_STEPS * 2 + 1 },
			(_, k) => middle + lap + (k / SHINE_STEPS / 2 - 0.5) * width,
		),
	);
	const offsets = [0, ...turns.filter((at) => at > 0 && at < 1), 1].sort((a, b) => a - b);

	return rectShape(box.minX, box.minY, wide, tall, {
		name: "Light",
		groupId,
		blend: isOnPaper ? "normal" : "overlay",
		fill: {
			kind: "linear",
			stops: offsets.map((offset) => ({
				offset,
				color: toHex({ ...light, a: lightAt(offset) }),
			})),
			gradientAngle: 0,
			gradientLine: [-1, 1].map((side) => [
				millionths(0.5 + (side * cos * reach) / wide / 2),
				millionths(0.5 + (side * sin * reach) / tall / 2),
			]),
			span: "shape",
		},
		stroke: { ...NO_STROKE },
	} as Partial<TShape>);
};

/** How many waves of a part's own length go once along it, none shorter than `finest`. */
export const wavesAlong = (lay: ILay, waveLength: number, finest: number) => {
	const wanted = lay.lengthAt(0.5) / Math.max(waveLength, finest);

	return lay.isClosed ? Math.max(Math.round(wanted / 4), 1) * 4 : Math.max(Math.round(wanted), 1);
};
