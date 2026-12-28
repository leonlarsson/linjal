import { type TPattern } from "#/doc/patterns/patternSchema";
import { RidgelinesLandformSchema } from "#/doc/patterns/ridgelines/ridgelineSchema";
import { clamp, lerp, mod, seededRandom, TAU, type TVec } from "#/lib/math";
import { seedOfText } from "#/lib/seedText";

import type { TPatternOptions } from "../shared/parts";

/**
 * The peaks and valleys someone puts on the land of Ridgelines, each where they want it and as
 * high or as deep. In Massif and Crater they're all there is on a plain, where they stand still
 * while a flight runs the lines through them; any other land carries them along, so a flight
 * comes to each, passes it and finds it again once round.
 */

type TSettings = Omit<TPattern, "box">;
type TLand = TSettings["ridgelines"];
export type TLandform = TLand["landforms"][number];

/** Whether a style is a plain that only its landforms rise from. */
export const isPlain = (variant: string) =>
	!["range", "islands", "dunes", "valley", "waves"].includes(variant);

/** Another number, as short as it can be said. */
const kept = (value: number) => Math.round(value * 1000) / 1000;

/** The landforms a style starts with: the one that Massif and Crater are about. */
export const startingLandformsOf = (variant: string): TLandform[] => {
	if (!isPlain(variant)) {
		return [];
	}

	const crater = { shape: "crater", width: 0.588 };

	return [RidgelinesLandformSchema.parse({ id: "p1", ...(variant === "crater" && crater) })];
};

/** As wide as a style's own mountain is with so much of the land rising. */
export const widthAtSpread = (shape: TLandform["shape"], spread: number) =>
	kept(shape === "crater" ? 0.25 + spread * 0.75 : 0.14 + spread * 0.9);

/**
 * Settings in another style. Landforms nobody placed are the style's own, so they change with it;
 * those someone did stay, and Massif and Crater say which of the two they are.
 */
export const withLandStyle = <T extends TSettings>(settings: T, variant: string): T => {
	const { landforms } = settings.ridgelines;
	const next = !landforms.some((one) => one.isPlaced)
		? startingLandformsOf(variant)
		: isPlain(variant)
			? landforms.map((one) => ({
					...one,
					shape: variant === "crater" ? ("crater" as const) : ("mountain" as const),
				}))
			: landforms;

	return {
		...settings,
		variant,
		ridgelines: { ...settings.ridgelines, landforms: next },
	};
};

/** How the land lies in its box: its sides, and what's how far off. */
export const landViewOf = ({
	box,
	ridgelines: land,
}: Pick<TPatternOptions, "box" | "ridgelines">) => {
	const width = box.maxX - box.minX;
	const height = box.maxY - box.minY;
	const left = box.minX + land.roomBeside * width;
	const right = box.maxX - land.roomBeside * width;
	const top = box.minY + land.roomAbove * height;
	const bottom = Math.max(box.maxY - land.roomBelow * height, top + height * 0.05);
	// How many times as far off the back is as the front.
	const far = 4 ** land.depth;
	const distanceAt = (along: number) => far - (far - 1) * along;
	const middleDistance = distanceAt(0.55);

	return {
		width,
		height,
		shorter: Math.min(width, height),
		left,
		right,
		top,
		bottom,
		far,
		distanceAt,
		/** How large things are there: 1 a little past halfway to the front. */
		scaleAt: (along: number) => middleDistance / distanceAt(along),
		/** How wide the land is there, as a share of its front: its sides are straight on the page. */
		widthAt: (down: number) => lerp(land.backWidth, 1, down),
		/** How far down the land it's seen, from its horizon at 0 to its nearest line at 1. */
		downAt: (along: number) => along / distanceAt(along),
		/** How far to the front a place down the land is. */
		alongAt: (down: number) => (down * far) / (1 + down * (far - 1)),
	};
};

type TLandView = ReturnType<typeof landViewOf>;

