import { mod, seededRandom, TAU, type TVec } from "#/lib/math";

import { count, type IInstrument, middleIn, padded, reachIn, spanOf } from "../instrumentParts";

export const FIGURE: IInstrument = {
	title: "PHASE FIGURE",
	code: "PF",
	isRound: true,
	draw: ({ pen, box, time, seed, inks, detail, thin }) => {
		const random = seededRandom(seed);
		const at = middleIn(box);
		const radius = reachIn(box) * 0.94;
		const pairs = [
			[1, 2],
			[2, 3],
			[3, 4],
			[3, 5],
			[4, 5],
			[5, 6],
		];
		const [a, b] = pairs[Math.floor(random() * pairs.length)];
		const lines = count(1, 12, detail);
		const from = random() * TAU;
		const place = (share: number, phase: number): TVec => [
			at[0] + Math.sin(a * share * TAU + phase) * radius,
			at[1] + Math.sin(b * share * TAU) * radius,
		];
		pen.line(
			[
				[at[0] - radius, at[1] - radius],
				[at[0] + radius, at[1] - radius],
				[at[0] + radius, at[1] + radius],
				[at[0] - radius, at[1] + radius],
			],
			{ color: inks.faint, width: thin, isClosed: true },
		);

		for (let i = lines - 1; i >= 0; i--) {
			const phase = from + time * TAU - i * 0.055;
			pen.line(spanOf(0, 1, 240, (share) => place(share, phase)).slice(0, -1), {
				color: i === 0 ? inks.accent : i < lines / 2 ? inks.mid : inks.faint,
				width: thin * (i === 0 ? 2 : 1),
				isClosed: true,
				...(i === 0 && { glows: true }),
			});
		}

		const spot = place(time, from + time * TAU);

		for (const end of [
			[spot[0], at[1] + radius],
			[at[0] - radius, spot[1]],
		] as TVec[]) {
			pen.line([spot, end], { color: inks.ink, width: thin, dash: 3 });
			pen.dots([{ at: end, share: 1 }], { color: inks.ink, most: thin * 5 });
		}

		pen.dots([{ at: spot, share: 1 }], { color: inks.ink, most: thin * 9 });

		return [
			{ label: "RATIO", value: `${a}:${b}` },
			{ label: "TRACES", value: String(lines) },
			{
				label: "PHASE",
				value: `${padded(Math.floor(mod(((from + time * TAU) / TAU) * 360, 360)))}°`,
				isLive: true,
			},
		];
	},
};
