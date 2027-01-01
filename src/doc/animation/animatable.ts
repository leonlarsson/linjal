import type { z } from "zod";

import { clamp } from "#/lib/math";

import { defOf, innerOf } from "../checking/schemaWalk";
import { paintOfSurface } from "../geometry/topology/surfaceFills";
import { patternSettingName } from "../patterns/settings/settingNames";
import { BackgroundSchema, DOCUMENT_ID, GroupSchema, type IDocOwner, type TGroup } from "../schema";
import type { TKeyValue } from "../schema/animation";
import { PaintSchema, StrokePaintSchema, type TPaint } from "../schema/paint";
import { ShapeSchema, type TShape } from "../schema/shape";
import { ColorSchema, PatternColorSchema } from "../schema/values";

import { EFFECTS } from "./effects";

/** What a track's keyframes belong to. */
export type TOwner = TShape | TGroup | IDocOwner;

export type TSettingType = "number" | "color" | "position" | "paint";

/** A setting keyframes can drive, as the schema describes it. */
export interface ISetting {
	type: TSettingType;
	/** A number's range, kept to when it's written: an ease may overshoot it. */
	min?: number;
	max?: number;
	isWhole?: boolean;
	/** A stroke takes colours and gradients, not patterns. */
	isForStroke?: boolean;
}

/** What isn't keyframed though the schema holds it as a number or a colour. */
const LEFT_OUT = [
	"pattern.blackHole.ringCount",
	"pattern.blackHole.armCount",
	"pattern.blackHole.waveCount",
	"text",
	"pixels",
	"points",
	"edges",
	"surfaces",
	"crossing",
	"effects.*.cycleCount",
	"follow.lapCount",
	"stamps.flowLaps",
	"stamps.seed",
	"finish",
	"pattern.folded.middleCount",
	"pattern.midCentury.bandCount",
	"pattern.petals.armCount",
	"pattern.midCentury.stripCount",
	"pattern.midCentury.pieces.*.bandCount",
	"pattern.midCentury.pieces.*.colorNumber",
	"pattern.midCentury.pieces.*.partNumber",
	"pattern.midCentury.cuts.*.colorNumber",
	"pattern.folded.echoCount",
	"pattern.folded.fillings.*.colorNumber",
	"pattern.wireframe.echoCount",
	"pattern.wireframe.starCount",
	"pattern.wireframe.things.*.colorNumber",
	"pattern.wireframe.things.*.lineCount",
	"pattern.wireframe.things.*.spin",
	"pattern.finishes.*.seed",
	"pattern.finishes.*.columns",
	"pattern.finishes.*.rows",
	// A pattern's settings move it (`doc/patterns/motion.ts`), all but which throw it is.
	// Nor which color a stripe is: there's nothing between one and another but the rest of them.
	// Nor how many stand together in a Pixel land.
	"pattern.seed",
	"pattern.box",
	"pattern.colorShares",
	"pattern.heat.connections.*.pulseSpeed",
	"pattern.pixelLand.things.*.count",
	"pattern.spectrogram.laneCount",
	"pattern.spectrogram.colorSteps",
	"pattern.spectrogram.cellStretch",
	"pattern.spectrogram.voices.*.echoes",
	"pattern.spectrogram.voices.*.repeats",
	"pattern.split.figureCount",
	"pattern.lightBars.rowCount",
	"pattern.lightBars.cutCount",
	"pattern.lightBars.rows.*.pace",
	"pattern.turing.layerCount",
	"pattern.circuitBoard.lightRounds",
	// A line goes another way at every other value of these, with nothing between.
	...["togetherness", "straightness", "endsInside", "zoneVariety"].map(
		(name) => `pattern.metro.${name}`,
	),
	...["hubs.*.x", "hubs.*.y", "rivers.*.x", "rivers.*.y", "rivers.*.angle"].map(
		(name) => `pattern.metro.${name}`,
	),
	...["rivers.*.width", "rivers.*.bend"].map((name) => `pattern.metro.${name}`),
	"pattern.metro.trainRounds",
	"pattern.metro.mostTogether",
	"pattern.metro.loopCount",
	"pattern.metro.zoneCount",
	"pattern.metro.zoneStops",
	"pattern.map.climb",
	"pattern.flux.ghostCount",
	"pattern.flux.slipCount",
	"pattern.flux.parts.*.lines",
	"pattern.carved.bunchCount",
	"pattern.carved.bandCount",
	"pattern.carved.pillars.*.ringCount",
	"pattern.coral.symmetry",
	"pattern.marbling.ringCount",
	"pattern.marbling.swirlCount",
	"pattern.marbling.strokeCount",
	"pattern.marbling.speckCount",
	"pattern.marbling.foldCount",
	"pattern.marbling.sliceCount",
	"pattern.marbling.touches.*.parts",
	"pattern.marbling.touches.*.colorShift",
	"pattern.coral.layerCount",
	"pattern.figures.lobeCount",
	"pattern.figures.sliceCount",
	"pattern.figures.copyCount",
	"pattern.figures.cards.*.reading",
	"pattern.figures.cards.*.colorShift",
	"pattern.figures.cards.*.pace",
	"pattern.readouts.echoCount",
	"pattern.readouts.cards.*.reading",
	"pattern.readouts.cards.*.colorShift",
	"pattern.readouts.cards.*.pace",
	"pattern.ascii.chunk",
	"pattern.ascii.mirrorCount",
	"pattern.ascii.beatCount",
	"pattern.ascii.scenes.*.pace",
	"pattern.glassLights.echoCount",
	"pattern.glassLights.cornerCount",
	"pattern.glassLights.wobbleCount",
	"pattern.glassLights.trailCount",
	"pattern.glassLights.pieces.*.pace",
	"pattern.split.figures.*.pace",
	"pattern.growth.rodWidth",
	"pattern.growth.shadeCount",
	"pattern.growth.fineBeds",
	"pattern.scanlines.lightSteps",
	"pattern.scanlines.pixelWidth",
	"pattern.scanlines.pictures.*.count",
	"pattern.scanlines.pictures.*.pace",
	"pattern.scanlines.pictures.*.hour",
	"pattern.scanlines.pictures.*.minute",
	"pattern.scanlines.bands.*.pace",
	"pattern.scanlines.faults.*.pace",
	"pattern.scanlines.faults.*.lostStroke",
	"pattern.weave.warpStripes.*.colorNumber",
	"pattern.weave.weftStripes.*.colorNumber",
	"pattern.oneLine.pulses.*.speed",
	"pattern.ridgelines.waves.*.turns",
	"pattern.ridgelines.waveDrift",
	// What grows where: at every other value a Botanical grows another way, with nothing between.
	"pattern.botanical.species",
	"pattern.botanical.plants",
	"pattern.botanical.fullness",
	"pattern.botanical.overlap",
	"pattern.botanical.shadows.*.sizeScale",
	"pattern.botanical.shadows.*.fullness",
];

