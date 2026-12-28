import { lerp, seededRandom, TAU } from "#/lib/math";

import { count, type IInstrument, middleIn, reachIn } from "../instrumentParts";

export const SEEDHEAD: IInstrument = {
	title: "SEED HEAD",
	code: "SH",
	isRound: true,
	draw: ({ pen, box, time, inks, detail, accentShare, seed }) => {
		const random = seededRandom(seed);
		const at = middleIn(box);
		const radius = reachIn(box);
		const seeds = count(120, 720, detail);
		const every = [8, 13, 21, 34][Math.floor(random() * 4)];
		const lit = Math.max(Math.round(every * accentShare), accentShare > 0 ? 1 : 0);
		const most = (radius / Math.sqrt(seeds)) * 1.75;

		for (let i = 0; i < seeds; i++) {
			const far = Math.sqrt((i + 0.5) / seeds);
			const angle = i * 2.399963229728653 + time * TAU;
			const breath = 0.72 + 0.28 * Math.sin(far * 9 - time * TAU * 2);
			pen.dots(
				[
					{
						at: [
							at[0] + Math.cos(angle) * far * (radius - most / 2),
							at[1] + Math.sin(angle) * far * (radius - most / 2),
						],
						share: breath * lerp(0.42, 1, far),
					},
				],
				{ color: i % every < lit ? inks.accent : inks.ink, most, steps: 8 },
			);
		}

		return [
			{ label: "SEEDS", value: String(seeds) },
			{ label: "SPIRALS", value: String(every) },
			{ label: "STEP", value: "137.5°" },
		];
	},
};
