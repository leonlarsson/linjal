import { seededRandom } from "#/lib/math";

import { FAMILIES, ICON_FAMILIES } from "./iconFamilies";
import { type ILoop } from "./iconLoops";

/** How often each is thrown, against 1: marks and machine parts more than what any app has. */
const OFTEN: Record<string, number> = {
	plates: 3.5,
	punched: 1.6,
	modules: 1.8,
	grooves: 1.6,
	split: 1.5,
	rotor: 1.5,
	battery: 0.5,
	lock: 0.4,
	operator: 0.35,
	signal: 0.5,
	drop: 0.7,
};

export type TIconSet = "all" | "parts" | "marks" | "signs";

const SETS: Record<Exclude<TIconSet, "all">, string[]> = {
	parts: ["rotor", "gear", "nut", "eye", "chip", "unit", "valve", "layers", "battery", "capsule"],
	marks: ["punched", "plates", "grooves", "modules", "split", "cross", "target", "levels"],
	signs: ["arrow", "warning", "drop", "lock", "signal", "operator", "cycle", "cross", "battery"],
};

/** The icon of a seed, in a square from -1 to 1. */
export const iconOf = (seed: number, flow = 0, set: TIconSet = "all"): ILoop[] => {
	const random = seededRandom(seed * 7919 + 101);
	const families = set === "all" ? ICON_FAMILIES : SETS[set];
	const weights = families.map((family) => OFTEN[family] ?? 1);
	let left = random() * weights.reduce((sum, one) => sum + one, 0);
	const family =
		families.find((_, i) => {
			left -= weights[i];

			return left < 0;
		}) ?? families[0];
	const loops = FAMILIES[family](random, flow);

	// A punched mark can come out all but empty; then it's a wheel.
	return loops.length > 0 ? loops : FAMILIES.gear(random, flow);
};
