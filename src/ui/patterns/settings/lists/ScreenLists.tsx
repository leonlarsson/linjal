import type { TScanlinesPicture } from "#/doc/patterns/scanlines/scanlinePictures";
import {
	ghostListOf,
	SCREEN_BAND_SETTINGS,
	SCREEN_FAULT_SETTINGS,
	SCREEN_GHOST_SETTINGS,
	SCREEN_PICTURE_SETTINGS,
	SCREEN_STROKE_SETTINGS,
	strokeListOf,
} from "#/doc/patterns/scanlines/scanlineSettings";
import {
	pictureNameOf,
	strokesIn,
	type TScanlinesStroke,
} from "#/doc/patterns/scanlines/scanlinesAdded";
import { lightColorOf } from "#/doc/patterns/scanlines/scanlinesLights";
import { picturesIn } from "#/doc/patterns/scanlines/scanlinesStyles";
import { percentOf } from "#/lib/words";

import { BackToAuto } from "../BackToAuto";
import { PlacedRows } from "../Placing";
import { ScreenPictureSample } from "../samples/ScreenPictureSample";

import { LineSample } from "./OneLineLists";
import type { TUnplacedProps } from "./placedLists";
import type { IOrbsProps } from "./RidgelineLists";

/** What's on the screen of Scanlines, as a list, and the settings of the one picked. */
export const ScreenPictures = ({ settings, ...rest }: IOrbsProps) => {
	const { colors, scanlines } = settings;
	const withPictures = (dealsPictures: boolean, pictures: TScanlinesPicture[]) =>
		rest.onChange({ scanlines: { ...scanlines, dealsPictures, pictures } });

	return (
		<>
			<PlacedRows
				{...rest}
				// The seed's own can't be keyframed: they're no settings until one is changed.
				keyOf={scanlines.dealsPictures ? () => null : rest.keyOf}
				items={picturesIn(settings)}
				path="scanlines.pictures"
				itemSettings={SCREEN_PICTURE_SETTINGS}
				hint="Puts one more thing on the screen."
				nameOf={pictureNameOf}
				textOf={({ picture, letter, size }) =>
					`${picture === "letter" ? `${letter}, ` : ""}${percentOf(size)}% tall`
				}
				autoColorOf={(picture) => lightColorOf({ ...picture, color: null }, settings)}
				sampleOf={(picture) => (
					<ScreenPictureSample
						picture={{ ...picture, color: lightColorOf(picture, settings) }}
						colors={colors}
					/>
				)}
				onItemsChange={(pictures) => withPictures(false, pictures)}
			/>

			{!scanlines.dealsPictures && (
				<BackToAuto
					hint="Drops these and lets the seed put pictures on the screen again."
					onClick={() => withPictures(true, [])}
				/>
			)}
		</>
	);
};

/** The bands of light on a screen, as a list, and the settings of the one picked. */
export const ScreenBands = ({ settings, ...rest }: IOrbsProps) => {
	const { colors, scanlines } = settings;

	return (
		<PlacedRows
			{...rest}
			items={scanlines.bands}
			path="scanlines.bands"
			itemSettings={SCREEN_BAND_SETTINGS}
			hint="Puts one more band of light over the screen."
			nameOf={() => "Band"}
			textOf={({ height, strength }) =>
				`${percentOf(height)}% tall, ${strength < 0 ? "dark" : "light"}`
			}
			sampleOf={() => <LineSample path="M3 5H25M3 8H25M3 9H25M3 10H25M3 11H25" colors={colors} />}
			onItemsChange={(bands) => rest.onChange({ scanlines: { ...scanlines, bands } })}
		/>
	);
};

/** The rows of a screen that went wrong, as a list, and the settings of the one picked. */
export const ScreenFaults = ({ settings, ...rest }: IOrbsProps) => {
	const { colors, scanlines } = settings;

	return (
		<PlacedRows
			{...rest}
			items={scanlines.faults}
			path="scanlines.faults"
			itemSettings={SCREEN_FAULT_SETTINGS}
			hint="Spoils a few more rows of the screen."
			nameOf={() => "Fault"}
			textOf={({ height, slide }) => `${percentOf(height)}% tall, slid ${percentOf(slide)}%`}
			sampleOf={() => <LineSample path="M4 3H18M4 6H18M10 9H24M7 12H21" colors={colors} />}
			onItemsChange={(faults) => rest.onChange({ scanlines: { ...scanlines, faults } })}
		/>
	);
};

/** What's left of earlier pictures on a screen, as a list, and the settings of the one picked. */
export const ScreenGhosts = ({ settings, ...rest }: TUnplacedProps) => {
	const { colors, scanlines } = settings;

	return (
		<PlacedRows
			{...rest}
			list={ghostListOf(settings)}
			items={scanlines.ghosts}
			whole={settings}
			path="scanlines.ghosts"
			itemSettings={SCREEN_GHOST_SETTINGS}
			hint="Leaves one more earlier picture on the screen, fading."
			nameOf={() => "Ghost"}
			textOf={({ strength }) => `${percentOf(strength)}% bright`}
			sampleOf={() => <LineSample path="M9 3H17V11H9ZM12 5H20V13H12Z" colors={colors} />}
			onItemsChange={(ghosts) => rest.onChange({ scanlines: { ...scanlines, ghosts } })}
		/>
	);
};

/** The strokes of a cell, the colors' own or somebody's, as a list, and the settings of the one picked. */
export const CellStrokes = ({ settings, ...rest }: TUnplacedProps) => {
	const { colors, scanlines } = settings;
	const withStrokes = (strokes: TScanlinesStroke[]) =>
		rest.onChange({ scanlines: { ...scanlines, strokes } });
	const isAuto = scanlines.strokes.length === 0;
	const strokes = strokesIn(settings);
	const autoColorOf = ({ id }: TScanlinesStroke) => {
		const at = strokes.findIndex((one) => one.id === id);

		return colors[1 + (at % Math.max(colors.length - 1, 1))] ?? colors[0];
	};

	return (
		<>
			<PlacedRows
				{...rest}
				list={strokeListOf(settings)}
				keyOf={isAuto ? () => null : rest.keyOf}
				items={strokes}
				path="scanlines.strokes"
				itemSettings={SCREEN_STROKE_SETTINGS}
				autoColorOf={autoColorOf}
				hint="Gives each cell one more stroke."
				nameOf={() => "Stroke"}
				textOf={({ width, drop }) => `${percentOf(width)}% wide, ${percentOf(drop)}% lower`}
				sampleOf={(stroke) => (
					<LineSample
						path={`M${8 + stroke.x * 12} 2V14`}
						colors={colors}
						ink={stroke.color ?? autoColorOf(stroke)}
					/>
				)}
				onItemsChange={withStrokes}
			/>

			{!isAuto && (
				<BackToAuto
					hint="Drops these and gives each cell a stroke of each of the pattern's colors again."
					onClick={() => withStrokes([])}
				/>
			)}
		</>
	);
};
