import { HeatSchema } from "#/doc/patterns/heatMap/heatSchema";
import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import { startingSettingsOf } from "#/doc/patterns/settings/simple";
import { clamp, type TVec } from "#/lib/math";
import type { ISize } from "#/lib/size";

/**
 * Drawn lines as a pattern of the generator's: a Heat map whose hotspots lie along the lines,
 * joined by connections that bend as they do. They're settings like any other, so the patterns
 * page opens it with a handle on every hotspot.
 */

/** As many hotspots as a Heat map holds. */
const MOST_POINTS = 24;
/** How far a connection may lie from its line, in px, before one more hotspot is spent on it. */
const NEAR_ENOUGH = 3;
/** The most lines a pattern follows: with more, each would get too few hotspots to be known by. */
const MOST_LINES = 7;
/** How large a picture the looks are made for, its shorter side in px. */
const USUAL_SIDE = 720;

/** One of the things a line can turn into: a Heat map with settings of its own. */
export interface ILineLook {
	id: string;
	/** What's its own of it, after "Heat map". */
	name: string;
	/** What it changes of a Heat map, beside its hotspots and connections. */
	settings: Partial<TPatternSettings>;
	heat: Record<string, unknown>;
	/** A bundle of paths that runs along each line with it, looser than it. */
	bundle?: Record<string, unknown>;
}

const ground = (style: string, strength: number, steps: number, more = {}) => [
	{ id: "g1", style, strength, steps, ...more },
];

/** Every look there is, each in whatever colors are in use: another one is another entry. */
export const LINE_LOOKS: ILineLook[] = [
	{
		...{ id: "paths", name: "paths" },
		settings: { lineWidth: 2 },
		bundle: { pathCount: 8, fan: 0.35, pulseStrength: 0.35 },
		heat: {
			...{ pathCount: 48, strayShare: 1, linger: 0, bundling: 0.3, reach: 0.028, exposure: 0.9 },
			grounds: ground("bands", 0.6, 16),
		},
	},
	{
		...{ id: "bands", name: "bands" },
		// The line is only in the shape of the bands.
		settings: { lineWidth: 0.6, lineOpacity: 0 },
		heat: {
			...{ reach: 0.085, exposure: 1.15, contrast: 0.5, swell: 0, glowStrength: 0, specks: [] },
			grounds: ground("bands", 1, 11),
		},
	},
	{
		...{ id: "hexagons", name: "hexagons" },
		settings: { lineWidth: 0.6 },
		heat: {
			...{ reach: 0.06, exposure: 1.1, contrast: 0.7, swell: 0, glowStrength: 0, specks: [] },
			grounds: ground("hexagons", 1, 16, { cellSize: 36, cellGap: 0.1 }),
		},
	},
	{
		...{ id: "specks", name: "specks" },
		settings: { lineWidth: 1.2 },
		heat: {
			...{ reach: 0.06, exposure: 1.2, glowStrength: 0.8 },
			grounds: ground("bands", 0.35, 20),
			specks: [{ id: "s1", count: 3600, size: 5, variation: 0.9, spread: 0.65 }],
		},
	},
];

export const lineLookOf = (id: string): ILineLook =>
	LINE_LOOKS.find((one) => one.id === id) ?? LINE_LOOKS[0];