/** How far down the land a landform stands: one put in the sky stands on the horizon. */
const standsAt = ({ y }: TLandform, { height, top, bottom }: TLandView, minY: number) =>
	clamp((minY + y * height - top) / (bottom - top), 0, 1);

/** How a landform's shape is thrown: the lower summits round its highest. */
interface IOwnShape {
	summits: { turn: number; out: number; high: number; wide: number }[];
	/** How far off in the land's roughness it takes its own. */
	apart: number;
}

const ownShapeOf = (seed: number, id: string): IOwnShape => {
	const number = Number(/\d+$/.exec(id)?.[0] ?? (seedOfText(id) ?? 1) % 1000);
	const random = seededRandom((seed + (number - 1) * 131) * 7919 + 5);

	return {
		summits: Array.from({ length: 4 }, () => ({
			turn: random() * TAU,
			out: 0.35 + random() * 0.45,
			high: 0.3 + random() * 0.45,
			wide: 0.3 + random() * 0.3,
		})),
		apart: (number - 1) * 23.7,
	};
};

const smoothly = (from: number, to: number, value: number) => {
	const t = clamp((value - from) / (to - from), 0, 1);

	return t * t * (3 - 2 * t);
};

/** Lower than this, as a share of its height, a landform is as good as flat, and its foot ends. */
const FOOT = 0.004;

/** How high a mountain is at a place, 1 at its summit: falling away slower and slower. */
const mountainAt = (x: number, y: number, { summits }: IOwnShape) => {
	const out = Math.sqrt(x * x + y * y * 0.8 + 0.03) - 0.17;
	let low = 1 - Math.exp(-2.1 * out);

	for (const summit of summits) {
		const sx = (x - Math.cos(summit.turn) * summit.out) / summit.wide;
		const sy = (y - Math.sin(summit.turn) * summit.out) / (summit.wide * 1.4);
		low *= 1 - summit.high * Math.exp(-(sx * sx + sy * sy));
	}

	return 1 - low;
};

/** A ring of mountains, lower in front so it can be looked into, with a peak in its middle. */
const craterAt = (x: number, y: number) => {
	const out = Math.hypot(x, y);
	const rim = Math.exp(-(((out - 0.8) / (out > 0.8 ? 0.5 : 0.22)) ** 2));
	const middle = 0.4 * Math.exp(-((out / 0.16) ** 2));

	return rim * lerp(1, 0.55, smoothly(-0.4, 0.8, y)) + middle;
};

/** How deep a valley is at a place, 1 at its bottom: steep sides round a floor that's nearly flat. */
const valleyAt = (x: number, y: number) => {
	const out = Math.hypot(x, y);

	return (1 - smoothly(0.2, 1.05, out)) * (1 - 0.12 * Math.min(out, 1));
};

/** How far down the page a shape reaches for its width, as shares of half the land's. */
const reachDownOf = (shape: TLandform["shape"], width: number) =>
	(shape === "crater" ? 0.133 + width * 0.667 : 0.426 + width * 0.889) *
	// A slim one is no long ridge seen from its end.
	Math.min(width / 0.3, 1);

/** What meets keeps the higher of the two and rounds the fold between them, as land does. */
const met = (one: number, other: number) =>
	one === 0 ? other : other === 0 ? one : Math.cbrt(one ** 3 + other ** 3);

/** A landform as it stands at a moment of a flight. */
interface IStanding {
	form: TLandform;
	own: IOwnShape;
	/** Where its middle is: across the page in px, and how far down the land. */
	x: number;
	down: number;
	/** Half its width, in px, and how far it reaches down the land. */
	half: number;
	reach: number;
	/** How much of it has risen: one comes up out of the flat at the horizon. */
	risen: number;
}

/** What a line's places are asked with. */
export interface IAskedLine {
	xs: number[];
	down: number;
	/** How far apart hills are on it, in px, and how fine a thing can be drawn there. */
	apart: number;
	finest: number;
	wind: number;
	/** The land's roughness there, from 0 to about 1. */
	roughAt: (along: number, fineness: number) => number;
	/** The line's own waves at each place, from 0 to about 1, where lines run in waves. */
	swells: Float64Array | null;
}

