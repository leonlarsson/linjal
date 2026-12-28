import { openDocFromFile } from "#/editor/keeping/savingToFile";
import {
	ARTBOARD_SIZES,
	FIRST_SIZE,
	startBlank,
	startFromImport,
	startPixels,
} from "#/editor/keeping/startingDocs";
import { sizeWords } from "#/lib/size";

import { SizeGlyph } from "../dialogs/SizeGlyph";
import { Button, IconButton, Popover, Tooltip } from "../kit";
import { useMediaQuery, useTinyLayout } from "../shell/useMediaQuery";

import { SizeList } from "./SizeList";

import styles from "./NewRow.module.css";

/** Below this even the few sizes don't fit beside the rest, and are in the list with the others. */
const ROOM_FOR_SIZES = "(min-width: 940px)";

const USUAL = ARTBOARD_SIZES.filter(({ isUsual }) => isUsual);
const OTHERS = ARTBOARD_SIZES.filter(({ isUsual }) => !isUsual);

/** The quick ways in, one row of them: a new document, now or at another size, or a file. */
export const NewRow = ({ className = "" }: { className?: string }) => {
	const isNarrow = !useMediaQuery(ROOM_FOR_SIZES);
	const isTiny = useTinyLayout();

	return (
		<section className={`${styles.row} ${className}`} aria-label="New and open">
			<Tooltip label={`Blank artboard, ${sizeWords(FIRST_SIZE)}`}>
				<Button icon="plus" onClick={() => startBlank(FIRST_SIZE)}>
					New
				</Button>
			</Tooltip>

			<Tooltip label="Pixel art: a picture to draw on pixel by pixel, 320 × 180">
				<Button icon="grid" onClick={() => void startPixels()}>
					{isTiny ? "Pixels" : "New pixel art"}
				</Button>
			</Tooltip>

			{!isNarrow && (
				<ul className={styles.sizes}>
					{USUAL.map((size) => (
						<li key={size.id}>
							<Tooltip label={sizeWords(size)}>
								<button
									type="button"
									className={styles.size}
									aria-label={`New ${size.name} artboard, ${sizeWords(size)}`}
									onClick={() => startBlank(size)}
								>
									<SizeGlyph size={size} side={18} isHugged />

									{size.name}
								</button>
							</Tooltip>
						</li>
					))}
				</ul>
			)}

			<Popover
				side={isNarrow ? "bottom" : "top"}
				label="New artboard"
				trigger={
					<Button variant={isNarrow ? "secondary" : "ghost"}>
						{isNarrow ? "Sizes" : "More sizes…"}
					</Button>
				}
			>
				<div className={styles.panel}>
					<SizeList sizes={isNarrow ? ARTBOARD_SIZES : OTHERS} />
				</div>
			</Popover>

			<span className={styles.files}>
				{isTiny ? (
					<IconButton icon="folder" label="Open file…" onClick={() => void openDocFromFile()} />
				) : (
					<Button variant="ghost" icon="folder" onClick={() => void openDocFromFile()}>
						Open file…
					</Button>
				)}

				{isNarrow ? (
					<IconButton icon="upload" label="Import SVG or PDF…" onClick={startFromImport} />
				) : (
					<Button variant="ghost" icon="upload" onClick={startFromImport}>
						Import SVG or PDF…
					</Button>
				)}
			</span>
		</section>
	);
};
