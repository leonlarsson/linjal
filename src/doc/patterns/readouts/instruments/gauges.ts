import { clamp, seededRandom } from "#/lib/math";

import { count, fixed, type IInstrument, padded, swaying } from "../instrumentParts";

export const GAUGES: IInstrument = {
	title: "GAUGES",
	code: "GA",
	isRound: false,
	draw: ({ pen, box, time, seed, inks, detail, thin, type, hasWords }) => {
		const random = seededRandom(seed);
		const amount = Math.max(
			Math.round(count(3, 9, detail) * clamp(box.width / box.height, 0.6, 1.6)),
			2,
		);
		const step = box.width / amount;
		const chosen = Math.floor(random() * amount);
		let reading = 0;

		for (let i = 0; i < amount; i++) {
			const wave = swaying(random, 3, 2);
			const value = clamp(0.5 + wave(0, time) * 0.42, 0.02, 0.98);
			const x = box.x + (i + 0.5) * step;
			const isChosen = i === chosen;
			const color = isChosen ? inks.accent : inks.ink;
			const bottom = box.y + box.height - (hasWords ? type * 2 : 0);
			const tall = bottom - box.y;
			const y = bottom - value * tall;
			const marks = 40;

			for (let j = 0; j <= marks; j++) {
				const at = bottom - (j / marks) * tall;
				const long = j % 10 === 0 ? 0.34 : j % 5 === 0 ? 0.24 : 0.15;
				const isUnder = j / marks <= value;
				pen.line(
					[
						[x - step * long, at],
						[x, at],
					],
					{ color: isUnder ? color : inks.mid, width: thin * (isUnder ? 1.5 : 1) },
				);
				pen.line([], { color: isUnder ? inks.mid : color, width: thin * (isUnder ? 1 : 1.5) });
			}

			const size = clamp(step * 0.16, thin * 4, tall * 0.05);
			pen.area(
				[
					[
						[x + size * 0.4, y],
						[x + size * 1.9, y - size * 0.8],
						[x + size * 1.9, y + size * 0.8],
					],
				],
				color,
				"Pointer",
			);

			if (hasWords) {
				pen.text(padded(value * 100, 2), [x, bottom + type * 1.5], {
					color,
					size: type,
					align: "center",
					isLive: true,
				});
			}

			reading = isChosen ? value : reading;
		}

		return [
			{ label: "GAUGES", value: String(amount) },
			{ label: "WATCHED", value: padded(chosen + 1, 2) },
			{ label: "READS", value: fixed(reading), isLive: true },
		];
	},
};
