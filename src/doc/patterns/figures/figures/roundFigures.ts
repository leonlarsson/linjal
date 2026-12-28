import { clamp, lerp, seededRandom, TAU, type TVec } from "#/lib/math";

import { amountOf, type IFigure, isLit, on, rowOfAreas, stepsOf, swayRound } from "./figure";

export const rosette: IFigure["draw"] = (room) => {
	const { pen, at, reach, time, seed, inks, thin, density, weight, bend, hole, accentShare } = room;
	const random = seededRandom(seed);
	const leaves = amountOf(16, 130, density);
	const inner = reach * hole;
	const [half, middle] = [(reach - inner) / 2, (reach + inner) / 2];
	const full = lerp(0.35, 1.05, random());
	const lobes = room.lobeCount || 2 + Math.floor(random() * 4);
	const skew = (random() - 0.5) * 1.6;
	const steps = stepsOf(room, leaves);

	for (let i = leaves - 1; i >= 0; i--) {
		const angle = ((i + time * steps) / leaves) * TAU;
		const spots = Array.from({ length: 96 }, (_, j): TVec => {
			const round = (j / 96) * TAU;
			const far = middle + Math.cos(round) * half;
			const aside = Math.sin(round) * half * full + Math.sin(round * 2) * half * 0.3 * skew;
			const way = angle + Math.atan2(aside, far);
			const near = 0.5 - 0.5 * Math.cos(round);
			const pushed = Math.hypot(aside, far) + inner * bend * 0.55 * near * Math.sin(lobes * way);

			return on(at, way, Math.min(pushed, reach));
		});
		pen.line(spots, {
			color: isLit(i, leaves, accentShare) ? inks.accent : inks.ink,
			width: thin * weight,
			isClosed: true,
		});
	}

	return [
		{ label: "LEAVES", value: String(leaves) },
		{ label: "LOBES", value: String(lobes) },
	];
};

export const rings: IFigure["draw"] = (room) => {
	const { pen, at, reach, time, seed, inks, density, weight, bend, hole, swell, lean } = room;
	const random = seededRandom(seed);
	const amount = amountOf(6, 44, density);
	const lobes = room.lobeCount || 2 + Math.floor(random() * 3);
	const sway = swayRound(random, lobes);
	const [heavy, turnEach, leans] = [random() * TAU, lerp(-1.6, 1.6, random()), random() * TAU];
	const inner = reach * lerp(0.1, 1, hole);
	const step = (reach - inner) / Math.max(amount - 0.5, 1);
	const room_ = 1 / (1 + bend * 0.32);

	for (let i = 0; i < amount; i++) {
		const share = i / Math.max(amount - 1, 1);
		const middle = on(at, leans, (1 - share) * lean * reach * 0.3);
		const outline = (side: number) =>
			Array.from({ length: 180 }, (_, j): TVec => {
				const angle = (j / 180) * TAU;
				const far = lerp(inner, reach, share) * room_;
				const pushed = far + reach * bend * 0.3 * share * sway(angle, share * turnEach, time);
				const thick =
					step *
					clamp(
						0.5 *
							weight *
							(1 + swell * 0.95 * Math.cos(angle - heavy - share * turnEach - time * TAU)),
						0.03,
						0.96,
					);

				return on(middle, angle, Math.max(pushed + (side * thick) / 2, 0.01));
			});
		pen.area(
			[outline(1), outline(-1)],
			isLit(i, amount, room.accentShare) ? inks.accent : inks.ink,
			"Ring",
			new Set([1]),
		);
	}

	return [
		{ label: "RINGS", value: String(amount) },
		{ label: "WAVES", value: String(lobes) },
	];
};