/** What is keyframed though it's under something left out: where a text starts on its line. */
const KEPT_IN = ["text.onPath.offset"];

const isUnder = (path: string, parent: string) => path === parent || path.startsWith(`${parent}.`);

/** Left out, with everything under it, unless the way to something kept in leads through it. */
const isLeftOut = (path: string) =>
	LEFT_OUT.some((out) => isUnder(path, out)) && !KEPT_IN.some((kept) => isUnder(kept, path));

const settingOf = (schema: z.ZodType): ISetting | null => {
	const def = defOf(schema);

	if (schema === PaintSchema || schema === StrokePaintSchema) {
		return { type: "paint", isForStroke: schema === StrokePaintSchema };
	}

	if (schema === ColorSchema || schema === PatternColorSchema) {
		return { type: "color" };
	}

	if (def.type === "number") {
		const { minValue, maxValue, format } = schema as z.ZodNumber;
		const isWhole = format === "safeint";
		// A whole number's own limits are the largest it can be, which is no limit.
		const within = (value: number | null) =>
			value !== null && Math.abs(value) < 1e15 ? value : undefined;

		return { type: "number", min: within(minValue), max: within(maxValue), isWhole };
	}

	if (def.type === "tuple" && def.items?.length === 2) {
		return def.items.every((item) => defOf(innerOf(item)).type === "number")
			? { type: "position" }
			: null;
	}

	return null;
};

const widest = (known: ISetting | undefined, setting: ISetting): ISetting =>
	known?.type === "number" && setting.type === "number"
		? {
				...setting,
				min: Math.min(
					known.min ?? Number.NEGATIVE_INFINITY,
					setting.min ?? Number.NEGATIVE_INFINITY,
				),
				max: Math.max(
					known.max ?? Number.POSITIVE_INFINITY,
					setting.max ?? Number.POSITIVE_INFINITY,
				),
			}
		: setting;

