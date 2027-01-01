import type { ComponentType } from "react";

import { allPlacedOf } from "#/doc/finishes/finishLamps";
import { CITY_LISTS, cityThingNameOf } from "#/doc/patterns/city/cityThings";
import { foldListOf, hatchListOf } from "#/doc/patterns/engraving/engravingSettings";
import { linesOf } from "#/doc/patterns/lines";
import { companionNameOf } from "#/doc/patterns/oneLine/oneLineSettings";
import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import { ghostListOf, strokeListOf } from "#/doc/patterns/scanlines/scanlineSettings";
import type { IPlacedList } from "#/doc/patterns/settings/items";

import { SpeciesRows } from "../lists/BotanicalLists";
import { CITY_THINGS, CityThings } from "../lists/CityLists";
import { Folds, Hatches } from "../lists/EngravingLists";
import { FoldedFillings } from "../lists/FoldedLists";
import { GuillocheBorders, GuillocheFields } from "../lists/GuillocheLists";
import { Connections } from "../lists/HeatLists";
import { MetroLines } from "../lists/MetroLists";
import { LinesBeside } from "../lists/OneLineLists";
import { PLACED_LISTS } from "../lists/placedLists";
import type { IOrbsProps } from "../lists/RidgelineLists";
import { Rims } from "../lists/RidgelineLists";
import { CellStrokes, ScreenGhosts } from "../lists/ScreenLists";
import { placesOfList } from "../Placing";
import { Chapter, Group } from "../SettingsGroup";
import { useSettingsPanel } from "../settingsPanel";
import { countInWords } from "../sharedWords";

import { OwnSections, useOwnGroups } from "./OwnSections";

interface ISection {
	foldId: string;
	keywords: string;
	/** Its name, where that isn't its list's. */
	title?: (settings: TPatternSettings) => string;
	summary?: (settings: TPatternSettings, count: number) => string;
	isOpenAtFirst?: (settings: TPatternSettings) => boolean;
	isShown?: (settings: TPatternSettings) => boolean;
	inSimple?: "rows" | "section";
	/** Comes after the kind's own settings instead of before them. */
	isAfterOwn?: boolean;
}

interface IPlacedSection extends ISection {
	list: keyof typeof PLACED_LISTS;
}

/** A list with no places on the picture, which one kind has. */
interface IListSection extends ISection {
	kind: TPatternSettings["kind"];
	List: ComponentType<Pick<IOrbsProps, "settings" | "keyOf" | "onChange" | "isFolded">>;
}

const inPicture = (_: TPatternSettings, count: number) => countInWords(count);