/** The line as spots at even steps along it, in px. */
const evenly = (spots: TVec[]): TVec[] => {
	const along = [0];

	for (let i = 1; i < spots.length; i++) {
		const [a, b] = [spots[i - 1], spots[i]];
		along.push(along[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
	}

	const whole = along[along.length - 1];
	const count = clamp(Math.round(whole / 6), 8, 500);
	let at = 1;

	return Array.from({ length: count + 1 }, (_, k): TVec => {
		const wanted = (whole * k) / count;

		while (at < along.length - 1 && along[at] < wanted) {
			at++;
		}

		const share = (wanted - along[at - 1]) / (along[at] - along[at - 1] || 1);
		const [a, b] = [spots[at - 1], spots[at]];

		return [a[0] + (b[0] - a[0]) * share, a[1] + (b[1] - a[1]) * share];
	});
};

/** A stretch of a line that one connection follows. */
interface ILeg {
	from: number;
	to: number;
	bend: number;
	/** How far off the line it is where it's farthest, and which spot that is. */
	off: number;
	worst: number;
}

/** The connection that lies nearest the line between two of its spots: straight but for one bend. */
const legOf = (spots: TVec[], from: number, to: number): ILeg => {
	const [a, b] = [spots[from], spots[to]];
	const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
	const long = Math.hypot(dx, dy) || 1;
	const across: TVec = [-dy / long, dx / long];
	const shareOf = (i: number) => (i - from) / (to - from);
	let [above, below] = [0, 0];

	for (let i = from + 1; i < to; i++) {
		const t = shareOf(i);
		const arch = 2 * t * (1 - t) * long;
		above += ((spots[i][0] - a[0]) * across[0] + (spots[i][1] - a[1]) * across[1]) * arch;
		below += arch * arch;
	}

	const bend = clamp(below > 0 ? above / below : 0, -1, 1);
	let [off, worst] = [0, Math.round((from + to) / 2)];

	for (let i = from + 1; i < to; i++) {
		const t = shareOf(i);
		const by = bend * long * 2 * t * (1 - t);
		const far = Math.hypot(
			a[0] + dx * t + across[0] * by - spots[i][0],
			a[1] + dy * t + across[1] * by - spots[i][1],
		);

		if (far > off) {
			[off, worst] = [far, i];
		}
	}

	return { from, to, bend, off, worst };
};

interface IPart {
	spots: TVec[];
	legs: ILeg[];
}

/**
 * The lines in bent legs, as many altogether as a Heat map has hotspots for: always one more to
 * the leg that's farthest off, whichever line it's in.
 */
const partsOf = (lines: TVec[][]): IPart[] => {
	const parts = lines.slice(-MOST_LINES).map((line): IPart => {
		const spots = evenly(line);

		return { spots, legs: [legOf(spots, 0, spots.length - 1)] };
	});
	// A line has one hotspot more than it has legs.
	const most = MOST_POINTS - parts.length;

	for (let count = parts.length; count < most; count++) {
		let [part, at, off] = [parts[0], 0, 0];

		for (const one of parts) {
			one.legs.forEach((leg, i) => {
				if (leg.off > off && leg.to - leg.from >= 3) {
					[part, at, off] = [one, i, leg.off];
				}
			});
		}

		if (off < NEAR_ENOUGH) {
			break;
		}

		const { from, to, worst } = part.legs[at];
		const middle = clamp(worst, from + 1, to - 1);
		part.legs.splice(at, 1, legOf(part.spots, from, middle), legOf(part.spots, middle, to));
	}

	return parts;
};

const connection = (letter: string, leg: ILeg, i: number, rest: Record<string, unknown> = {}) => ({
	id: `${letter}${i + 1}`,
	pointIds: [`p${i + 1}`, `p${i + 2}`],
	route: "curved",
	bend: leg.bend,
	...{ pathCount: 1, fan: 0, pulseStrength: 0 },
	...rest,
});

/** To a tenth of a px, since these are shown in fields once the pattern is opened. */
const toTenths = (length: number) => Math.round(length * 10) / 10;

/** Every length in px as much larger or smaller: on a phone's page squares and specks are smaller. */
const scaled = (settings: TPatternSettings, by: number): TPatternSettings => ({
	...settings,
	size: toTenths(settings.size * by),
	lineWidth: toTenths(Math.max(settings.lineWidth * by, 0.4)),
	heat: {
		...settings.heat,
		glowReach: toTenths(settings.heat.glowReach * by),
		grounds: settings.heat.grounds.map((one) => ({
			...one,
			cellSize: toTenths(Math.max(one.cellSize * by, 4)),
		})),
		specks: settings.heat.specks.map((one) => ({
			...one,
			size: toTenths(Math.max(one.size * by, 0.8)),
		})),
	},
});

/** The settings of the Heat map several lines make together; the lines are in px of `size`. */
export const heatOfLines = (
	lines: TVec[][],
	size: ISize,
	look: ILineLook,
	colors: string[],
): TPatternSettings => {
	const stops: { at: TVec; long: number }[] = [];
	const legs: { leg: ILeg; at: number }[] = [];

	for (const part of partsOf(lines)) {
		const longOf = (i: number) => (part.legs[i] ? part.legs[i].to - part.legs[i].from : 0);
		[0, ...part.legs.map((leg) => leg.to)].forEach((spot, i) => {
			if (part.legs[i]) {
				legs.push({ leg: part.legs[i], at: stops.length });
			}

			stops.push({ at: part.spots[spot], long: longOf(i - 1) + longOf(i) });
		});
	}

	const longest = Math.max(...stops.map(({ long }) => long), 1);
	const settings: TPatternSettings = {
		...startingSettingsOf("heatmap"),
		...look.settings,
		colors,
		lineColor: null,
		count: stops.length,
		heat: HeatSchema.parse({
			pathCount: 0,
			...look.heat,
			// Where two hotspots are far apart each draws more, so the heat is even along a line.
			points: stops.map(({ at, long }, i) => ({
				id: `p${i + 1}`,
				x: clamp(at[0] / size.width, 0, 1),
				y: clamp(at[1] / size.height, 0, 1),
				pull: 0.15 + (0.75 * long) / longest,
			})),
			connections: [
				...(look.bundle ? legs.map(({ leg, at }) => connection("b", leg, at, look.bundle)) : []),
				// The line itself, over its bundle: a few paths on one another, so it's the hottest.
				...legs.map(({ leg, at }) => connection("c", leg, at, { pathCount: look.bundle ? 5 : 1 })),
			],
		}),
	};

	return scaled(settings, clamp(Math.min(size.width, size.height) / USUAL_SIDE, 0.6, 2));
};

/**
 * The same with a few of its paths and specks: it takes a fraction of the time to make, and shows
 * for the moment the whole of it takes. Null for a look with few of either, quick as it is.
 */
export const quickOf = (settings: TPatternSettings): TPatternSettings | null => {
	const { heat } = settings;
	const pathCount = heat.connections.reduce((sum, one) => sum + one.pathCount, heat.pathCount);
	const speckCount = heat.specks.reduce((sum, one) => sum + one.count, 0);

	return pathCount > MOST_POINTS * 2 || speckCount > 1000
		? {
				...settings,
				heat: {
					...heat,
					pathCount: Math.round(heat.pathCount * 0.15),
					specks: heat.specks.map((one) => ({ ...one, count: Math.round(one.count * 0.25) })),
					connections: heat.connections.map((one) => ({
						...one,
						pathCount: Math.ceil(one.pathCount * 0.2),
					})),
				},
			}
		: null;
};
