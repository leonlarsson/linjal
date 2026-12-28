import { contourLines } from "#/doc/patterns/shared/contours";
import { lerp, seededRandom, TAU, type TVec } from "#/lib/math";

import { count, type IInstrument, padded } from "../instrumentParts";

export const MERGE: IInstrument = {
	title: "MERGE LINES",
	code: "ML",
	isRound: false,
	draw: ({ pen, box, time, seed, inks, detail, accentShare, thin }) => {
		const random = seededRandom(seed);
		const shorter = Math.min(box.width, box.height);
		const amount = 4 + Math.floor(random() * 4 * Math.min(box.width / box.height, 2));
		const drops = Array.from({ length: amount }, () => {
			const [x, y, size, far, from, laps] = [
				0.14 + random() * 0.72,
				0.16 + random() * 0.68,
				0.09 + random() * 0.12,
				0.05 + random() * 0.1,
				random() * TAU,
				random() < 0.5 ? 1 : -1,
			];

			return {
				x: box.x + box.width * x + Math.cos(from + laps * time * TAU) * far * shorter,
				y: box.y + box.height * y + Math.sin(from + laps * time * TAU) * far * shorter,
				size: size * shorter,
			};
		});
		const step = shorter / 64;
		const [columns, rows] = [Math.ceil(box.width / step), Math.ceil(box.height / step)];
		const values = new Float64Array((columns + 1) * (rows + 1));

		for (let row = 0; row <= rows; row++) {
			for (let column = 0; column <= columns; column++) {
				const [x, y] = [box.x + column * step, box.y + row * step];
				values[row * (columns + 1) + column] = drops.reduce(
					(sum, drop) => sum + drop.size ** 2 / ((x - drop.x) ** 2 + (y - drop.y) ** 2 + 1),
					0,
				);
			}
		}

		const grid = {
			columns,
			rows,
			values,
			at: (column: number, row: number): TVec => [box.x + column * step, box.y + row * step],
		};
		const levels = count(3, 14, detail);
		let bodies = 0;

		for (let i = 0; i < levels; i++) {
			const level = lerp(0.62, 5, (i / Math.max(levels - 1, 1)) ** 1.7);
			const isMain = i === 0;
			const isAccent = !isMain && i / levels > 1 - accentShare;

			for (const { spots, isClosed } of contourLines(grid, level)) {
				bodies += isMain ? 1 : 0;
				pen.line(spots, {
					color: isMain ? inks.ink : isAccent ? inks.accent : inks.mid,
					width: thin * (isMain ? 2.2 : 1),
					isClosed,
				});
			}

			// Its shape is there also while nothing's that high.
			pen.line([], { color: isAccent ? inks.accent : inks.mid, width: thin });
		}

		for (const { x, y } of drops) {
			pen.dots([{ at: [x, y], share: 1 }], { color: inks.accent, most: thin * 5 });
		}

		return [
			{ label: "SOURCES", value: String(amount) },
			{ label: "LEVELS", value: String(levels) },
			{ label: "BODIES", value: padded(bodies, 2), isLive: true },
		];
	},
};
