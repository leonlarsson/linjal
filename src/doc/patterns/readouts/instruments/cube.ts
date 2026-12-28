import { clamp, seededRandom, TAU, type TVec } from "#/lib/math";

import { count, type IInstrument, middleIn, padded, reachIn, turned } from "../instrumentParts";

export const CUBE: IInstrument = {
	title: "CRYSTAL",
	code: "CR",
	isRound: true,
	draw: ({ pen, box, time, seed, inks, detail, accentShare, thin }) => {
		const random = seededRandom(seed);
		const at = middleIn(box);
		const radius = reachIn(box);
		const side = count(2, 6, detail);
		const [across, over] = [random() * 0.8 + 0.3, -0.5 - random() * 0.25];
		const turn = across + time * TAU;
		const place = (corner: number[]): { at: TVec; z: number } => {
			const [x, y, z] = turned(
				corner.map((value) => value / (side - 1) - 0.5),
				turn,
				over,
			);
			const near = 1 / (1 - z * 0.22);

			return { at: [at[0] + x * radius * 1.14 * near, at[1] + y * radius * 1.14 * near], z };
		};
		const corners: number[][] = [];

		for (let i = 0; i < side ** 3; i++) {
			corners.push([i % side, Math.floor(i / side) % side, Math.floor(i / side / side)]);
		}

		for (const corner of corners) {
			for (let way = 0; way < 3; way++) {
				if (corner[way] < side - 1) {
					const next = corner.map((value, i) => value + (i === way ? 1 : 0));
					pen.line([place(corner).at, place(next).at], { color: inks.mid, width: thin });
				}
			}
		}

		const middle = (side - 1) / 2;
		const isMarked = ([x, y, z]: number[]) =>
			Math.max(Math.abs(x - middle), Math.abs(z - middle)) + (side - 1 - y) * 0.5 <=
			accentShare * (side + 0.6) * 0.8 + 0.01;
		let marked = 0;

		for (const corner of corners) {
			const { at: spot, z } = place(corner);
			const isLit = accentShare > 0 && isMarked(corner);
			marked += isLit ? 1 : 0;
			pen.dots([{ at: spot, share: clamp(0.72 + z * 0.45, 0.3, 1) }], {
				color: isLit ? inks.accent : inks.ink,
				most: (radius / side) * 0.26,
				steps: 6,
			});
		}

		return [
			{ label: "NODES", value: String(side ** 3) },
			{ label: "BONDS", value: String(3 * side * side * (side - 1)) },
			{ label: "MARKED", value: padded(marked, 2) },
		];
	},
};
