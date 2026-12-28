import { clamp } from "../../paint/field";
import { thrown } from "../pen";
import { colorOfText } from "../settings";

import type { TDrawsPart } from "./partPen";
import { tipsOf } from "./tipsOf";

const TURN = Math.PI * 2;

/** Clumps of leaves, drawn by hand: what makes a crown read as leaves and not as noise. */
const LEAVES: Record<1 | 2 | 3, readonly (readonly string[])[]> = {
	1: [["##", "#."], [".#", "##"], ["##"], ["#.", "##"]],
	2: [
		[".##.", "####", ".##."],
		[".#..", "###.", ".###"],
		["..##", "####", "##.."],
		[".##", "###", ".#."],
		["##.", "###", ".##"],
	],
	3: [
		[".###..", "######", ".#####", "..##.."],
		["..###", "#####", "####.", ".##.."],
		[".##.#.", "######", "#####.", ".###.."],
	],
};

export const drawCrown: TDrawsPart<"crown"> = (
	part,
	{ random, base, dot, place, size, ball, clump },
) => {
	const [x, y] = place(part.at);
	const [w, h] = size(part.size);
	const leaf = part.leaf ?? 2;
	const lobes = [{ x, y, rx: w * 0.36, ry: h * 0.42 }];
	const count = Math.round(clamp(w / 5, 3, 9));

	for (let i = 0; i < count; i++) {
		const a = (i / count) * TURN + random() * 0.7;
		const r = 0.23 + random() * 0.07;
		lobes.push({
			x: x + Math.cos(a) * w * (0.5 - r),
			y: y + Math.sin(a) * h * (0.5 - r),
			rx: w * r,
			ry: h * r,
		});
	}

	const gap = leaf === 1 ? 1.7 : leaf === 2 ? 2.6 : 4;
	const spots: { x: number; y: number; nx: number; ny: number; shade: number }[] = [];

	for (const lobe of lobes) {
		const tries = Math.ceil((lobe.rx * lobe.ry * 5) / gap) + 4;

		for (let i = 0; i < tries; i++) {
			const a = random() * TURN;
			const r = Math.sqrt(random());
			const sx = lobe.x + Math.cos(a) * r * lobe.rx;
			const sy = lobe.y + Math.sin(a) * r * lobe.ry;

			if (spots.every((s) => (s.x - sx) ** 2 + ((s.y - sy) * 1.2) ** 2 > gap * gap)) {
				spots.push({
					x: sx,
					y: sy,
					nx: Math.cos(a) * r * 0.75 + ((sx - x) / w) * 0.8,
					ny: -(Math.sin(a) * r * 0.75 + ((sy - y) / h) * 0.9) - 0.1,
					shade: (random() - 0.5) * 0.9,
				});
			}
		}
	}

	const under = Math.max(1, gap * 0.85);

	for (const s of spots) {
		ball(s.x, s.y, under, under, (px, py) => dot(px, py, base - 2.4, s.nx, s.ny));
	}

	spots.sort((a, b) => b.ny - a.ny);
	const tips = tipsOf(part.tips);

	for (const s of spots) {
		if (tips.much > 0 && -s.ny > 1.15 - tips.much * 0.85) {
			clump(LEAVES[leaf], s.x, s.y, tips.shade + s.shade, s.nx, s.ny, tips.options);
		} else {
			clump(LEAVES[leaf], s.x, s.y, base - 0.4 + s.shade, s.nx, s.ny);
		}
	}

	if (part.fruit) {
		const { fruit } = part;
		const some = Math.round(thrown(fruit.count, random));

		for (let i = 0; i < some && spots.length > 0; i++) {
			const s = spots.splice(Math.floor(random() * spots.length), 1)[0];

			if (s) {
				const { of: ofFruit, tone: ripe } = colorOfText(fruit.of);
				const shade = (fruit.shade ?? 4) + ripe;
				dot(s.x, s.y, shade, s.nx, s.ny, { of: ofFruit });

				if (fruit.size === 2) {
					dot(s.x + 1, s.y, shade + 0.6, s.nx, s.ny, { of: ofFruit });
					dot(s.x, s.y - 1, shade - 1, s.nx, s.ny, { of: ofFruit });
					dot(s.x + 1, s.y - 1, shade - 0.4, s.nx, s.ny, { of: ofFruit });
				}
			}
		}
	}
};
