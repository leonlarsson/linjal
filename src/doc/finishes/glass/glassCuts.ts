import { clamp, lerp, mod, smoothstep, TAU } from "#/lib/math";

/**
 * Glass cut into pieces, told a place at a time: where it's seen from there, and how light falls on it.
 * The graphics card asks the very same (`render/canvas/glassCutShader.ts`), so change both together.
 * Places and moves are in pieces, not in px: one across is one piece wide.
 */

export const CUT_GLASSES = [
	"blocks",
	"hammered",
	"scales",
	"prism",
	"crackle",
	"rain",
	"frosted",
] as const;
export type TCutGlass = (typeof CUT_GLASSES)[number];

export interface IGlassCut {
	glass: TCutGlass;
	seed: number;
	/** How far round it is, in turns: each whole one is back where it started. */
	phase: number;
	/** How unlike each other its pieces are. */
	variety: number;
	/** How wide the thick edge of a block is, or a crack. */
	edgeWidth: number;
	/** How far every other row of blocks is moved along. */
	rowShift: number;
	/** How pointed scales are. */
	pointedness: number;
	/** How many facets lie across a cracked piece. */
	facetCount: number;
	/** How much of the glass rain covers, and how far the wind takes it to the side. */
	rainAmount: number;
	wind: number;
	/** Where the light comes from: a way across and one down, 1 long. */
	light: [number, number];
}

export interface ISeenAt {
	/** How far from its own place it's seen. */
	across: number;
	down: number;
	shine: number;
	shade: number;
}

/** From 0 to 1, always the same for a piece: whole numbers only, so every machine throws alike. */
export const thrownFor = (x: number, y: number, nth: number, seed: number) => {
	let h =
		Math.imul(x, 0x9e3779b1) ^
		Math.imul(y, 0x85ebca77) ^
		Math.imul(seed, 0xc2b2ae3d) ^
		Math.imul(nth, 0x27d4eb2f);
	h ^= h >>> 15;
	h = Math.imul(h, 0x2c1b3c6d);
	h ^= h >>> 12;
	h = Math.imul(h, 0x297a2d39);
	h ^= h >>> 15;

	return (h >>> 8) / 16777216;
};

/** The light on what leans that way: over 0 it's lit, under 0 it's in the shade. */
const lit = (x: number, y: number, { light }: IGlassCut) => x * light[0] + y * light[1];

const lighted = (toLight: number): Pick<ISeenAt, "shine" | "shade"> => ({
	shine: clamp(toLight, 0, 1),
	shade: clamp(-toLight, 0, 1),
});

const signOf = (value: number) => (value < 0 ? -1 : 1);

/** How round a block's corners are, and how wide the joint round it, of half a block. */
const BLOCK_CORNER = 0.24;

const BLOCK_JOINT = 0.035;

/** How much darker the joint is than the darkest glass: more than 1, so it stays dark at a low Edge shade. */
const JOINT_SHADE = 1.8;

const blocksAt = (x: number, y: number, cut: IGlassCut): ISeenAt => {
	const row = Math.floor(y);
	const along = x + mod(row, 2) * cut.rowShift;
	const column = Math.floor(along);
	const [u, v] = [(along - column) * 2 - 1, (y - row) * 2 - 1];
	const thrown = (nth: number) => thrownFor(column, row, nth, cut.seed);
	const edge = Math.max(cut.edgeWidth, 0.02);
	// How far out of a square with round corners it is: 0 on its rim, less inside.
	const [qx, qy] = [Math.abs(u) - 1 + BLOCK_CORNER, Math.abs(v) - 1 + BLOCK_CORNER];
	const isCorner = qx > 0 && qy > 0;
	const away = (isCorner ? Math.hypot(qx, qy) : Math.max(qx, qy)) - BLOCK_CORNER;
	const [nx, ny] = isCorner
		? [(qx / Math.hypot(qx, qy)) * signOf(u), (qy / Math.hypot(qx, qy)) * signOf(v)]
		: qx > qy
			? [signOf(u), 0]
			: [0, signOf(v)];
	const steep = clamp(1 + (away + BLOCK_JOINT) / edge, 0, 1);
	// Its middle shows more than lies behind it; its thick edge turns the picture over.
	const wave = (t: number, nth: number) =>
		Math.sin(t * lerp(1.2, 2.6, thrown(nth)) + (thrown(nth + 1) + cut.phase) * TAU);
	const poured = cut.variety * 0.22 * (1 - steep);
	const wide = 0.45 * (1 - steep * steep);
	const turned = steep * steep * 0.95;
	const joint = smoothstep(-BLOCK_JOINT, -BLOCK_JOINT * 0.3, away);
	const { shine, shade } = lighted(
		(nx * cut.light[0] + ny * cut.light[1]) * Math.sin(steep * Math.PI * 0.8) * 1.1 +
			wave(u + v, 5) * poured * 0.8,
	);

	// The joint isn't glass: it bends nothing, and is dark whatever is lit next to it.
	return {
		across: (u * wide - nx * turned + wave(v + u * 0.7, 1) * poured) * (1 - joint),
		down: (v * wide - ny * turned + wave(u - v * 0.6, 3) * poured) * (1 - joint),
		shine: shine * (1 - joint),
		shade: Math.max(shade, joint * JOINT_SHADE),
	};
};

