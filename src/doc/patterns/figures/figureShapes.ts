import { type FIGURE_WORDS, type FIGURES } from "#/doc/patterns/figures/figureSchema";
import { clamp, degToRad, lerp, mod, seededRandom, TAU, type TVec } from "#/lib/math";

import type { IFact, IInks } from "../readouts/instruments";
import { arcOf, type TPen } from "../shared/pen";

/**
 * The figures of Figures: each is one object with an outline of its own, drawn round the middle of
 * its room in ink on one ground, from a throw and a moment of its loop. It says what it's made of,
 * counted off the drawing.
 */

export type TFigure = (typeof FIGURES)[number];

/** The settings a figure may go by; those it doesn't are greyed where it's the only one shown. */
export type TFigureSetting = "lobeCount" | "hole" | "bend" | "swell" | "lean" | "accentShare";

export interface IFigureRoom {
	pen: TPen;
	at: TVec;
	/** How far it reaches from its middle. */
	reach: number;
	time: number;
	seed: number;
	inks: IInks;
	/** The width of its lines, before Weight. */
	thin: number;
	density: number;
	weight: number;
	lobeCount: number;
	hole: number;
	bend: number;
	swell: number;
	lean: number;
	accentShare: number;
}

interface IFigure {
	label: string;
	uses: TFigureSetting[];
	words: readonly (typeof FIGURE_WORDS)[number][];
	draw: (room: IFigureRoom) => IFact[];
}

const amountOf = (from: number, to: number, density: number) =>
	Math.round(from * (to / from) ** density);

const on = ([x, y]: TVec, angle: number, far: number): TVec => [
	x + Math.cos(angle) * far,
	y + Math.sin(angle) * far,
];

/** Which of a row of parts take the accent: as large a share, all in one run. */
const isLit = (i: number, amount: number, share: number) =>
	share > 0 && i < Math.max(Math.round(amount * share), 1);

/**
 * Areas in a row, those in the accent apart. Neighbors go in shapes of their own, so that two that
 * come to touch don't join.
 */
const rowOfAreas = (room: IFigureRoom, outlines: TVec[][], name: string) => {
	const { pen, inks, accentShare } = room;

	for (const isChosen of [false, true]) {
		for (const odd of [0, 1]) {
			pen.area(
				outlines.filter(
					(_, i) => i % 2 === odd && isLit(i, outlines.length, accentShare) === isChosen,
				),
				isChosen ? inks.accent : inks.ink,
				isChosen ? `${name} in the accent` : name,
			);
		}
	}
};

/**
 * How many places the parts of a round figure move on in a loop: enough to bring each onto
 * another, or all the way round where some have a color of their own.
 */
const stepsOf = ({ accentShare }: IFigureRoom, amount: number) =>
	accentShare > 0 ? amount : Math.max(Math.round(amount / 5), 1);

/** A smooth sway of a circle, about -1 to 1, that comes back after a turn and after a loop. */
const swayRound = (random: () => number, lobes: number) => {
	const parts = [
		{ often: lobes, size: 1 },
		{ often: lobes + 1, size: 0.45 },
		{ often: Math.max(lobes - 1, 1), size: 0.35 },
	].map((part) => ({ ...part, from: random() * TAU, laps: random() < 0.5 ? -1 : 1 }));

	return (angle: number, phase: number, time: number) =>
		parts.reduce(
			(sum, { often, size, from, laps }) =>
				sum + size * Math.sin(often * angle + from + phase * often * 0.5 + laps * time * TAU),
			0,
		) / 1.8;
};

