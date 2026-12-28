import { arcOf } from "#/doc/patterns/shared/pen";
import { clamp, lerp, mod, seededRandom, TAU } from "#/lib/math";

import {
	count,
	fixed,
	type IInstrument,
	middleIn,
	padded,
	reachIn,
	swaying,
} from "../instrumentParts";

export const DIAL: IInstrument = {
	title: "YEAR DIAL",
	code: "YD",
	isRound: true,
	draw: ({ pen, box, time, seed, inks, detail, accentShare, thin }) => {
		const random = seededRandom(seed);
		const at = middleIn(box);
		const radius = reachIn(box);
		const days = count(60, 300, detail);
		const [inner, outer] = [radius * 0.4, radius * 0.97];
		const season = swaying(random, 2, 1);
		const day = swaying(random, 6, 3);
		const valueAt = (i: number) => {
			const angle = (i / days) * TAU;

			return clamp(
				0.45 +
					0.3 * season(Math.cos(angle) * 0.4 + 0.5, time) +
					0.32 * day(Math.sin(angle) * 1.6 + Math.cos(angle * 2) * 0.7, time),
				0.05,
				1,
			);
		};
		const values = Array.from({ length: days }, (_, i) => valueAt(i));
		const best = values.indexOf(Math.max(...values));
		const near = (days * accentShare) / 2;
		values.forEach((value, i) => {
			const angle = (i / days) * TAU - Math.PI / 2;
			const far = lerp(inner, outer, value);
			const isNear = Math.min(mod(i - best, days), mod(best - i, days)) < near;
			pen.line(
				[
					[at[0] + Math.cos(angle) * inner, at[1] + Math.sin(angle) * inner],
					[at[0] + Math.cos(angle) * far, at[1] + Math.sin(angle) * far],
				],
				{
					color: isNear ? inks.accent : inks.ink,
					width: Math.min((inner * TAU) / days, thin * 6) * 0.5,
				},
			);
		});

		for (let i = 0; i < 12; i++) {
			const angle = (i / 12) * TAU - Math.PI / 2;
			pen.dots(
				[
					{
						at: [at[0] + Math.cos(angle) * inner * 0.86, at[1] + Math.sin(angle) * inner * 0.86],
						share: 1,
					},
				],
				{ color: inks.mid, most: radius * 0.025 },
			);
		}

		pen.line(arcOf(at, [outer, outer]), { color: inks.faint, width: thin, isClosed: true });

		return [
			{ label: "DAYS", value: String(days) },
			{ label: "BEST DAY", value: padded(best + 1), isLive: true },
			{ label: "HIGH", value: fixed(values[best]), isLive: true },
		];
	},
};