interface INearest {
	/** From its middle to the place. */
	x: number;
	y: number;
	column: number;
	row: number;
	/** How far it is to where the next one starts. */
	toEdge: number;
}

/** The piece a place lies in, where each is all that's nearest to a middle of its own. */
const nearestOf = (
	x: number,
	y: number,
	spread: number,
	turned: number,
	seed: number,
): INearest => {
	const [column, row] = [Math.floor(x), Math.floor(y)];
	const middleOf = (i: number, j: number) => {
		const angle = (thrownFor(i, j, 1, seed) + turned) * TAU;
		const out = Math.sqrt(thrownFor(i, j, 2, seed)) * 0.5 * spread;

		return [i + 0.5 + Math.cos(angle) * out, j + 0.5 + Math.sin(angle) * out];
	};
	let best = { x: 0, y: 0, column, row, toEdge: 9 };
	let least = 99;

	for (let j = row - 1; j <= row + 1; j++) {
		for (let i = column - 1; i <= column + 1; i++) {
			const [mx, my] = middleOf(i, j);
			const away = (x - mx) ** 2 + (y - my) ** 2;

			if (away < least) {
				least = away;
				best = { x: x - mx, y: y - my, column: i, row: j, toEdge: 9 };
			}
		}
	}

	for (let j = best.row - 2; j <= best.row + 2; j++) {
		for (let i = best.column - 2; i <= best.column + 2; i++) {
			const [across, down] = [Math.abs(i - best.column), Math.abs(j - best.row)];

			// The corners are too far off to be next to it.
			if (across + down === 0 || across * down === 4) {
				continue;
			}

			const [mx, my] = middleOf(i, j);
			const [ax, ay] = [mx - (x - best.x), my - (y - best.y)];
			const long = Math.max(Math.hypot(ax, ay), 1e-4);
			best.toEdge = Math.min(best.toEdge, long / 2 - (best.x * ax + best.y * ay) / long);
		}
	}

	return best;
};

const hammeredAt = (x: number, y: number, cut: IGlassCut): ISeenAt => {
	const at = nearestOf(x, y, lerp(0.25, 1, cut.variety), cut.phase, cut.seed);
	const deep = lerp(1, 0.5 + thrownFor(at.column, at.row, 3, cut.seed), cut.variety);
	// Round on top and steep where it meets the next.
	const steep = 1 - smoothstep(0, 0.32, at.toEdge);
	const pull = -(0.75 + steep * 0.9) * deep;
	const { shine, shade } = lighted(
		lit(at.x, at.y, cut) * (1.1 + steep * 1.3) * deep - steep * 0.12,
	);
	const dent = Math.exp(-((at.toEdge / 0.045) ** 2));

	return {
		across: at.x * pull,
		down: at.y * pull,
		shine: shine * (1 - dent),
		shade: Math.max(shade, dent * 0.75),
	};
};

