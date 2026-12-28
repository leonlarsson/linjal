import { type TStroke } from "#/doc/schema/look";
import { type TPaint } from "#/doc/schema/paint";
import { dot, type TVec } from "#/lib/math";

import { heightOf, type IWrap, nearestWave, outAndBack, wavesAt, widthOf } from "../wrap";

/** The colors of a line that go across the sheet and come round with it, for a shape in `bounds`. */
export const paintAcross = (
	wrap: IWrap,
	colors: string[],
	angle: number,
	bounds: { minX: number; minY: number; maxX: number; maxY: number },
): TStroke["paint"] => {
	if (colors.length === 1) {
		return { kind: "solid", color: colors[0] };
	}

	const wave = nearestWave(wrap, angle);
	const corners: TVec[] = [
		[bounds.minX, bounds.minY],
		[bounds.maxX, bounds.minY],
		[bounds.maxX, bounds.maxY],
		[bounds.minX, bounds.maxY],
	];
	const reaches = corners.map((corner) => wavesAt(wrap, wave, corner));
	const [first, last] = [Math.floor(Math.min(...reaches)), Math.ceil(Math.max(...reaches))];
	const squared = dot(wave.way, wave.way);
	const placeOf = (waves: number): TVec => [
		(wrap.tile.minX + (wave.way[0] / squared) * waves - bounds.minX) / widthOf(bounds),
		(wrap.tile.minY + (wave.way[1] / squared) * waves - bounds.minY) / heightOf(bounds),
	];
	const steps = (colors.length - 1) * 2;
	const all = (last - first) * steps;

	return {
		kind: "linear",
		stops: Array.from({ length: all + 1 }, (_, i) => ({
			offset: i / all,
			color: colors[Math.round(outAndBack(i / steps) * (colors.length - 1))],
		})),
		gradientAngle: angle,
		gradientLine: [placeOf(first), placeOf(last)],
		span: "shape",
	} as Extract<TPaint, { kind: "linear" }>;
};

/** How far through its colors each of so many in a row is: out and back, no two neighbours alike. */
export const shareInTurn = (at: number, count: number) => {
	const own = ((at % count) + count) % count;
	const peak = Math.max(Math.floor(count / 2), 1);

	return own <= peak ? own / peak : (count - own) / (count - peak);
};