const rosette: IFigure["draw"] = (room) => {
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
			// The hole takes the lobes' outline, and the rim stays round.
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

const rings: IFigure["draw"] = (room) => {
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

const nested: IFigure["draw"] = (room) => {
	const { pen, at, reach, time, seed, inks, density, weight, bend, hole, swell, lean } = room;
	const random = seededRandom(seed);
	const amount = amountOf(5, 32, density);
	const sides = room.lobeCount > 2 ? room.lobeCount : [3, 4, 5, 6, 6, 8][Math.floor(random() * 6)];
	const [from, wayOff, turnWay] = [random() * TAU, random() * TAU, random() < 0.5 ? -1 : 1];
	const least = lerp(0.04, 0.9, hole);
	const off = wayOff + time * TAU;
	const upright = sides % 2 === 0 ? Math.PI / sides : -Math.PI / 2;
	const outlineOf = (share: number) => {
		// Bands thin out towards the inside, by as much as Swell says.
		const far = lerp(1, least, share ** lerp(1, 0.55, swell));
		const middle = on(at, off, (1 - far) * lean * reach * Math.cos(Math.PI / sides) * 0.96);
		const turn = upright + turnWay * share * bend * (TAU / sides) * 1.5 + from * 0;

		return Array.from({ length: sides }, (_, i) =>
			on(middle, turn + (i / sides) * TAU, far * reach),
		);
	};
	const thick = clamp(0.5 * weight, 0.04, 0.96);

	for (let i = 0; i < amount; i++) {
		pen.area(
			[outlineOf(i / amount)],
			isLit(i, amount, room.accentShare) ? inks.accent : inks.ink,
			"Band",
		);
		pen.area([outlineOf((i + thick) / amount)], inks.ground, "Gap");
	}

	return [
		{ label: "BANDS", value: String(amount) },
		{ label: "SIDES", value: String(sides) },
	];
};

const blocks: IFigure["draw"] = (room) => {
	const { pen, at, reach, time, seed, inks, thin, density, weight, bend, hole, swell } = room;
	const random = seededRandom(seed);
	const side = amountOf(4, 15, density);
	const [cx, cy] = at;
	const wide = reach / side;
	const tall = wide * lerp(0.42, 0.6, random());
	const highest = reach * lerp(0.16, 1.2, bend);
	const waves = Array.from({ length: 3 }, () => ({
		x: (random() - 0.5) * 2.4,
		y: (random() - 0.5) * 2.4,
		from: random() * TAU,
		laps: random() < 0.5 ? -1 : 1,
	}));
	const apart = lerp(0, 0.34, random()) * (random() < 0.5 ? 0 : 1);
	const heightOf = (i: number, j: number) => {
		const [u, v] = [(i + 0.5) / side - 0.5, (j + 0.5) / side - 0.5];
		const wave = waves.reduce(
			(sum, { x, y, from, laps }) =>
				sum + Math.sin((u * x + v * y) * TAU + from + laps * time * TAU),
			0,
		);
		const stray = seededRandom(seed * 91 + i * 37 + j * 1009)();
		const height = lerp(0.5 + wave / 6, stray, 0.25 + swell * 0.5);
		const isEmpty = Math.max(Math.abs(u), Math.abs(v)) * 2 < hole * 0.85;

		return isEmpty ? 0 : Math.max(height, 0.05) * highest;
	};
	// Its tallest reach as far up as its nearest corner does down.
	const base = cy + highest * 0.42;
	const spot = (i: number, j: number, up: number): TVec => [
		cx + (i - j) * wide,
		base + (i + j - side) * tall - up,
	];
	const width = thin * weight * 0.9;
	const lit = Math.max(Math.round(side * side * room.accentShare), 1);
	let [units, most] = [0, 0];

	// Those one step further off than the next never hide each other, so they're drawn in one go.
	for (let row = 0; row <= 2 * (side - 1); row++) {
		const [backs, tops, chosen, hatches, edges]: [
			TVec[][],
			TVec[][],
			TVec[][],
			TVec[][],
			TVec[][],
		] = [[], [], [], [], []];

		for (let i = Math.max(0, row - side + 1); i <= Math.min(row, side - 1); i++) {
			const j = row - i;
			const up = heightOf(i, j);

			if (up <= 0) {
				continue;
			}

			units++;
			most = Math.max(most, up);
			const [a, b] = [apart / 2, 1 - apart / 2];
			const [back, right, front, left] = [
				spot(i + a, j + a, up),
				spot(i + b, j + a, up),
				spot(i + b, j + b, up),
				spot(i + a, j + b, up),
			];
			const down = ([x, y]: TVec): TVec => [x, y + up];
			backs.push([back, right, down(right), down(front), down(left), left]);
			const number = seededRandom(seed * 13 + i * 211 + j * 17)() * side * side;
			(room.accentShare > 0 && number < lit ? chosen : tops).push([back, right, front, left]);
			edges.push([left, down(left), down(front), front], [down(front), down(right), right]);
			// One side is shaded by lines lying level, closer the heavier.
			const lines = Math.floor(up / Math.max(wide * 0.17, width * 2.4));

			for (let k = 1; k <= lines; k++) {
				const y = (k / (lines + 1)) * up;
				hatches.push([
					[front[0], front[1] + y],
					[right[0], right[1] + y],
				]);
			}
		}

		pen.area(backs, inks.ground, "Blocks");
		pen.area(tops, inks.ink, "Tops");
		pen.area(chosen, inks.accent, "Tops in the accent");

		for (const spots of hatches) {
			pen.line(spots, { color: inks.ink, width: width * 0.8 });
		}

		for (const spots of edges) {
			pen.line(spots, { color: inks.ink, width });
		}
	}

	return [
		{ label: "BLOCKS", value: String(units) },
		{ label: "TALLEST", value: (most / wide).toFixed(1), isLive: true },
	];
};

const dots: IFigure["draw"] = (room) => {
	const { pen, at, reach, time, seed, inks, density, weight, bend, hole, swell, lean } = room;
	const random = seededRandom(seed);
	const side = amountOf(11, 61, density) | 1;
	const step = (reach * 2 * 0.92) / side;
	const lobes = room.lobeCount || [2, 4, 4, 6, 8][Math.floor(random() * 5)];
	const [round, across, from] = [1.2 + random() * 2, random() * 1.1, random() * TAU];
	const isWhole = random() < 0.5;
	const middle = on([0, 0], from, lean ** 2 * 0.7);
	const ruleAt = (x: number, y: number) => {
		const [dx, dy] = [x - middle[0], y - middle[1]];
		const far = Math.hypot(dx, dy);
		const angle = Math.atan2(y, x);

		return (
			Math.cos(
				far * round * TAU * 0.5 -
					time * TAU +
					bend * 2 * Math.min(far * 1.3, 1) * Math.cos(lobes * angle),
			) +
			across * 0.5 * Math.cos((x * x - y * y) * 5 + time * TAU)
		);
	};
	const [plain, lit]: { at: TVec; share: number }[][] = [[], []];
	let amount = 0;

	for (let row = 0; row < side; row++) {
		for (let column = 0; column < side; column++) {
			const [x, y] = [((column + 0.5) / side) * 2 - 1, ((row + 0.5) / side) * 2 - 1];
			const far = Math.hypot(x, y);

			if ((!isWhole && far > 1) || far < hole * 0.5) {
				continue;
			}

			amount++;
			const value = clamp(0.5 + ruleAt(x, y) * (0.3 + swell * 0.3), 0.06, 1);
			const spot = {
				at: [at[0] + x * reach * 0.92, at[1] + y * reach * 0.92] as TVec,
				share: value,
			};
			(room.accentShare > 0 && value > 1 - room.accentShare * 0.9 ? lit : plain).push(spot);
		}
	}

	const look = { most: step * clamp(0.96 * weight ** 0.5, 0.2, 2.4), steps: 14 };
	pen.dots(plain, { ...look, color: inks.ink });
	pen.dots(lit, { ...look, color: inks.accent });

	return [
		{ label: "DOTS", value: String(amount) },
		{ label: "GRID", value: `${side}×${side}` },
	];
};

const pleats: IFigure["draw"] = (room) => {
	const { pen, at, reach, time, seed, inks, thin, density, weight, bend, swell, hole } = room;
	const random = seededRandom(seed);
	const folds = amountOf(5, 30, density);
	const lobes = room.lobeCount || 1 + Math.floor(random() * 2);
	const [top, foot] = [random() * TAU, random() * TAU];
	const lift = lerp(0.1, 0.34, random());
	const curve = (share: number, from: number, laps: number) =>
		Math.sin(share * lobes * Math.PI + from + laps * time * TAU);
	const xAt = (share: number) => {
		// Folds are wider on one side, by as much as Swell says.
		const eased = lerp(share, share ** 1.9, swell);

		return at[0] + (eased * 2 - 1) * reach;
	};
	const depth = ((reach * 2) / folds) * 0.32;
	const topAt = (i: number, isFront: boolean) =>
		at[1] -
		reach * (0.62 + lift * bend * 1.6 * curve(i / (folds * 2), top, 1)) +
		(isFront ? depth : -depth);
	const footAt = (i: number, isFront: boolean) =>
		at[1] +
		reach * (0.62 + lift * bend * 1.6 * curve(i / (folds * 2), foot, -1)) +
		(isFront ? depth : -depth);
	const width = thin * weight;
	const plates: { corners: TVec[]; isLight: boolean; i: number }[] = [];

	for (let i = 0; i < folds * 2; i++) {
		const isFront = i % 2 === 0;
		plates.push({
			corners: [
				[xAt(i / (folds * 2)), topAt(i, isFront)],
				[xAt((i + 1) / (folds * 2)), topAt(i + 1, !isFront)],
				[xAt((i + 1) / (folds * 2)), footAt(i + 1, !isFront)],
				[xAt(i / (folds * 2)), footAt(i, isFront)],
			],
			isLight: isFront,
			i,
		});
	}

	const light = plates.filter(({ isLight }) => isLight);
	const chosen = (i: number) => isLit(i / 2, folds, room.accentShare);
	pen.area(
		light.filter(({ i }) => !chosen(i)).map(({ corners }) => corners),
		inks.ink,
		"Folds",
	);
	pen.area(
		light.filter(({ i }) => chosen(i)).map(({ corners }) => corners),
		inks.accent,
		"Folds in the accent",
	);
	const lines = amountOf(8, 60, 1 - hole * 0.8);

	for (const { corners } of plates.filter(({ isLight }) => !isLight)) {
		const [a, b, c, d] = corners;

		for (let k = 0; k <= lines; k++) {
			const share = k / lines;
			pen.line(
				[
					[a[0], lerp(a[1], d[1], share)],
					[b[0], lerp(b[1], c[1], share)],
				],
				{ color: inks.ink, width: width * 0.8 },
			);
		}
	}

	return [
		{ label: "FOLDS", value: String(folds) },
		{ label: "LINES", value: String((lines + 1) * folds) },
	];
};

const orb: IFigure["draw"] = (room) => {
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
			// Waves run over the ball, and the lines ride them.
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

/** The knots that lie on a ring: how often each goes round, and how often through. */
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

const knot: IFigure["draw"] = (room) => {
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
	// Where it goes over itself a strip of the ground is laid under it, and it's drawn again there.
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

const whorl: IFigure["draw"] = (room) => {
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

const burst: IFigure["draw"] = (room) => {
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
		// Pointed at the rim or at the middle, or as wide all along.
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

const stack: IFigure["draw"] = (room) => {
	const { pen, at, reach, time, seed, inks, thin, density, weight, bend, hole, swell, lean } = room;
	const random = seededRandom(seed);
	const plates = amountOf(5, 30, density);
	const lobes = room.lobeCount || 1 + Math.floor(random() * 3);
	const [from, second, tilt] = [random() * TAU, random() * TAU, lerp(0.2, 0.36, random())];
	const width = thin * weight;
	const step = (reach * 1.72) / plates;
	const radiusAt = (i: number) => {
		const share = i / Math.max(plates - 1, 1);
		const wave =
			Math.sin(share * lobes * TAU + from + time * TAU) * 0.6 +
			Math.sin(share * (lobes + 1.5) * TAU + second - time * TAU) * 0.4;

		return reach * clamp(0.6 + bend * 0.62 * wave, 0.08, 0.98);
	};

	for (let i = 0; i < plates; i++) {
		const radius = radiusAt(i);
		const share = i / Math.max(plates - 1, 1);
		const x = at[0] + Math.sin(share * TAU + time * TAU + second) * lean * reach * 0.22;
		const foot = at[1] + reach * 0.86 - i * step;
		const thick = step * lerp(0.3, 0.92, swell);
		const flat = radius * tilt;
		const half = (middle: number, isFront: boolean) =>
			arcOf([x, middle], [radius, flat], 0, isFront ? Math.PI : -Math.PI, 36);
		const top = foot - thick;
		pen.area([[...half(foot, true), ...half(top, false).reverse()]], inks.ground, "Plate");
		const isChosen = isLit(i, plates, room.accentShare);
		pen.area(
			[[...half(foot, true), ...half(top, true).reverse()]],
			isChosen ? inks.accent : inks.ink,
			"Edge",
		);
		pen.line(arcOf([x, top], [radius, flat]), {
			color: isChosen ? inks.accent : inks.ink,
			width,
			isClosed: true,
		});

		// A ring on top, as far in as Hole says.
		if (hole > 0.02) {
			pen.line(arcOf([x, top], [radius * hole, flat * hole]), {
				color: inks.ink,
				width: width * 0.8,
				isClosed: true,
			});
		}
	}

	return [
		{ label: "PLATES", value: String(plates) },
		{ label: "WAISTS", value: String(lobes) },
	];
};

const slats: IFigure["draw"] = (room) => {
	const { pen, at, reach, time, seed, inks, thin, density, weight, bend, hole, swell } = room;
	const random = seededRandom(seed);
	const amount = amountOf(18, 110, density);
	// Half turns: with an odd number of them it has one side only.
	const turns = room.lobeCount || [1, 1, 2, 2, 3, 3, 4][Math.floor(random() * 7)];
	const [over, across] = [lerp(0.55, 1.15, random()), random() * TAU];
	const wide = lerp(0.44, 0.1, hole);
	const [cosO, sinO] = [Math.cos(over), Math.sin(over)];
	const place = (angle: number, out: number): { at: TVec; z: number } => {
		const twist = (angle * turns) / 2 + across + time * Math.PI * 2;
		const far = 1 - wide * 0.72 + Math.cos(twist) * out * wide;
		const up = Math.sin(twist) * out * wide + bend * 0.3 * Math.sin(angle * 2 + across);
		const [x, y, z] = [Math.cos(angle) * far, Math.sin(angle) * far, up];
		const [y1, z1] = [y * cosO - z * sinO, y * sinO + z * cosO];
		const near = 1 / (1 - z1 * 0.22);

		return { at: [at[0] + x * reach * near * 0.94, at[1] + y1 * reach * near * 0.94], z: z1 };
	};
	const each = TAU / amount;
	const thick = each * clamp(lerp(0.35, 0.92, swell) * weight ** 0.5, 0.06, 0.98);
	const all = Array.from({ length: amount }, (_, i) => {
		const angle = i * each;
		const corners = [
			place(angle - thick / 2, -1),
			place(angle + thick / 2, -1),
			place(angle + thick / 2, 1),
			place(angle - thick / 2, 1),
		];
		const spots = corners.map((one) => one.at);
		const turn = spots.reduce((sum, [x, y], k) => {
			const [nx, ny] = spots[(k + 1) % 4];

			return sum + x * ny - nx * y;
		}, 0);

		return { i, spots, z: corners.reduce((sum, one) => sum + one.z, 0) / 4, isFront: turn > 0 };
	}).sort((a, b) => a.z - b.z);

	for (const { i, spots, isFront } of all) {
		const color = isLit(i, amount, room.accentShare) ? inks.accent : inks.ink;
		pen.area([spots], isFront ? color : inks.ground, "Slat");
		pen.line(spots, { color, width: thin * weight * 0.8, isClosed: true });
	}

	return [
		{ label: "SLATS", value: String(amount) },
		{ label: "HALF TURNS", value: String(turns) },
	];
};

const moire: IFigure["draw"] = (room) => {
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

/** What a tile of an emblem can be, in a square from 0 to 1, its corner the emblem's middle. */
const TILES: ((x: number) => TVec[][])[] = [
	() => [],
	() => [
		[
			[0, 0],
			[1, 0],
			[1, 1],
			[0, 1],
		],
	],
	// Quarters of a disc, from each corner.
	() => [[[0, 0], ...arcOf([0, 0], [1, 1], 0, Math.PI / 2, 24)]],
	() => [[[1, 1], ...arcOf([1, 1], [1, 1], Math.PI, Math.PI * 1.5, 24)]],
	() => [[[1, 0], ...arcOf([1, 0], [1, 1], Math.PI / 2, Math.PI, 24)]],
	() => [[[0, 1], ...arcOf([0, 1], [1, 1], -Math.PI / 2, 0, 24)]],
	// What those leave.
	() => [[[1, 1], ...arcOf([0, 0], [1, 1], Math.PI / 2, 0, 24)]],
	() => [
		[
			[0, 0],
			[1, 0],
			[0, 1],
		],
	],
	() => [
		[
			[1, 1],
			[1, 0],
			[0, 1],
		],
	],
	(thick) => [
		[
			...arcOf([0, 0], [1, 1], 0, Math.PI / 2, 24),
			...arcOf([0, 0], [1 - thick, 1 - thick], Math.PI / 2, 0, 24),
		],
	],
	(thick) => [
		[
			...arcOf([1, 1], [1, 1], Math.PI, Math.PI * 1.5, 24),
			...arcOf([1, 1], [1 - thick, 1 - thick], Math.PI * 1.5, Math.PI, 24),
		],
	],
	(thick) => [arcOf([0.5, 0.5], [0.5 * thick + 0.12, 0.5 * thick + 0.12], 0, TAU, 32).slice(0, -1)],
];

const emblem: IFigure["draw"] = (room) => {
	const { pen, at, reach, time, seed, inks, density, weight, swell, hole, bend } = room;
	const half = Math.round(lerp(1.6, 7.4, density));
	const tile = reach / half;
	const thick = clamp(0.42 * weight, 0.06, 0.94);
	const [ink, lit]: TVec[][][] = [[], []];
	let amount = 0;

	for (let row = 0; row < half; row++) {
		for (let column = row; column < half; column++) {
			const random = seededRandom(seed * 401 + row * 53 + column * 7);
			const [picked, chance, chosen] = [random(), random(), random()];
			const far = Math.hypot(row + 0.5, column + 0.5) / half;

			if (
				Math.max(row, column) / half < hole * 0.7 - 0.05 ||
				(far > 1.06 && chance < 0.4 + bend * 0.6)
			) {
				continue;
			}

			// Tiles turn over one after another, from the middle out: narrow, and wide again.
			const flip = Math.abs(Math.cos(Math.PI * clamp(mod(time - far * 0.45, 1) * 4, 0, 1)));
			const index = 1 + Math.floor(picked * (TILES.length - 1));
			const outlines = TILES[index](thick);
			const spare = lerp(0, 0.16, swell);

			// The same in each of eight parts, so it's whole whichever way it's turned.
			for (const [sx, sy, isTurned] of [
				[1, 1, false],
				[-1, 1, false],
				[1, -1, false],
				[-1, -1, false],
				[1, 1, true],
				[-1, 1, true],
				[1, -1, true],
				[-1, -1, true],
			] as const) {
				if (isTurned && row === column) {
					continue;
				}

				amount++;

				for (const outline of outlines) {
					(room.accentShare > 0 && chosen < room.accentShare ? lit : ink).push(
						outline.map(([x, y]) => {
							const [u, v] = [
								(column + 0.5 + (x - 0.5) * (1 - spare) * Math.max(flip, 0.02)) * tile,
								(row + 0.5 + (y - 0.5) * (1 - spare)) * tile,
							];

							return isTurned ? [at[0] + sx * v, at[1] + sy * u] : [at[0] + sx * u, at[1] + sy * v];
						}),
					);
				}
			}
		}
	}

	pen.area(ink, inks.ink, "Tiles");
	pen.area(lit, inks.accent, "Tiles in the accent");

	return [
		{ label: "TILES", value: String(amount) },
		{ label: "FOLDS", value: "8" },
	];
};

export const FIGURE_SHAPES: Record<TFigure, IFigure> = {
	rosette: {
		label: "Rosette",
		uses: ["lobeCount", "hole", "bend", "accentShare"],
		words: ["CORONA", "BLOOM", "AUREOLE", "WREATH"],
		draw: rosette,
	},
	rings: {
		label: "Rings",
		uses: ["lobeCount", "hole", "bend", "swell", "lean", "accentShare"],
		words: ["TIDE", "ECHO", "DRIFT", "BASALT"],
		draw: rings,
	},
	nested: {
		label: "Nested",
		uses: ["lobeCount", "hole", "bend", "swell", "lean", "accentShare"],
		words: ["DEPTH", "SHAFT", "INWARD", "VAULT"],
		draw: nested,
	},
	blocks: {
		label: "Blocks",
		uses: ["hole", "bend", "swell", "accentShare"],
		words: ["CITADEL", "QUARRY", "MASS", "TERRACE"],
		draw: blocks,
	},
	dots: {
		label: "Dots",
		uses: ["lobeCount", "hole", "bend", "swell", "lean", "accentShare"],
		words: ["GRAIN", "CHORUS", "SWARM", "TEMPO"],
		draw: dots,
	},
	pleats: {
		label: "Pleats",
		uses: ["lobeCount", "hole", "bend", "swell", "accentShare"],
		words: ["CREASE", "FAN", "PLISSE", "LOUVER"],
		draw: pleats,
	},
	orb: {
		label: "Orb",
		uses: ["lobeCount", "hole", "bend", "swell", "lean", "accentShare"],
		words: ["ECLIPSE", "NOON", "GLOBE", "DUSK"],
		draw: orb,
	},
	knot: {
		label: "Knot",
		uses: ["lobeCount", "hole", "bend", "swell", "accentShare"],
		words: ["TETHER", "KNOT", "LOOP", "BOND"],
		draw: knot,
	},
	whorl: {
		label: "Whorl",
		uses: ["lobeCount", "hole", "bend", "swell", "accentShare"],
		words: ["VORTEX", "MAELSTROM", "NAUTILUS", "TURBINE"],
		draw: whorl,
	},
	burst: {
		label: "Burst",
		uses: ["lobeCount", "hole", "bend", "swell", "lean", "accentShare"],
		words: ["NOVA", "SIGNAL", "FLARE", "ZENITH"],
		draw: burst,
	},
	stack: {
		label: "Stack",
		uses: ["lobeCount", "hole", "bend", "swell", "lean", "accentShare"],
		words: ["TOTEM", "COLUMN", "SPINDLE", "TOWER"],
		draw: stack,
	},
	slats: {
		label: "Slats",
		uses: ["lobeCount", "hole", "bend", "swell", "accentShare"],
		words: ["ORBIT", "CAROUSEL", "GYRE", "HOOP"],
		draw: slats,
	},
	moire: {
		label: "Moiré",
		uses: ["lobeCount", "hole", "bend", "lean", "accentShare"],
		words: ["BEAT", "TREMOLO", "SHIMMER", "PHASE"],
		draw: moire,
	},
	emblem: {
		label: "Emblem",
		uses: ["hole", "bend", "swell", "accentShare"],
		words: ["SEAL", "EMBLEM", "MOSAIC", "CREST"],
		draw: emblem,
	},
};

export const figureTurnOf = (degrees: number, [cx, cy]: TVec, scale: number) => {
	const [cos, sin] = [Math.cos(degToRad(degrees)) * scale, Math.sin(degToRad(degrees)) * scale];

	return ([x, y]: TVec): TVec => [
		cx + (x - cx) * cos - (y - cy) * sin,
		cy + (x - cx) * sin + (y - cy) * cos,
	];
};
