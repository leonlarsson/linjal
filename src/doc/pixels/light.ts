import { ditherAt } from "./field";
import type { TPixelLight } from "./schema";

/** What lights a picture. Lights of a kind this version doesn't know light nothing. */
export interface ILighting {
	lights: readonly Pick<TPixelLight, "kind" | "x" | "y" | "reach" | "strength" | "isHidden">[];
	/** How light it is all round, 0 at night and 1 at noon. */
	daylight: number;
}

/** Below this much daylight it gets darker faster, by this many shades more at none. */
const EVENING = 0.6;
const NIGHT = 1.9;

/** How light a pixel comes out: its own shade, and what each light adds by which way it faces. */
export const lightingOf = ({ lights, daylight }: ILighting) => {
	const shining = lights.filter(({ isHidden }) => !isHidden);
	const suns = shining.filter(({ kind }) => kind === "sun");
	const lamps = shining.filter(({ kind }) => kind === "lamp");
	// A shade or so darker into the evening, and three at night, which is what lamps stand out from.
	const allRound = daylight * 1.5 - 1.25 - Math.max(1 - daylight / EVENING, 0) * NIGHT;
	return (x: number, y: number, shade: number, nx: number, ny: number) => {
		let value = shade + allRound;
		for (const sun of suns) {
			const dx = sun.x - x;
			const dy = sun.y - y;
			value +=
				((nx * dx + ny * dy) / (Math.hypot(dx, dy) + 14)) * (1.1 + daylight * 1.2) * sun.strength;
		}
		for (const lamp of lamps) {
			const dx = lamp.x - x;
			const dy = lamp.y - y;
			const far = Math.hypot(dx, dy * 1.1);
			if (far < lamp.reach) {
				const near = 1 - far / lamp.reach;
				value +=
					near *
						(1.08 - daylight) *
						(3.6 + ((nx * dx + ny * dy) / (far + 4)) * 2.2) *
						lamp.strength +
					(ditherAt(x, y) - 0.5) * 0.7 * (1 - daylight);
			}
		}
		return value;
	};
};

/** How light a pixel comes out, by where it is, its shade and which way it faces. */
export type TLight = ReturnType<typeof lightingOf>;