/** Every setting under a schema, by its path, with `*` where a list's item is named by its id. */
const settingsUnder = (root: z.ZodType) => {
	const found = new Map<string, ISetting>();
	const walk = (schema: z.ZodType, path: string) => {
		if (isLeftOut(path)) {
			return;
		}

		const own = innerOf(schema);
		const setting = settingOf(own);

		if (setting) {
			found.set(path, widest(found.get(path), setting));

			return;
		}

		const def = defOf(own);

		if (def.type === "object" && def.shape) {
			for (const [key, field] of Object.entries(def.shape)) {
				walk(field, path ? `${path}.${key}` : key);
			}
		} else if (def.type === "union" && def.options) {
			for (const option of def.options) {
				walk(option, path);
			}
		} else if (def.type === "array" && def.element) {
			const item = defOf(innerOf(def.element));
			const [first] = item.type === "union" ? (item.options ?? []).map(defOf) : [item];

			if (
				(first?.type === "object" && first.shape && "id" in first.shape) ||
				settingOf(innerOf(def.element))
			) {
				walk(def.element, `${path}.*`);
			}
		}
	};
	walk(root, "");

	return found;
};

/** A group is told from a shape by what only it has: the group it's in. */
const isGroup = (owner: unknown): owner is TGroup =>
	typeof owner === "object" && owner !== null && "parentId" in owner;

const isDocOwner = (owner: unknown): owner is IDocOwner =>
	typeof owner === "object" && owner !== null && "id" in owner && owner.id === DOCUMENT_ID;

/** Read and written by its paths alone: no points and no surfaces. */
const isPlainOwner = (owner: unknown): owner is TGroup | IDocOwner =>
	isGroup(owner) || isDocOwner(owner);

const SHAPE_SETTINGS = settingsUnder(ShapeSchema);
const GROUP_SETTINGS = settingsUnder(GroupSchema);
const DOC_SETTINGS = new Map(
	[...settingsUnder(BackgroundSchema)].map(([path, setting]) => [`background.${path}`, setting]),
);

/**
 * A path's settings key: the same path with each list item's id as `*`.
 * Null when the path leads nowhere on this owner (no such effect, nothing followed).
 */
export const settingPathOf = (owner: unknown, property: string) => {
	const pattern: string[] = [];
	let at: unknown = owner;

	for (const segment of property.split(".")) {
		if (at === undefined || at === null) {
			return null;
		}

		pattern.push(Array.isArray(at) ? "*" : segment);
		at = stepInto(at, segment);
	}

	return pattern.join(".");
};

const placeIn = (list: unknown[], segment: string) => {
	const byId = list.findIndex((item) => (item as { id?: string } | null)?.id === segment);

	if (byId !== -1) {
		return byId;
	}

	const place = /^\d+$/.test(segment) ? Number(segment) : -1;

	return place < list.length && typeof list[place] !== "object" ? place : -1;
};

const stepInto = (at: unknown, segment: string): unknown => {
	if (Array.isArray(at)) {
		const place = placeIn(at, segment);

		return place === -1 ? undefined : at[place];
	}

	if (typeof at === "object" && at !== null) {
		return (at as Record<string, unknown>)[segment];
	}

	return undefined;
};

/** The setting a property names on a shape, or undefined when it names nothing that can be keyframed. */
export const settingOfProperty = (owner: unknown, property: string) =>
	(isDocOwner(owner) ? DOC_SETTINGS : isGroup(owner) ? GROUP_SETTINGS : SHAPE_SETTINGS).get(
		settingPathOf(owner, property) ?? "",
	);

/** Every path that can be keyframed on a shape, lists as `effects.*.amount`: for documentation and checks. */
export const SHAPE_PROPERTIES = [...SHAPE_SETTINGS.keys()];
export const GROUP_PROPERTIES = [...GROUP_SETTINGS.keys()];
export const DOC_PROPERTIES = [...DOC_SETTINGS.keys()];

/** Reads the value at a path, or null when there's none now (no glow colour set, nothing to follow). */
export const readPath = (owner: unknown, property: string): TKeyValue | null => {
	let at: unknown = owner;

	for (const segment of property.split(".")) {
		at = stepInto(at, segment);

		if (at === undefined || at === null) {
			return null;
		}
	}

	return at as TKeyValue;
};

