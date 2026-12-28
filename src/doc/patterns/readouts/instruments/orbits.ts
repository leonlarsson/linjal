import { arcOf } from "#/doc/patterns/shared/pen";
import { degToRad, lerp, mod, seededRandom, TAU, type TVec } from "#/lib/math";

import { count, type IInstrument, middleIn, padded, reachIn, spanOf } from "../instrumentParts";

export const ORBITS: IInstrument = {
	title: "ORBITS",
	code: "OR",
	isRound: true,
	draw: (sheet) => {
		const { pen, box, time, seed, inks, detail, accentShare, thin } = sheet;
		const random = seededRandom(seed);
		const at = middleIn(box);
		const radius = reachIn(box);
		const amount = count(3, 11, detail);
		const tilt = degToRad(-30 + random() * 60);
		const squash = 0.4 + random() * 0.5;
		const chosen = Math.floor(amount * (0.4 + random() * 0.55));
		const place = (far: number, angle: number): TVec => {
			const [x, y] = [Math.cos(angle) * far, Math.sin(angle) * far * squash];

			return [
				at[0] + x * Math.cos(tilt) - y * Math.sin(tilt),
				at[1] + x * Math.sin(tilt) + y * Math.cos(tilt),
			];
		};
		let reading = 0;

		for (let i = 0; i < amount; i++) {
			const far = radius * lerp(0.17, 0.98, ((i + 1) / amount) ** 1.15);
			const [from, size, laps] = [
				random() * TAU,
				0.02 + random() * 0.035,
				Math.max(Math.round(amount - i - random()), 1),
			];
			const angle = from + time * TAU * laps;
			const isChosen = i === Math.min(chosen, amount - 1);

			if (isChosen) {
				const wide = lerp(0.2, 3, accentShare);
				pen.area(
					[[at, ...spanOf(angle - wide, angle, 60, (one) => place(far, one))]],
					inks.tint,
					"Swept area",
				);
				reading = mod((angle / TAU) * 360, 360);
			}

			pen.line(spanOf(0, TAU, 110, (one) => place(far, one)).slice(0, -1), {
				color: isChosen ? inks.accent : inks.mid,
				width: thin * (isChosen ? 1.8 : 1),
				isClosed: true,
			});
			const spot = place(far, angle);
			pen.area(
				[arcOf(spot, [radius * size, radius * size])],
				isChosen ? inks.accent : inks.ink,
				"Body",
			);
		}

		pen.area([arcOf(at, [radius * 0.055, radius * 0.055])], inks.ink, "Middle");

		return [
			{ label: "BODIES", value: String(amount) },
			{ label: "TILT", value: `${padded(Math.acos(squash) * (180 / Math.PI), 2)}°` },
			{ label: "PHASE", value: `${padded(Math.floor(reading))}°`, isLive: true },
		];
	},
};
