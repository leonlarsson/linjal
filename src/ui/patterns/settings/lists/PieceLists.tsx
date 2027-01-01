import { ASCII_SCENE_NAMES, asciiScenesIn, type TAsciiScene } from "#/doc/patterns/ascii/ascii";
import { ASCII_SCENE_SETTINGS } from "#/doc/patterns/ascii/asciiSettings";
import { CIRCUIT_PART_SETTINGS } from "#/doc/patterns/circuitBoard/circuitSettings";
import { CIRCUIT_PART_NAMES } from "#/doc/patterns/circuitBoard/circuitStyles";
import { CORAL_PIECE_SETTINGS } from "#/doc/patterns/coral/coralSettings";
import { CORAL_PIECE_NAMES } from "#/doc/patterns/coral/coralStyles";
import { FIGURE_CARD_SETTINGS } from "#/doc/patterns/figures/figureSettings";
import { FIGURE_NAMES, figureCardsToEdit, withFigureCards } from "#/doc/patterns/figures/figures";
import { fluxPartsIn, partNameOf } from "#/doc/patterns/flux/fluxDeals";
import type { TFluxPart } from "#/doc/patterns/flux/fluxSchema";
import { FLUX_PART_SETTINGS } from "#/doc/patterns/flux/fluxSettings";
import type { TGlassLight } from "#/doc/patterns/glassLights/glassLayout";
import { GLASS_LIGHT_SETTINGS, glassLightsAt } from "#/doc/patterns/glassLights/glassLightSettings";
import { GLASS_SHAPE_NAMES, glassShapeOf } from "#/doc/patterns/glassLights/glassShapes";
import { LIGHT_ROW_SETTINGS, lightRowsAt } from "#/doc/patterns/lightBars/lightBarSettings";
import {
	LIGHT_LAYOUT_NAMES,
	LIGHT_SHAPE_NAMES,
	type TLightRow,
} from "#/doc/patterns/lightBars/lightLook";
import { MAP_PIECE_NAMES } from "#/doc/patterns/map/map";
import { MAP_PIECE_SETTINGS } from "#/doc/patterns/map/mapSettings";
import { INK_TOUCH_NAMES, INK_TOUCH_SETTINGS } from "#/doc/patterns/marbling/marblingSettings";
import { BLOOM_SETTINGS } from "#/doc/patterns/petals/petalsSettings";
import { READOUT_CARD_SETTINGS } from "#/doc/patterns/readouts/readoutSettings";
import {
	READOUT_NAMES,
	readoutCardsToEdit,
	type TReadoutCard,
} from "#/doc/patterns/readouts/readouts";
import { soundNameOf, voicesIn } from "#/doc/patterns/spectrogram/spectrogramLook";
import { VOICE_SETTINGS } from "#/doc/patterns/spectrogram/spectrogramSettings";
import type { TSpectrogramVoice } from "#/doc/patterns/spectrogram/spectrogramSound";
import {
	SPLIT_FIGURE_SETTINGS,
	splitFiguresIn,
} from "#/doc/patterns/splitColor/splitColorSettings";
import type { TSplitFigure } from "#/doc/patterns/splitColor/splitFigures";
import { SPLIT_FIGURE_NAMES } from "#/doc/patterns/splitColor/splitLook";
import { TURING_PLACE_NAMES } from "#/doc/patterns/turing/turing";
import { TURING_PLACE_SETTINGS } from "#/doc/patterns/turing/turingSettings";
import { FULL_HD } from "#/lib/size";
import { percentOf } from "#/lib/words";

