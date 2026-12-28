import { contourLines } from "#/doc/patterns/shared/contours";
import { seededRandom, TAU, type TVec } from "#/lib/math";

import { count, type IInstrument, padded } from "../instrumentParts";

export const RELIEF: IInstrument = {
	title: "RELIEF",
	code: "RL",
	isRound: false,
	draw: ({ pen, box, time, seed, inks, detail, accentShare, thin }) => {
		const random = seededRandom(seed);
		const hills = Array.from({ length: 5 }, () => {
			const [x, y, size, high, from] = [
				0.1 + random() * 0.8,
				0.1 + random() * 0.8,
				0.1 + random() * 0.18,
				0.4 + random() * 0.6,
				random() * TAU,
			];

			return {
				x: x + 0.07 * Math.cos(from + time * TAU),
				y: y + 0.07 * Math.sin(from + time * TAU),
				size,
				high,
			};
		});
		const share = box.width / box.height;
		const step = Math.min(box.width, box.height) / 56;
		const [columns, rows] = [Math.ceil(box.width / step), Math.ceil(box.height / step)];
		const values = new Float64Array((columns + 1) * (rows + 1));
		let top = { value: 0, at: [box.x, box.y] as TVec };

		for (let row = 0; row <= rows; row++) {
			for (let column = 0; column <= columns; column++) {
				const at: TVec = [
					Math.min(box.x + column * step, box.x + box.width),
					Math.min(box.y + row * step, box.y + box.height),
				];
				const [u, v] = [(at[0] - box.x) / box.width, (at[1] - box.y) / box.height];
				const value = hills.reduce(
					(sum, { x, y, size, high }) =>
						sum +
						high *
							Math.exp(
								-(((u - x) * Math.max(share, 1)) ** 2 + ((v - y) / Math.min(share, 1)) ** 2) /
									size ** 2 /
									2,
							),
					0.06 * Math.sin(u * 9 + 1) * Math.cos(v * 7),
				);
				values[row * (columns + 1) + column] = value;
				top = value > top.value ? { value, at } : top;
			}
		}

		const grid = {
			columns,
			rows,
			values,
			at: (column: number, row: number): TVec => [
				Math.min(box.x + column * step, box.x + box.width),
				Math.min(box.y + row * step, box.y + box.height),
			],
		};
		const lines = count(7, 30, detail);

		for (let i = 1; i <= lines; i++) {
			const level = (i / (lines + 1)) * 1.5;
			const isHeavy = i % 5 === 0;
			const isHigh = level > 1.5 * (1 - accentShare);
			const color = isHigh ? inks.accent : isHeavy ? inks.ink : inks.mid;
			const width = thin * (isHeavy ? 1.8 : 1);
			pen.line([], { color, width });

			for (const { spots, isClosed } of contourLines(grid, level)) {
				pen.line(spots, { color, width, isClosed });
			}
		}

		const size = thin * 5;

		for (const [dx, dy] of [
			[1, 0],
			[0, 1],
		]) {
			pen.line(
				[
					[top.at[0] - dx * size, top.at[1] - dy * size],
					[top.at[0] + dx * size, top.at[1] + dy * size],
				],
				{ color: inks.ink, width: thin * 2 },
			);
		}

		return [
			{ label: "HILLS", value: String(hills.length) },
			{ label: "LINES", value: String(lines) },
			{ label: "TOP", value: String(padded(top.value * 1000, 4)), isLive: true },
		];
	},
};
