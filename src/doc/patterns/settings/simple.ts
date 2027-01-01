import { CITY_LISTS, type TCityList } from "../city/cityThings";
import { DEFAULT_PATTERN } from "../defaults";
import { ownScaleOf, withVariant } from "../kinds/changeKind";
import { patternKindOf, whyLeftOut } from "../kinds/kinds";
import type { IPatternKind, TPatternKind, TPatternSetting } from "../kinds/kindTypes";
import { drawsOwnLines, lineSwitchNameOf, linesAreOn, linesOf } from "../lines";
import type { TPattern } from "../patternSchema";
import { RidgelinesOrbSchema } from "../ridgelines/ridgelineSchema";
import { cropOf } from "../shared/crop";
import { isRepeating } from "../shared/repeats/whyNoRepeat";

import { ownSettingsOf, ownValueOf } from "./ownSettings";
import { whyLinePositionIsOff, whyLineStyleIsOff, whyNoAngle } from "./whyGreyed";

/** The starting settings for a kind: what Reset gives, which keeps the kind in hand. */
export const startingSettingsOf = (id: TPatternKind): Omit<TPattern, "box"> => ({
	...DEFAULT_PATTERN,
	kind: id,
	...ownScaleOf(id),
	colors: patternKindOf(id).colorSets?.[0].colors ?? DEFAULT_PATTERN.colors,
});

/**
 * What the Simple settings show of a kind beside its style.
 * The rest is under All.
 */
export const simpleSettingsOf = (kind: IPatternKind): TPatternSetting[] => {
	const amount = kind.simpleAmount ?? (kind.uses.includes("size") ? "size" : "count");

	return kind.uses.includes("markShape") ? [amount, "markShape"] : [amount];
};

/** What a sun or moon has until it's changed, which no throw does. */
const DEFAULT_SEPARATION = RidgelinesOrbSchema.shape.separation.parse(undefined);

/**
 * The settings the Simple settings leave out for these settings' kind.
 * A frame counts as changed whenever there is one, since it's easy to miss.
 * Only settings that change what this kind draws are listed.
 */