import { BackToAuto } from "../BackToAuto";
import { PlacedRows } from "../Placing";
import { AsciiSceneSample } from "../samples/AsciiSceneSample";
import { BloomSample } from "../samples/BloomSample";
import { CircuitPartSample } from "../samples/CircuitPartSample";
import { CoralPieceSample } from "../samples/CoralPieceSample";
import { FigureCardSample } from "../samples/FigureCardSample";
import { FluxPartSample } from "../samples/FluxPartSample";
import { GlassLightSample } from "../samples/GlassLightSample";
import { InkTouchSample } from "../samples/InkTouchSample";
import { LightRowSample } from "../samples/LightRowSample";
import { MapPieceSample } from "../samples/MapPieceSample";
import { ReadoutCardSample } from "../samples/ReadoutCardSample";
import { SoundSample } from "../samples/SoundSample";
import { SplitFigureSample } from "../samples/SplitFigureSample";
import { TuringPlaceSample } from "../samples/TuringPlaceSample";

import type { IOrbsProps } from "./RidgelineLists";

/** The sounds in a Spectrogram, as a list, and the settings of the one picked. */
export const Sounds = ({ settings, ...rest }: IOrbsProps) => {
	const { colors, spectrogram } = settings;
	const withVoices = (dealsVoices: boolean, voices: TSpectrogramVoice[]) =>
		rest.onChange({ spectrogram: { ...spectrogram, dealsVoices, voices } });

	return (
		<>
			<PlacedRows
				{...rest}
				// The seed's own can't be keyframed: they're no settings until one is changed.
				keyOf={spectrogram.dealsVoices ? () => null : rest.keyOf}
				items={voicesIn(settings)}
				path="spectrogram.voices"
				itemSettings={VOICE_SETTINGS}
				hint="Puts one more sound in the picture."
				nameOf={soundNameOf}
				textOf={({ length }) => `${percentOf(length)}% long`}
				sampleOf={({ sound }) => <SoundSample sound={sound} colors={colors} />}
				onItemsChange={(voices) => withVoices(false, voices)}
			/>

			{!spectrogram.dealsVoices && (
				<BackToAuto
					hint="Drops these and lets the seed put sounds in the picture again."
					onClick={() => withVoices(true, [])}
				/>
			)}
		</>
	);
};

/** What a Flux is put together from, as a list, and the settings of the one picked. */
export const FluxParts = ({ settings, picture: _picture, ...rest }: IOrbsProps) => {
	const { colors, flux } = settings;
	const withParts = (dealsParts: boolean, parts: TFluxPart[]) =>
		rest.onChange({ flux: { ...flux, dealsParts, parts } });

	return (
		<>
			<PlacedRows
				{...rest}
				keyOf={flux.dealsParts ? () => null : rest.keyOf}
				items={fluxPartsIn(settings)}
				path="flux.parts"
				itemSettings={FLUX_PART_SETTINGS}
				hint="Puts one more part in the picture."
				nameOf={partNameOf}
				textOf={({ lines }) => `${lines} lines`}
				sampleOf={(part) => <FluxPartSample {...part} colors={colors} />}
				onItemsChange={(parts) => withParts(false, parts)}
			/>

			{!flux.dealsParts && (
				<BackToAuto
					hint="Drops these and lets the seed put parts in the picture again."
					onClick={() => withParts(true, [])}
				/>
			)}
		</>
	);
};

/** The blooms of Petals, and the settings of the one picked. */
export const Blooms = ({ settings, picture: _picture, ...rest }: IOrbsProps) => {
	const { petals, colors } = settings;

	return (
		<PlacedRows
			{...rest}
			items={petals.blooms}
			path="petals.blooms"
			itemSettings={BLOOM_SETTINGS}
			hint="Puts one more bloom in the picture."
			nameOf={() => "Bloom"}
			sampleOf={({ colorShift }) => <BloomSample colorShift={colorShift} colors={colors} />}
			textOf={({ size }) => `${Math.round(size * 100)}%`}
			onItemsChange={(blooms) => rest.onChange({ petals: { ...petals, blooms } })}
		/>
	);
};

