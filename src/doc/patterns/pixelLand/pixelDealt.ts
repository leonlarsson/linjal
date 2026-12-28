import type { TPattern } from "#/doc/patterns/patternSchema";
import { thousandths } from "#/lib/math";

import { hourOf, isMoonUp } from "./pixelHours";
import { chanceOf } from "./pixelSprites";
import { hasWater, landStyleOf, newThing, type TPixelThing } from "./pixelThings";
import { thingsInView } from "./pixelViews";

/** The things a seed deals to a Pixel land, until somebody takes hold of one of them. */

/** The side of the picture the seed puts the light on: -1 the left, 1 the right. */
export const sideOfLight = (seed: number) => (chanceOf(seed + 101, 1) < 0.5 ? -1 : 1);

/** What the things in a land are dealt by. */
export type TLandSettings = Pick<TPattern, "seed" | "variant" | "height" | "count" | "pixelLand">;

/** The things a seed puts in a land, in shares of the picture, whatever its shape. */
export const dealtThings = (settings: TLandSettings): TPixelThing[] => {
	const { seed, variant, height, pixelLand } = settings;
	const { horizon, hour, growth } = pixelLand;
	const style = landStyleOf(variant);
	const at = (n: number, k = 0) => chanceOf(seed + 101, n, k);

	if (style === "alpine" || style === "shore") {
		return thingsInView(settings, style);
	}

	const things: TPixelThing[] = [];
	const isMoon = isMoonUp(hour);
	// The light off the middle, to one side or the other.
	const side = sideOfLight(seed);
	const sunX = 0.5 + side * (0.08 + at(2) * 0.2);
	const isLow = !isMoon && (hour < 8 || hour > 17);
	things.push(
		newThing({
			id: "s1",
			sort: isMoon ? "moon" : "sun",
			x: thousandths(sunX),
			y: thousandths(horizon * (isLow ? 0.62 + at(3) * 0.2 : 0.22 + at(3) * 0.22)),
			size: thousandths(isLow ? 0.2 + at(4) * 0.12 : 0.1 + at(4) * 0.07),
		}),
	);
	const clouds = 2 + Math.floor(at(5) * 4);

	for (let i = 0; i < clouds; i++) {
		// Each has a stretch of the sky to itself, the large ones higher up.
		const y = 0.18 + at(i, 11) * 0.5;
		things.push(
			newThing({
				id: `c${i + 1}`,
				sort: "cloud",
				x: thousandths((i + 0.15 + at(i, 10) * 0.7) / clouds),
				y: thousandths(horizon * y),
				size: thousandths((0.38 - y * 0.3) * (0.6 + at(i, 12) * 0.8)),
			}),
		);
	}

	if (style === "lake") {
		// One mountain that it's about, across from the light, and a lower one beside it.
		const x = 0.5 - side * (0.1 + at(20) * 0.16);
		const high = horizon * (0.42 + height * 0.42);
		things.push(
			newThing({
				id: "m1",
				sort: "peak",
				x: thousandths(x),
				y: thousandths(horizon - 0.03),
				size: thousandths(high),
			}),
			newThing({
				id: "m2",
				sort: "peak",
				x: thousandths(
					x - side * (0.24 + at(21) * 0.12) < 0.02 ? 0.05 : x - side * (0.24 + at(21) * 0.12),
				),
				y: thousandths(horizon - 0.035),
				size: thousandths(high * (0.55 + at(22) * 0.2)),
			}),
		);
	}

	if (style === "islands") {
		const many = 2 + Math.floor(at(30) * 2);

		for (let i = 0; i < many; i++) {
			const y = horizon + (i === 0 ? 0.13 + at(31) * 0.06 : 0.02 + at(i, 32) * 0.06);
			things.push(
				newThing({
					id: `i${i + 1}`,
					sort: "island",
					x: thousandths(
						i === 0
							? 0.5 - side * (0.18 + at(33) * 0.1)
							: 0.5 + side * (0.14 + i * 0.16 + at(i, 34) * 0.1),
					),
					y: thousandths(y),
					size: thousandths(i === 0 ? 0.3 + at(35) * 0.12 : 0.1 + at(i, 36) * 0.08),
				}),
			);
		}
	}

	if (style === "desert") {
		const many = 2 + Math.floor(at(40) * 2);

		for (let i = 0; i < many; i++) {
			things.push(
				newThing({
					id: `m${i + 1}`,
					sort: "peak",
					look: "mesa",
					x: thousandths(
						0.5 - side * (i === 0 ? 0.22 + at(41) * 0.1 : -0.12 - i * 0.14 * (0.6 + at(i, 42))),
					),
					y: thousandths(horizon - 0.005),
					size: thousandths((i === 0 ? 0.3 : 0.12 + at(i, 43) * 0.1) * (0.55 + height * 0.7)),
				}),
			);
		}

		const down = (share: number) => thousandths(horizon + (1 - horizon) * share);
		// Boulders that came down long ago: some lie far out, and a few large ones by the way.
		things.push(
			newThing({
				id: "k1",
				sort: "rock",
				look: "round",
				x: thousandths(0.5 + side * (0.1 + at(46) * 0.3)),
				y: down(0.34),
				size: 0.035,
				count: 3,
			}),
			newThing({
				id: "k2",
				sort: "rock",
				look: "rocky",
				x: thousandths(0.5 + side * (0.3 + at(47) * 0.14)),
				y: down(0.86),
				size: thousandths(0.1 + at(48) * 0.05),
				count: 2 + Math.floor(at(49) * 2),
			}),
		);

		if (growth > 0) {
			// One great cactus close by, and the rest smaller the farther out they stand.
			for (let i = 0; i < Math.ceil(growth * 6); i++) {
				const y = i === 0 ? 0.8 + at(52) * 0.1 : 0.12 + at(i, 44) ** 1.4 * 0.5;
				things.push(
					newThing({
						id: `t${i + 1}`,
						sort: "tree",
						x: thousandths(i === 0 ? 0.5 - side * (0.26 + at(53) * 0.16) : 0.06 + at(i, 45) * 0.88),
						y: down(y),
						size: thousandths(i === 0 ? 0.36 + at(54) * 0.14 : 0.05 + y * 0.26),
					}),
				);
			}

			for (let i = 0; i < Math.round(growth * 4); i++) {
				const y = 0.3 + (i / 4) * 0.62;
				things.push(
					newThing({
						id: `e${i + 1}`,
						sort: "reeds",
						x: thousandths(0.08 + at(i, 55) * 0.84),
						y: down(y),
						size: thousandths(0.025 + y * 0.035),
						count: 2 + Math.floor(at(i, 56) * 4),
					}),
				);
			}
		}
	}

	if (style === "forest" && at(50) < 0.75) {
		const y = horizon + (1 - horizon) * 0.42;
		things.push(
			newThing({
				id: "h1",
				sort: "house",
				x: thousandths(0.5 - side * (0.12 + at(51) * 0.14)),
				y: thousandths(y),
				size: 0.085,
			}),
		);
	}

	if (hasWater(style) && at(62) < 0.7) {
		const y = horizon + (1 - horizon) * (0.18 + at(63) * 0.35);
		things.push(
			newThing({
				id: "b1",
				sort: "boat",
				x: thousandths(0.5 - side * (at(64) * 0.24 - 0.02)),
				y: thousandths(y),
				size: thousandths(0.085 + (y - horizon) * 0.36),
				isFlipped: at(65) < 0.5,
			}),
		);
	}

	if (at(70) < 0.45 && !isMoon) {
		things.push(
			newThing({
				id: "f1",
				sort: "birds",
				x: thousandths(0.5 - side * at(71) * 0.3),
				y: thousandths(horizon * (0.3 + at(72) * 0.35)),
				size: 0.16,
				count: 3 + Math.floor(at(73) * 5),
			}),
		);
	}

	return things;
};

/** The things in a land: somebody's own, or what the seed deals. */
export const thingsIn = (settings: TLandSettings): TPixelThing[] =>
	settings.pixelLand.dealsThings ? dealtThings(settings) : settings.pixelLand.things;

/** Whether there's anything in a land that moves by itself: water, mist, a cloud, stars. */
export const hasLife = (settings: TLandSettings) => {
	const { falls, hour, mist, starAmount } = settings.pixelLand;
	const style = landStyleOf(settings.variant);

	return (
		hasWater(style) ||
		(style === "forest" && mist > 0) ||
		falls.some(({ sort, amount }) => sort !== "none" && amount > 0) ||
		hourOf(hour).stars * starAmount > 0 ||
		thingsIn(settings).some((one) => ["cloud", "birds", "house"].includes(one.sort))
	);
};
