import { arcOf } from "#/doc/patterns/shared/pen";
import { clamp, lerp, seededRandom, TAU } from "#/lib/math";

import { count, fixed, type IInstrument } from "../instrumentParts";

export const FIELD: IInstrument = {
	title: "NEEDLE FIELD",
	code: "NF",
	isRound: false,
	draw: ({ pen, box, time, seed, inks, detail, accentShare, thin }) => {
		const random = seededRandom(seed);
		const step = Math.min(box.width, box.height) / count(8, 26, detail);
		const [columns, rows] = [Math.floor(box.width / step), Math.floor(box.height / step)];
		const poles = Array.from({ length: 2 + Math.floor(random() * 2) }, (_, i) => {
			const [x, y, far, from] = [
				0.18 + random() * 0.64,
				0.18 + random() * 0.64,
				0.04 + random() * 0.08,
				random() * TAU,
			];
			const angle = from + time * TAU * (i % 2 === 0 ? 1 : -1);

			return {
				x: box.x + box.width * (x + Math.cos(angle) * far),
				y: box.y + box.height * (y + Math.sin(angle) * far),
				pull: i % 2 === 0 ? 1 : -1,
			};
		});
		const [left, top] = [
			box.x + (box.width - columns * step) / 2,
			box.y + (box.height - rows * step) / 2,
		];
		const near = Math.min(box.width, box.height) * 0.6 * accentShare;
		let strongest = 0;

		for (let row = 0; row < rows; row++) {
			for (let column = 0; column < columns; column++) {
				const [x, y] = [left + (column + 0.5) * step, top + (row + 0.5) * step];
				let [fx, fy] = [0, 0];
				let isNear = false;

				for (const [i, pole] of poles.entries()) {
					const [dx, dy] = [x - pole.x, y - pole.y];
					const far = Math.hypot(dx, dy) + step * 0.4;
					fx += (pole.pull * dx) / far ** 2;
					fy += (pole.pull * dy) / far ** 2;
					isNear ||= i === 0 && far < near;
				}

				const strength = Math.hypot(fx, fy);
				strongest = Math.max(strongest, strength);
				const long = step * lerp(0.2, 0.42, clamp(strength * step * 3, 0, 1));
				const [ux, uy] = [(fx / strength) * long, (fy / strength) * long];
				pen.line(
					[
						[x - ux, y - uy],
						[x + ux, y + uy],
					],
					{ color: isNear ? inks.accent : inks.ink, width: thin * 1.2, isRound: true },
				);
			}
		}

		for (const { x, y, pull } of poles) {
			pen.line(arcOf([x, y], [step * 0.3, step * 0.3]), {
				color: pull > 0 ? inks.accent : inks.ink,
				width: thin * 1.4,
				isClosed: true,
			});
		}

		return [
			{ label: "NEEDLES", value: String(columns * rows) },
			{ label: "POLES", value: String(poles.length) },
			{ label: "PEAK", value: fixed(strongest * step), isLive: true },
		];
	},
};
