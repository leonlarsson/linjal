import { patternKindOf, whyLeftOut } from "#/doc/patterns/kinds/kinds";
import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import { patternSettingName } from "#/doc/patterns/settings/settingNames";
import { whyNoAngle } from "#/doc/patterns/settings/whyGreyed";

/**
 * What a hand moving over the print changes (`usePlayed.ts`): one of its settings from left to right and
 * another up and down. Where something in it has a place (a sun, a bulge, a middle), that's what
 * follows the hand; a city and a land have their day from left to right.
 */

export interface IAxis {
	/** The setting, by its path. */
	path: string;
	name: string;
	/** Its value at the left or the top, and at the right or the bottom. */
	from: number;
	to: number;
	isWhole?: boolean;
	kind: "place" | "hour" | "share" | "amount" | "angle";
}

export interface IAxes {
	across: IAxis;
	down: IAxis;
}

export const readAt = (settings: TPatternSettings, path: string): number | undefined => {
	let at: unknown = settings;

	for (const key of path.split(".")) {
		at = (at as Record<string, unknown> | undefined)?.[key];
	}

	return typeof at === "number" ? at : undefined;
};

const put = (into: unknown, [key, ...rest]: string[], value: number): unknown => {
	const next = rest.length > 0 ? put((into as Record<string, unknown>)[key], rest, value) : value;

	return Array.isArray(into)
		? into.map((one, index) => (String(index) === key ? next : one))
		: { ...(into as object), [key]: next };
};

export const writeAt = (settings: TPatternSettings, path: string, value: number) =>
	put(settings, path.split("."), value) as TPatternSettings;

/** What can be put where the hand is, first those that are there. */
const PLACES: { x: string; y: string; name: string }[] = [
	{ x: "ridgelines.orbs.0.x", y: "ridgelines.orbs.0.y", name: "Sun" },
	{ x: "opArt.warps.0.x", y: "opArt.warps.0.y", name: "Warp" },
	{ x: "opArt.tunnels.0.x", y: "opArt.tunnels.0.y", name: "Tunnel" },
	{ x: "engraving.lights.0.x", y: "engraving.lights.0.y", name: "Light" },
	{ x: "guilloche.rosettes.0.x", y: "guilloche.rosettes.0.y", name: "Rosette" },
	{ x: "center.0", y: "center.1", name: "Center" },
];

const hasPlaces = (settings: TPatternSettings, path: string) => {
	const [first] = path.split(".");

	if (first !== "center") {
		return settings.kind === first;
	}

	return patternKindOf(settings.kind).uses.includes("center") && !whyLeftOut(settings, "center");
};

const HOURS = { from: 4, to: 23, kind: "hour" as const };

const amounts = (settings: TPatternSettings): IAxis[] => {
	const kind = patternKindOf(settings.kind);
	const { uses } = kind;
	const nameOf = (path: string) => patternSettingName(settings, path);
	const takes = (setting: (typeof uses)[number]) =>
		uses.includes(setting) && !whyLeftOut(settings, setting);
	const [least, most] = kind.randomSizes;
	const [fewest, many] = kind.randomCounts ?? [2, 12];
	const all: (IAxis | false)[] = [
		// A map of another size is another stretch of land, not the same one drawn larger.
		takes("size") &&
			settings.kind !== "map" && {
				path: "size",
				name: nameOf("size"),
				from: Math.max(least * 0.7, 6),
				to: most * 1.5,
				kind: "amount",
			},
		takes("height") && { path: "height", name: nameOf("height"), from: 1, to: 0, kind: "share" },
		takes("stray") && { path: "stray", name: nameOf("stray"), from: 1, to: 0, kind: "share" },
		!kind.growsAnew &&
			!whyNoAngle(settings) && {
				path: "angle",
				name: nameOf("angle"),
				from: settings.angle - 90,
				to: settings.angle + 90,
				kind: "angle",
			},
		takes("count") && {
			path: "count",
			name: nameOf("count"),
			from: fewest,
			to: many,
			isWhole: true,
			kind: "amount",
		},
		takes("cellGap") && {
			path: "cellGap",
			name: nameOf("cellGap"),
			from: 0.5,
			to: 0,
			kind: "share",
		},
		{ path: "colorOffset", name: "Colors", from: 0, to: 1, kind: "share" },
	];

	return all.filter((one) => one !== false);
};

export const axesOf = (settings: TPatternSettings): IAxes => {
	const rest = amounts(settings);
	const named = (path: string) => rest.find((axis) => axis.path === path);

	if (settings.kind === "isometricCity") {
		return {
			across: { path: "city.hour", name: "Time of day", ...HOURS },
			down: { path: "height", name: "Skyline", from: 1, to: 0, kind: "share" },
		};
	}

	if (settings.kind === "pixelLand") {
		return {
			across: { path: "pixelLand.hour", name: "Time of day", ...HOURS },
			down: { path: "pixelLand.snowCover", name: "Snow", from: 1, to: 0, kind: "share" },
		};
	}

	const drift: IAxis = { path: "fieldShift", name: "Drift", from: 0, to: 1, kind: "share" };

	if (["contours", "flow"].includes(settings.kind)) {
		return { across: drift, down: named("height") ?? named("stray") ?? rest[0] };
	}

	if (["waves", "peaks", "steps"].includes(settings.kind)) {
		const size = named("size") ?? rest[0];

		return { across: size, down: { ...(named("height") ?? rest[1]), from: 1, to: 0 } };
	}

	const place = PLACES.find(({ x }) => hasPlaces(settings, x) && readAt(settings, x) !== undefined);

	if (place) {
		const sides = { name: place.name, from: 0, to: 1, kind: "place" as const };

		return { across: { ...sides, path: place.x }, down: { ...sides, path: place.y } };
	}

	const across = named("size") ?? rest[0];
	const down = rest.find((axis) => axis.path !== across.path) ?? across;

	return { across, down };
};

/** Where on an axis a value is, from 0 to 1, and the value that's there. */
export const shareOn = ({ from, to }: IAxis, value: number) =>
	Math.min(Math.max((value - from) / (to - from), 0), 1);

export const valueOn = ({ from, to, isWhole }: IAxis, share: number) => {
	const value = from + (to - from) * share;

	return isWhole ? Math.round(value) : value;
};

/** A value as it's read out. */
export const saidOf = ({ kind }: IAxis, value: number) => {
	if (kind === "hour") {
		const minutes = Math.round((value * 60) / 15) * 15;

		return `${String(Math.floor(minutes / 60) % 24).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
	}

	return kind === "amount"
		? String(Math.round(value))
		: kind === "angle"
			? `${Math.round(value)}°`
			: `${Math.round(value * 100)}%`;
};
