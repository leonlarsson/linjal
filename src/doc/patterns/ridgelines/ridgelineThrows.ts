import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import { RidgelinesSchema } from "#/doc/patterns/ridgelines/ridgelineSchema";
import { lightnessOf } from "#/lib/color";

import { markColorsOf } from "../shared/parts";

import { widthAtSpread } from "./landforms";
import type { TOrb } from "./ridgelineParts";
import { newOrb } from "./ridgelineSettings";

/** The looks a random land is thrown in: how it's seen and drawn, which only goes well together. */
type TLook = "pen" | "night" | "mist" | "relief" | "planet" | "flight";

const LOOKS: TLook[] = [
	...Array<TLook>(5).fill("pen"),
	...Array<TLook>(5).fill("night"),
	...Array<TLook>(4).fill("mist"),
	...Array<TLook>(4).fill("relief"),
	...Array<TLook>(2).fill("planet"),
	...Array<TLook>(3).fill("flight"),
];

interface IThrows {
	share: (low: number, high: number) => number;
	often: (chance: number) => boolean;
	pick: <TItem>(items: readonly TItem[]) => TItem;
}

/** Two or three orbs for a random land that has one: its own, and what goes well with it. */
const skyOfSeveral = (
	{ colors, ridgelines }: Pick<TPatternSettings, "colors" | "ridgelines">,
	{ share, often, pick }: IThrows,
	isDark: boolean,
): TOrb[] => {
	const [own] = ridgelines.orbs;
	const { roomAbove } = ridgelines;
	const marks = markColorsOf(colors);
	// The colors that stand out from the ground, the clearest first.
	const clearOf = (color: string) => Math.abs(lightnessOf(color) - lightnessOf(colors[0]));
	const tones = marks
		.map((color, i) => ({ tone: i / Math.max(marks.length - 1, 1), clear: clearOf(color) }))
		.sort((a, b) => b.clear - a.clear)
		.filter(({ clear }, i) => i === 0 || clear > 0.3)
		.map(({ tone }) => Math.round(tone * 100) / 100);
	const [first, second = first] = tones;
	const side = often(0.5) ? 1 : -1;
	const middle = (out: number) => Math.round((0.5 + side * out) * 100) / 100;
	const down = (y: number) => Math.round(y * 100) / 100;
	const another = (orbs: TOrb[], changed: Partial<TOrb>): TOrb[] => [
		...orbs,
		{ ...own, id: `o${orbs.length + 1}`, ...changed },
	];
	// Land that ends in the picture has nothing to hide the lower half of a planet beside it.
	const isFramed = ridgelines.roomBeside > 0;

	switch (isFramed ? "row" : pick(["planet", "planet", "pair", "pair", "row"])) {
		case "planet": {
			// A large planet rising behind the land, and a small moon in front of its edge or beside it.
			const size = share(0.55, 0.85);
			const planet = {
				...own,
				style: pick(["full", "full", "fading", "lines"] as const),
				size,
				x: middle(share(0.12, 0.26)),
				y: down(roomAbove - size * share(0.12, 0.26)),
				tone: second,
				halo: isDark ? share(0, 0.35) : 0,
				shine: own.shine * 0.6,
			};
			const moon = share(0.09, 0.15);
			const isInFront = often(0.55);
			const orbs = another([planet], {
				style: "full",
				size: moon,
				x: isInFront ? planet.x : middle(-share(0.14, 0.28)),
				y: down(
					Math.max(
						isInFront ? planet.y - size * share(0.22, 0.3) : roomAbove * share(0.3, 0.55),
						moon * 0.8,
					),
				),
				tone: first,
			});

			return orbs;
		}
		case "pair": {
			// Two suns side by side, the lower one the smaller.
			const size = share(0.2, 0.3);
			const large = { ...own, size, x: middle(share(0.08, 0.16)), y: own.y, tone: first };
			const small = size * share(0.5, 0.72);

			return another([{ ...large, y: down(Math.max(roomAbove - share(0.1, 0.2), size * 0.6)) }], {
				size: Math.round(small * 100) / 100,
				x: middle(-share(0.16, 0.24)),
				y: down(Math.max(roomAbove - share(0.04, 0.12), small * 0.7)),
				tone: second,
			});
		}
		default:
			// Three, each where there's room for it. Nobody placed them, so the next throw may do as it likes.
			return [0, 1].reduce(
				(orbs) => [
					...orbs,
					{ ...newOrb({ colors, ridgelines: { ...ridgelines, orbs } }), isPlaced: false },
				],
				[own],
			);
	}
};

