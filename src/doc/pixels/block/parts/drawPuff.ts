import { clamp } from "../../paint/field";

import type { TDrawsPart } from "./partPen";

export const drawPuff: TDrawsPart<"puff"> = (part, { random, base, dot, place, size, ball }) => {
	const [x, y] = place(part.at);
	const [w, h] = size(part.size);
	const count = Math.round(clamp(w / h, 1, 4) * 1.6 + 2);
	const lobes: { x: number; y: number; r: number }[] = [];
	const lean = (random() - 0.5) * 0.3;

	for (let i = 0; i < count - 1; i++) {
		const t = (i / Math.max(1, count - 2) - 0.5) * 0.5 + lean;
		const r = h * (0.28 + 0.09 * random());
		lobes.push({
			x: x + t * w,
			y: y + h - r - Math.abs(t - lean) * h * 0.85 - random() * h * 0.06,
			r,
		});
	}

	for (let i = 0; i < count; i++) {
		const t = (i + 0.5) / count;
		const r = h * (0.2 + 0.18 * Math.sin(Math.PI * t) + random() * 0.06);
		lobes.push({ x: x - w / 2 + r + t * (w - 2 * r), y: y + r * 0.55, r });
	}

	for (const lobe of lobes) {
		ball(lobe.x, lobe.y, lobe.r, lobe.r, (px, py, u, v) => {
			if (py >= y) {
				dot(
					px,
					py,
					base + 0.4 - (py < y + 2 ? 1 : 0) + (v > 0.55 ? 0.5 : 0),
					u * 0.7,
					-clamp(v, -0.7, 1) * 0.85,
				);
			}
		});
	}
};
