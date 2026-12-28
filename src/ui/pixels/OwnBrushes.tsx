import type { TOwnBrush } from "#/doc/pixels/paint/ownBrush";
import { OWN_BRUSH_ID } from "#/doc/pixels/tools";
import { ask } from "#/editor/asking/ask";
import { closeBrowserIfNarrow } from "#/editor/pixels/browser";
import { usePixelMask } from "#/editor/pixels/mask";
import { usePixelOptions } from "#/editor/pixels/options";
import { makeBrush, removeBrush, takeBrush, useOwnBrushes } from "#/editor/pixels/ownBrushes";
import { useEditor } from "#/editor/store/store";

import { Hint, IconButton, PictureTile } from "../kit";

import { Sample } from "./Sample";
import { pictureOfBrush } from "./samples";
import { usePicture } from "./usePicture";

import styles from "./PixelBrowser.module.css";

/** Brushes made here, by their pictures: one is drawn with once it's picked. */
export const OwnBrushTiles = ({
	brushes,
	onPick,
}: {
	brushes: readonly TOwnBrush[];
	onPick?: () => void;
}) => {
	const { pixels } = usePicture();
	const inHandId = usePixelOptions(({ toolId, stamp }) =>
		toolId === OWN_BRUSH_ID ? stamp.brush?.id : undefined,
	);
	const isInHand = useEditor((s) => s.tool === "pixels");

	return (
		<div className={styles.tiles}>
			{brushes.map((brush) => (
				<div key={brush.id} className={styles.block}>
					<PictureTile
						name={brush.name}
						isPicked={isInHand && inHandId === brush.id}
						onPick={() => {
							takeBrush(brush);
							closeBrowserIfNarrow();
							onPick?.();
						}}
					>
						<Sample url={pictureOfBrush(brush, pixels)} />
					</PictureTile>

					<span className={styles.star}>
						<IconButton
							icon="trash"
							size="sm"
							label={`Remove ${brush.name}`}
							onClick={() =>
								ask({
									title: `Remove ${brush.name}?`,
									description: "What's drawn with it stays.",
									confirmLabel: "Remove",
									isDangerous: true,
									onConfirm: () => removeBrush(brush.id),
								})
							}
						/>
					</span>
				</div>
			))}
		</div>
	);
};

/** The brushes made here, and making one, under the brushes that come with the app. */
export const OwnBrushes = ({ onPick }: { onPick: () => void }) => {
	const brushes = useOwnBrushes((s) => s.brushes);
	const isAny = usePixelMask((s) => s.mask !== null);

	return (
		<section className={styles.own} aria-label="Your brushes">
			<header>
				<h3>Your brushes</h3>

				<IconButton
					icon="plus"
					size="sm"
					label="Make a brush"
					about={isAny ? "Of the pixels that are selected." : "Select some pixels first."}
					disabled={!isAny}
					onClick={makeBrush}
				/>
			</header>

			{brushes.length > 0 ? (
				<OwnBrushTiles brushes={brushes} onPick={onPick} />
			) : (
				<Hint>Select some pixels, then make a brush of them with the plus.</Hint>
			)}
		</section>
	);
};