const scalesAt = (x: number, y: number, cut: IGlassCut): ISeenAt => {
	const row = Math.floor(y * 2);
	const place = (at: number) => {
		const column = Math.floor(x + mod(at, 2) * 0.5);

		return { column, lx: x + mod(at, 2) * 0.5 - column - 0.5, ly: y - at / 2 };
	};
	/** How far out of a scale's middle a place is: 1 on its rim. */
	const outOf = ({ lx, ly }: { lx: number; ly: number }) => {
		const [ax, ay] = [Math.abs(lx) * 2, Math.max(ly, 0) * 2];

		return lerp(Math.hypot(ax, ay), ax + ay, cut.pointedness);
	};
	const above = place(row);
	const past = outOf(above);
	const isAbove = past <= 1;
	const { column, lx, ly } = isAbove ? above : place(row + 1);
	const own = isAbove ? row : row + 1;
	const angle = (thrownFor(column, own, 1, cut.seed) + cut.phase) * TAU;
	const tilt = cut.variety * (0.25 + thrownFor(column, own, 2, cut.seed) * 0.6);
	const rim = isAbove ? smoothstep(0.8, 0.97, past) * (1 - smoothstep(0.975, 1, past)) : 0;
	// Those above throw a shade on the root of the ones they lie over.
	const under = isAbove ? 0 : Math.exp(-(past - 1) * 5.5);
	const { shine, shade } = lighted(Math.cos(angle) * tilt * 0.6 + lx * cut.light[0] * 0.5);

	return {
		across: -lx * 1.2 + Math.cos(angle) * tilt,
		down: -(ly + 0.1) * 1.5 + Math.sin(angle) * tilt,
		shine: Math.max(shine, rim),
		shade: Math.max(shade * 0.6, under * 0.9),
	};
};

const prismAt = (x: number, y: number, cut: IGlassCut): ISeenAt => {
	const [a, b] = [x + y, x - y];
	const [column, row] = [Math.floor(a), Math.floor(b)];
	const [s, t] = [a - column - 0.5, b - row - 0.5];
	// Four faces to a diamond, meeting in its middle: left and right of it, over and under.
	const [dx, dy] = [(s + t) / 2, (s - t) / 2];
	const isSide = Math.abs(dx) > Math.abs(dy);
	const face = isSide ? (dx > 0 ? 0 : 1) : dy > 0 ? 2 : 3;
	const thrown = (nth: number) => thrownFor(column * 4 + face, row, nth, cut.seed);
	const [nx, ny] = isSide ? [Math.sign(dx) || 1, 0] : [0, Math.sign(dy) || 1];
	const lean = lerp(1, 0.35 + thrown(1) * 1.3, cut.variety);
	const angle = (thrown(2) + cut.phase) * TAU;
	const stray = cut.variety * 0.55;
	const across = nx * lean * 1.1 + Math.cos(angle) * stray - dx * 0.5;
	const down = ny * lean * 1.1 + Math.sin(angle) * stray - dy * 0.5;

	return {
		across,
		down,
		...lighted(lit(nx, ny, cut) * 0.85 * lean + Math.sin(angle) * stray * 0.4),
	};
};

const crackleAt = (x: number, y: number, cut: IGlassCut): ISeenAt => {
	const piece = nearestOf(x, y, lerp(0.45, 1, cut.variety), 0, cut.seed);
	const own = Math.floor(thrownFor(piece.column, piece.row, 4, cut.seed) * 9973);
	const count = Math.max(cut.facetCount, 1);
	// Each piece is broken up by itself, so no facet goes on past a crack.
	const facet =
		count > 1 ? nearestOf(x * count, y * count, 1, 0, cut.seed + own) : { ...piece, toEdge: 9 };
	const thrown = (nth: number) => thrownFor(facet.column, facet.row, nth, cut.seed + own + 7);
	const angle = (thrown(1) + cut.phase) * TAU;
	const lean = (0.25 + thrown(2)) * lerp(0.6, 1.2, cut.variety);
	const [nx, ny] = [Math.cos(angle) * lean, Math.sin(angle) * lean];
	const wide = cut.edgeWidth * 0.1;
	const crack = wide > 0 ? 1 - smoothstep(wide * 0.4, wide, piece.toEdge) : 0;
	const seam = 1 - smoothstep(0.02, 0.07, facet.toEdge);
	const { shine, shade } = lighted(lit(nx, ny, cut) * 0.75);

	return {
		across: nx * 1.1,
		down: ny * 1.1,
		shine: Math.max(shine * 0.8, crack, seam * 0.25),
		shade: shade * (1 - crack),
	};
};

/** After so many drops down a pane it starts over, so what has run off is back at the top. */
const DROPS_ROUND = 4;

