import { clamp, seededRandom, TAU } from "#/lib/math";

import { count, fixed, type IInstrument } from "../instrumentParts";

export const LATTICE: IInstrument = {
	title: "DOT LATTICE",
	code: "DL",
	isRound: false,
	draw: ({ pen, box, time, seed, inks, detail, accentShare }) => {
		const random = seededRandom(seed);
		const step = Math.min(box.width, box.height) / count(9, 34, detail);
		const [columns, rows] = [Math.floor(box.width / step), Math.floor(box.height / step)];
		const [left, top] = [
			box.x + (box.width - columns * step) / 2,
			box.y + (box.height - rows * step) / 2,
		];
		const lamps = Array.from({ length: 3 }, (_, i) => ({
			x: random() * 1.2 - 0.6,
			y: random() - 0.5,
			often: 2 + random() * 5,
			laps: i === 1 ? -1 : 1,
		}));
		let [least, most] = [1, 0];

		for (let row = 0; row < rows; row++) {
			for (let column = 0; column < columns; column++) {
				const [u, v] = [(column + 0.5 - columns / 2) / rows, (row + 0.5) / rows - 0.5];
				const wave =
					lamps.reduce(
						(sum, { x, y, often, laps }) =>
							sum + Math.cos(Math.hypot(u - x, v - y) * often * TAU - laps * time * TAU),
						0,
					) / lamps.length;
				const share = clamp(0.5 + wave * 0.62, 0.04, 1) ** 1.5;
				least = Math.min(least, share);
				most = Math.max(most, share);
				pen.dots(
					[
						{
							at: [left + (column + 0.5) * step, top + (row + 0.5) * step],
							share: Math.max(share, 0.12),
						},
					],
					{
						color: share > 1 - accentShare * 0.8 ? inks.accent : inks.ink,
						most: step * 0.86,
						steps: 9,
					},
				);
			}
		}

		return [
			{ label: "DOTS", value: `${columns}×${rows}` },
			{ label: "LEAST", value: fixed(least), isLive: true },
			{ label: "MOST", value: fixed(most), isLive: true },
		];
	},
};
