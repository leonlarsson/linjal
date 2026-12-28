import { clamp, mod, seededRandom, type TVec } from "#/lib/math";

import type { TPattern } from "../patternSchema";

import { alongLine, far } from "./mapLines";
import type { IMapLook } from "./mapLook";
import { mapBaseOf } from "./sheet/mapBase";
import { mapContoursOf } from "./sheet/mapContours";
import { mapLetteringOf } from "./sheet/mapLettering";
import { mapNetworkOf } from "./sheet/mapNetwork";
import { mapPenOf } from "./sheet/mapPen";
import { mapReliefOf } from "./sheet/mapRelief";

/** A map's sheet: its land, and all that draws and writes on it, for the styles to draw with. */
export const makeSheet = (options: TPattern, look: IMapLook, groupId: string) => {
	const base = mapBaseOf(options, look, groupId);
	const { own, width, height, share } = base;
	const { seed } = options;
	const pen = mapPenOf(base);

	/** Places all over, no two near each other, in an order that never changes. */
	const strewn = (name: number, apart: number, most: number) => {
		const random = seededRandom(seed * 911 + name * 77 + 5);
		const spots: TVec[] = [];

		for (let i = 0; i < most * 5 && spots.length < most; i++) {
			const spot: TVec = [(random() - 0.5) * width, (random() - 0.5) * height];

			if (spots.every((other) => far(other, spot) > apart)) {
				spots.push(spot);
			}
		}

		return spots;
	};

	const travelers = (lines: TVec[][], each = 1) => {
		const amount = share("travelers");
		const count = Math.round(lines.length * each * amount * 2);

		return Array.from({ length: Math.min(count, 60) }, (_, i) => {
			const own_ = lines[i % lines.length];
			const share_ = mod(i * 0.382 + 0.2 + options.flowShift, 1);
			const { at, way } = alongLine(own_, share_);

			// It grows from nothing at one end, and is gone at the other.
			return { at, way, size: clamp(Math.min(share_, 1 - share_) * 14, 0, 1) };
		});
	};

	const placed = (outline: TVec[], at: TVec, size: number, [cos, sin]: TVec = [1, 0]): TVec[] =>
		outline.map(([x, y]) => [
			at[0] + (x * cos - y * sin) * size,
			at[1] + (x * sin + y * cos) * size,
		]);

	return {
		...base,
		...pen,
		...mapReliefOf(base, pen),
		...mapContoursOf(base, pen),
		...mapNetworkOf(base, pen),
		...mapLetteringOf(base, pen),
		pieces: own.pieces,
		flow: mod(options.flowShift, 1),
		strewn,
		travelers,
		placed,
		random: (name: number) => seededRandom(seed * 577 + name * 131 + 17),
	};
};

export type TMapSheet = ReturnType<typeof makeSheet>;
