import type { TCircuitPart } from "#/doc/patterns/circuitBoard/circuitSchema";
import type { TCoralPiece } from "#/doc/patterns/coral/coralSchema";
import type { TMapPiece } from "#/doc/patterns/map/mapSchema";
import { MOST_TUNNELS } from "#/doc/patterns/opArt/opArtSchema";
import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import { ScanlinesBandSchema, ScanlinesFaultSchema } from "#/doc/patterns/scanlines/scanlineSchema";
import type { TTuringPlace } from "#/doc/patterns/turing/turingSchema";
import { thousandths } from "#/lib/math";
import { FULL_HD } from "#/lib/size";

import { ASCII_SCENE_SETTINGS, placedAsciiScenesOf } from "../ascii/asciiSettings";
import { HOLE_SETTINGS, placedHolesOf } from "../blackHole/blackHoleSettings";
import type { TSpecies } from "../botanical/botanicalLooks";
import {
	PLANT_SETTINGS,
	placedPlantsOf,
	SPECIES_SETTINGS,
	speciesNameOf,
} from "../botanical/botanicalSettings";
import { PILLAR_NAMES } from "../carved/carvedPillars";
import type { TCarvedPillar } from "../carved/carvedSchema";
import { CARVED_PILLAR_SETTINGS, placedPillarsOf } from "../carved/carvedSettings";
import { CIRCUIT_PART_SETTINGS, placedCircuitOf } from "../circuitBoard/circuitSettings";
import { CIRCUIT_PART_NAMES } from "../circuitBoard/circuitStyles";
import { CITY_PLACE_NAMES } from "../city/cityPlaces";
import type { TCityPlace } from "../city/cityPlan";
import { CITY_PLACE_SETTINGS, CITY_THING_SETTINGS, placedCityOf } from "../city/citySettings";
import { CITY_LISTS, cityThingNameOf, type TCityList } from "../city/cityThings";
import { CORAL_PIECE_SETTINGS, placedCoralOf } from "../coral/coralSettings";
import { CORAL_PIECE_NAMES } from "../coral/coralStyles";
import { formNameOf, type TEngravingForm } from "../engraving/engravingLook";
import {
	ENGRAVING_LIGHT_SETTINGS,
	FOLD_SETTINGS,
	FORM_SETTINGS,
	HATCH_SETTINGS,
	placedEngravingLightsOf,
	placedFormsOf,
} from "../engraving/engravingSettings";
import { FIGURE_CARD_SETTINGS, placedFigureCardsOf } from "../figures/figureSettings";
import { partNameOf } from "../flux/fluxDeals";
import type { TFluxPart } from "../flux/fluxSchema";
import { FLUX_PART_SETTINGS, placedFluxPartsOf } from "../flux/fluxSettings";
import type { TFilling, TScreen } from "../folded/foldedSchema";
import {
	FILLING_NAMES,
	FILLING_SETTINGS,
	FOLD_NAMES,
	placedScreensOf,
	SCREEN_SETTINGS,
} from "../folded/foldedSettings";
import { GLASS_LIGHT_SETTINGS, placedGlassLightsOf } from "../glassLights/glassLightSettings";
import {
	BORDER_SETTINGS,
	FIELD_SETTINGS,
	placedRibbonsOf,
	placedRosettesOf,
	RIBBON_SETTINGS,
	ROSETTE_SETTINGS,
} from "../guilloche/guillocheSettings";
import {
	CONNECTION_SETTINGS,
	HOTSPOT_SETTINGS,
	MOST_HOTSPOTS,
	newHotspot,
	withHotspotAt,
	withoutHotspot,
} from "../heatMap/heatSettings";
import { LIGHT_ROW_SETTINGS, placedLightRowsOf } from "../lightBars/lightBarSettings";
import { LIGHT_SHAPE_NAMES, type TLightRow } from "../lightBars/lightLook";
import { MAP_PIECE_NAMES } from "../map/map";
import { MAP_PIECE_SETTINGS, placedMapOf } from "../map/mapSettings";
import type { TInkTouch } from "../marbling/marblingSchema";
import { INK_TOUCH_NAMES, INK_TOUCH_SETTINGS, placedTouchesOf } from "../marbling/marblingSettings";
import {
	METRO_HUB_SETTINGS,
	METRO_LINE_SETTINGS,
	METRO_RIVER_SETTINGS,
	placedHubsOf,
	placedRiversOf,
} from "../metro/metroPlaced";
import type { TMidCenturyPiece } from "../midCentury/midCenturySchema";
import {
	MID_CENTURY_CUT_SETTINGS,
	MID_CENTURY_PIECE_SETTINGS,
	PIECE_SHAPE_NAMES,
	placedMidCenturyCutsOf,
	placedMidCenturyPiecesOf,
} from "../midCentury/midCenturySettings";
import {
	COMPANION_SETTINGS,
	companionNameOf,
	lineShapeNameOf,
	lineShapeSettings,
	placedShapesOf,
	type TLineCompanion,
	type TLineShape,
} from "../oneLine/oneLineSettings";
import type { TWarp } from "../opArt/opArt";
import { newTunnel, type TTunnel, warpNameOf } from "../opArt/opArtLook";
import { placedWarpsOf, TUNNEL_SETTINGS, WARP_SETTINGS } from "../opArt/opArtSettings";
import { BLOOM_SETTINGS, placedBloomsOf } from "../petals/petalsSettings";
import { PIXEL_THING_SETTINGS, placedPixelThingsOf } from "../pixelLand/pixelLandSettings";
import { pixelThingNameOf, type TPixelThing } from "../pixelLand/pixelThings";
import { placedReadoutCardsOf, READOUT_CARD_SETTINGS } from "../readouts/readoutSettings";
import { landformNameOf, type TLandform } from "../ridgelines/landforms";
import {
	hasNoWaves,
	LINE_WAVE_SETTINGS,
	ORB_SETTINGS,
	placedLandformsOf,
	placedOrbsOf,
	placedWavesOf,
	RIM_SETTINGS,
	WAVED_LANDFORM_SETTINGS,
} from "../ridgelines/ridgelineSettings";
import { MOTIF_SETTINGS } from "../sashiko/sashikoSettings";
import type { TScanlinesPicture } from "../scanlines/scanlinePictures";
import {
	placedPicturesOf,
	placedRowsOf,
	SCREEN_BAND_SETTINGS,
	SCREEN_FAULT_SETTINGS,
	SCREEN_GHOST_SETTINGS,
	SCREEN_PICTURE_SETTINGS,
	SCREEN_STROKE_SETTINGS,
} from "../scanlines/scanlineSettings";
import { pictureNameOf } from "../scanlines/scanlinesAdded";
import { soundNameOf } from "../spectrogram/spectrogramLook";
import { placedVoicesOf, VOICE_SETTINGS } from "../spectrogram/spectrogramSettings";
import type { TSpectrogramVoice } from "../spectrogram/spectrogramSound";
import { placedFiguresOf, SPLIT_FIGURE_SETTINGS } from "../splitColor/splitColorSettings";
import type { TSplitFigure } from "../splitColor/splitFigures";
import { SPLIT_FIGURE_NAMES } from "../splitColor/splitLook";
import { TURING_PLACE_NAMES } from "../turing/turing";
import { placedTuringOf, TURING_PLACE_SETTINGS } from "../turing/turingSettings";
import { AREA_SETTINGS, STRIPE_SETTINGS } from "../weave/weaveSettings";
import type { TWireThing } from "../wireframe/wireframeSchema";
import { placedThingsOf, THING_SETTINGS, WIRE_SHAPE_NAMES } from "../wireframe/wireframeSettings";