/** How tall the tallest thing on the land is at least taken to be, for what goes by its height. */
const LEAST_TALL = 0.12;

/** How high the highest of a land can be, as a share of what the tallest can: colors go by it. */
export const tallestOf = ({ variant, height, ridgelines }: TPatternOptions) =>
	Math.max(
		isPlain(variant) ? LEAST_TALL : height,
		...ridgelines.landforms.map((one) => Math.abs(one.height)),
	) || LEAST_TALL;

/** How much of a valley's depth the crests of the waves in it fill at the most. */
const WAVES_IN_VALLEY = 0.7;

/**
 * The landforms of a land as they stand with the view moved on by so many lines, and puts them
 * on a line's heights. `wound` is how far the way has wound sideways by then, in hills.
 */
export const landformsOf = (
	options: TPatternOptions,
	{ many, moved, wound }: { many: number; moved: number; wound: number },
) => {
	const view = landViewOf(options);
	const { width, left, right } = view;
	const { box, seed, size, variant, ridgelines: land } = options;
	const tallest = tallestOf(options);
	const stands = isPlain(variant) || many === 1;
	const gap = 1 / Math.max(many - 1, 1);
	const round = (many + 1) * gap;
	const middle = (box.minX + box.maxX) / 2;
	const standing = land.landforms
		.filter((form) => form.height !== 0)
		.flatMap((form): IStanding[] => {
			const own = ownShapeOf(seed, form.id);
			const x = box.minX + form.x * width;
			const down = standsAt(form, view, box.minY);
			const along = many === 1 ? 0.5 : view.alongAt(down);
			const scale = view.scaleAt(along);
			// At least as long as the lines are apart there, or it would come and go between two.
			const between = (view.far / view.distanceAt(along) ** 2) * gap;
			const reach = Math.hypot(reachDownOf(form.shape, form.width), between * 2.2);
			const half = (form.width * (right - left)) / 2;

			if (stands || moved === 0) {
				return [{ form, own, x, down, half, reach, risen: 1 }];
			}

			// It comes up at the horizon, and is let go of once it's under the front; at rest it's whole
			// wherever it stands, with nothing of it left at the other end.
			const [rises, risesTo] = [Math.min(0, along - 0.15), Math.min(0.15, along)];
			const goes = Math.max(1, along);
			const goesTo = Math.min(goes + 0.3, along + round);
			const now = mod(along + moved * gap, round);

			return [now - round, now, now + round].flatMap((at) => {
				const risen =
					(at >= risesTo ? 1 : smoothly(rises, risesTo, at)) *
					(at <= goes ? 1 : 1 - smoothly(goes, goesTo, at));

				if (risen === 0) {
					return [];
				}

				const nearest = Math.min(at, 1.25);
				const there = Math.max(view.distanceAt(nearest), 0.4);
				const grown = view.distanceAt(along) / there;

				return [
					{
						form,
						own,
						x: middle + ((x - middle) / scale + wound * size) * scale * grown,
						down: nearest / there,
						half: half * grown,
						reach: reach * grown * grown,
						risen,
					},
				];
			});
		});

	return (heights: Float64Array, line: IAskedLine) => {
		const { xs, down, apart, finest, wind, swells, roughAt } = line;

		if (standing.length === 0) {
			return;
		}

		// The horizon stays level over a valley: a flight's next line comes in flat there, and would
		// close it at once.
		const sinks = many === 1 ? 1 : smoothly(gap, gap * 2 + 0.12, view.alongAt(down));
		const ups = new Float64Array(xs.length);
		const downs = new Float64Array(xs.length);

		for (const { form, own, x, down: middleDown, half: wide, reach, risen } of standing) {
			const y = ((down - middleDown) * 2) / reach;
			const isValley = form.height < 0;
			const isCrater = form.shape === "crater" && !isValley;

			// Past here it's flat, whatever is across.
			if (Math.abs(y) > 3.4 || (isValley && Math.abs(y) > 1.05)) {
				continue;
			}

			const high = ((form.height * risen) / tallest) * (isValley ? sinks : 1);

			for (let i = 0; i < xs.length; i++) {
				const across = (xs[i] - x) / wide;

				if (Math.abs(across) > 3) {
					continue;
				}

				const share = isValley
					? valleyAt(across, y)
					: (isCrater ? craterAt(across, y) : mountainAt(across, y, own)) - FOOT;

				if (share <= 0) {
					continue;
				}

				// Low on its foot, what's fine about it is too small to see, and most of it is foot.
				const seen = Math.min(Math.abs(high) * share * 9, 1);
				const rough = roughAt((xs[i] - x) / apart + wind + own.apart, (apart / finest) * seen);

				if (isValley) {
					let deep = -high * share * (0.8 + 0.3 * rough);

					if (swells) {
						// The waves run on through it, or lie down in it.
						deep *= 1 - form.waveShare * clamp(swells[i], 0, 1) * WAVES_IN_VALLEY;
						heights[i] *= 1 - (1 - form.waveShare) * Math.min(share * 2, 1);
					}

					downs[i] = met(downs[i], deep);
					continue;
				}

				if (isCrater) {
					// What's inside its ring isn't the land's any more.
					const inside = 1 - smoothly(0.45, 0.85, Math.hypot(across, y));
					heights[i] *= 1 - inside * Math.min((form.height * risen) / LEAST_TALL, 1);
				}

				const steepness = isCrater ? 0.35 + 0.65 * rough : 0.25 + 0.95 * rough;
				const waved = swells ? lerp(1, swells[i], form.waveShare) : 1;
				ups[i] = met(ups[i], high * share * steepness * waved);
			}
		}

		for (let i = 0; i < xs.length; i++) {
			const own = heights[i];
			heights[i] = met(ups[i], Math.max(own, 0)) + Math.min(own, 0) - downs[i];
		}
	};
};