const fitted = (setting: ISetting, value: TKeyValue): TKeyValue | undefined => {
	switch (setting.type) {
		case "number": {
			if (typeof value !== "number") {
				return undefined;
			}

			const whole = setting.isWhole ? Math.round(value) : value;

			return clamp(
				whole,
				setting.min ?? Number.NEGATIVE_INFINITY,
				setting.max ?? Number.POSITIVE_INFINITY,
			);
		}
		case "color":
			return typeof value === "string" ? value : undefined;
		case "position":
			return Array.isArray(value) ? value : undefined;
		case "paint":
			if (!isPaint(value)) {
				return undefined;
			}

			return setting.isForStroke && !["solid", "linear", "radial"].includes(value.kind)
				? undefined
				: value;
	}
};

/**
 * Writes a value at a path, kept to the setting's range.
 * With `own`, every object on the way is copied first.
 * So a shape being posed can share the rest with the document's.
 */
export const writePath = (owner: unknown, property: string, value: TKeyValue, own = false) => {
	const segments = property.split(".");
	const setting = settingOfProperty(owner, property);
	const fits = setting && fitted(setting, value);

	if (fits === undefined) {
		return;
	}

	let at = owner as Record<string, unknown> | unknown[];

	for (const [i, segment] of segments.entries()) {
		const isLast = i === segments.length - 1;
		const key = Array.isArray(at) ? placeIn(at, segment) : segment;
		const holder = at as Record<string | number, unknown>;

		if (key === -1) {
			return;
		}

		if (isLast) {
			holder[key] = fits;

			return;
		}

		const next = holder[key];

		if (typeof next !== "object" || next === null) {
			return;
		}

		if (own) {
			holder[key] = Array.isArray(next) ? [...next] : { ...next };
		}

		at = holder[key] as Record<string, unknown> | unknown[];
	}
};

/** How settings are named where their path wouldn't read well. */
const LABELS: Record<string, string> = {
	"text.onPath.offset": "Path offset",
	"background.color": "Background color",
	"background.patternColor": "Pattern color",
	"background.patternSize": "Cell size",
	"background.patternLineWidth": "Pattern line width",
	"transform.x": "Position X",
	"transform.y": "Position Y",
	"transform.rotation": "Rotation",
	"transform.scaleX": "Scale X",
	"transform.scaleY": "Scale Y",
	fill: "Fill",
	"stroke.paint": "Stroke color",
	"stroke.width": "Stroke width",
	"stroke.trimStart": "Trim start",
	"stroke.trimEnd": "Trim end",
	hueShift: "Hue shift",
	cornerRadius: "Corner radius",
	origin: "Origin",
};

const spaced = (name: string) => name.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase();

const pathLabel = (owner: unknown, property: string) => {
	const segments = property.split(".");
	const words: string[] = [];
	let at: unknown = owner;

	for (const segment of segments) {
		if (Array.isArray(at)) {
			const item = stepInto(at, segment) as { kind?: string } | undefined;
			const effect = EFFECTS.find((info) => info.kind === item?.kind);
			words.pop();
			words.push(effect ? effect.label : "item");
		} else {
			words.push(spaced(segment));
		}

		at = stepInto(at, segment);
	}

	const text = words.join(" ");

	return text.charAt(0).toUpperCase() + text.slice(1);
};

const SURFACE_PREFIX = "surface:";

/** The property name of one surface's own fill. */
export const surfaceProperty = (surfaceKey: string) => `${SURFACE_PREFIX}${surfaceKey}`;

/** The surface a property fills, or null when it's not a surface's. */
export const surfaceOfProperty = (property: string) =>
	property.startsWith(SURFACE_PREFIX) ? property.slice(SURFACE_PREFIX.length) : null;

/** Whether a property's keyframes hold paints. */
export const isPaintProperty = (property: string) =>
	surfaceOfProperty(property) !== null || SHAPE_SETTINGS.get(property)?.type === "paint";

export const isPaint = (value: TKeyValue | null | undefined): value is TPaint =>
	typeof value === "object" && value !== null && !Array.isArray(value);

const POINT_PREFIX = "pt:";

/** The property name of a point's position. */
export const pointProperty = (pointId: string) => `${POINT_PREFIX}${pointId}`;

