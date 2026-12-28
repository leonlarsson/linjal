import type { TCurve } from "#/doc/geometry/bezier";
import type { TOneLine } from "#/doc/patterns/oneLine/lineBends";
import { lightnessOf } from "#/lib/color";
import { clamp, degToRad, type IBounds, mod, type TVec } from "#/lib/math";

import { noiseField } from "../shared/noise";
import { throwOfId } from "../shared/shares";

/** The most with what's finer in places, which a deep focus could otherwise make sixty times as many. */
export const MOST_STOPS = 12000;

/** How far a place is outside a shape's edge (below 0, inside), the shape about 1 from its middle. */
const outsideOf = (shape: TFocus["shape"], x: number, y: number): number => {
	const far = Math.hypot(x, y);

	switch (shape) {
		case "ring":
			return Math.abs(far - 0.76) - 0.24;
		case "moon":
			return Math.max(far - 1, 0.86 - Math.hypot(x - 0.5, y + 0.1));
		case "band":
			return Math.abs(y) - 0.5;
		case "heart": {
			const px = Math.abs(x) * 0.62;
			// Its cleft goes deep: drawn by a line and not an edge, a shallow one is lost.
			const cleft = 0.13 * Math.max(1 - px / 0.26, 0) ** 2;
			const py = 0.56 - y * 0.62 + cleft * clamp(0.5 - y, 0, 1);

			if (py + px > 1) {
				return (Math.hypot(px - 0.25, py - 0.75) - Math.SQRT2 / 4) / 0.62;
			}

			const low = 0.5 * Math.max(px + py, 0);
			const near = Math.min(Math.hypot(px, py - 1), Math.hypot(px - low, py - low));

			return (near * Math.sign(px - py)) / 0.62;
		}
		case "star": {
			const turn = mod(Math.atan2(x, -y) + Math.PI / 5, (2 * Math.PI) / 5) - Math.PI / 5;
			const [px, py] = [far * Math.abs(Math.sin(turn)), far * Math.cos(turn)];
			const [tip, dent]: TVec[] = [
				[0, 1.06],
				[0.46 * Math.sin(Math.PI / 5), 0.46 * Math.cos(Math.PI / 5)],
			];
			const [ex, ey] = [dent[0] - tip[0], dent[1] - tip[1]];
			const along = clamp(((px - tip[0]) * ex + (py - tip[1]) * ey) / (ex * ex + ey * ey), 0, 1);
			const off = Math.hypot(px - tip[0] - ex * along, py - tip[1] - ey * along);

			return ex * (py - tip[1]) - ey * (px - tip[0]) > 0 ? off : -off;
		}
		default:
			return far - 1;
	}
};

export const smoothStep = (t: number) => {
	const held = clamp(t, 0, 1);

	return held * held * (3 - 2 * held);
};

/**
 * How much a place on the page is in a shape: 0 outside it, 1 well inside, by what it looks like.
 * A ball is drawn by its dark side, or on a dark `ground`.
 */
export const amountIn = (focus: TFocus, box: IBounds, seed: number, ground: string) => {
	const isNight = lightnessOf(ground) < 0.5;
	const [width, height] = [box.maxX - box.minX, box.maxY - box.minY];
	const middle: TVec = [box.minX + focus.x * width, box.minY + focus.y * height];
	const reach = Math.max((focus.size * Math.min(width, height)) / 2, 1);
	const [cos, sin] = [Math.cos(degToRad(-focus.turn)), Math.sin(degToRad(-focus.turn))];
	const placeOf = ([x, y]: TVec): TVec => {
		const [dx, dy] = [(x - middle[0]) / reach, (y - middle[1]) / reach];

		return [dx * cos - dy * sin, dx * sin + dy * cos];
	};

	if (focus.shape === "hills") {
		const land = noiseField(seed + 211 + throwOfId(focus.id) * 1013, reach * 1.1, 0);
		const edge = 0.02 + focus.softness * 0.3;

		return ([x, y]: TVec) => smoothStep((land(x - middle[0], y - middle[1]) - 0.52) / edge + 0.5);
	}

	if (focus.shape === "ball") {
		return (at: TVec) => {
			const [x, y] = placeOf(at);
			const far = Math.hypot(x, y);
			const up = Math.sqrt(Math.max(1 - far * far, 0));
			const lit = Math.max(-x * 0.5 - y * 0.56 + up * 0.66, 0);
			const back = Math.max(x * 0.62 + y * 0.66 - up * 0.2, 0) ** 3 * 0.55;
			const edge = Math.max(focus.softness * 0.9, 1e-6);
			const much = isNight ? lit * 1.05 + back : 1 - lit * 0.8 - back;

			return clamp(much, 0.3, 1) * smoothStep((1 - far) / edge + (far <= 1 ? 0.5 : 0));
		};
	}

	const edge = Math.max(focus.softness * 1.4, 1e-6);

	return (at: TVec) => {
		const [x, y] = placeOf(at);

		return smoothStep(0.5 - outsideOf(focus.shape, x, y) / edge);
	};
};

/** A piece of the line where it lies on the page. */
export interface IPiece {
	curve: TCurve;
	isStraight: boolean;
	length: number;
	/** How far along the whole line it starts, in px. */
	from: number;
	/** How much room it has from one line to the next where it starts, halfway and where it ends, in px. */
	rooms: [number, number, number];
	/** Where it starts and ends before anything bends the lines: what's in the picture is there. */
	places: [TVec, TVec];
	startsSharp: boolean;
}

export type TFocus = TOneLine["focuses"][number];