/** A place in a picture, as shares of the way across and down. */
export interface IStand {
	x: number;
	/** Where its foot is, and where its top or its bottom shows. */
	y: number;
	tip: number;
}

export type TPictureSize = { width: number; height: number };

export const boxOf = ({ width, height }: TPictureSize) => ({
	minX: 0,
	minY: 0,
	maxX: width,
	maxY: height,
});

/** How far a landform as high as can be reaches up the picture where it stands, as a share of it. */
export const reachUpOf = (land: TLand, down: number, size: TPictureSize) => {
	const view = landViewOf({ box: boxOf(size), ridgelines: land });

	return (0.7 * view.shorter * view.scaleAt(view.alongAt(down))) / view.height;
};

/** How much of its height a landform shows at its middle, its roughness being what it is on average. */
const SHOWN = 0.8;

/** Where a landform's foot and its tip are in the picture. */
export const standOf = (form: TLandform, land: TLand, size: TPictureSize): IStand => {
	const view = landViewOf({ box: boxOf(size), ridgelines: land });
	const down = standsAt(form, view, 0);
	const off = 2 * form.x - 1;
	const y =
		(view.top + down * (view.bottom - view.top)) / view.height +
		land.horizonCurve * off * off * 0.25;

	return { x: form.x, y, tip: y - form.height * SHOWN * reachUpOf(land, down, size) };
};

/** A landform with its foot at a place in the picture: on the horizon, put higher than that. */
export const withStandAt = (form: TLandform, land: TLand, [x, y]: TVec): TLandform => {
	const off = 2 * x - 1;
	const lowest = Math.min(1, 1 - land.roomBelow);

	return {
		...form,
		x: kept(clamp(x, 0, 1)),
		y: kept(
			clamp(y - land.horizonCurve * off * off * 0.25, Math.min(land.roomAbove, lowest), lowest),
		),
		isPlaced: true,
	};
};