/** The point a property moves, or null when it's not a point's. */
export const pointOfProperty = (property: string) =>
	property.startsWith(POINT_PREFIX) ? property.slice(POINT_PREFIX.length) : null;

/** A property's value on a shape or a group as it is without animation, or null when it has none. */
export const readProperty = (owner: TOwner, property: string): TKeyValue | null => {
	if (isPlainOwner(owner)) {
		return settingOfProperty(owner, property) ? readPath(owner, property) : null;
	}

	const shape = owner;
	const pointId = pointOfProperty(property);

	if (pointId !== null) {
		const point = shape.points.find((candidate) => candidate.id === pointId);

		return point ? [point.x, point.y] : null;
	}

	const surfaceKey = surfaceOfProperty(property);

	if (surfaceKey !== null) {
		return paintOfSurface(shape, surfaceKey);
	}

	return settingOfProperty(shape, property) ? readPath(shape, property) : null;
};

/**
 * Writes a property's value onto a shape.
 * With `own` it copies what it changes, so the rest stays shared with the document's shape.
 */
export const writeProperty = (owner: TOwner, property: string, value: TKeyValue, own = false) => {
	if (isPlainOwner(owner)) {
		writePath(owner, property, value, own);

		return;
	}

	const shape = owner;
	const pointId = pointOfProperty(property);

	if (pointId !== null) {
		const point = shape.points.find((candidate) => candidate.id === pointId);

		if (point && Array.isArray(value)) {
			point.x = value[0];
			point.y = value[1];
		}

		return;
	}

	const surfaceKey = surfaceOfProperty(property);

	if (surfaceKey !== null) {
		if (isPaint(value)) {
			shape.surfaces[surfaceKey] = value;
		}

		return;
	}

	writePath(shape, property, value, own);
};

/** How the timeline names a property; `owner` (its shape or group) names what a list's item is. */
export const labelOfProperty = (property: string, owner?: unknown) => {
	if (pointOfProperty(property) !== null) {
		return "Point";
	}

	if (surfaceOfProperty(property) !== null) {
		return "Surface fill";
	}

	const pattern = (owner as Partial<TGroup> | undefined)?.pattern;

	if (pattern && property.startsWith("pattern.")) {
		return patternSettingName(pattern, property.slice("pattern.".length));
	}

	return LABELS[property] ?? pathLabel(owner, property);
};

/** Whether a property is one keyframes can drive on this shape (or group). */
export const isAnimatable = (owner: unknown, property: string) =>
	(!isPlainOwner(owner) &&
		(pointOfProperty(property) !== null || surfaceOfProperty(property) !== null)) ||
	settingOfProperty(owner, property) !== undefined;

/**
 * Tracks of surface fills follow their surface when an edit renames it.
 * Returns the tracks to rename: track id to new property.
 */
export const surfaceTrackRenames = (
	tracks: { id: string; shapeId: string; property: string }[],
	before: Map<string, TShape>,
	after: Map<string, TShape>,
	surfaceKeysOf: (shape: TShape) => string[],
) => {
	const renames = new Map<string, string>();

	for (const track of tracks) {
		const key = surfaceOfProperty(track.property);
		const was = before.get(track.shapeId);
		const now = after.get(track.shapeId);

		if (key === null || !was || !now || was.edges === now.edges) {
			continue;
		}

		const keys = surfaceKeysOf(now);

		if (keys.includes(key)) {
			continue;
		}

		const taken = new Set(
			tracks.filter((other) => other.shapeId === track.shapeId).map((other) => other.property),
		);
		const mine = new Set(key.split("+"));
		let best: { key: string; share: number } | null = null;

		for (const candidate of keys) {
			if (
				taken.has(surfaceProperty(candidate)) ||
				[...renames.values()].includes(surfaceProperty(candidate))
			) {
				continue;
			}

			const theirs = candidate.split("+");
			const shared = theirs.filter((id) => mine.has(id)).length;
			const share = shared / (mine.size + theirs.length - shared);

			if (share >= 0.5 && (!best || share > best.share)) {
				best = { key: candidate, share };
			}
		}

		if (best) {
			renames.set(track.id, surfaceProperty(best.key));
		}
	}

	return renames;
};

/** Whether a property belongs to a shape's outline, and so goes when the outline is replaced. */
export const isOutlineProperty = (property: string) =>
	pointOfProperty(property) !== null || surfaceOfProperty(property) !== null;
