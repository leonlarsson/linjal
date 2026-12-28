import { clamp, seededRandom } from "#/lib/math";

import { count, fixed, type IInstrument, padded, swaying } from "../instrumentParts";

export const SPECTRUM: IInstrument = {
	title: "SPECTRUM",
	code: "SP",
	isRound: false,
	draw: ({ pen, box, time, seed, inks, detail, accentShare, thin, type, hasWords }) => {
		const random = seededRandom(seed);
		const bars = Math.max(
			Math.round(count(16, 90, detail) * Math.min(box.width / box.height, 1.6)),
			8,
		);
		// The scale stands beside the bars, not under them.
		const left = box.x + (hasWords ? type * 2.6 : 0);
		const wide = (box.x + box.width - left) / bars;
		const wave = swaying(random, 6, 4);
		const slow = swaying(random, 3, 1);
		const valueAt = (i: number, when: number) => {
			const across = i / bars;

			return clamp(
				(0.32 + 0.34 * slow(across, when) + 0.26 * wave(across * 4, when)) * (1.15 - across * 0.6),
				0.02,
				1,
			);
		};
		const base = box.y + box.height;
		let best = 0;
		const values = Array.from({ length: bars }, (_, i) => valueAt(i, time));
		values.forEach((value, i) => {
			best = value > values[best] ? i : best;
		});
		const near = Math.max(Math.round(bars * accentShare * 0.3), 1);
		values.forEach((value, i) => {
			const x = left + (i + 0.5) * wide;
			const isBest = accentShare > 0 && Math.abs(i - best) < near;
			pen.line(
				[
					[x, base],
					[x, base - value * box.height * 0.92],
				],
				{ color: isBest ? inks.accent : inks.ink, width: wide * 0.52 },
			);
			const held = Math.max(...Array.from({ length: 6 }, (_, j) => valueAt(i, time - j * 0.02)));
			const y = base - held * box.height * 0.92 - thin * 3;
			pen.line(
				[
					[x - wide * 0.26, y],
					[x + wide * 0.26, y],
				],
				{ color: isBest ? inks.accent : inks.mid, width: thin },
			);
		});

		for (let i = 0; i <= 4; i++) {
			const y = base - box.height * 0.92 * (i / 4);
			pen.line(
				[
					[left, y],
					[box.x + box.width, y],
				],
				{ color: i === 0 ? inks.ink : inks.faint, width: thin, ...(i > 0 && { dash: 3 }) },
			);

			if (hasWords && i > 0) {
				pen.text(String(i * 25), [left - type * 0.8, y], {
					color: inks.mid,
					size: type * 0.8,
					align: "right",
				});
			}
		}

		return [
			{ label: "BANDS", value: String(bars) },
			{ label: "HIGHEST", value: padded(best + 1), isLive: true },
			{ label: "LEVEL", value: fixed(values[best]), isLive: true },
		];
	},
};