const underAll = (
	settings: Omit<TPattern, "box">,
	since: Omit<TPattern, "box"> = startingSettingsOf(settings.kind),
): { name: string; isChanged: boolean }[] => {
	const kind = patternKindOf(settings.kind);
	const start = since.kind === settings.kind ? since : startingSettingsOf(settings.kind);
	const simple = simpleSettingsOf(kind);
	const hidden = (setting: TPatternSetting) =>
		kind.uses.includes(setting) &&
		!simple.includes(setting) &&
		whyLeftOut(settings, setting) === null;
	const isMesh = kind.family === "mesh";
	const isDrawn = drawsOwnLines(settings);
	const lines = linesOf(settings);
	const switchName = lineSwitchNameOf(lines);
	const areOn = linesAreOn(settings);
	const isStyled = lines !== "none" && !whyLineStyleIsOff(settings);
	const same = (one: unknown, other: unknown) => JSON.stringify(one) === JSON.stringify(other);
	const all: [boolean, boolean, string][] = [
		[hidden("stray"), settings.stray !== start.stray, kind.strayName ?? "Irregular"],
		[hidden("height"), settings.height !== start.height, kind.heightName ?? "Height"],
		[hidden("twist"), settings.twist !== start.twist, "Twist"],
		[hidden("cellGap"), settings.cellGap !== start.cellGap, kind.gapName ?? "Gap"],
		[hidden("shading"), settings.shadeStrength !== start.shadeStrength, "Shading"],
		[hidden("center") || isMesh, !same(settings.center, start.center), "Center"],
		[hidden("coloring"), settings.coloring !== start.coloring, "Coloring"],
		[isMesh, settings.gradientShape !== start.gradientShape, "Gradient"],
		[
			(hidden("angle") && !(settings.kind === "oneLine" && whyNoAngle(settings))) || isMesh,
			settings.angle !== start.angle,
			"Angle",
		],
		// Shuffle steps it, so it's never marked; a right-click on Shuffle types it too.
		[true, false, "Seed"],
		[true, false, "Colors"],
		[isMesh, !same(settings.colorShares, start.colorShares), "Shares"],
		[switchName !== null, settings.hasLines !== start.hasLines, switchName ?? "Lines"],
		[
			switchName !== null && !isDrawn,
			settings.hasLines && settings.lineWidth !== start.lineWidth,
			"Line width",
		],
		[
			isStyled,
			(isDrawn || settings.hasLines) && settings.lineStyle !== start.lineStyle,
			"Line style",
		],
		[lines !== "none", areOn && settings.lineColor !== start.lineColor, "Line color"],
		[lines !== "none", areOn && settings.lineOpacity !== start.lineOpacity, "Line opacity"],
		[lines !== "none", (isDrawn || areOn) && settings.lineEnds !== start.lineEnds, "Line ends"],
		[
			isStyled,
			(isDrawn || areOn) &&
				settings.lineStyle !== "solid" &&
				settings.lineGapScale !== start.lineGapScale,
			"Gap",
		],
		[
			isStyled,
			(isDrawn || areOn) &&
				settings.lineStyle === "dashed" &&
				settings.lineDashScale !== start.lineDashScale,
			"Dash length",
		],
		[
			!whyLinePositionIsOff(settings),
			areOn && settings.linePosition !== start.linePosition,
			"Line position",
		],
		[
			hidden("heavyLines"),
			(isDrawn || areOn) && settings.heavyLineEvery !== start.heavyLineEvery,
			"Heavier every",
		],
		...ownSettingsOf(settings.kind)
			.filter(
				(one) =>
					!one.whyOff?.(settings) &&
					!one.isLeftOut?.(settings) &&
					!one.isForMotion &&
					!kind.simpleOwn?.includes(one.path) &&
					!kind.layoutOwn?.includes(one.path),
			)
			.map((one): [boolean, boolean, string] => [
				true,
				ownValueOf(settings, one.path) !== ownValueOf(start, one.path),
				one.name,
			]),
		...(["places", ...(Object.keys(CITY_LISTS) as TCityList[])] as const).map(
			(list): [boolean, boolean, string] => [
				settings.kind === "isometricCity",
				!same(settings.city[list], start.city[list]),
				list === "places" ? "Places" : CITY_LISTS[list].names,
			],
		),
		[
			settings.kind === "heatmap",
			!same(settings.heat.points, start.heat.points),
			"Placed hotspots",
		],
		[
			settings.kind === "heatmap",
			!same(settings.heat.connections, start.heat.connections),
			"Connections",
		],
		[
			settings.kind === "sashiko",
			!same(settings.sashiko.motifs, start.sashiko.motifs),
			"Chosen motifs",
		],
		[
			settings.kind === "ridgelines" && settings.ridgelines.orbs.length > 1,
			settings.ridgelines.orbs.some(({ separation }) => separation !== DEFAULT_SEPARATION),
			"Separation",
		],
		[
			settings.kind === "opArt" && settings.variant === "tunnel",
			settings.opArt.tunnels.some(({ tone }) => tone !== 1),
			"Accent color",
		],
		...(
			[
				["rim", "Edge"],
				["tone", "Accent color"],
				["waveShift", "Wave position"],
			] as const
		).map(([key, name]): [boolean, boolean, string] => [
			settings.kind === "opArt" && settings.opArt.warps.length > 0,
			settings.opArt.warps.some((warp) => {
				const { warps } = withVariant(start, settings.variant).opArt;
				const before = warps.find(({ id }) => id === warp.id);

				return before !== undefined && before[key] !== warp[key];
			}),
			name,
		]),
		...(
			[
				["warpStripes", "Warp stripes"],
				["weftStripes", "Weft stripes"],
				["areas", "Areas"],
			] as const
		).map(([list, name]): [boolean, boolean, string] => [
			settings.kind === "weave",
			!same(settings.weave[list], start.weave[list]),
			name,
		]),
		[
			settings.kind === "oneLine",
			!same(settings.oneLine.companions, start.oneLine.companions),
			"Lines beside it",
		],
		[
			settings.kind === "ridgelines" && settings.variant === "waves",
			!same(settings.ridgelines.waves, start.ridgelines.waves),
			"Waves",
		],
		[
			settings.kind === "ridgelines",
			!same(settings.ridgelines.rims, start.ridgelines.rims),
			"Rims",
		],
		[settings.kind === "pixelLand", !settings.pixelLand.dealsThings, "Things"],
		[settings.kind === "spectrogram", !settings.spectrogram.dealsVoices, "Sounds"],
		[settings.kind === "scanlines", !settings.scanlines.dealsPictures, "Pictures"],
		[settings.kind === "splitColor", !settings.split.dealsFigures, "Figures"],
		[settings.kind === "lightBars", !settings.lightBars.dealsRows, "Rows"],
		[settings.kind === "turing", settings.turing.places.length > 0, "Places"],
		[settings.kind === "circuitBoard", settings.circuitBoard.parts.length > 0, "Parts"],
		[settings.kind === "metro", !settings.metro.dealsHubs, "Hubs"],
		[settings.kind === "metro", settings.metro.rivers.length > 0, "Rivers"],
		[settings.kind === "metro", settings.metro.lines.length > 0, "Own lines"],
		[settings.kind === "flux", !settings.flux.dealsParts, "Parts"],
		[settings.kind === "carved", !settings.carved.dealsPillars, "Pillars"],
		[settings.kind === "blackHole", !settings.blackHole.dealsHoles, "Black holes"],
		[settings.kind === "folded", !settings.folded.dealsScreens, "Strips"],
		[settings.kind === "folded", !settings.folded.dealsFillings, "Fillings"],
		[settings.kind === "midCentury", !settings.midCentury.dealsPieces, "Shapes"],
		[settings.kind === "midCentury", !settings.midCentury.dealsCuts, "Cuts"],
		[settings.kind === "petals", settings.petals.blooms.length > 1, "Blooms"],
		[settings.kind === "wireframe", !settings.wireframe.dealsThings, "Shapes"],
		[settings.kind === "marbling", settings.marbling.touches.length > 0, "By hand"],
		[settings.kind === "coral", settings.coral.pieces.length > 0, "Pieces"],
		[settings.kind === "map", settings.map.pieces.length > 0, "Places"],
		[settings.kind === "figures", !settings.figures.dealsCards, "Cards"],
		[settings.kind === "readouts", !settings.readouts.dealsCards, "Cards"],
		[settings.kind === "ascii", !settings.ascii.dealsScenes, "Scenes"],
		[settings.kind === "glassLights", !settings.glassLights.dealsPieces, "Pieces"],
		[settings.kind === "scanlines", settings.scanlines.strokes.length > 0, "Strokes of a cell"],
		// A tile that repeats has no frame.
		[!isRepeating(settings), settings.margin > 0, "Margin"],
		[!isRepeating(settings), settings.borders.length > 0, "Borders"],
		[!isRepeating(settings), cropOf(settings) !== null, "Crop"],
	];

	return all.filter(([applies]) => applies).map(([, isChanged, name]) => ({ name, isChanged }));
};

/** The settings the Simple settings leave out for this kind, by the names the fields show. */
export const settingsUnderAll = (settings: Omit<TPattern, "box">): string[] =>
	underAll(settings).map(({ name }) => name);

/** What All's half of the settings switch is marked for, by the names the fields show. */
export const changedUnderAll = (
	settings: Omit<TPattern, "box">,
	since?: Omit<TPattern, "box">,
): string[] =>
	underAll(settings, since)
		.filter(({ isChanged }) => isChanged)
		.map(({ name }) => name);