/** The places where a Turing grows otherwise, and the settings of the one picked. */
export const TuringPlaces = ({ settings, picture: _picture, ...rest }: IOrbsProps) => {
	const { turing, colors } = settings;

	return (
		<PlacedRows
			{...rest}
			items={turing.places}
			path="turing.places"
			itemSettings={TURING_PLACE_SETTINGS}
			hint="Makes the pattern grow otherwise in one place."
			nameOf={({ kind }) => TURING_PLACE_NAMES[kind]}
			textOf={({ size }) => `${Math.round(size * 100)}%`}
			sampleOf={({ kind }) => <TuringPlaceSample kind={kind} colors={colors} />}
			onItemsChange={(places) => rest.onChange({ turing: { ...turing, places } })}
		/>
	);
};

/** The parts put on a Circuit board, and the settings of the one picked. */
export const CircuitParts = ({ settings, picture: _picture, ...rest }: IOrbsProps) => {
	const { circuitBoard, colors } = settings;

	return (
		<PlacedRows
			{...rest}
			items={circuitBoard.parts}
			path="circuitBoard.parts"
			itemSettings={CIRCUIT_PART_SETTINGS}
			hint="Puts a chip or a hole where you want it. Traces go round it."
			nameOf={({ kind }) => CIRCUIT_PART_NAMES[kind]}
			textOf={({ size }) => `${Math.round(size * 100)}%`}
			sampleOf={({ kind }) => <CircuitPartSample kind={kind} colors={colors} />}
			onItemsChange={(parts) => rest.onChange({ circuitBoard: { ...circuitBoard, parts } })}
		/>
	);
};

/** The pieces put on a Coral, and the settings of the one picked. */
export const CoralPieces = ({ settings, picture: _picture, ...rest }: IOrbsProps) => {
	const { coral, colors } = settings;

	return (
		<PlacedRows
			{...rest}
			items={coral.pieces}
			path="coral.pieces"
			itemSettings={CORAL_PIECE_SETTINGS}
			hint="Puts another coral where you want it, or a stone they grow round."
			nameOf={({ kind }) => CORAL_PIECE_NAMES[kind]}
			textOf={({ size }) => `${Math.round(size * 100)}%`}
			sampleOf={({ kind }) => <CoralPieceSample kind={kind} colors={colors} />}
			onItemsChange={(pieces) => rest.onChange({ coral: { ...coral, pieces } })}
		/>
	);
};

/** What's done to the ink by hand, and the settings of the one picked. */
export const InkTouches = ({ settings, picture: _picture, ...rest }: IOrbsProps) => {
	const { marbling, colors } = settings;

	return (
		<PlacedRows
			{...rest}
			items={marbling.touches}
			path="marbling.touches"
			itemSettings={INK_TOUCH_SETTINGS}
			hint="Works the ink where you want it: swirls, strokes, combs, or more ink."
			nameOf={({ kind }) => INK_TOUCH_NAMES[kind]}
			textOf={({ size }) => `${Math.round(size * 100)}%`}
			sampleOf={({ kind }) => <InkTouchSample kind={kind} colors={colors} />}
			onItemsChange={(touches) => rest.onChange({ marbling: { ...marbling, touches } })}
		/>
	);
};

/** What's put on a Map, and the settings of the one picked. */
export const MapPieces = ({ settings, picture: _picture, ...rest }: IOrbsProps) => {
	const { map, colors } = settings;

	return (
		<PlacedRows
			{...rest}
			items={map.pieces}
			path="map.pieces"
			itemSettings={MAP_PIECE_SETTINGS}
			hint="Puts a hill, a town, a compass or an X where you want it."
			nameOf={({ kind }) => MAP_PIECE_NAMES[kind]}
			textOf={({ size }) => `${Math.round(size * 100)}%`}
			sampleOf={({ kind }) => <MapPieceSample kind={kind} colors={colors} />}
			onItemsChange={(pieces) => rest.onChange({ map: { ...map, pieces } })}
		/>
	);
};

