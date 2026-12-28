import { clamp, lerp, mod, seededRandom, TAU, type TVec } from "#/lib/math";

import { amountOf, type IFigure, isLit, on } from "./figure";

const KNOTS = [
	[2, 3],
	[2, 5],
	[3, 4],
	[3, 5],
	[2, 7],
	[3, 7],
	[4, 5],
	[3, 8],
	[5, 6],
];

export const knot: IFigure["draw"] = (room) => {
	const { pen, at, reach, time, seed, inks, thin, density, weight, hole, bend, swell } = room;
	const random = seededRandom(seed);
	const loops = room.lobeCount;
	const [through, round] =
		loops > 2 ? [2 + ((loops + 1) % 2), loops] : KNOTS[Math.floor(random() * KNOTS.length)];
	const strands = amountOf(2, 18, density);
	const pieces = 90 * Math.max(through, 3);
	const tube = lerp(0.42, 0.12, hole);
	const spin = (time * TAU) / round;
	const place = (share: number, aside: number, turned = spin): TVec => {
		const angle = share * TAU * through;
		const other = share * TAU * round;
		const far = 1 - tube * (1 - Math.cos(other)) * (0.75 + bend * 0.5);
		const wide = lerp(0.3, 0.75, swell) * tube;

		return on(at, angle + turned, (far * (1 - wide * 0.5) + aside * wide) * reach);
	};
	const heights = (share: number) => Math.sin(share * TAU * round);
	// Looked for as it lies at rest, a hair past a round start, so there are as many all through.
	const middle = Array.from({ length: pieces }, (_, i) => place((i + 0.31) / pieces, 0, 0));
	const band = lerp(0.3, 0.75, swell) * tube * reach;
	const width = strands === 1 ? band * clamp(weight * 0.8, 0.05, 1.4) : thin * weight * 1.1;
	const crossings: { over: number; step: number; slant: number }[] = [];
	const side = (p: TVec, q: TVec, r: TVec) =>
		(q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);

	for (let i = 0; i < pieces; i++) {
		for (let j = i + 4; j < pieces - (i < 4 ? 4 : 0); j++) {
			const [a, b, c, d] = [
				middle[i],
				middle[(i + 1) % pieces],
				middle[j],
				middle[(j + 1) % pieces],
			];

			if (side(a, b, c) * side(a, b, d) >= 0 || side(c, d, a) * side(c, d, b) >= 0) {
				continue;
			}

			const [ux, uy, vx, vy] = [b[0] - a[0], b[1] - a[1], d[0] - c[0], d[1] - c[1]];
			const [first, second] = [Math.hypot(ux, uy), Math.hypot(vx, vy)];
			const isFirst = heights(i / pieces) > heights(j / pieces);
			crossings.push({
				over: isFirst ? i : j,
				step: isFirst ? first : second,
				slant: Math.abs(ux * vy - uy * vx) / (first * second),
			});
		}
	}

	const strandsOver = (from: number, to: number, isClosed: boolean) => {
		for (let strand = 0; strand < strands; strand++) {
			const aside = strands === 1 ? 0 : strand / (strands - 1) - 0.5;
			pen.line(
				Array.from({ length: to - from }, (_, i) => place(mod(from + i, pieces) / pieces, aside)),
				{
					color: isLit(strand, strands, room.accentShare) ? inks.accent : inks.ink,
					width,
					isClosed,
				},
			);
		}
	};
	strandsOver(0, pieces, true);
	const wide = band + (strands === 1 ? width - band : width) + thin * 7;
	const stretches = crossings.map(({ over, step, slant }) => {
		const others = crossings.flatMap((other) =>
			other.over === over
				? []
				: [Math.abs(mod(other.over - over + pieces / 2, pieces) - pieces / 2)],
		);
		const far = Math.ceil((wide * 1.05) / Math.max(slant, 0.4) / Math.max(step, 1e-6));

		return { over, far: Math.max(Math.min(far, Math.floor(Math.min(...others, pieces) * 0.6)), 2) };
	});
	pen.lift();

	for (const { over, far } of stretches) {
		pen.line(
			Array.from({ length: far * 2 + 1 }, (_, i) => place(mod(over - far + i, pieces) / pieces, 0)),
			{ color: inks.ground, width: wide },
		);
	}

	pen.lift();

	for (const { over, far } of stretches) {
		strandsOver(over - far - 1, over + far + 2, false);
	}

	return [
		{ label: "CROSSINGS", value: String(crossings.length) },
		{ label: "STRANDS", value: String(strands) },
	];
};

export const moire: IFigure["draw"] = (room) => {
	const { pen, at, reach, time, seed, inks, thin, density, weight, bend, hole, lean } = room;
	const random = seededRandom(seed);
	const amount = amountOf(14, 70, density);
	const lobes = room.lobeCount || 2 + Math.floor(random() * 5);
	const from = random() * TAU;
	const isFan = random() < 0.4;
	const sway = (angle: number, share: number) =>
		1 - bend * 0.13 * (1 + Math.sin(lobes * angle + share * 2.4));
	const apart = lean * reach * 0.42;
	const far = reach - apart / 2;
	[0, 1].forEach((side) => {
		const middle = on(at, from + side * Math.PI + time * TAU, apart / 2);
		const color = side === 1 && room.accentShare > 0 ? inks.accent : inks.ink;

		for (let i = 0; i < amount; i++) {
			const share = (i + 1) / amount;

			if (isFan) {
				const angle = (i / amount) * TAU;
				const bent = Array.from({ length: 17 }, (_, k) =>
					on(
						middle,
						angle + bend * 1.3 * (side === 0 ? 1 : -1) * (k / 16) ** 1.5,
						lerp(Math.max(hole, 0.05), 1, k / 16) * far,
					),
				);
				pen.line(bent, { color, width: thin * weight });
				continue;
			}

			const radius = lerp(hole, 1, share) * far;
			pen.line(
				Array.from({ length: 120 }, (_, k) => {
					const angle = (k / 120) * TAU;

					return on(middle, angle, radius * sway(angle + (side === 0 ? 0 : from), share));
				}),
				{ color, width: thin * weight, isClosed: true },
			);
		}
	});

	return [
		{ label: isFan ? "LINES" : "CIRCLES", value: String(amount * 2) },
		{ label: "APART", value: (lean * 0.42).toFixed(2) },
	];
};
