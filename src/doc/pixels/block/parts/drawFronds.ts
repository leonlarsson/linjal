import { clamp } from "../../paint/field";
import { thrown } from "../pen";

import type { TDrawsPart } from "./partPen";

export const drawFronds: TDrawsPart<"fronds"> = (part, { random, base, dot, n, place }) => {
	const [x, y] = place(part.at);
	const count = Math.round(thrown(part.count, random));
	const { spread = 0.9, droop = 0.6 } = part;
	const order = Array.from({ length: count }, (_, i) => i).sort(
		(a, b) => Math.abs(b - (count - 1) / 2) - Math.abs(a - (count - 1) / 2),
	);

	for (const i of order) {
		const lean =
			count < 2
				? (random() - 0.5) * spread
				: ((i / (count - 1)) * 2 - 1) * spread + (random() - 0.5) * 0.3 * spread;
		const length = n(part.length);
		const thick = n(part.thick, 1);
		const tone = (random() - 0.5) * 1.2 - (1 - Math.abs(lean)) * 0.2;
		let px = x;
		let py = y;
		let angle = lean * 0.9;
		const steps = Math.max(2, Math.round(length));

		for (let k = 0; k <= steps; k++) {
			const t = k / steps;
			angle += ((Math.sign(lean) * droop * (0.4 + Math.abs(lean))) / steps) * (0.5 + t * 2.2);
			px += Math.sin(angle);
			py = Math.max(y, py + Math.cos(angle));
			const shade = base - 1 + t * 1.7 + tone;
			const half = (thick * (1 - t)) / 2;

			for (let q = -half; q <= half; q += 0.6) {
				dot(
					px + Math.cos(angle) * q,
					py - Math.sin(angle) * q,
					shade,
					Math.sin(angle) * 0.35,
					-0.45 + t * 0.3,
				);
			}

			if (part.isFeathered && k > 1) {
				const blade = Math.sin(Math.PI * clamp(t * 0.9 + 0.12, 0, 1)) * length * 0.24;

				for (let q = 1; q <= blade; q++) {
					if ((k + (q >> 2)) % 2 === 0) {
						dot(px + Math.cos(angle) * q * 0.55, py - q * 0.8, shade - 0.5 - q * 0.16, 0.35, 0.05);
						dot(
							px - Math.cos(angle) * q * 0.55,
							py - q * 0.55,
							shade - 0.7 - q * 0.16,
							-0.35,
							0.05,
						);
					}
				}
			}
		}
	}
};