const SECTIONS: (IPlacedSection | IListSection)[] = [
	{
		list: "hotspots",
		foldId: "heat-hotspots",
		keywords: "center points coordinates attractors weight focus place",
		title: () => "Hotspots",
		summary: inPicture,
	},
	{
		kind: "heatmap",
		List: Connections,
		foldId: "heat-connections",
		keywords: "lines between points join link straight curved routes",
		title: () => "Connections",
	},
	{
		list: "landforms",
		foldId: "ridgelines-landforms",
		keywords: "mountain summit hill crater hollow center height place",
		summary: inPicture,
		inSimple: "rows",
	},
	{
		list: "waves",
		foldId: "ridgelines-waves",
		keywords:
			"wave water sea swell pulse sine swing crest trough length height speed step pendulum direction angle place",
		title: () => "Waves",
		summary: ({ ridgelines }) => `${ridgelines.waves.length || "None"}`,
		isShown: ({ variant }) => variant === "waves",
		inSimple: "rows",
		isAfterOwn: true,
	},
	{
		kind: "ridgelines",
		List: Rims,
		foldId: "ridgelines-rims",
		keywords: "rim edge outline border slab table block plinth front sides",
		title: () => "Rims",
		summary: ({ ridgelines }) => `${ridgelines.rims.length || "None"}`,
		isAfterOwn: true,
	},
	{
		list: "orbs",
		foldId: "ridgelines-orbs",
		keywords: "sun moon planet orb disk disc circle sky eclipse reflection water place",
		summary: inPicture,
		inSimple: "rows",
		isAfterOwn: true,
	},
	{
		list: "cityPlaces",
		foldId: "city-places",
		keywords: "center downtown skyline tower landmark park lake water place height reach",
		summary: inPicture,
		inSimple: "rows",
	},
	{
		list: "shapes",
		foldId: "one-line-shapes",
		keywords:
			"heart star ball disc ring moon band hills focus density finer picture pull lens place",
		title: () => "Shapes in the line",
		summary: inPicture,
		inSimple: "rows",
	},
	{
		kind: "oneLine",
		List: LinesBeside,
		foldId: "one-line-beside",
		keywords: "second line inline casing shadow track road tube outline",
		title: () => "Lines beside it",
		summary: ({ oneLine }) => oneLine.companions.map(companionNameOf).join(", ") || "None",
		isAfterOwn: true,
	},
	{
		list: "tunnels",
		foldId: "op-art-tunnels",
		keywords: "end hole vortex vanishing point center place",
		summary: inPicture,
		inSimple: "rows",
	},
	{
		list: "warps",
		foldId: "op-art-warps",
		keywords: "bulge pinch twirl roll fold wave bend distort swell place",
		inSimple: "rows",
	},
	{
		list: "things",
		foldId: "pixelLand-things",
		keywords: "sun moon cloud birds mountain island tree house boat place",
		summary: inPicture,
		inSimple: "section",
	},
	{
		list: "voices",
		foldId: "spectrogram-sounds",
		keywords: "call voice glide string beat hiss signal data bird whale drum note place",
		summary: inPicture,
		inSimple: "section",
	},
	{
		list: "pictures",
		foldId: "scanlines-pictures",
		keywords:
			"screen sun moon ball globe cross star heart letter boxes wireframe floor grid hills trace bars place",
		summary: (_, count) => `${count} on the screen`,
		inSimple: "section",
	},
	{
		kind: "scanlines",
		List: CellStrokes,
		foldId: "scanlines-cell",
		keywords: "cell triad phosphor red green blue subpixel mask color drop",
		title: (settings) => strokeListOf(settings).names,
	},
	{
		list: "bands",
		foldId: "scanlines-bands",
		keywords: "roll rolling bar hum light dark place",
		isOpenAtFirst: ({ scanlines }) => scanlines.bands.length > 0,
	},
	{
		list: "faults",
		foldId: "scanlines-faults",
		keywords: "glitch tear slide shift lost color broken signal tracking place",
		isOpenAtFirst: ({ scanlines }) => scanlines.faults.length > 0,
	},
	{
		kind: "scanlines",
		List: ScreenGhosts,
		foldId: "scanlines-ghosts",
		keywords: "afterglow trail burn-in echo double image",
		title: (settings) => ghostListOf(settings).names,
		isOpenAtFirst: ({ scanlines }) => scanlines.ghosts.length > 0,
	},
	{
		list: "asciiScenes",
		foldId: "ascii-scenes-list",
		keywords: "planet fire rain moon combine add place move second",
		summary: inPicture,
		inSimple: "section",
	},
	{
		list: "readoutCards",
		foldId: "readout-cards-list",
		keywords: "card panel instrument chart add place move ground",
		summary: inPicture,
		inSimple: "section",
	},
	{
		list: "figureCards",
		foldId: "figure-cards-list",
		keywords: "card panel figure chart add place move ground",
		summary: inPicture,
		inSimple: "section",
	},
	{
		list: "fluxParts",
		foldId: "flux-parts",
		keywords:
			"sweep rings beam torn block slab curtain strings knot signal magnet orbit loops flare sun globe planet streaks stars place add move cut",
		summary: inPicture,
		inSimple: "section",
	},
	{
		list: "midCenturyPieces",
		foldId: "mid-century-pieces",
		keywords: "arch circle half quarter leaf pebble boomerang star hill ribbon place add move",
		summary: inPicture,
		inSimple: "section",
	},
	{
		list: "midCenturyCuts",
		foldId: "mid-century-cuts",
		keywords: "cut line straight split slide ground background side place add move",
		summary: inPicture,
		inSimple: "section",
	},
	{
		list: "foldedScreens",
		foldId: "folded-screens",
		keywords: "strip screen panel accordion ring spiral fan wave place add move turn width height",
		summary: inPicture,
		inSimple: "section",
	},
	{
		kind: "folded",
		List: FoldedFillings,
		foldId: "folded-fillings",
		keywords: "lines dots grid rays arches slanted upright level hatch pattern panel color empty",
		title: () => "Fillings",
	},
	{
		list: "carvedPillars",
		foldId: "carved-pillars",
		keywords: "pillar column cylinder tower round square star heart ring stand place add move",
		summary: inPicture,
		inSimple: "section",
	},
	{
		list: "blackHoles",
		foldId: "black-holes",
		keywords: "black hole star planet disk gravity jet place add move tilt size",
		summary: inPicture,
		inSimple: "section",
	},
	{
		list: "wireThings",
		foldId: "wireframe-shapes",
		keywords:
			"solid cube pyramid globe planet ring knot vase shell land tunnel city sun add move turn size",
		summary: inPicture,
		inSimple: "section",
	},
	{
		list: "inkTouches",
		foldId: "marbling-touches",
		keywords: "swirl stroke comb drop flower ripple stylus hand place add move",
		summary: inPicture,
		inSimple: "section",
	},
	{
		list: "coralPieces",
		foldId: "coral-pieces-list",
		keywords: "coral stone circle ring heart star place add move",
		summary: inPicture,
		inSimple: "section",
	},
	{
		list: "mapPieces",
		foldId: "map-pieces-list",
		keywords: "hill volcano crater town airfield flag cross x target zone compass place add move",
		summary: inPicture,
		inSimple: "section",
	},
	{
		list: "metroHubs",
		foldId: "metro-hubs-list",
		keywords: "interchange station middle center place add move",
		summary: inPicture,
		inSimple: "section",
	},
	{
		kind: "metro",
		List: MetroLines,
		foldId: "metro-lines-list",
		keywords: "own line through hubs route color add",
		title: () => "Own lines",
	},
	{
		list: "metroRivers",
		foldId: "metro-rivers-list",
		keywords: "water bend width place add move",
		summary: inPicture,
		inSimple: "section",
	},
	{
		list: "circuitParts",
		foldId: "circuit-parts-list",
		keywords: "chip round connector hole place add move",
		summary: inPicture,
		inSimple: "section",
	},
	{
		list: "blooms",
		foldId: "petals-blooms-list",
		keywords: "flower head middle place add move",
		summary: inPicture,
		inSimple: "section",
	},
	{
		list: "turingPlaces",
		foldId: "turing-places-list",
		keywords: "more less ink coarse fine whorl place add move",
		summary: inPicture,
		inSimple: "section",
	},
	{
		list: "glassLights",
		foldId: "glass-lights-list",
		keywords: "bubble ring orb size place add move",
		summary: inPicture,
		inSimple: "section",
	},
	{
		list: "lightRows",
		foldId: "light-rows-list",
		keywords: "light bars row fan bloom nested wave spiral place",
		summary: inPicture,
		inSimple: "section",
	},
	{
		list: "figures",
		foldId: "split-figures",
		keywords: "split color figure object solid ring cube heart letter place",
		summary: inPicture,
		inSimple: "section",
	},
	{
		list: "rosettes",
		foldId: "guilloche-rosettes",
		keywords: "flower petals star wheel medallion center place",
		title: () => "Rosettes",
		inSimple: "rows",
	},
	{
		list: "ribbons",
		foldId: "guilloche-ribbons",
		keywords: "band path wave place",
		title: () => "Ribbons",
	},
	{
		kind: "guilloche",
		List: GuillocheBorders,
		foldId: "guilloche-borders",
		keywords: "edge frame braid scallops corner",
		title: () => "Engraved borders",
	},
	{
		kind: "guilloche",
		List: GuillocheFields,
		foldId: "guilloche-fields",
		keywords: "background waves moire net silk basket",
		title: () => "Fields",
	},
	{
		kind: "botanical",
		List: SpeciesRows,
		foldId: "botanical-species",
		keywords: "plant leaf leaves flower blossom berries fern ivy rose peony",
		title: () => "Species",
		inSimple: "rows",
	},
	{
		list: "plants",
		foldId: "botanical-plants",
		keywords: "root tip stem arch place plant by hand",
		inSimple: "rows",
	},
	{
		list: "forms",
		foldId: "engraving-forms",
		keywords: "things ball sphere ring torus shell snail knot cloud solid still life place",
		summary: inPicture,
		inSimple: "rows",
	},
	{
		list: "engravingLights",
		foldId: "engraving-lights",
		keywords: "sun moon lamp rays shine direction place",
		summary: inPicture,
		inSimple: "rows",
	},
	{
		kind: "engraving",
		List: Hatches,
		foldId: "engraving-hatches",
		keywords: "cross-hatching lines layers angle second ink plate misprint",
		title: (settings) => hatchListOf(settings).names,
	},
	{
		kind: "engraving",
		List: Folds,
		foldId: "engraving-folds",
		keywords: "cloth drapery folds pleats waves sea water swell depth wander",
		title: (settings) => foldListOf(settings).names,
		isShown: ({ variant }) => variant !== "clouds",
	},
];

