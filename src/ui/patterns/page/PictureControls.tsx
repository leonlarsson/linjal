import type { ReactNode, Ref } from "react";

import type { TCrop } from "#/doc/patterns/shared/crop";
import { Button, Popover, Segmented, SegmentedField, Tooltip } from "#/ui/kit";

import { cropInWords } from "../handles/CropOverlay";

import { SizePresetField, SizeSidesField } from "./ImageSizeFields";
import { LAYOUTS, SIZE_OWNERS } from "./sizes";
import type { TImageSize } from "./useImageSize";

import styles from "../PatternPage.module.css";

type TLayout = (typeof LAYOUTS)[number]["value"];

interface IPictureControlsProps {
	size: TImageSize;
	/** The size it comes out at, a grid's tiles added up. */
	whole: { width: number; height: number };
	sizesEachTile: boolean;
	onSizesEachTile: (sizesEachTile: boolean) => void;
	layout: TLayout;
	onLayoutChange: (layout: TLayout) => void;
	crop: {
		now: TCrop | null;
		pictureSize: { width: number; height: number };
		whyOff: string | null;
		button: Ref<HTMLButtonElement>;
		onStart: () => void;
	};
	/** How many of a tile's copies show, for a pattern that repeats. */
	tiles: ReactNode;
	isMoving: boolean;
}

/** What's set about the picture itself, under it: its size, its crop, and one pattern or several. */
export const PictureControls = ({
	size,
	whole,
	sizesEachTile,
	onSizesEachTile,
	layout,
	onLayoutChange,
	crop,
	tiles,
	isMoving,
}: IPictureControlsProps) => (
	<div
		className={styles.controls}
		data-is-crowded=""
		data-has-tiles={tiles ? "" : undefined}
		data-moves={isMoving ? "" : undefined}
	>
		<Popover
			label="Image size"
			side="top"
			trigger={
				<Button size="sm" icon="maximize">
					<span className={styles.sizeName}>{size.name} · </span>

					<span className={styles.sizeNumbers}>{`${whole.width} × ${whole.height}`}</span>
				</Button>
			}
		>
			<div className={styles.sizeFields}>
				<SizePresetField label="Preset" size={size} />

				<SizeSidesField label="Size" size={size} />

				<SegmentedField
					label="Size is of"
					hint="For a grid: whether the size is the whole grid's, with the patterns sharing it, or each pattern's, with the whole image as large as they add up to."
					value={sizesEachTile ? "each" : "whole"}
					options={SIZE_OWNERS}
					disabled={layout !== "grid"}
					onChange={(owner) => onSizesEachTile(owner === "each")}
				/>
			</div>
		</Popover>

		<Tooltip label="Choose the part of the pattern that shows: move, zoom and turn it. The picture keeps its size.">
			<span className={styles.shows}>
				<Button
					ref={crop.button}
					size="sm"
					icon="crop"
					disabled={!!crop.whyOff}
					disabledReason={crop.whyOff ?? undefined}
					onClick={crop.onStart}
				>
					<span className={styles.actionName}>Crop</span>

					{crop.now && (
						<span className={styles.cropShown}>
							{` · ${cropInWords(crop.now, crop.pictureSize)}`}
						</span>
					)}
				</Button>
			</span>
		</Tooltip>

		<Tooltip label="One pattern, that pattern among six variations to choose from, or a grid of tiles with a different one in each">
			<span className={styles.shows}>
				<Segmented
					size="sm"
					label="Shows"
					value={layout}
					options={LAYOUTS}
					onChange={onLayoutChange}
				/>
			</span>
		</Tooltip>

		{tiles}
	</div>
);
