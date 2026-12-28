import { clamp, noiseAt } from "../../paint/field";

import type { TDrawsPart } from "./partPen";

export const drawFlame: TDrawsPart<"flame"> = (part, { pen, random, of, dot, place, size }) => {
	const [x, y] = place(part.at);
	const [w, h] = size(part.size);
	const salt = Math.floor(random() * 99);
	// Two readings of the same field, a loop apart, so the flame ends where it began.
	const field = (u: number, v: number, speed: number, layer: number) =>
		noiseAt(u, v - pen.time * speed, salt + layer) * (1 - pen.time) +
		noiseAt(u, v - (pen.time - 1) * speed, salt + layer) * pen.time;

	for (let py = 0; py < h * 1.25; py++) {
		for (let px = -Math.ceil(w * 0.7); px <= w * 0.7; px++) {
			const v = py / h;
			const u = px / (w / 2);
			const wild =
				field(px * (2.4 / w) + 3, py * (2.6 / h), 3, 0) * 0.6 +
				field(px * (5 / w), py * (5 / h), 6, 1) * 0.4;
			const heat =
				0.75 +
				wild * 1.1 -
				v * 1.15 -
				Math.abs(u) ** 1.7 * (0.55 + v * 1.7) -
				(py === 0 ? 0.25 : 0);

			if (heat < 0.12) {
				continue;
			}

			if (heat < 0.34 && !part.of) {
				dot(x + px, y + py, 4.2 + heat * 3, 0, 0, { of: "brick", glows: true });
			} else {
				dot(x + px, y + py, clamp(2.6 + heat * 4.6, 2, 7), 0, 0, {
					of: part.of ? of : "light",
					glows: true,
				});
			}
		}
	}
};
