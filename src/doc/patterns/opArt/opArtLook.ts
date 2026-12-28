import { OpArtSchema, OpArtTunnelSchema, OpArtWarpSchema } from "#/doc/patterns/opArt/opArtSchema";
import { lightnessOf } from "#/lib/color";
import { clamp, mod, seededRandom, type TVec } from "#/lib/math";

import { withEngravingDealt } from "../engraving/engravingLook";
import type { TPatternOptions } from "../shared/parts";

import type { TWarp } from "./opArt";

/**
 * What an Op art picture is given: what a warp or a tunnel added to it is and where it goes, what
 * dragging its handle does, where Shuffle deals those nobody placed, and what a random throw makes.
 */

export type TTunnel = TPatternOptions["opArt"]["tunnels"][number];

type TWarpName = "Bulge" | "Pinch" | "Twirl" | "Roll" | "Fold" | "Wave";

/** What a warp is called, by its kind and which way it goes. */
export const warpNameOf = ({ kind, strength }: Pick<TWarp, "kind" | "strength">): TWarpName => {
	const names: Record<TWarp["kind"], TWarpName> = {
		bulge: strength < 0 ? "Pinch" : "Bulge",
		twirl: "Twirl",
		roll: strength < 0 ? "Fold" : "Roll",
		wave: "Wave",
	};

	return names[kind];
};

/** Where another warp goes when it isn't put anywhere, the first with room for it. */
const NEXT_PLACES: TVec[] = [
	[0.35, 0.46],
	[0.76, 0.62],
	[0.7, 0.24],
	[0.18, 0.78],
	[0.5, 0.5],
	[0.5, 0.82],
	[0.12, 0.2],
	[0.9, 0.86],
];

/** What can be added to a figure, by what its button says. */
export const WARP_ADDS = [
	{ value: "bulge", label: "Bulge", hint: "Swells like a ball." },
	{ value: "pinch", label: "Pinch", hint: "Draws in to a point." },
	{ value: "twirl", label: "Twirl", hint: "Winds round its middle." },
	{ value: "roll", label: "Roll", hint: "Swells a strip across the picture." },
	{ value: "wave", label: "Wave", hint: "Swings from side to side." },
];

const hundredths = (value: number) => Math.round(value * 100) / 100;
const thousandths = (value: number) => Math.round(value * 1000) / 1000;

/** How far from the rest there's room for one more, as a share of the picture. */
const ENOUGH_ROOM = 0.3;

/** The first place with room for one more, or where they lie close, the one with most. */
const roomiest = (there: { x: number; y: number }[]) => {
	const roomAt = ([x, y]: TVec) =>
		Math.min(...there.map((one) => Math.hypot(one.x - x, one.y - y)), ENOUGH_ROOM);

	return NEXT_PLACES.reduce((best, place) => (roomAt(place) > roomAt(best) + 0.05 ? place : best));
};

/** Another warp of a kind, at a place or where the others leave room for it. */
export const newWarp = (
	{ variant, angle, opArt }: Pick<TPatternOptions, "variant" | "angle" | "opArt">,
	id: string,
	what = "bulge",
	at?: TVec,
): TWarp => {
	const { warps, tunnels } = opArt;
	// Stripes show only what goes on across them.
	const isStriped = variant === "stripes";
	const turned = (by: number) => mod(angle + by + 180, 360) - 180;
	// Over a tunnel's far end, where the squares are the finest, it would hardly show as what it is.
	const [x, y] = at ?? roomiest(variant === "tunnel" ? [...warps, ...tunnels] : warps);
	// Its middle takes a color as the others' do, and the first does.
	const strongest = warps.length > 0 ? Math.max(...warps.map((one) => one.accentStrength)) : 1;

	return OpArtWarpSchema.parse({
		id,
		x: thousandths(x),
		y: thousandths(y),
		isPlaced: true,
		...{
			bulge: { size: 0.8, strength: 0.7, accentStrength: strongest },
			pinch: { kind: "bulge", size: 0.8, strength: -0.65, rim: 0.3 },
			twirl: { kind: "twirl", size: 0.8, strength: 0.4 },
			roll: { kind: "roll", size: 0.7, strength: 0.6, angle: turned(isStriped ? 90 : 20) },
			wave: { kind: "wave", size: 1.6, strength: 0.4, angle: turned(isStriped ? 0 : 90) },
		}[what],
	});
};

/** Another tunnel, at a place or where the others leave room for it. */
export const newTunnel = (tunnels: TTunnel[], id: string, at?: TVec): TTunnel => {
	const [x, y] = at ?? roomiest(tunnels);
	const last = tunnels.at(-1);

	return OpArtTunnelSchema.parse({
		id,
		x: thousandths(x),
		y: thousandths(y),
		// Wound the way the others are, or where they aren't as a first one is: between straight ones
		// the squares that part leave a gap that the eye stops at.
		twist: last?.twist || undefined,
		accentStrength: last?.accentStrength ?? 1,
		tone: last?.tone,
		isPlaced: true,
	});
};

