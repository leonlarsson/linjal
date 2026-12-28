import { clamp, seededRandom, TAU } from "#/lib/math";

import { count, fixed, type IInstrument, middleIn, spanOf } from "../instrumentParts";

export const LENS: IInstrument = {
	title: "LENS",
	code: "LN",
	isRound: false,
	draw: ({ pen, box, time, seed, inks, detail, accentShare, thin }) => {
		const random = seededRandom(seed);
		const [, cy] = middleIn(box);
		const x = box.x + box.width * (0.3 + 0.05 * Math.sin(time * TAU));
		const high = Math.min(box.height * 0.42, box.width * 0.34);
		const focal =
			Math.min(box.width * 0.36, high * 1.9) * (1 + 0.22 * Math.sin(time * TAU + random() * 3));
		const thick = (high * high) / (focal * 1.7) / 2;
		const bow = (high * high + thick * thick) / (2 * thick);
		const reach = Math.asin(clamp(high / bow, 0, 1));
		const side = (way: number) =>
			spanOf(-reach, reach, 24, (angle) => [
				x + way * (thick - bow + Math.cos(angle) * bow),
				cy + way * Math.sin(angle) * bow,
			]);
		pen.area([[...side(1), ...side(-1)]], inks.tint, "Glass");
		pen.line([...side(1), ...side(-1)], { color: inks.ink, width: thin * 1.6, isClosed: true });
		pen.line(
			[
				[box.x, cy],
				[box.x + box.width, cy],
			],
			{ color: inks.mid, width: thin, dash: 5 },
		);
		const rays = count(5, 31, detail);

		for (let i = 0; i < rays; i++) {
			const y = (i / Math.max(rays - 1, 1) - 0.5) * 2 * high * 0.9;
			const meets = focal * (1 - 0.16 * (y / high) ** 2);
			const isLit = Math.abs(y / high) <= accentShare * 0.95;
			const right = box.x + box.width;
			pen.line(
				[
					[box.x, cy + y],
					[x, cy + y],
					[right, cy + y * (1 - (right - x) / meets)],
				],
				{ color: isLit ? inks.accent : inks.ink, width: thin * (isLit ? 1.4 : 1) },
			);
		}

		for (const way of [-1, 1]) {
			pen.dots([{ at: [x + way * focal, cy], share: 1 }], { color: inks.ink, most: thin * 7 });
		}

		return [
			{ label: "RAYS", value: String(rays) },
			{ label: "FOCAL", value: fixed(focal / high), isLive: true },
			{ label: "POWER", value: fixed(high / focal), isLive: true },
		];
	},
};
