import { arcOf } from "#/doc/patterns/shared/pen";
import { lerp, seededRandom, TAU } from "#/lib/math";

import { count, fixed, type IInstrument, spanOf } from "../instrumentParts";

export const WAKE: IInstrument = {
	title: "WAKE",
	code: "WK",
	isRound: false,
	draw: ({ pen, box, time, seed, inks, detail, accentShare, thin }) => {
		const random = seededRandom(seed);
		const lines = count(11, 47, detail);
		const [cx, cy] = [box.x + box.width * 0.3, box.y + box.height / 2];
		const radius = Math.min(box.height * 0.17, box.width * 0.14);
		const spin = 0.5 + random() * 0.9;
		const swing = Math.sin(time * TAU);

		for (let i = 0; i < lines; i++) {
			const y0 = ((i + 0.5) / lines - 0.5) * box.height;
			const isNear = Math.abs(y0) / box.height < accentShare * 0.4;
			const spots = spanOf(0, 1, 130, (across) => {
				const x = box.x + box.width * across;
				const dx = x - cx;
				// Round it: a line keeps as much flow between it and the middle, so it swells out.
				let far = Math.sqrt(y0 * y0 + radius * radius * 1.02);
				far = lerp(Math.abs(y0), far, Math.exp(-((dx / (radius * 1.35)) ** 2)));
				const behind = Math.max(dx - radius * 0.7, 0) / radius;
				const near = Math.exp(-((y0 / (radius * 1.7)) ** 2));
				const wag =
					Math.sin(behind * 1.25 - time * TAU * 2) *
					radius *
					0.75 *
					spin *
					near *
					(1 - Math.exp(-behind * 0.35));

				return [x, cy + (y0 >= 0 ? far : -far) + wag + swing * radius * 0.05 * near];
			});
			pen.line(spots, {
				color: isNear ? inks.accent : inks.ink,
				width: thin * (isNear ? 1.4 : 1),
			});
		}

		pen.area([arcOf([cx, cy], [radius * 0.92, radius * 0.92])], inks.ink, "Body");

		return [
			{ label: "LINES", value: String(lines) },
			{ label: "BODY", value: fixed((radius * 2) / box.height) },
			{ label: "SHED", value: fixed(spin * 0.2) },
		];
	},
};
