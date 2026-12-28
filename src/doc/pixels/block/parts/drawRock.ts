import { clamp, hashAt, noiseAt } from "../../paint/field";
import { colorOfText } from "../settings";

import type { TDrawsPart } from "./partPen";

export const drawRock: TDrawsPart<"rock"> = (part, { random, base, dot, place, size }) => {
	const [x, y] = place(part.at);
	const [w, h] = size(part.size);
	const salt = Math.floor(random() * 9999);
	const faces = Array.from({ length: Math.round(clamp(w / 3, 4, 16)) }, () => ({
		x: (random() - 0.5) * w,
		y: random() * h,
		j: (random() - 0.5) * 0.8,
	}));
	const tops = new Map<number, number>();

	for (let py = 0; py < h; py++) {
		for (let px = -Math.ceil(w / 2); px <= w / 2; px++) {
			const u = px / (w / 2);
			const v = (py + 0.5) / h;

			if (Math.abs(u) ** 2.4 + (v / (0.86 + 0.24 * noiseAt(px * 0.35 + salt, 0, 93))) ** 2.2 > 1) {
				continue;
			}

			let best = faces[0] ?? { x: 0, y: 0, j: 0 };
			let near = Number.POSITIVE_INFINITY;
			let next = Number.POSITIVE_INFINITY;

			for (const face of faces) {
				const d = Math.hypot(face.x - px, (face.y - py) * 1.3);

				if (d < near) {
					next = near;
					near = d;
					best = face;
				} else if (d < next) {
					next = d;
				}
			}

			const nx = (best.x / (w / 2)) * 0.95 + best.j * 0.35;
			const ny = 0.35 - (best.y / h) * 1.1;
			dot(x + px, y + py, base - 0.5 + best.j * 0.7 - (next - near < 0.6 ? 1 : 0), nx, ny);
			tops.set(px, py);
		}
	}

	if (part.moss) {
		const { of: ofMoss, tone: pale } = colorOfText(part.moss);

		for (const [px, top] of tops) {
			if (noiseAt(px * 0.3 + salt, 7, 94) > 0.36) {
				for (let k = 0; k < 1 + hashAt(px, salt, 95) * 3; k++) {
					dot(x + px, y + top - k, 3.9 + pale - k * 0.7, 0, -0.6, { of: ofMoss });
				}
			}
		}
	}
};