interface IRowsProps {
	section: IPlacedSection | IListSection;
	list?: IPlacedList;
	isFolded?: boolean;
}

const Rows = ({ section, list, isFolded = false }: IRowsProps) => {
	const { settings, pictureSize, places, keyOf, change } = useSettingsPanel();
	const common = { settings, keyOf, onChange: change, isFolded };

	if ("List" in section) {
		return <section.List {...common} />;
	}

	const List = PLACED_LISTS[section.list];

	return (
		list && (
			<List
				{...common}
				picture={pictureSize}
				list={list}
				places={placesOfList(places, section.list)}
			/>
		)
	);
};

const useSections = () => {
	const { settings, pictureSize } = useSettingsPanel();
	const placed = allPlacedOf(settings, pictureSize);

	return SECTIONS.map((section) => ({
		section,
		list: "list" in section ? placed.find(({ id }) => id === section.list) : undefined,
	})).filter(({ section, list }) => ("kind" in section ? section.kind === settings.kind : list));
};

const ListSection = ({ section, list }: Omit<IRowsProps, "isFolded">) => {
	const { settings, isAll } = useSettingsPanel();

	return (
		<Group
			title={section.title?.(settings) ?? list?.names ?? ""}
			foldId={isAll ? section.foldId : `${section.foldId}-simple`}
			isFolding
			isOpenAtFirst={section.isOpenAtFirst?.(settings)}
			summary={section.summary?.(settings, list?.items.length ?? 0)}
			keywords={section.keywords}
		>
			<Rows section={section} list={list} isFolded={!isAll} />
		</Group>
	);
};