/** A landform with its tip at a height in the picture: under its foot, it's a valley. */
export const withTipAt = (
	form: TLandform,
	land: TLand,
	size: TPictureSize,
	tip: number,
): TLandform => {
	const { y } = standOf(form, land, size);
	const view = landViewOf({ box: boxOf(size), ridgelines: land });
	const high = (y - tip) / (SHOWN * reachUpOf(land, standsAt(form, view, 0), size));

	return { ...form, height: Math.round(clamp(high, -1, 1) * 100) / 100, isPlaced: true };
};

/** What a landform is called, by which way it goes from the land. */
export const landformNameOf = ({ height, shape }: Pick<TLandform, "height" | "shape">) =>
	height < 0 ? "Valley" : shape === "crater" ? "Crater" : "Peak";

/** Further ones aren't as high or as wide as the last, so they read as other mountains. */
const NEXT_HEIGHTS = [0.55, 0.32, 0.44, 0.24, 0.5];
const NEXT_WIDTHS = [0.36, 0.26, 0.32, 0.2, 0.28];

/**
 * One more peak or valley: where it's put, or, put nowhere, where the land has most room for it.
 * How high it is and how wide goes by how many there are.
 */
export const newLandform = (
	{ ridgelines: land }: Pick<TSettings, "ridgelines">,
	id: string,
	isValley: boolean,
	at?: { x: number; y: number },
): TLandform => {
	const { landforms } = land;
	const place = landforms.length % NEXT_HEIGHTS.length;
	const made = RidgelinesLandformSchema.parse({
		id,
		height: isValley ? -kept(NEXT_HEIGHTS[place] * 0.8) : NEXT_HEIGHTS[place],
		width: NEXT_WIDTHS[place],
	});

	if (at) {
		return withStandAt(made, land, [at.x, at.y]);
	}

	const bottom = Math.min(1, 1 - land.roomBelow);
	const [left, right] = [land.roomBeside, 1 - land.roomBeside];
	let best = { x: 0.5, y: 0.5, room: Number.NEGATIVE_INFINITY };

	for (let i = 2; i <= 14; i++) {
		// Behind the nearest lines and in front of the horizon: a peak too near has its foot cut off.
		for (const down of [0.2, 0.28, 0.36, 0.44]) {
			const x = lerp(left, right, i / 16);
			const y = lerp(land.roomAbove, bottom, down);
			const room =
				Math.min(
					...landforms.map(
						(one) => Math.hypot(one.x - x, (one.y - y) * 0.6) - (one.width + made.width) * 0.2,
					),
					0.2,
				) -
				Math.abs(x - 0.5) * 0.2 -
				Math.abs(down - 0.32) * 0.1;
			best = room > best.room ? { x, y, room } : best;
		}
	}

	return withStandAt(made, land, [best.x, best.y]);
};

/**
 * Settings a throw gave with the landforms someone placed on the land before it: each as far back
 * as it stood there, wherever the new land's horizon and front are.
 */
export const withLandformsStanding = <T extends TSettings>(before: TSettings, settings: T): T => {
	const { ridgelines: land } = settings;
	const { ridgelines: was } = before;

	if (
		before.kind !== settings.kind ||
		settings.kind !== "ridgelines" ||
		!land.landforms.some((one) => one.isPlaced)
	) {
		return settings;
	}

	const size = { width: 1, height: 1 };
	const [then, now] = [was, land].map((one) => landViewOf({ box: boxOf(size), ridgelines: one }));
	const landforms = land.landforms.map((form) => {
		const stood = was.landforms.find(({ id }) => id === form.id) ?? form;
		// As near, not as far down: the same place on a land seen from higher up.
		const down = Math.min(now.downAt(then.alongAt(standsAt(stood, then, 0))), 0.75);
		const y = kept(clamp(lerp(now.top, now.bottom, down), 0, 1));

		return { ...form, y: Math.abs(y - form.y) < 0.002 ? form.y : y };
	});

	return { ...settings, ridgelines: { ...land, landforms } };
};
