import { arcOf } from "#/doc/patterns/shared/pen";
import { clamp, seededRandom, TAU, type TVec } from "#/lib/math";

import { count, type IInstrument, middleIn, padded, reachIn, ticksRound } from "../instrumentParts";

export const SKY: IInstrument = {
	title: "STAR CHART",
	code: "SC",
	isRound: true,
	draw: (sheet) => {
		const { pen, box, time, seed, inks, detail, accentShare, thin } = sheet;
		const random = seededRandom(seed);
		const at = middleIn(box);
		const radius = reachIn(box);
		const turn = time * TAU;
		const place = (angle: number, far: number): TVec => [
			at[0] + Math.cos(angle + turn) * far * radius,
			at[1] + Math.sin(angle + turn) * far * radius,
		];

		for (const far of [0.31, 0.62]) {
			pen.line(arcOf(at, [radius * far, radius * far]), {
				color: inks.faint,
				width: thin,
				isClosed: true,
			});
		}

		for (let i = 0; i < 12; i++) {
			pen.line([place((i / 12) * TAU, 0.08), place((i / 12) * TAU, 0.93)], {
				color: inks.faint,
				width: thin,
			});
		}

		pen.line(arcOf(at, [radius * 0.93, radius * 0.93]), {
			color: inks.ink,
			width: thin * 1.4,
			isClosed: true,
		});
		ticksRound(sheet, at, radius, 144, 12, radius * 0.05, turn);
		const stars = Array.from({ length: count(40, 260, detail) }, () => ({
			angle: random() * TAU,
			far: Math.sqrt(random()) * 0.9,
			size: 0.12 + random() ** 6,
		}));

		for (const { angle, far, size } of stars) {
			pen.dots([{ at: place(angle, far), share: size }], {
				color: inks.ink,
				most: radius * 0.045,
				steps: 6,
			});
		}

		const signs = count(1, 5, accentShare * 1.4);
		let joined = 0;

		for (let i = 0; i < signs; i++) {
			let [angle, far] = [(i / signs) * TAU + random(), 0.35 + random() * 0.35];
			const spots: TVec[] = [];
			const steps = 5 + Math.floor(random() * 3);

			for (let j = 0; j < steps; j++) {
				spots.push(place(angle, far));
				angle += 0.12 + random() * 0.24;
				far = clamp(far + (random() - 0.5) * 0.34, 0.15, 0.85);
			}

			joined += steps;
			pen.line(spots, { color: inks.accent, width: thin * 1.3 });

			for (const spot of spots) {
				pen.dots([{ at: spot, share: 1 }], { color: inks.accent, most: radius * 0.034 });
			}
		}

		return [
			{ label: "STARS", value: String(stars.length + joined) },
			{ label: "SIGNS", value: padded(signs, 2) },
			{ label: "HOUR", value: `${padded(Math.floor(time * 24) % 24, 2)}`, isLive: true },
		];
	},
};