/** The cards of Figures, and the settings of the one picked. */
export const FigureCards = ({ settings, picture = FULL_HD, ...rest }: IOrbsProps) => {
	const { figures, colors } = settings;
	const cards = figureCardsToEdit(settings, picture);

	return (
		<>
			<PlacedRows
				{...rest}
				keyOf={figures.dealsCards ? () => null : rest.keyOf}
				items={cards}
				path="figures.cards"
				itemSettings={FIGURE_CARD_SETTINGS}
				hint="Puts one more card in the picture."
				nameOf={({ figure }) => FIGURE_NAMES.find(({ value }) => value === figure)?.label ?? "Card"}
				textOf={({ width, height }) => `${Math.round(width * 100)} × ${Math.round(height * 100)}%`}
				sampleOf={(card) => <FigureCardSample card={card} colors={colors} />}
				onItemsChange={(next) =>
					rest.onChange({ figures: withFigureCards(settings, next, picture) })
				}
			/>

			{!figures.dealsCards && (
				<BackToAuto
					hint="Drops these and lets the style and the seed lay cards out again."
					onClick={() => rest.onChange({ figures: { ...figures, dealsCards: true, cards: [] } })}
				/>
			)}
		</>
	);
};

/** The cards of Readouts, and the settings of the one picked. */
export const ReadoutCards = ({ settings, picture = FULL_HD, ...rest }: IOrbsProps) => {
	const { readouts, colors } = settings;
	const cards = readoutCardsToEdit(settings, picture);
	const withCards = (dealsCards: boolean, next: TReadoutCard[]) =>
		rest.onChange({ readouts: { ...readouts, dealsCards, cards: next } });

	return (
		<>
			<PlacedRows
				{...rest}
				keyOf={readouts.dealsCards ? () => null : rest.keyOf}
				items={cards}
				path="readouts.cards"
				itemSettings={READOUT_CARD_SETTINGS}
				hint="Puts one more card in the picture."
				nameOf={({ instrument }) =>
					READOUT_NAMES.find(({ value }) => value === instrument)?.label ?? "Card"
				}
				textOf={({ width, height }) => `${Math.round(width * 100)} × ${Math.round(height * 100)}%`}
				sampleOf={(card) => <ReadoutCardSample card={card} colors={colors} />}
				onItemsChange={(next) => withCards(false, next)}
			/>

			{!readouts.dealsCards && (
				<BackToAuto
					hint="Drops these and lets the style and the seed lay cards out again."
					onClick={() => withCards(true, [])}
				/>
			)}
		</>
	);
};

/** The scenes of ASCII, and the settings of the one picked. */
export const AsciiScenes = ({ settings, picture: _picture, ...rest }: IOrbsProps) => {
	const { ascii, colors } = settings;
	const withScenes = (dealsScenes: boolean, scenes: TAsciiScene[]) =>
		rest.onChange({ ascii: { ...ascii, dealsScenes, scenes } });

	return (
		<>
			<PlacedRows
				{...rest}
				keyOf={ascii.dealsScenes ? () => null : rest.keyOf}
				items={asciiScenesIn(settings)}
				path="ascii.scenes"
				itemSettings={ASCII_SCENE_SETTINGS}
				hint="Puts one more scene in the picture."
				nameOf={({ scene }) =>
					ASCII_SCENE_NAMES.find(({ value }) => value === scene)?.label ?? "Scene"
				}
				textOf={({ size }) => `${Math.round(size * 100)}%`}
				sampleOf={({ size }) => <AsciiSceneSample size={size} colors={colors} />}
				onItemsChange={(scenes) => withScenes(false, scenes)}
			/>

			{!ascii.dealsScenes && (
				<BackToAuto
					hint="Drops these and lets the style say what it's of again."
					onClick={() => withScenes(true, [])}
				/>
			)}
		</>
	);
};