const rainAt = (x: number, y: number, cut: IGlassCut): ISeenAt => {
	const slanted = x - y * cut.wind * 0.6;
	const seen: ISeenAt = { across: 0, down: 0, shine: 0, shade: 0 };

	// Three sheets of it: wide slow runs, then narrower ones, then drops that stay.
	for (let sheet = 0; sheet < 3; sheet++) {
		const stays = sheet === 2;
		const [wide, long] = stays ? [0.9, 0.9] : sheet === 0 ? [1.7, 9] : [0.8, 5];
		const column = Math.floor(slanted / wide);
		const laps = stays ? 0 : 1 + sheet * Math.floor(thrownFor(column, sheet, 1, cut.seed) * 2);
		const run =
			y / long - cut.phase * laps * DROPS_ROUND + thrownFor(column, sheet, 2, cut.seed) * 7;
		const row = Math.floor(run);
		const mine = stays ? row : mod(row, DROPS_ROUND);
		const thrown = (nth: number) => thrownFor(column, mine, nth + sheet * 10, cut.seed);

		if (thrown(3) > cut.rainAmount * (stays ? 0.75 : 1)) {
			continue;
		}

		const half = lerp(0.2, 0.46, thrown(4)) * (stays ? thrown(6) * 0.7 + 0.25 : 1);
		const meander = stays ? 0 : Math.sin(y * 0.9 + thrown(7) * TAU) * 0.08;
		const lx = slanted / wide - column - 0.5 - (thrown(5) - 0.5) * (1 - half * 2) - meander;
		const down = run - row;

		if (stays) {
			const ly = down - 0.5;
			const out = Math.hypot(lx, ly) / Math.max(half * 0.8, 0.05);

			if (out < 1) {
				const round = Math.sqrt(1 - out * out);
				seen.across = -lx * 3.4;
				seen.down = -ly * 3.4;
				seen.shine = clamp(lit(lx, ly, cut) * 5 * (1 - round) + (1 - round) * 0.2, 0, 1);
				seen.shade = clamp(-lit(lx, ly, cut) * 4 * (1 - round), 0, 1);
			}

			continue;
		}

		// A run is a heavy drop with a tail over it that thins out as it goes up.
		const tail = smoothstep(0, 0.9, down) * (1 - smoothstep(0.93, 1, down));
		const width = half * lerp(0.25, 1, tail) * (down < 0.04 ? down / 0.04 : 1);
		const out = Math.abs(lx) / Math.max(width, 0.001);

		if (out < 1) {
			const round = Math.sqrt(1 - out * out);
			seen.across += -lx * wide * 2.2;
			seen.down += -round * (0.8 + thrown(8) * 2.4) * lerp(0.4, 1, tail);
			const side = Math.sign(lx) * (1 - round);
			seen.shine = Math.max(seen.shine, clamp(side * cut.light[0] * 1.3, 0, 1));
			seen.shade = Math.max(seen.shade, clamp(-side * cut.light[0] * 1.3, 0, 1));
		}
	}

	return seen;
};

const STILL: ISeenAt = { across: 0, down: 0, shine: 0, shade: 0 };

const AT: Record<TCutGlass, (x: number, y: number, cut: IGlassCut) => ISeenAt> = {
	blocks: blocksAt,
	hammered: hammeredAt,
	scales: scalesAt,
	prism: prismAt,
	crackle: crackleAt,
	rain: rainAt,
	frosted: () => STILL,
};

export const seenThroughCut = (x: number, y: number, cut: IGlassCut) => AT[cut.glass](x, y, cut);

/** How a piece of each is next to `size`: so wide, and so tall for its width, and how much it blurs. */
export const CUTS: Record<TCutGlass, { width: number; tallness: number; blur: number }> = {
	blocks: { width: 3.2, tallness: 1, blur: 1 },
	hammered: { width: 1.1, tallness: 1, blur: 1 },
	scales: { width: 1.1, tallness: 1, blur: 1 },
	prism: { width: 2, tallness: 1.4, blur: 1 },
	crackle: { width: 2.6, tallness: 1, blur: 0.6 },
	rain: { width: 0.5, tallness: 1, blur: 0.5 },
	frosted: { width: 1, tallness: 1, blur: 6 },
};

/** How far from its own place anything is seen through one, at most, in pieces. */
export const MOST_MOVED: Record<TCutGlass, number> = {
	blocks: 1.7,
	hammered: 2,
	scales: 2.6,
	prism: 2.8,
	crackle: 1.8,
	rain: 7,
	frosted: 0,
};