/**
 * Another style, and the warps that go with it where nobody placed any: a tunnel has a twist of its
 * own and none besides, and coming out of one the figure gets back those it starts with.
 */
export const withOpArtStyle = <T extends TThrown>(settings: T, variant: string): T => {
	const { opArt } = settings;
	const isToOrFrom = (settings.variant === "tunnel") !== (variant === "tunnel");

	if (!isToOrFrom || opArt.warps.some((one) => one.isPlaced)) {
		return { ...settings, variant };
	}

	const warps = variant === "tunnel" ? [] : OpArtSchema.parse({}).warps;

	return { ...settings, variant, opArt: { ...opArt, warps } };
};

/** How many places are tried for each thing that's dealt one. */
const PLACES_TRIED = 14;

/**
 * An Op art picture's warps and tunnels at places its seed gives, but for those someone placed,
 * each the best of a few for keeping clear of the rest; and what an Engraving is of the same way.
 */
export const withPlacesDealt = <T extends TThrown>(settings: T): T => {
	const { kind, variant, seed, opArt } = settings;

	if (kind === "engraving") {
		return withEngravingDealt(settings);
	}

	if (kind !== "opArt") {
		return settings;
	}

	const random = seededRandom(seed * 7919 + 17);
	const deal = <TItem extends { x: number; y: number; isPlaced: boolean }>(
		items: TItem[],
		sizeOf: (item: TItem) => number,
	): TItem[] => {
		const there = items.filter((one) => one.isPlaced);

		return items.map((item) => {
			if (item.isPlaced) {
				return item;
			}

			// One alone is the picture's own middle, near enough; several share it out.
			const spread = items.length === 1 ? 0.22 : 0.34;
			let [best, room] = [item, Number.NEGATIVE_INFINITY];

			for (let i = 0; i < PLACES_TRIED; i++) {
				const x = thousandths(0.5 + (random() * 2 - 1) * spread);
				const y = thousandths(0.5 + (random() * 2 - 1) * spread);
				const left = Math.min(
					...there.map(
						(one) => Math.hypot((one.x - x) * 1.6, one.y - y) - (sizeOf(one) + sizeOf(item)) / 2,
					),
				);

				if (left > room) {
					[best, room] = [{ ...item, x, y }, left];
				}
			}

			there.push(best);

			return best;
		});
	};
	const warps = deal(opArt.warps, ({ size }) => size);
	const tunnels = variant === "tunnel" ? deal(opArt.tunnels, () => 0) : opArt.tunnels;

	return { ...settings, opArt: { ...opArt, warps, tunnels } };
};

/** How large it's drawn from its middle, as a share of its reach: where its handle is. */
const HANDLE_AT = 0.5;

/** Where a warp's handle for its size is, or an Engraving's thing's, down a picture of a size: towards where there's room. */
export const sizeTipIn = (
	{ y, size }: { y: number; size: number },
	{ width, height }: { width: number; height: number },
) => {
	const off = (HANDLE_AT * size * Math.min(width, height)) / 2 / height;

	return y < 0.5 ? y + off : y - off;
};

/** One whose handle was dragged there, no smaller or larger than it can be. */
export const withSizeTip = <T extends { y: number; size: number; isPlaced: boolean }>(
	one: T,
	{ width, height }: { width: number; height: number },
	tip: number,
	[least, most]: [number, number],
): T => {
	const reach = (Math.abs(tip - one.y) * height) / HANDLE_AT;
	const size = clamp(hundredths((reach * 2) / Math.min(width, height)), least, most);

	return { ...one, size, isPlaced: true };
};

type TThrown = Omit<TPatternOptions, "box">;

/** Which warps go together: each bends one part of the picture and leaves another calm. */
const LOOKS = ["ball", "ball", "pair", "pair", "pair", "balls", "twirl", "folds", "sea"] as const;

/** The styles as often as each is thrown. */
const THROWN_STYLES = [
	...["checks", "checks", "checks", "stripes", "stripes", "stripes"],
	...["dots", "dots", "cubes", "tunnel", "tunnel"],
];
/** How large each style's parts are thrown. */
const THROWN_SIZES: Record<string, [number, number]> = {
	checks: [28, 56],
	stripes: [10, 20],
	dots: [24, 46],
	cubes: [30, 58],
	tunnel: [30, 64],
};
/** Where tunnels go, by how many there are: mirrored as often as not. */
const TUNNEL_PLACES: TVec[][] = [
	[[0.5, 0.5]],
	[
		[0.29, 0.42],
		[0.71, 0.58],
	],
	[
		[0.24, 0.32],
		[0.76, 0.36],
		[0.46, 0.8],
	],
];

