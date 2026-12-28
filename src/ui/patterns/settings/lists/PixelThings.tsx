import { thingsIn } from "#/doc/patterns/pixelLand/pixelDealt";
import { ICON_HEIGHT, ICON_WIDTH, iconOfThing } from "#/doc/patterns/pixelLand/pixelIcons";
import { PIXEL_THING_SETTINGS } from "#/doc/patterns/pixelLand/pixelLandSettings";
import { pixelThingNameOf, type TPixelThing } from "#/doc/patterns/pixelLand/pixelThings";
import { type TPatternSettings } from "#/editor/commands/patterns";

import { BackToAuto } from "../BackToAuto";
import { PlacedRows } from "../Placing";
import { inPercent } from "../sharedWords";

import { type IOrbsProps } from "./RidgelineLists";

import styles from "../PatternSettings.module.css";

/** A thing in a Pixel land, small, by the recipe it's drawn by. */
const PixelThingSample = ({
	thing,
	settings,
}: {
	thing: TPixelThing;
	settings: TPatternSettings;
}) => {
	const { sky, paths } = iconOfThing(thing, settings);

	return (
		<span className={styles.hotspotChip} style={{ background: sky }}>
			<svg
				className={styles.orbSample}
				viewBox={`0 0 ${ICON_WIDTH} ${ICON_HEIGHT}`}
				shapeRendering="crispEdges"
				aria-hidden="true"
			>
				{paths.map(({ color, path }) => (
					<path key={color} d={path} fill={color} />
				))}
			</svg>
		</span>
	);
};

/** What's in a Pixel land, the seed's own or somebody's, as a list, and the settings of the one picked. */
export const PixelThings = ({ settings, ...rest }: IOrbsProps) => {
	const { pixelLand } = settings;
	const withThings = (dealsThings: boolean, things: TPixelThing[]) =>
		rest.onChange({ pixelLand: { ...pixelLand, dealsThings, things } });

	return (
		<>
			<PlacedRows
				{...rest}
				// The seed's own can't be keyframed: they're no settings until one is changed.
				keyOf={() => null}
				items={thingsIn(settings)}
				path="pixelLand.things"
				itemSettings={PIXEL_THING_SETTINGS}
				hint="Puts one more thing in the picture."
				nameOf={pixelThingNameOf}
				textOf={({ size }) => `${inPercent(size)}%`}
				sampleOf={(thing) => <PixelThingSample thing={thing} settings={settings} />}
				onItemsChange={(things) => withThings(false, things)}
			/>

			{!pixelLand.dealsThings && (
				<BackToAuto
					hint="Drops these and lets the seed put things in the picture again."
					onClick={() => withThings(true, [])}
				/>
			)}
		</>
	);
};
