import type { TStreet } from "#/doc/starters/street/streetScene";
import { type TVec } from "#/lib/math";

import { glow, gradient, metreAt, parts, patch, spot, stroke, track } from "../streetKit";

export const drawRailway = ({ tracks, put }: TStreet) => {
	const railDepth = 5.2;

	const rail = (x: number, y: number) => spot(x, y, railDepth);

	put(
		railDepth,
		patch(
			"Viaduct",
			[rail(-6, 7.05), rail(6, 7.05), rail(6, 6.45), rail(-6, 6.45)],
			gradient("#1b1e3a", "#0b0c1a"),
		),
		parts(
			"Viaduct girders",
			Array.from({ length: 13 }, (_, i): TVec[] => [
				rail(-6 + i, 7.05),
				rail(-5.5 + i, 6.45),
				rail(-5 + i, 7.05),
			]),
			false,
			{ stroke: stroke("#ffffff1f", 1) },
		),
	);

	const carriages: TVec[][] = [];

	const trainWindows: TVec[][] = [];

	for (let i = 0; i < 5; i++) {
		const start = i * 4.1;
		carriages.push([
			rail(start, 9.2),
			rail(start + 3.95, 9.2),
			rail(start + 3.95, 7.1),
			rail(start, 7.1),
		]);

		for (let w = 0; w < 5; w++) {
			const wx = start + 0.35 + w * 0.7;
			trainWindows.push([
				rail(wx, 8.75),
				rail(wx + 0.5, 8.75),
				rail(wx + 0.5, 8.05),
				rail(wx, 8.05),
			]);
		}
	}

	const train = parts("Train", carriages, true, {
		fill: gradient("#3b4160", "#1c2036"),
		stroke: stroke("#8fa0d033", 1),
	});

	const trainLights = parts("Train windows", trainWindows, true, {
		fill: gradient("#fff3d0", "#ffc66e"),
		glow: glow("#ffb85c", 5, 1.2),
	});

	const trainLength = metreAt(railDepth) * 20.5;

	for (const shape of [train, trainLights]) {
		shape.transform.x = -trainLength - 420;
		tracks.push(
			track(shape, "transform.x", [
				[0, -trainLength - 420, "hold"],
				[2, -trainLength - 420, "linear"],
				[6.2, 760, "hold"],
			]),
		);
	}

	put(railDepth + 0.05, train, trainLights);
};
