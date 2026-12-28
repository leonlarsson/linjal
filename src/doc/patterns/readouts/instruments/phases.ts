import { arcOf } from "#/doc/patterns/shared/pen";
import { clamp, mod, TAU, type TVec } from "#/lib/math";

import { count, type IInstrument, padded } from "../instrumentParts";

export const PHASES: IInstrument = {
	title: "PHASES",
	code: "PH",
	isRound: false,
	draw: ({ pen, box, time, inks, detail, thin }) => {
		const amount = count(8, 40, detail);
		const share = box.width / box.height;
		const columns = clamp(Math.round(Math.sqrt(amount * share)), 1, amount);
		const rows = Math.ceil(amount / columns);
		const step = Math.min(box.width / columns, box.height / rows);
		const radius = step * 0.36;
		const all = columns * rows;
		const now = Math.floor(mod(time, 1) * all + 1e-6) % all;
		const spots = Array.from(
			{ length: all },
			(_, i): TVec => [
				box.x + box.width / 2 + ((i % columns) - (columns - 1) / 2) * step,
				box.y + box.height / 2 + (Math.floor(i / columns) - (rows - 1) / 2) * step,
			],
		);
		const moons = spots.map((at, i) => {
			const phase = (i + 0.5) / all;
			const side = phase < 0.5 ? 1 : -1;
			const edge = Math.cos(phase * TAU) * side;
			const rim = arcOf(
				at,
				[radius, radius],
				-Math.PI / 2,
				side > 0 ? Math.PI / 2 : -Math.PI * 1.5,
				24,
			);
			const back = arcOf(at, [radius * edge, radius], Math.PI / 2, -Math.PI / 2, 24);

			return [...rim, ...back.slice(1, -1)];
		});
		pen.area(
			moons.filter((_, i) => i !== now),
			inks.ink,
			"Moons",
		);
		pen.area([moons[now]], inks.accent, "Tonight's");

		for (const at of spots) {
			pen.line(arcOf(at, [radius, radius]), { color: inks.mid, width: thin, isClosed: true });
		}

		pen.line(arcOf(spots[now], [radius * 1.24, radius * 1.24]), {
			color: inks.accent,
			width: thin * 1.5,
			isClosed: true,
		});

		return [
			{ label: "NIGHTS", value: String(all) },
			{ label: "NIGHT", value: padded(now + 1, 2), isLive: true },
			{
				label: "LIT",
				value: `${padded((0.5 - 0.5 * Math.cos(((now + 0.5) / all) * TAU)) * 100)}%`,
				isLive: true,
			},
		];
	},
};