import { freeIdIn, type IPlacedList, insideMargin, withOneMoreBend } from "./items";

const LINE_SHAPE_SETTINGS = lineShapeSettings(false);

const placedHotspotsOf = (heat: TPatternSettings["heat"]): IPlacedList => ({
	id: "hotspots",
	name: "Hotspot",
	names: "Hotspots",
	items: heat.points,
	most: MOST_HOTSPOTS,
	withAdded: (at) => {
		const added = newHotspot(heat.points, at);

		return { patch: { heat: { ...heat, points: [...heat.points, added] } }, id: added.id };
	},
	withMoved: (id, x, y) => ({ heat: withHotspotAt(heat, id, x, y) }),
	without: (id) => ({ heat: withoutHotspot(heat, id) }),
});

const placedTunnelsOf = ({ opArt }: TPatternSettings): IPlacedList => {
	const { tunnels } = opArt;
	const withThem = (next: TTunnel[]) => ({ opArt: { ...opArt, tunnels: next } });

	return {
		id: "tunnels",
		name: "Tunnel",
		names: "Tunnels",
		items: tunnels,
		most: MOST_TUNNELS,
		withAdded: (at) => {
			const added = newTunnel(tunnels, freeIdIn(tunnels, "t"), at && [at.x, at.y]);

			return { patch: withOneMoreBend(opArt, { tunnels: [...tunnels, added] }), id: added.id };
		},
		withMoved: (id, x, y) =>
			withThem(
				tunnels.map((one) =>
					one.id === id ? { ...one, x: thousandths(x), y: thousandths(y), isPlaced: true } : one,
				),
			),
		without: (id) => withThem(tunnels.filter((one) => one.id !== id)),
	};
};