/** A random land's settings, composed: `thrown` is what each setting got by itself. */
export const ridgelinesLook = <T extends TPatternSettings>(
	thrown: T,
	sets: { colors: string[] }[],
	random: () => number,
): T => {
	const between = (low: number, high: number, step = 0.01) =>
		Math.round((low + random() * (high - low)) / step) * step;
	const share = (low: number, high: number) => Math.round(between(low, high) * 100) / 100;
	const whole = (low: number, high: number) => Math.round(between(low, high, 1));
	const pick = <TItem>(items: readonly TItem[]) => items[Math.floor(random() * items.length)];
	const often = (chance: number) => random() < chance;
	const either = (value: number) => (often(0.5) ? -value : value);

	const look = pick(LOOKS);
	const isDarkOf = (colors: string[]) => lightnessOf(colors[0]) < 0.45;
	const wantsDark = look === "planet" || look === "flight";
	const fitting = sets.filter(({ colors }) => !wantsDark || isDarkOf(colors));
	// Any other set goes on its darkest color, where each of the rest can be read.
	const [ground] = [...thrown.colors].sort((a, b) => lightnessOf(a) - lightnessOf(b));
	const other = [ground, ...thrown.colors.filter((color) => color !== ground)];
	const colors = often(0.85) && fitting.length > 0 ? pick(fitting).colors : other;
	const isDark = isDarkOf(colors);
	const variant = pick(
		{
			pen: ["massif", "massif", "range", "islands", "crater", "crater", "dunes", "valley"],
			night: ["range", "range", "islands", "islands", "dunes", "valley", "massif"],
			mist: ["range", "range", "range", "dunes", "massif"],
			relief: ["range", "range", "massif", "dunes", "dunes", "islands", "crater"],
			planet: ["islands", "islands", "range", "crater", "dunes"],
			flight: ["valley", "valley", "range", "islands"],
		}[look],
	);
	const hasMiddle = variant === "massif" || variant === "crater";
	const land = { ...thrown.ridgelines, spread: share(0.25, 0.65), likeness: share(0.35, 0.65) };
	const [orb] = RidgelinesSchema.parse({}).orbs;
	const [light] = land.lights;
	const litFromBeside = (strength: number) => {
		land.lights = [{ ...light, strength }];
	};
	const sun = (chance: number, styles: TOrb["style"][], shine: number) => {
		const [has, style] = [often(chance), pick(styles)];
		const size = share(0.18, 0.42);
		// Over the horizon, or setting behind it.
		const y = Math.max(land.roomAbove - share(-0.03, 0.2), size * 0.35);
		const x = often(0.4) ? 0.5 : share(0.22, 0.78);
		const tone = often(0.75) ? 1 : 0.5;
		// Light can't shine on paper.
		const halo = isDark && often(0.6) ? share(0.3, 0.9) : 0;
		land.orbs = has
			? [{ ...orb, style, size, x, y: Math.round(y * 100) / 100, tone, shine, halo }]
			: [];
	};
	const seen: Partial<TPatternSettings> = { lineStyle: "solid" };

	switch (look) {
		case "pen":
			seen.count = whole(26, 64);
			seen.size = whole(110, 240);
			seen.height = share(0.4, 0.7);
			seen.lineWidth = pick([1.5, 1.5, 2, 2.5]);
			land.roomBeside = share(0.1, 0.2);
			land.roomAbove = share(0.32, 0.42);
			land.roomBelow = share(0.1, 0.2);
			land.depth = share(0, 0.4);
			litFromBeside(often(0.25) ? either(share(0.4, 0.8)) : 0);
			land.colorsBy = pick(["line", "line", "height", "peaks"]);
			sun(0.15, ["full", "ring", "lines"], 0);
			break;
		case "mist":
			seen.count = whole(5, 9);
			seen.size = whole(240, 420);
			seen.height = share(0.35, 0.6);
			seen.stray = share(0.5, 0.9);
			seen.lineWidth = 1;
			seen.lineOpacity = often(0.5) ? 0 : 0.7;
			land.landFill = "mist";
			land.spread = share(0.8, 1);
			land.likeness = share(0.05, 0.3);
			land.roomBeside = 0;
			land.roomAbove = share(0.28, 0.42);
			land.roomBelow = share(-0.4, -0.28);
			land.depth = share(0.05, 0.35);
			land.tremble = 0;
			land.skyLight = isDark ? share(0.4, 1) : share(0, 0.4);
			sun(0.6, ["full", "full", "fading"], 0);
			break;
		case "relief":
			seen.count = whole(64, 100);
			seen.size = whole(200, 340);
			seen.height = share(0.35, 0.6);
			seen.stray = share(0.15, 0.5);
			seen.lineWidth = 0.5;
			seen.lineOpacity = pick([0, 0.4, 0.8]);
			land.landFill = "flat";
			land.likeness = share(0.72, 0.9);
			land.colorsBy = pick(["line", "height", "height", "peaks"]);
			litFromBeside(either(share(0.6, 1)));
			land.roomBeside = 0;
			land.roomAbove = share(0.32, 0.46);
			land.roomBelow = share(-0.2, -0.08);
			land.depth = share(0.3, 0.6);
			land.tremble = 0.05;
			land.skyLight = often(0.4) ? share(0.3, 0.8) : 0;
			sun(0.35, ["full", "fading"], 0);
			break;
		default: {
			const isPlanet = look === "planet";
			const isFlight = look === "flight";
			seen.count = whole(36, 72);
			seen.size = whole(150, 300);
			seen.height = share(0.32, 0.55);
			seen.lineWidth = pick([1.5, 1.5, 2, 2.5]);
			land.roomBeside = 0;
			land.roomAbove = share(0.34, 0.5);
			land.roomBelow = share(-0.25, -0.1);
			land.depth = isFlight ? share(0.6, 0.9) : share(0.3, 0.65);
			land.horizonCurve = isPlanet ? share(0.4, 1) : 0;
			land.winding = isFlight ? share(0.2, 0.6) : 0;
			land.crossLineCount = isFlight && often(0.5) ? whole(14, 34) : 0;
			litFromBeside(often(0.35) ? either(share(0.5, 0.9)) : 0);
			land.colorsBy = pick(["line", "line", "line", "height", "peaks"]);
			sun(
				isPlanet ? 0.5 : 0.65,
				["full", "full", "fading", "ring", "lines"],
				["islands", "valley"].includes(variant) ? share(0.4, 0.9) : 0,
			);
			const glows = often(isFlight ? 0.5 : 0.15);
			// Light can't shine on paper.
			land.glowStrength = glows && isDark ? share(0.5, 1.2) : 0;
			land.glowReach = whole(8, 24);
		}
	}

	if (seen.lineWidth && seen.lineWidth >= 2 && often(0.2)) {
		// Broken lines need to be wide, or they all but go.
		seen.lineStyle = pick(["dashed", "dotted"]);
	}

	if (land.colorsBy === "peaks") {
		land.peakBands = land.peakBands.map((band) => ({ ...band, from: land.peakLine }));
	}

	const [x, y] = hasMiddle ? [share(0.38, 0.62), share(0.45, 0.6)] : [0.5, share(0, 1)];
	land.landShift = hasMiddle ? 0 : Math.round((y - 0.5) * 200) / 100;
	const [landform] = RidgelinesSchema.parse({}).landforms;
	const shape = variant === "crater" ? "crater" : "mountain";
	const { height = thrown.height } = seen;
	// One mountain or crater where the land is a plain, and nothing on a land of its own: any more
	// is for someone to put there.
	land.landforms = hasMiddle
		? [{ ...landform, shape, x, y, height, width: widthAtSpread(shape, land.spread) }]
		: [];

	// Now and then there's more than one up, thrown last so that nothing else is thrown otherwise.
	if (land.orbs.length > 0 && often(0.2)) {
		land.orbs = skyOfSeveral({ colors, ridgelines: land }, { share, often, pick }, isDark);

		// Its light falls on the land from where each of them is.
		if (land.landFill !== "mist" && isDark && often(0.6)) {
			litFromBeside(0);
			land.orbs = land.orbs.map((one) => ({ ...one, slopeLight: share(0.4, 0.8) }));
		}
	}

	// Now and then a planet's lines are tilted, or it fades to a side.
	if (often(0.3)) {
		const tilt = Math.round(either(whole(12, 32)));
		const side = Math.round(either(whole(55, 110)));
		land.orbs = land.orbs.map((one) =>
			one.style === "lines"
				? { ...one, angle: tilt }
				: one.style === "fading"
					? { ...one, angle: side }
					: one,
		);
	}

	return {
		...thrown,
		...seen,
		colors,
		colorShares: [],
		variant,
		ridgelines: land,
	};
};
