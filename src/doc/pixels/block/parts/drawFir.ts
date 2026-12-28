import { clamp, hashAt } from "../../paint/field";
import { thrown } from "../pen";

import type { TDrawsPart } from "./partPen";
import { tipsOf } from "./tipsOf";

export const drawFir: TDrawsPart<"fir"> = (part, { random, base, dot, place, size, rows }) => {
	const [x, y] = place(part.at);
	const [w, h] = size(part.size);
	const tiers = Math.max(2, Math.round(thrown(part.tiers, random, clamp(h / 7, 3, 9))));
	const salt = Math.floor(random() * 999);
	const tips = tipsOf(part.tips);

	for (let k = tiers - 1; k >= 0; k--) {
		const top = y + h - (k / tiers) * h * 0.9;
		const foot = y + h - ((k + 1) / tiers) * h - (k === tiers - 1 ? 0 : 2);
		const reach = ((k + 1.15) / (tiers + 0.2)) * (w / 2);
		rows(
			foot,
			top,
			(up) => {
				const half = 0.5 + reach * ((top - up) / (top - foot)) ** 0.85;

				return [x - half, x + half];
			},
			(px, py, across) => {
				const t = (top - py) / (top - foot);
				const place = px - Math.round(x);

				if (py < foot + 1.5 && (place + k + (hashAt(place, k, salt) > 0.45 ? 1 : 0)) % 3 === 0) {
					return;
				}

				const streak = hashAt(place + 40 * k, py >> 1, salt);

				if (
					tips.much > 0 &&
					t < 0.86 &&
					Math.abs(across) + streak * 0.35 > 1.15 - tips.much * 0.6
				) {
					dot(px, py, tips.shade - t, across * 0.6, -0.4, tips.options);

					return;
				}

				dot(
					px,
					py,
					base -
						0.8 +
						(streak > 0.7 ? 0.9 : streak < 0.25 ? -0.8 : 0) -
						(t > 0.78 ? 0.9 : 0) +
						(t < 0.2 ? 0.4 : 0),
					across * 0.95,
					-0.35 + t * 0.4,
				);
			},
		);
	}
};