/** The lists Simple shows too, folded, so the column stays short. */
export const SimpleKindSections = () =>
	useSections().map(({ section, list }) =>
		section.inSimple === "section" ? (
			<ListSection key={section.foldId} section={section} list={list} />
		) : (
			section.inSimple === "rows" && (
				<Rows key={section.foldId} section={section} list={list} isFolded />
			)
		),
	);

const CitySections = () => {
	const { settings, keyOf, change } = useSettingsPanel();

	return CITY_THINGS.map(({ list, keywords, hint, textOf }) => {
		const names = (settings.city[list] as object[]).map((one) => cityThingNameOf(list, one));

		return (
			<Group
				key={list}
				title={CITY_LISTS[list].names}
				foldId={`city-${list}`}
				isFolding
				summary={[...new Set(names)].join(", ") || "None"}
				keywords={keywords}
			>
				<CityThings
					list={list}
					hint={hint}
					textOf={textOf}
					settings={settings}
					keyOf={keyOf}
					onChange={change}
				/>
			</Group>
		);
	});
};

/** Everything only the kind in hand has, under its name. */
export const KindSections = () => {
	const { settings, kind, isSearched } = useSettingsPanel();
	const ownGroups = useOwnGroups();
	const shown = useSections().filter(({ section }) => section.isShown?.(settings) ?? true);
	const sectionsWhere = (isAfterOwn: boolean) =>
		shown
			.filter(({ section }) => !!section.isAfterOwn === isAfterOwn)
			.map(({ section, list }) => (
				<ListSection key={section.foldId} section={section} list={list} />
			));
	const hasAny = linesOf(settings) !== "none" || shown.length > 0 || ownGroups.length > 0;

	return (
		<>
			{hasAny && !isSearched && <Chapter>{kind.name}</Chapter>}

			{sectionsWhere(false)}

			<OwnSections />

			{kind.id === "isometricCity" && <CitySections />}

			{sectionsWhere(true)}
		</>
	);
};
