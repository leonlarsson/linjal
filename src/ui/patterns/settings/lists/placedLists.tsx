import { BlackHoles } from "./BlackHoles";
import { Plants } from "./BotanicalLists";
import { CarvedPillars } from "./CarvedPillars";
import { CityPlaces } from "./CityLists";
import { EngravingForms, EngravingLights } from "./EngravingLists";
import { FoldedScreens } from "./FoldedLists";
import { Ribbons, Rosettes } from "./GuillocheLists";
import { Hotspots } from "./HeatLists";
import { MetroHubs, MetroRivers } from "./MetroLists";
import { MidCenturyCuts, MidCenturyPieces } from "./MidCenturyLists";
import { LineShapes } from "./OneLineLists";
import { Tunnels, Warps } from "./OpArtLists";
import {
	AsciiScenes,
	Blooms,
	CircuitParts,
	CoralPieces,
	FigureCards,
	FluxParts,
	GlassLights,
	InkTouches,
	LightRows,
	MapPieces,
	ReadoutCards,
	Sounds,
	SplitFigures,
	TuringPlaces,
} from "./PieceLists";
import { PixelThings } from "./PixelThings";
import { type IOrbsProps, Landforms, LineWaves, Orbs } from "./RidgelineLists";
import { ScreenBands, ScreenFaults, ScreenPictures } from "./ScreenLists";
import { WireThings } from "./WireframeLists";

export type TUnplacedProps = Pick<IOrbsProps, "settings" | "keyOf" | "onChange">;

/** The lists of things placed on the picture that every kind with them shows alike. */
export const PLACED_LISTS = {
	hotspots: Hotspots,
	forms: EngravingForms,
	engravingLights: EngravingLights,
	landforms: Landforms,
	waves: LineWaves,
	orbs: Orbs,
	shapes: LineShapes,
	cityPlaces: CityPlaces,
	tunnels: Tunnels,
	warps: Warps,
	things: PixelThings,
	voices: Sounds,
	rosettes: Rosettes,
	ribbons: Ribbons,
	plants: Plants,
	pictures: ScreenPictures,
	bands: ScreenBands,
	faults: ScreenFaults,
	figures: SplitFigures,
	lightRows: LightRows,
	glassLights: GlassLights,
	asciiScenes: AsciiScenes,
	readoutCards: ReadoutCards,
	figureCards: FigureCards,
	blackHoles: BlackHoles,
	coralPieces: CoralPieces,
	fluxParts: FluxParts,
	carvedPillars: CarvedPillars,
	foldedScreens: FoldedScreens,
	midCenturyPieces: MidCenturyPieces,
	midCenturyCuts: MidCenturyCuts,
	wireThings: WireThings,
	inkTouches: InkTouches,
	mapPieces: MapPieces,
	circuitParts: CircuitParts,
	metroHubs: MetroHubs,
	metroRivers: MetroRivers,
	turingPlaces: TuringPlaces,
	blooms: Blooms,
};
