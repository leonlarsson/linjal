import { makeGroup, rectShape } from "#/doc/makers";
import {
	MAP_STYLES,
	MapPieceSchema,
	type TMap,
	type TMapPiece,
	type TMapStyle,
} from "#/doc/patterns/map/mapSchema";
import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import type { TVec } from "#/lib/math";
import { hundredths } from "#/lib/math";

import type { TPattern } from "../patternSchema";
import { backdropOf, type IPatternMade, noiseField } from "../shared/parts";

import { type IMapLook, makeSheet } from "./mapSheet";
import { drawClouds, drawFolds, drawFrame, drawPieces } from "./mapSigns";
import { MAP_LOOKS } from "./mapStyles";

/**
 * Maps of places that never were. One land, worn by its own rain, is drawn by one of sixteen
 * trades: walkers, pilots, sailors, geologists and the rest, each with its own signs and inks.
 */

export const MAP_NAMES = MAP_STYLES.map((value) => ({
	value,
	label: MAP_LOOKS[value].name,
}));
export const MAP_COLOR_SETS = MAP_STYLES.flatMap((style) => MAP_LOOKS[style].colorSets);

const isStyle = (variant: string): variant is TMapStyle =>
	(MAP_STYLES as readonly string[]).includes(variant);
export const mapStyleOf = (variant: string): TMapStyle =>
	isStyle(variant) ? variant : MAP_STYLES[0];

/** What a style starts with, besides its inks. */
const startOf = (style: TMapStyle) => {
	const { count, lineWidth, heavyLineEvery, hasLines = true } = MAP_LOOKS[style];

	return { count, lineWidth, heavyLineEvery, hasLines };
};
export const MAP_START = {
	hasLines: true,
	lineWidth: MAP_LOOKS.hiking.lineWidth,
	heavyLineEvery: MAP_LOOKS.hiking.heavyLineEvery,
};

/** The most land one map shows, in hundreds of its own units each way. */
const MOST_LAND = 460;
/** The smallest size a map is drawn at: any smaller, and there'd be too much land to make. */
export const finestMap = ({ box }: Pick<TPattern, "box">) =>
	Math.sqrt((Math.max(box.maxX - box.minX, 1) * Math.max(box.maxY - box.minY, 1)) / MOST_LAND);

/** A map drawn by another trade: its inks, lines and climb come along where the last one's weren't changed. */
export const withMapStyle = <
	T extends Partial<TPatternSettings> & Pick<TPatternSettings, "variant" | "colors">,
>(
	settings: T,
	variant: string,
): T => {
	const [last, next] = [mapStyleOf(settings.variant), mapStyleOf(variant)];
	const [before, after] = [startOf(last), startOf(next)];
	const isOwn = MAP_LOOKS[last].colorSets.some(
		({ colors }) => colors.join() === settings.colors.join(),
	);
	const kept = Object.fromEntries(
		Object.entries(after).filter(
			([key]) =>
				settings[key as keyof T] === before[key as keyof typeof before] ||
				settings[key as keyof T] === undefined,
		),
	);
	const own = settings.map as TMap | undefined;
	const climbs = MAP_LOOKS[last].climb ?? 0;

	return {
		...settings,
		...kept,
		variant: next,
		...(isOwn && { colors: MAP_LOOKS[next].colorSets[0].colors }),
		...(own && own.climb === climbs && { map: { ...own, climb: MAP_LOOKS[next].climb ?? 0 } }),
	};
};

export const whyNoMapAngle = ({
	variant,
	map: own,
}: Pick<TPattern, "variant" | "map">): string | null =>
	own.shading > 1 || (own.shading > 0 && MAP_LOOKS[mapStyleOf(variant)].look.shares.shading > 0)
		? null
		: "It's where the sun is: turn up Shading first.";

/** How much of a part a style has before anything's turned up or down. */
export const mapHas = (variant: string, part: keyof IMapLook["shares"]) =>
	MAP_LOOKS[mapStyleOf(variant)].look.shares[part];

/** Why nothing on a map moves by itself, or null when something does. */
export const whyNoMapFlow = ({
	variant,
	map: own,
	hasLines,
}: Pick<TPattern, "variant" | "map" | "hasLines">): string | null => {
	const style = mapStyleOf(variant);
	const travels = own.travelers > 1 || (own.travelers > 0 && mapHas(style, "travelers") > 0);
	const climbs =
		own.climb > 0 &&
		(hasLines || style === "geology" || style === "relief" || style === "cutPaper");
	const sweeps =
		style === "weather" || style === "laserScan" || (style === "recon" && own.overprint > 0);

	return travels || climbs || sweeps || own.clouds > 0
		? null
		: "Turn up Climb, Travelers or Clouds first: they're under All, in Life.";
};