export const orb: IFigure["draw"] = (room) => {
	const { at, reach, time, seed, density, weight, bend, swell, lean, hole } = room;
	const random = seededRandom(seed);
	const amount = amountOf(10, 64, density);
	const step = (reach * 2) / amount;
	const lobes = room.lobeCount || 2 + Math.floor(random() * 3);
	const from = random() * TAU + time * TAU;
	const light = [Math.cos(from) * lean * 1.1, Math.sin(from) * lean * 1.1];
	const deep = Math.sqrt(Math.max(1 - light[0] ** 2 - light[1] ** 2, 0.05));
	const [ripple, wayOff] = [random() * TAU, random() * TAU];
	const strips = Array.from({ length: amount }, (_, i) => {
		const y = ((i + 0.5) / amount) * 2 - 1;
		const half = Math.sqrt(Math.max(1 - y * y, 0));
		const pieces = Math.max(Math.round(half * 70), 6);
		const [over, under]: TVec[][] = [[], []];

		for (let j = 0; j <= pieces; j++) {
			const x = lerp(-half, half, j / pieces);
			const z = Math.sqrt(Math.max(1 - x * x - y * y, 0));
			const lit = clamp(x * light[0] + y * light[1] + z * deep, 0, 1);
			const wave =
				bend * 0.75 * step * Math.sin(lobes * 2 * x + ripple + time * TAU + y * 3 + wayOff) * z;
			const thick =
				step *
				clamp(lerp(0.5, lit ** lerp(1, 2.6, hole), 0.35 + swell * 0.65) * weight, 0.02, 0.97);
			const middle = at[1] + y * reach + wave;
			over.push([at[0] + x * reach, middle - thick / 2]);
			under.push([at[0] + x * reach, middle + thick / 2]);
		}

		return [...over, ...under.reverse()];
	});
	rowOfAreas(room, strips, "Lines");

	return [
		{ label: "LINES", value: String(amount) },
		{ label: "LIT", value: `${Math.round(50 + 50 * deep)}%`, isLive: true },
	];
};

export const whorl: IFigure["draw"] = (room) => {
	const { at, reach, time, seed, density, weight, hole, bend, swell } = room;
	const random = seededRandom(seed);
	const arms = room.lobeCount > 2 ? room.lobeCount * 2 : amountOf(8, 64, density);
	const way = random() < 0.5 ? -1 : 1;
	const wound = way * lerp(0.1, 1.5, bend) * Math.PI;
	const inner = lerp(0.02, 0.92, hole);
	const [curl, steps] = [lerp(0.6, 1.7, random()), stepsOf(room, arms)];
	// So many places along each that it reads as a curve however large it is.
	const places = 20 * Math.ceil((2 + Math.abs(wound) * Math.sqrt(reach) * 1.4) / 20);
	const outlines = Array.from({ length: arms }, (_, i) => {
		const from = ((i + time * steps) / arms) * TAU;
		const edge = (side: number) =>
			Array.from({ length: places + 1 }, (_, j): TVec => {
				const share = j / places;
				const far = lerp(inner, 1, share);
				const taper = lerp(1, Math.sin(share * Math.PI) ** 0.8, swell);
				const wide = (TAU / arms) * clamp(0.5 * weight * taper, 0.015, 0.97);

				return on(at, from + wound * share ** curl + (side * wide) / 2, far * reach);
			});

		return [...edge(1), ...edge(-1).reverse()];
	});
	rowOfAreas(room, outlines, "Arms");

	return [
		{ label: "ARMS", value: String(arms) },
		{ label: "WOUND", value: `${Math.round(Math.abs((wound / Math.PI) * 180))}°` },
	];
};

export const burst: IFigure["draw"] = (room) => {
	const { at, reach, time, seed, density, weight, hole, bend, swell, lean } = room;
	const random = seededRandom(seed);
	const rays = amountOf(24, 220, density);
	const lobes = room.lobeCount || 3 + Math.floor(random() * 7);
	const [off, sway] = [random() * TAU, swayRound(random, lobes)];
	const middle = on(at, off, lean * reach * 0.35);
	let longest = 0;
	const outlines = Array.from({ length: rays }, (_, i) => {
		const angle = (i / rays) * TAU;
		const stray = seededRandom(seed * 71 + i * 13)();
		const far = clamp(
			1 - bend * (0.42 - 0.42 * sway(angle, 0, time)) - stray * 0.12 * bend,
			0.1,
			1,
		);
		longest = Math.max(longest, far);
		const near = Math.min(lerp(0.03, 0.9, hole), far * 0.94);
		const wide = (Math.PI / rays) * clamp(weight, 0.05, 1.9) * 0.5;
		const end = on(at, angle, far * reach);
		const root = on(middle, angle, near * reach);
		const across: TVec = [-Math.sin(angle), Math.cos(angle)];
		// As wide as there's room for between two of them, and no wider.
		const free = 0.94 * reach * Math.sin(Math.PI / rays);
		const [rootWide, endWide] = [
			Math.min(wide * reach * lerp(0.5, 1.1, swell) * lerp(0.4, 1, hole), near * free),
			Math.min(wide * reach * lerp(0.9, 0.04, swell), far * free),
		];
		const aside = ([x, y]: TVec, by: number): TVec => [x + across[0] * by, y + across[1] * by];

		return [
			aside(root, rootWide),
			aside(end, endWide),
			aside(end, -endWide),
			aside(root, -rootWide),
		];
	});
	rowOfAreas(room, outlines, "Rays");

	return [
		{ label: "RAYS", value: String(rays) },
		{ label: "LONGEST", value: longest.toFixed(2), isLive: true },
	];
};
