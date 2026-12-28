import { arcOf } from "#/doc/patterns/shared/pen";
import { seededRandom, TAU, type TVec } from "#/lib/math";

import {
	count,
	fixed,
	type IInstrument,
	middleIn,
	padded,
	reachIn,
	ticksRound,
} from "../instrumentParts";

export const APERTURE: IInstrument = {
	title: "APERTURE",
	code: "AP",
	isRound: true,
	draw: (sheet) => {
		const { pen, box, time, seed, inks, detail, thin } = sheet;
		const random = seededRandom(seed);
		const at = middleIn(box);
		const radius = reachIn(box);
		const blades = count(5, 24, detail);
		const base = 0.3 + random() * 0.2;
		const open = base + 0.2 * Math.sin(time * TAU);
		const turn = random() * TAU + 0.3 * Math.sin(time * TAU);
		const inner = radius * 0.84;
		ticksRound(sheet, at, radius, 120, 10, radius * 0.06);
		pen.line(arcOf(at, [inner, inner]), { color: inks.ink, width: thin * 1.6, isClosed: true });
		const hole: TVec[] = [];
		const corner = (i: number): TVec => {
			const angle = (i / blades) * TAU + turn;

			return [at[0] + Math.cos(angle) * inner * open, at[1] + Math.sin(angle) * inner * open];
		};

		for (let i = 0; i < blades; i++) {
			hole.push(corner(i));
		}

		pen.area([hole], inks.accent, "Opening");

		for (let i = 0; i < blades; i++) {
			const [a, b] = [corner(i), corner(i + 1)];
			const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
			const long = Math.hypot(dx, dy);
			const [ux, uy] = [dx / long, dy / long];
			const [ox, oy] = [a[0] - at[0], a[1] - at[1]];
			const along = -(ox * ux + oy * uy);
			const off = ox * ox + oy * oy - along * along;
			const far = along + Math.sqrt(Math.max(inner * inner - off, 0));
			pen.line([a, [a[0] + ux * far, a[1] + uy * far]], { color: inks.ink, width: thin * 1.2 });
		}

		return [
			{ label: "BLADES", value: String(blades) },
			{ label: "OPEN", value: `${padded(open * open * 100, 2)}%`, isLive: true },
			{ label: "F/", value: fixed(1.2 / open, 1), isLive: true },
		];
	},
};