const placedBandsOf = (settings: TPatternSettings) =>
	placedRowsOf(
		settings,
		"bands",
		{ id: "bands", name: "Band", names: "Bands of light", x: 0.06 },
		(id) => ScanlinesBandSchema.parse({ id }),
	);

const placedFaultsOf = (settings: TPatternSettings) =>
	placedRowsOf(
		settings,
		"faults",
		{ id: "faults", name: "Fault", names: "Faults", x: 0.94 },
		(id) => ScanlinesFaultSchema.parse({ id }),
	);

/** What of a pattern can be placed on a picture of a size. */
export const placedListsOf = (settings: TPatternSettings, picture = FULL_HD): IPlacedList[] => {
	switch (settings.kind) {
		case "heatmap":
			return [placedHotspotsOf(settings.heat)];
		case "ridgelines":
			return hasNoWaves(settings)
				? [placedLandformsOf(settings), placedOrbsOf(settings)]
				: [placedLandformsOf(settings), placedWavesOf(settings), placedOrbsOf(settings)];
		case "isometricCity":
			return [placedCityOf(settings)];
		case "oneLine":
			return [placedShapesOf(settings)];
		case "opArt":
			return settings.variant === "tunnel"
				? [placedTunnelsOf(settings), placedWarpsOf(settings)]
				: [placedWarpsOf(settings)];
		case "pixelLand":
			return [placedPixelThingsOf(settings)];
		case "guilloche": {
			const size = insideMargin(settings, picture);

			return [placedRosettesOf(settings, size), placedRibbonsOf(settings, size)];
		}
		case "botanical":
			return [placedPlantsOf(settings)];
		case "engraving":
			return [placedFormsOf(settings), placedEngravingLightsOf(settings)];
		case "spectrogram":
			return [placedVoicesOf(settings, insideMargin(settings, picture))];
		case "scanlines":
			return [placedPicturesOf(settings), placedBandsOf(settings), placedFaultsOf(settings)];
		case "petals":
			return [placedBloomsOf(settings)];
		case "turing":
			return [placedTuringOf(settings)];
		case "circuitBoard":
			return [placedCircuitOf(settings)];
		case "flux":
			return [placedFluxPartsOf(settings)];
		case "carved":
			return [placedPillarsOf(settings)];
		case "blackHole":
			return [placedHolesOf(settings)];

		case "folded":
			return [placedScreensOf(settings)];
		case "midCentury":
			return [
				placedMidCenturyPiecesOf(settings, picture),
				placedMidCenturyCutsOf(settings, picture),
			];
		case "wireframe":
			return [placedThingsOf(settings)];
		case "coral":
			return [placedCoralOf(settings)];
		case "marbling":
			return [placedTouchesOf(settings)];
		case "map":
			return [placedMapOf(settings)];
		case "metro":
			return [placedHubsOf(settings, picture), placedRiversOf(settings)];
		case "figures":
			return [placedFigureCardsOf(settings, picture)];
		case "readouts":
			return [placedReadoutCardsOf(settings, picture)];
		case "ascii":
			return [placedAsciiScenesOf(settings)];
		case "glassLights":
			return [placedGlassLightsOf(settings, picture)];
		case "lightBars":
			return [placedLightRowsOf(settings, picture)];
		case "splitColor":
			return [placedFiguresOf(settings, picture)];
		default:
			return [];
	}
};

/** The one picked in such a list, or the one added last while none is. */
export const pickedIn = <T extends { id: string }>(items: T[], id: string | null) =>
	items.find((one) => one.id === id) ?? items.at(-1);

const ITEM_LISTS: Record<
	string,
	{
		item: string;
		/** What this one is called, where they aren't all called the same. */
		itemOf?: (item: object) => string;
		settings: { path: string; name: string; isLeftOut?: (item: never) => boolean }[];
	}
