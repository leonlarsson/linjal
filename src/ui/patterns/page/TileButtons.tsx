import { useRef, useState } from "react";

import { patternKindOf } from "#/doc/patterns/kinds/kinds";
import type { TBox } from "#/doc/patterns/kinds/kindTypes";
import type { gridTilesOf } from "#/editor/patterns/patternLink";
import { useArrows } from "#/ui/kit";

import styles from "../PatternPage.module.css";

interface ISize {
	width: number;
	height: number;
}

/** Where a tile lies in the whole picture, as shares of it. */
export const shareOf = (box: TBox, whole: ISize) => ({
	left: `${(box.minX / whole.width) * 100}%`,
	top: `${(box.minY / whole.height) * 100}%`,
	width: `${((box.maxX - box.minX) / whole.width) * 100}%`,
	height: `${((box.maxY - box.minY) / whole.height) * 100}%`,
});

interface ITileButtonsProps {
	tiles: ReturnType<typeof gridTilesOf>;
	columns: number;
	whole: ISize;
	pickedTile: number | null;
	onPick: (index: number | null) => void;
}

/** How the keyboard picks a grid's tile; the pointer does on the picture itself. */
export const TileButtons = ({ tiles, columns, whole, pickedTile, onPick }: ITileButtonsProps) => {
	// One stop for the whole grid, and the arrow keys from tile to tile: there can be a hundred.
	const tileButtons = useRef<HTMLDivElement>(null);
	const [tileReached, setTileReached] = useState(0);
	useArrows(tileButtons, {
		name: "Go to tile",
		onMove: (dx, dy, { target }) => {
			const buttons = [...(tileButtons.current?.children ?? [])] as HTMLElement[];
			const at = buttons.indexOf(target as HTMLElement);
			const rows = Math.ceil(tiles.length / columns);
			const column = Math.min(Math.max((at % columns) + dx, 0), columns - 1);
			const row = Math.min(Math.max(Math.floor(at / columns) + dy, 0), rows - 1);
			buttons[row * columns + column]?.focus();
		},
	});

	return (
		<div ref={tileButtons}>
			{tiles.map(({ box, kind }, index) => (
				<button
					// biome-ignore lint/suspicious/noArrayIndexKey: a tile is its place in the grid.
					key={index}
					type="button"
					className={styles.tileButton}
					tabIndex={index === Math.min(tileReached, tiles.length - 1) ? 0 : -1}
					aria-label={`Tile ${index + 1}, ${patternKindOf(kind).name}`}
					aria-pressed={index === pickedTile}
					aria-description="The arrow keys go to the other tiles."
					style={shareOf(box, whole)}
					onFocus={() => setTileReached(index)}
					onClick={() => onPick(index === pickedTile ? null : index)}
				/>
			))}
		</div>
	);
};
