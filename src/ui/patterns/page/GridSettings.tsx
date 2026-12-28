import {
	DEFAULT_GRID,
	fullTileOf,
	gridTilesOf,
	type IPatternPicture,
	MOST_GRID_SIDE,
	remixedGrid,
	shuffledGrid,
	tileSettingsOf,
	wholeSizeOf,
} from "#/editor/patterns/patternLink";
import { ColorField, Hint, IconButton, Section, SliderField } from "#/ui/kit";
import type { IUndoButtonsProps } from "#/ui/shell/UndoButtons";

import { fitsInPng } from "../PatternExportMenu";
import { Finishes } from "../settings/Finishes";
import { Throws } from "../settings/Throws";

import styles from "../PatternPage.module.css";

/** What the grid's Reset puts back; its tiles' patterns are left as they are. */
const GRID_LAYOUT = ["columns", "rows", "gap", "backgroundColor"] as const;

interface IGridSettingsProps {
	picture: IPatternPicture;
	onChange: (picture: IPatternPicture) => void;
	swatches: string[];
	/** Undo and Redo beside the throws, where the top bar has no room for them. */
	undo?: IUndoButtonsProps;
}

/** The settings of a grid of patterns: throws for all of them, how they lie, and their finishes. */
export const GridSettings = ({ picture, onChange, swatches, undo }: IGridSettingsProps) => {
	const { settings, grid } = picture;
	const whole = wholeSizeOf(picture);
	const [{ box }] = gridTilesOf(picture);
	const tileSize = `${Math.round(box.maxX - box.minX)} × ${Math.round(box.maxY - box.minY)}`;
	const changeGrid = (patch: Partial<typeof grid>) =>
		onChange({ ...picture, grid: { ...grid, ...patch } });

	return (
		<>
			<Throws
				isForAll
				undo={undo}
				onRandomize={() => changeGrid({ seed: grid.seed + 1, ownTiles: {} })}
				onRemix={() => changeGrid(remixedGrid(picture, Math.floor(Math.random() * 1e9)))}
				onShuffle={() => changeGrid(shuffledGrid(picture))}
			/>

			<div className={styles.section}>
				<Section
					title="Grid"
					id="patterns.grid"
					action={
						<IconButton
							size="sm"
							icon="reset"
							label="Reset the grid's columns, rows, gap and background"
							disabled={GRID_LAYOUT.every((key) => grid[key] === DEFAULT_GRID[key])}
							onClick={() =>
								changeGrid(Object.fromEntries(GRID_LAYOUT.map((key) => [key, DEFAULT_GRID[key]])))
							}
						/>
					}
				>
					<Hint>
						{grid.sizesEachTile
							? `The whole image is ${whole.width} × ${whole.height} px.`
							: `Each pattern is ${tileSize} px.`}{" "}
						Click one in the picture to change it.
					</Hint>

					{!fitsInPng(whole, 1) && (
						<Hint tone="warning">
							That's too large to save as a PNG. SVG still works, or use fewer columns and rows.
						</Hint>
					)}

					<SliderField
						label="Columns"
						value={grid.columns}
						min={1}
						max={MOST_GRID_SIDE}
						step={1}
						onChange={(columns) => changeGrid({ columns })}
					/>

					<SliderField
						label="Rows"
						value={grid.rows}
						min={1}
						max={MOST_GRID_SIDE}
						step={1}
						onChange={(rows) => changeGrid({ rows })}
					/>

					<SliderField
						label="Gap"
						hint="The space between tiles and round the edge, which shows the background."
						value={grid.gap}
						min={0}
						max={200}
						step={1}
						suffix="px"
						onChange={(gap) => changeGrid({ gap })}
					/>

					<ColorField
						label="Background"
						value={grid.backgroundColor}
						swatches={swatches}
						onChange={(backgroundColor) => changeGrid({ backgroundColor })}
					/>
				</Section>
			</div>

			{/* The finishes are the whole picture's, shown on its first tile. */}
			<Finishes
				isAll
				settings={{ ...tileSettingsOf(grid, 0), finishes: settings.finishes }}
				pictureSize={fullTileOf(picture)}
				swatches={swatches}
				keyOf={() => undefined}
				onChange={(patch) => onChange({ ...picture, settings: { ...settings, ...patch } })}
			/>
		</>
	);
};