/** The pieces of Glass lights, and the settings of the one picked. */
export const GlassLights = ({ settings, picture, ...rest }: IOrbsProps) => {
	const { colors, glassLights } = settings;
	const withPieces = (dealsPieces: boolean, pieces: TGlassLight[]) =>
		rest.onChange({ glassLights: { ...glassLights, dealsPieces, pieces } });
	const shapeOf = (one: TGlassLight) =>
		glassShapeOf(one, { shape: glassLights.shape, seed: settings.seed });

	return (
		<>
			<PlacedRows
				{...rest}
				// The seed's own can't be keyframed: they're no settings until one is changed.
				keyOf={glassLights.dealsPieces ? () => null : rest.keyOf}
				items={glassLightsAt(settings, picture)}
				path="glassLights.pieces"
				itemSettings={GLASS_LIGHT_SETTINGS}
				hint="Puts one more piece of glass in the picture."
				nameOf={(one) => GLASS_SHAPE_NAMES[shapeOf(one)]}
				textOf={({ size }) => `${Math.round(size * 100)}%`}
				sampleOf={(one) => <GlassLightSample piece={one} shape={shapeOf(one)} colors={colors} />}
				onItemsChange={(pieces) => withPieces(false, pieces)}
			/>

			{!glassLights.dealsPieces && (
				<BackToAuto
					hint="Drops these and lets the seed place the glass again."
					onClick={() => withPieces(true, [])}
				/>
			)}
		</>
	);
};

/** The rows of Light bars, and the settings of the one picked. */
export const LightRows = ({ settings, picture, ...rest }: IOrbsProps) => {
	const { colors, lightBars } = settings;
	const withRows = (dealsRows: boolean, rows: TLightRow[]) =>
		rest.onChange({ lightBars: { ...lightBars, dealsRows, rows } });

	return (
		<>
			<PlacedRows
				{...rest}
				// The seed's own can't be keyframed: they're no settings until one is changed.
				keyOf={lightBars.dealsRows ? () => null : rest.keyOf}
				items={lightRowsAt(settings, picture)}
				path="lightBars.rows"
				itemSettings={LIGHT_ROW_SETTINGS}
				hint="Puts one more row of light in the picture."
				nameOf={({ shape }) => LIGHT_SHAPE_NAMES[shape]}
				textOf={({ layout }) => LIGHT_LAYOUT_NAMES[layout]}
				sampleOf={(row) => <LightRowSample row={row} colors={colors} />}
				onItemsChange={(rows) => withRows(false, rows)}
			/>

			{!lightBars.dealsRows && (
				<BackToAuto
					hint="Drops these and lets the seed lay the rows out again."
					onClick={() => withRows(true, [])}
				/>
			)}
		</>
	);
};

/** What Split color draws, as a list, and the settings of the one picked. */
export const SplitFigures = ({ settings, picture, ...rest }: IOrbsProps) => {
	const { colors, split } = settings;
	const withFigures = (dealsFigures: boolean, figures: TSplitFigure[]) =>
		rest.onChange({ split: { ...split, dealsFigures, figures } });

	return (
		<>
			<PlacedRows
				{...rest}
				// The seed's own can't be keyframed: they're no settings until one is changed.
				keyOf={split.dealsFigures ? () => null : rest.keyOf}
				items={splitFiguresIn(settings, picture)}
				path="split.figures"
				itemSettings={SPLIT_FIGURE_SETTINGS}
				hint="Puts one more figure in the picture."
				nameOf={({ figure }) => SPLIT_FIGURE_NAMES[figure]}
				textOf={({ figure, letter, size }) =>
					`${figure === "letter" ? `${letter}, ` : ""}${percentOf(size)}% tall`
				}
				sampleOf={({ figure }) => <SplitFigureSample figure={figure} colors={colors} />}
				onItemsChange={(figures) => withFigures(false, figures)}
			/>

			{!split.dealsFigures && (
				<BackToAuto
					hint="Drops these and lets the seed pick the figure again."
					onClick={() => withFigures(true, [])}
				/>
			)}
		</>
	);
};
