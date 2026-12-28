import { hashAt } from "../../paint/field";
import { colorOfText } from "../settings";

import type { TDrawsPart } from "./partPen";

export const drawTwigs: TDrawsPart<"twigs"> = (part, { random, dot, n, place, ball, stick }) => {
	const [x, y] = place(part.at);
	const height = n(part.height);
	const { spread = 0.5, forks = 5 } = part;
	const ends: [number, number][] = [];
	const grow = (
		ax: number,
		ay: number,
		angle: number,
		length: number,
		thick: number,
		left: number,
	) => {
		const bx = ax + Math.sin(angle) * length;
		const by = ay + Math.cos(angle) * length;
		stick(ax, ay, bx, by, thick, Math.max(1, thick * 0.72), 0);

		if (left <= 0 || length < 1.6) {
			ends.push([bx, by]);

			return;
		}

		const lean = spread * (0.75 + random() * 0.5);
		const shift = (random() - 0.5) * spread * 0.6;
		grow(
			bx,
			by,
			angle * 0.85 + lean + shift,
			length * (0.66 + random() * 0.16),
			thick * 0.68,
			left - 1,
		);
		grow(
			bx,
			by,
			angle * 0.85 - lean + shift,
			length * (0.66 + random() * 0.16),
			thick * 0.68,
			left - 1,
		);
	};
	grow(x, y, (random() - 0.5) * 0.16, height * 0.33, n(part.thick, 3), forks - 1);

	if (part.leaves) {
		const { leaves } = part;
		const { of: ofLeaves, tone: pale } = colorOfText(leaves.of);

		for (const [ex, ey] of ends) {
			const r = Math.max(0.8, n(leaves.size) / 2);
			ball(
				ex,
				ey,
				r,
				r,
				(px, py, u, v) =>
					hashAt(px, py, 91) > 0.12 &&
					dot(
						px,
						py,
						3.6 + pale + (hashAt(px, py, 92) - 0.5) * 1.5,
						u * 0.7 + ((ex - x) / height) * 0.6,
						-v * 0.7,
						{ of: ofLeaves },
					),
			);
		}
	}
};
