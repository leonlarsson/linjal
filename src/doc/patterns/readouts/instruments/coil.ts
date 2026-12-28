import { clamp, lerp, seededRandom, TAU, type TVec } from "#/lib/math";

import { count, fixed, type IInstrument, padded, spanOf } from "../instrumentParts";

export const COIL: IInstrument = {
	title: "COIL",
	code: "CO",
	isRound: false,
	draw: ({ pen, box, time, seed, inks, detail, accentShare, thin }) => {
		const random = seededRandom(seed);
		const isWide = box.width >= box.height;
		const [long, across] = isWide ? [box.width, box.height] : [box.height, box.width];
		const turns = (1.2 + random() * 1.3) * clamp(long / across, 1, 2.2);
		const reach = across * 0.32;
		const place = (share: number, off: number): TVec =>
			isWide
				? [box.x + long * share, box.y + across / 2 + off]
				: [box.x + across / 2 + off, box.y + long * share];
		const angleAt = (share: number, strand: number) =>
			share * turns * TAU + strand * 2.4 + time * TAU;
		const rungs = Math.round(count(9, 30, detail) * turns * 0.6);
		let lit = 0;

		for (let i = 0; i < rungs; i++) {
			const share = (i + 0.5) / rungs;
			const [a, b] = [angleAt(share, 0), angleAt(share, 1)];
			const [from, to] = [place(share, Math.sin(a) * reach), place(share, Math.sin(b) * reach)];
			const isLit = random() < accentShare;
			lit += isLit ? 1 : 0;
			const color = isLit ? inks.accent : inks.mid;
			pen.line([from, to], { color, width: thin * 1.4 });
			pen.dots([{ at: from, share: lerp(0.5, 1, 0.5 + 0.5 * Math.cos(a)) }], {
				color: isLit ? inks.accent : inks.ink,
				most: across * 0.05,
				steps: 5,
			});
			pen.dots([{ at: to, share: lerp(0.5, 1, 0.5 + 0.5 * Math.cos(b)) }], {
				color: isLit ? inks.accent : inks.ink,
				most: across * 0.05,
				steps: 5,
			});
		}

		for (const strand of [0, 1]) {
			pen.line(
				spanOf(0, 1, 160, (share) => place(share, Math.sin(angleAt(share, strand)) * reach)),
				{ color: inks.ink, width: thin * 1.8 },
			);
		}

		return [
			{ label: "PAIRS", value: String(rungs) },
			{ label: "MARKED", value: padded(lit, 2) },
			{ label: "TURNS", value: fixed(turns, 1) },
		];
	},
};