/** A throw with its warps, its colors and how it's inked all picked to go together. */
export const opArtLook = <T extends TThrown>(
	thrown: T,
	sets: { colors: string[] }[],
	random: () => number,
): T => {
	const share = (low: number, high: number) => hundredths(low + random() * (high - low));
	const often = (chance: number) => random() < chance;
	const pick = <TItem>(items: readonly TItem[]) => items[Math.floor(random() * items.length)];
	const variant = pick(THROWN_STYLES);
	const isTunnel = variant === "tunnel";
	const look = pick(LOOKS);
	// Any other colors go lightest on darkest, or the other way round: the figure lives by contrast.
	const byLight = [...thrown.colors].sort((a, b) => lightnessOf(a) - lightnessOf(b));
	const ends = [byLight[0], byLight[byLight.length - 1]];
	const others = [...(often(0.5) ? ends : ends.reverse()), ...byLight.slice(1, -1)];
	const colors = often(0.9) && sets.length > 0 ? pick(sets).colors : others;
	const isMirrored = often(0.5);
	const across = (x: number) => hundredths(isMirrored ? 1 - x : x);
	const accentStrength = colors.length > 2 && often(0.75) ? 1 : 0;
	const warp = (id: string, rest: Partial<TWarp>) =>
		OpArtWarpSchema.parse({ id, accentStrength: 0, ...rest });
	const ball = (id: string, x: number, y: number, size: number) =>
		warp(id, {
			x: across(x),
			y,
			size,
			strength: share(0.6, 0.95),
			rim: share(0.6, 0.9),
			accentStrength,
		});
	const pinch = (id: string, x: number, y: number, size: number) =>
		warp(id, { x: across(x), y, size, strength: -share(0.5, 0.85), rim: 0.3 });
	const places = pick([...TUNNEL_PLACES, TUNNEL_PLACES[1]]);
	// All wound the same way round. One alone looks good straight too; between several that are, the
	// squares part and leave a gap.
	const isStraight = places.length === 1 && often(0.35);
	const twist = isStraight ? 0 : (often(0.5) ? -1 : 1) * share(0.28, 0.5);
	const tunnels = places.map(([x, y], i) =>
		OpArtTunnelSchema.parse({
			id: `t${i + 1}`,
			x: across(x + share(-0.06, 0.06)),
			y: hundredths(y + share(-0.06, 0.06)),
			twist,
			accentStrength,
		}),
	);
	const warps = {
		ball: () => [ball("w1", share(0.36, 0.64), share(0.44, 0.56), share(1.05, 1.5))],
		pair: () => [
			ball("w1", share(0.26, 0.38), share(0.38, 0.55), share(0.85, 1.15)),
			pinch("w2", share(0.7, 0.8), share(0.5, 0.72), share(0.75, 1)),
		],
		balls: () => [
			ball("w1", share(0.24, 0.32), share(0.4, 0.62), share(0.85, 1.05)),
			ball("w2", share(0.7, 0.78), share(0.22, 0.36), share(0.45, 0.6)),
			{ ...ball("w3", share(0.74, 0.86), share(0.74, 0.82), share(0.3, 0.42)), tone: 0 },
		],
		twirl: () => [
			warp("w1", {
				kind: "twirl",
				x: across(share(0.35, 0.65)),
				y: share(0.42, 0.58),
				size: share(1.1, 1.7),
				strength: (often(0.5) ? -1 : 1) * share(0.3, 0.6),
				rim: 0.3,
				accentStrength,
			}),
		],
		folds: () => {
			const angle = pick(variant !== "stripes" ? [20, -20, 35, -35] : [0, 20, -20, 35]);

			return [
				warp("w1", {
					kind: "roll",
					x: 0.3,
					size: share(0.7, 1),
					strength: share(0.6, 0.9),
					angle,
					accentStrength,
				}),
				warp("w2", {
					kind: "roll",
					x: 0.76,
					size: share(0.6, 0.9),
					strength: -share(0.5, 0.8),
					rim: 0.3,
					angle,
				}),
			];
		},
		sea: () => [
			warp("w1", {
				kind: "wave",
				size: 3,
				strength: share(0.3, 0.55),
				rim: 0,
				angle: variant === "stripes" ? pick([0, 0, 15, -15]) : pick([90, 0, 45]),
				waveCount: pick([3, 4, 5]),
			}),
			ball("w2", share(0.35, 0.6), share(0.42, 0.58), share(0.7, 1)),
		],
	}[look]();
	const isLit = often(0.3);
	const { opArt } = thrown;

	return {
		...thrown,
		variant,
		colors,
		size: Math.round(share(...(THROWN_SIZES[variant] ?? THROWN_SIZES.checks))),
		// Rolls bend across their angle, which stripes that lie along it wouldn't show.
		angle:
			look === "folds" && variant === "stripes"
				? 90
				: look === "folds" || look === "sea"
					? 0
					: variant === "cubes" || isTunnel
						? 0
						: pick([0, 0, 0, 0, 45, -20, 90]),
		opArt: {
			...opArt,
			warps: isTunnel ? [] : warps,
			tunnels: isTunnel ? tunnels : opArt.tunnels,
			inksBy: colors.length > 3 && accentStrength === 0 && often(0.5) ? "turn" : "one",
			lights: opArt.lights.map((light) => ({ ...light, strength: isLit ? share(0.35, 0.7) : 0 })),
		},
	};
};