export const MAP_PIECE_NAMES: Record<TMapPiece["kind"], string> = {
	hill: "Hill",
	volcano: "Volcano",
	crater: "Crater",
	town: "Town",
	airfield: "Airfield",
	flag: "Flag",
	cross: "X",
	target: "Target",
	zone: "Zone",
	compass: "Compass",
};

export const newMapPiece = (id: string, kind: TMapPiece["kind"]): TMapPiece =>
	MapPieceSchema.parse({
		id,
		kind,
		size:
			{ hill: 0.5, volcano: 0.5, crater: 0.35, zone: 0.3, compass: 0.2 }[kind as "hill"] ?? 0.08,
	});

/** A map thrown at random: a trade in its own inks, now and then with something odd about its land. */
export const mapLook = <T extends TPatternSettings>(thrown: T, random: () => number): T => {
	const [kind, dealt, , large, odd, which, much, land, sun, framed] = Array.from(
		{ length: 10 },
		random,
	);
	const style = MAP_STYLES[Math.floor(kind * MAP_STYLES.length)];
	const look = MAP_LOOKS[style];
	const oddities: Partial<TMap>[] = [
		{ terraces: hundredths(0.4 + much * 0.6) },
		{ swirl: hundredths((much < 0.5 ? -1 : 1) * (0.3 + (much % 0.5))) },
		{ mirror: much < 0.4 ? "sides" : "four" },
		{ lift: hundredths(0.3 + much * 0.5) },
		{ seaLevel: hundredths(0.1 + much * 0.25) },
		{ rain: much < 0.5 ? 0 : 1 },
		{ misprint: hundredths(0.25 + much * 0.6) },
		{ folds: hundredths(0.4 + much * 0.5) },
		{ clouds: hundredths(0.25 + much * 0.35) },
		{ climb: 1 + Math.floor(much * 2) },
	];
	const lands = ["hills", "mountains", "islands", "coast", "canyon", "volcano"] as const;

	return {
		...thrown,
		...startOf(style),
		variant: style,
		colors: look.colorSets[Math.floor(dealt * look.colorSets.length)].colors,
		size: Math.round(78 + large * 56),
		angle: [0, 0, 0, 45, 90, -45][Math.floor(sun * 6)],
		lineColor: null,
		lineStyle: "solid",
		map: {
			...thrown.map,
			climb: look.climb ?? 0,
			land:
				land < 0.6 || style === "moon"
					? "auto"
					: lands[Math.floor(((land - 0.6) / 0.4) * lands.length)],
			rain: hundredths(0.4 + much * 0.4),
			hasFrame: framed < 0.22,
			...(odd < 0.45 ? oddities[Math.floor(which * oddities.length)] : {}),
		},
	};
};

export const map = (options: TPattern): IPatternMade => {
	const { box, seed } = options;
	const group = makeGroup("Map");
	const inside = makeGroup("Sheet", { parentId: group.id, isClipped: true });
	const style = mapStyleOf(options.variant);
	const look = MAP_LOOKS[style];
	const size = Math.max(options.size, finestMap(options));
	const sheet = makeSheet({ ...options, size }, look.look, inside.id);
	look.draw(sheet);
	drawPieces(sheet);
	drawClouds(sheet, (shift) => noiseField(seed + 88, 210, 0.55, shift, 0.35));

	if (sheet.own.hasFrame) {
		const paper = sheet.inks.paper;
		const isDeep = style === "relief" || style === "cutPaper" || style === "laserScan";
		const ink = isDeep ? sheet.inks.all[sheet.inks.all.length - 1] : sheet.inks.ink;
		drawFrame(sheet, paper, ink);
	}

	drawFolds(sheet);
	const origin: TVec = sheet.origin;
	const mask = rectShape(box.minX, box.minY, box.maxX - box.minX, box.maxY - box.minY, {
		name: "Edge",
		groupId: inside.id,
		fill: null,
	});

	return {
		shapes: [
			backdropOf(options, group.id),
			{ ...mask, origin, stroke: { ...mask.stroke, enabled: false } },
			...sheet.pen.shapes(),
		],
		groups: [group, inside],
	};
};