> = {
	"heat.points": { item: "Hotspot", settings: HOTSPOT_SETTINGS },
	"heat.connections": { item: "Connection", settings: CONNECTION_SETTINGS },
	"sashiko.motifs": { item: "Motif", settings: MOTIF_SETTINGS },
	"ridgelines.landforms": {
		item: "Peak",
		itemOf: (item) => landformNameOf(item as TLandform),
		settings: WAVED_LANDFORM_SETTINGS,
	},
	"ridgelines.orbs": { item: "Sun or moon", settings: ORB_SETTINGS },
	"ridgelines.waves": { item: "Wave", settings: LINE_WAVE_SETTINGS },
	"ridgelines.rims": { item: "Rim", settings: RIM_SETTINGS },
	"city.places": {
		item: "Place",
		itemOf: (item) => CITY_PLACE_NAMES[(item as TCityPlace).kind],
		settings: CITY_PLACE_SETTINGS,
	},
	...Object.fromEntries(
		(Object.keys(CITY_LISTS) as TCityList[]).map((list) => [
			`city.${list}`,
			{
				item: CITY_LISTS[list].name,
				itemOf: (item: object) => cityThingNameOf(list, item),
				settings: CITY_THING_SETTINGS[list],
			},
		]),
	),
	"weave.warpStripes": { item: "Warp stripe", settings: STRIPE_SETTINGS },
	"weave.weftStripes": { item: "Weft stripe", settings: STRIPE_SETTINGS },
	"weave.areas": { item: "Area", settings: AREA_SETTINGS },
	"oneLine.focuses": {
		item: "Shape",
		itemOf: (item) => lineShapeNameOf(item as TLineShape),
		settings: LINE_SHAPE_SETTINGS,
	},
	"oneLine.companions": {
		item: "Line",
		itemOf: (item) => companionNameOf(item as TLineCompanion),
		settings: COMPANION_SETTINGS,
	},
	"opArt.warps": {
		item: "Warp",
		itemOf: (item) => warpNameOf(item as TWarp),
		settings: WARP_SETTINGS,
	},
	"opArt.tunnels": { item: "Tunnel", settings: TUNNEL_SETTINGS },
	"pixelLand.things": {
		item: "Thing",
		itemOf: (item) => pixelThingNameOf(item as TPixelThing),
		settings: PIXEL_THING_SETTINGS,
	},
	"guilloche.rosettes": { item: "Rosette", settings: ROSETTE_SETTINGS },
	"guilloche.ribbons": { item: "Ribbon", settings: RIBBON_SETTINGS },
	"guilloche.borders": { item: "Border", settings: BORDER_SETTINGS },
	"guilloche.fields": { item: "Field", settings: FIELD_SETTINGS },
	"botanical.species": {
		item: "Species",
		itemOf: (item) => speciesNameOf(item as TSpecies),
		settings: SPECIES_SETTINGS,
	},
	"botanical.plants": { item: "Plant", settings: PLANT_SETTINGS },
	"engraving.forms": {
		item: "Object",
		itemOf: (item) => formNameOf(item as TEngravingForm),
		settings: FORM_SETTINGS,
	},
	"engraving.lights": { item: "Light", settings: ENGRAVING_LIGHT_SETTINGS },
	"engraving.hatches": { item: "Hatching", settings: HATCH_SETTINGS },
	"engraving.folds": { item: "Folds", settings: FOLD_SETTINGS },
	"spectrogram.voices": {
		item: "Sound",
		itemOf: (item) => soundNameOf(item as TSpectrogramVoice),
		settings: VOICE_SETTINGS,
	},
	"scanlines.pictures": {
		item: "Picture",
		itemOf: (item) => pictureNameOf(item as TScanlinesPicture),
		settings: SCREEN_PICTURE_SETTINGS,
	},
	"turing.places": {
		item: "Place",
		itemOf: (item) => TURING_PLACE_NAMES[(item as TTuringPlace).kind],
		settings: TURING_PLACE_SETTINGS,
	},
	"circuitBoard.parts": {
		item: "Part",
		itemOf: (item) => CIRCUIT_PART_NAMES[(item as TCircuitPart).kind],
		settings: CIRCUIT_PART_SETTINGS,
	},
	"metro.hubs": { item: "Hub", settings: METRO_HUB_SETTINGS },
	"metro.rivers": { item: "River", settings: METRO_RIVER_SETTINGS },
	"metro.lines": { item: "Line", settings: METRO_LINE_SETTINGS },
	"map.pieces": {
		item: "Place",
		itemOf: (item) => MAP_PIECE_NAMES[(item as TMapPiece).kind],
		settings: MAP_PIECE_SETTINGS,
	},
	"flux.parts": {
		item: "Part",
		itemOf: (item) => partNameOf(item as TFluxPart),
		settings: FLUX_PART_SETTINGS,
	},
	"carved.pillars": {
		item: "Pillar",
		itemOf: (item) => PILLAR_NAMES[(item as TCarvedPillar).kind],
		settings: CARVED_PILLAR_SETTINGS,
	},
	"blackHole.holes": {
		item: "Black hole",
		itemOf: () => "Black hole",
		settings: HOLE_SETTINGS,
	},
	"folded.screens": {
		item: "Strip",
		itemOf: (item) => FOLD_NAMES[(item as TScreen).fold],
		settings: SCREEN_SETTINGS,
	},
	"folded.fillings": {
		item: "Filling",
		itemOf: (item) => FILLING_NAMES[(item as TFilling).kind],
		settings: FILLING_SETTINGS,
	},
	"midCentury.pieces": {
		item: "Shape",
		itemOf: (item) => PIECE_SHAPE_NAMES[(item as TMidCenturyPiece).shape],
		settings: MID_CENTURY_PIECE_SETTINGS,
	},
	"petals.blooms": { item: "Bloom", settings: BLOOM_SETTINGS },
	"midCentury.cuts": { item: "Cut", settings: MID_CENTURY_CUT_SETTINGS },
	"wireframe.things": {
		item: "Shape",
		itemOf: (item) => WIRE_SHAPE_NAMES[(item as TWireThing).shape],
		settings: THING_SETTINGS,
	},
	"marbling.touches": {
		item: "Touch",
		itemOf: (item) => INK_TOUCH_NAMES[(item as TInkTouch).kind],
		settings: INK_TOUCH_SETTINGS,
	},
	"coral.pieces": {
		item: "Piece",
		itemOf: (item) => CORAL_PIECE_NAMES[(item as TCoralPiece).kind],
		settings: CORAL_PIECE_SETTINGS,
	},
	"figures.cards": {
		item: "Card",
		itemOf: () => "Card",
		settings: FIGURE_CARD_SETTINGS,
	},
	"readouts.cards": {
		item: "Card",
		itemOf: () => "Card",
		settings: READOUT_CARD_SETTINGS,
	},
	"ascii.scenes": {
		item: "Scene",
		itemOf: () => "Scene",
		settings: ASCII_SCENE_SETTINGS,
	},
	"glassLights.pieces": {
		item: "Piece",
		itemOf: () => "Piece",
		settings: GLASS_LIGHT_SETTINGS,
	},
	"lightBars.rows": {
		item: "Row",
		itemOf: (item) => LIGHT_SHAPE_NAMES[(item as TLightRow).shape],
		settings: LIGHT_ROW_SETTINGS,
	},
	"split.figures": {
		item: "Figure",
		itemOf: (item) => SPLIT_FIGURE_NAMES[(item as TSplitFigure).figure],
		settings: SPLIT_FIGURE_SETTINGS,
	},
	"scanlines.strokes": { item: "Stroke", settings: SCREEN_STROKE_SETTINGS },
	"scanlines.bands": { item: "Band", settings: SCREEN_BAND_SETTINGS },
	"scanlines.faults": { item: "Fault", settings: SCREEN_FAULT_SETTINGS },
	"scanlines.ghosts": { item: "Ghost", settings: SCREEN_GHOST_SETTINGS },
};

/** What a setting of one in such a list is called: `heat.points.p2.x` is Hotspot 2 across. */
export const ownItemName = (settings: Partial<TPatternSettings>, path: string): string | null => {
	const [group, list, id, ...rest] = path.split(".");
	const listed = ITEM_LISTS[`${group}.${list}`];
	const held = settings[group as "heat"] as Record<string, unknown> | undefined;
	const items = held?.[list];

	if (!listed || !Array.isArray(items)) {
		return null;
	}

	// One in a list of the item's own goes by its setting: `flowers.f1.amount` by `flowers.*.amount`.
	const key = rest.length === 3 ? `${rest[0]}.*.${rest[2]}` : rest.join(".");
	const place = (items as { id: string }[]).findIndex((one) => one.id === id) + 1;
	const one = items[place - 1];
	const named = listed.settings.filter((own) => own.path === key);
	const name = (named.find((own) => !own.isLeftOut?.(one as never)) ?? named[0])?.name ?? key;
	const item = one ? listed.itemOf?.(one) : undefined;

	return `${item ?? listed.item} ${place} ${name.toLowerCase()}`;
};
