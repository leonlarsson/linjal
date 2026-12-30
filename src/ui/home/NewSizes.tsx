import { openDocFromFile } from "#/editor/keeping/savingToFile";
import { ARTBOARD_SIZES, startBlank, startFromImport } from "#/editor/keeping/startingDocs";
import { sizeWords } from "#/lib/size";

import { SizeGlyph } from "../dialogs/SizeGlyph";
import { Button, Icon, Popover, Tooltip } from "../kit";

import { SizeList } from "./SizeList";

import styles from "./NewSizes.module.css";

const USUAL = ARTBOARD_SIZES.filter(({ isUsual }) => isUsual);
const OTHERS = ARTBOARD_SIZES.filter(({ isUsual }) => !isUsual);

/** A new artboard by its size, or a file. */
export const NewSizes = () => (
	<section className={styles.start} aria-label="Start from a size">
		<h2>Start from a size</h2>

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

		<div className={styles.more}>
			<Popover
				side="top"
				label="New artboard"
				trigger={<Button variant="ghost">More sizes…</Button>}
			>
				<div className={styles.panel}>
					<SizeList sizes={OTHERS} />
				</div>
			</Popover>
		</div>

		<div className={styles.files}>
			<button type="button" className={styles.size} onClick={() => void openDocFromFile()}>
				<Icon name="folder" />
				Open file…
			</button>

			<button type="button" className={styles.size} onClick={startFromImport}>
				<Icon name="upload" />
				Import SVG or PDF…
			</button>
		</div>
	</section>
);
