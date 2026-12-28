import { mod, seededRandom } from "#/lib/math";

import { count, type IInstrument, padded } from "../instrumentParts";

export const PUNCH: IInstrument = {
	title: "PUNCHED TAPE",
	code: "PT",
	isRound: false,
	draw: ({ pen, box, time, seed, inks, detail, accentShare, thin }) => {
		const random = seededRandom(seed);
		const rows = count(5, 14, detail);
		const tall = box.height / rows;
		const wide = tall * 0.46;
		const columns = Math.floor(box.width / wide);
		const tapes = Array.from({ length: rows }, (_, row) => {
			const [often, laps] = [0.28 + random() * 0.4, 1 + Math.floor(random() * 3)];

			return {
				holes: Array.from({ length: columns }, () => random() < often),
				by: Math.floor(time * columns * (row % 2 === 0 ? laps : -laps) + 1e-6),
			};
		});
		const [readFrom, readWide] = [
			Math.floor(columns * (0.2 + random() * 0.4)),
			Math.max(Math.round(columns * accentShare * 0.6), accentShare > 0 ? 1 : 0),
		];
		let punched = 0;
		let sum = 0;
		tapes.forEach(({ holes, by }, row) => {
			const y = box.y + (row + 0.5) * tall;

			for (let column = 0; column < columns; column++) {
				const x = box.x + (column + 0.5) * wide + (box.width - columns * wide) / 2;
				const isHole = holes[mod(column + by, columns)];
				const isRead = column >= readFrom && column < readFrom + readWide;
				punched += isHole ? 1 : 0;
				sum = isRead ? (sum * 2 + (isHole ? 1 : 0)) % 65521 : sum;
				const high = tall * (isHole ? 0.34 : 0.05);
				pen.line(
					[
						[x, y - high],
						[x, y + high],
					],
					{
						color: isRead ? inks.accent : isHole ? inks.ink : inks.mid,
						width: isHole ? wide * 0.55 : thin * 1.2,
					},
				);
			}
		});
		const edge = box.x + (box.width - columns * wide) / 2;

		if (readWide > 0) {
			for (const column of [readFrom, readFrom + readWide]) {
				pen.line(
					[
						[edge + column * wide, box.y],
						[edge + column * wide, box.y + box.height],
					],
					{ color: inks.accent, width: thin },
				);
			}
		}

		return [
			{ label: "PLACES", value: String(rows * columns) },
			{ label: "PUNCHED", value: String(punched) },
			{ label: "SUM", value: padded(sum, 5), isLive: true },
		];
	},
};
