import { clamp, lerp, type TVec } from "#/lib/math";

import { faceOf, type IFace } from "../../shared/horizon";
import type { ITree } from "../cityBuildings";
import { treePart } from "../citySheet";

import type { TCityPen } from "./cityPen";

export const drawTree = (
	{ city, view, unit, seen, horizon }: TCityPen,
	{ i, j, radius, height, sort }: ITree,
) => {
	const { kind } = city.trees[sort];
	const [light, shade] = [treePart(city.trees, sort, true), treePart(city.trees, sort, false)];
	const [x, y] = view.at(i, j);
	const wide = radius * Math.SQRT2 * view.halfWidth;

	if (wide < unit * 4.4) {
		return;
	}

	if (kind === "pointed") {
		const tip: TVec = [x, y - height * view.rise];
		const low = wide * 0.5;
		const left = faceOf([[x - wide, y], tip, [x, y + low]]);
		const right = faceOf([tip, [x + wide, y], [x, y + low]]);
		seen(1, light, left);
		seen(1, shade, right);
		horizon.cover(left);
		horizon.cover(right);

		return;
	}

	const sides = clamp(Math.round(wide * 1.2), 4, 9);

	if (kind === "tall") {
		const tall = Math.max(height * view.rise, wide * 2);
		const widest = y - tall * 0.27;
		const sideOf = (across: number, isUp: boolean): TVec[] =>
			Array.from({ length: sides + 1 }, (_, k) => {
				const u = k / sides;

				return isUp
					? [x + across * (1 - u * (0.22 + 0.78 * u)), widest + (y - tall - widest) * u]
					: [x + across * (1 - 0.72 * u * u), widest + (y + wide * 0.18 - widest) * u];
			});
		const between = (left: number, right: number): IFace => ({
			upper: [...sideOf(left, true), ...sideOf(right, true).reverse().slice(1)],
			lower: [...sideOf(left, false), ...sideOf(right, false).reverse()],
		});
		const crown = between(-wide, wide);
		seen(1, shade, crown);
		seen(1.3, light, between(-wide * 0.8, wide * 0.28));
		horizon.cover(crown);

		return;
	}

	const middle = y - Math.max(height * view.rise * 0.72, wide * 0.85);
	const arc = (from: number, to: number, [cx, cy]: TVec, across: number, tall: number): TVec[] =>
		Array.from({ length: sides + 1 }, (_, k) => {
			const angle = Math.PI * lerp(from, to, k / sides);

			return [cx - Math.cos(angle) * across, cy - Math.sin(angle) * tall];
		});
	const crown: IFace = {
		upper: arc(0, 1, [x, middle], wide, wide),
		lower: arc(0, 1, [x, middle], wide, middle - y - wide * 0.2),
	};
	seen(1, shade, crown);
	seen(1.3, light, {
		upper: arc(0, 1, [x - wide * 0.12, middle - wide * 0.04], wide * 0.84, wide * 0.92),
		lower: arc(0, 1, [x - wide * 0.12, middle - wide * 0.04], wide * 0.84, -wide * 0.42),
	});
	horizon.cover(crown);
};
