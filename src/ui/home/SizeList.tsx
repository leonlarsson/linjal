import { useState } from "react";

import { type IArtboardSize, MAX_SIDE, startBlank } from "#/editor/keeping/startingDocs";
import { sizeWords } from "#/lib/size";

import { SizeGlyph } from "../dialogs/SizeGlyph";
import { Button, InlineNumber } from "../kit";

import styles from "./SizeList.module.css";

/** Blank artboards by what they're for, a click makes one, and fields for any other size. */
export const SizeList = ({ sizes }: { sizes: IArtboardSize[] }) => {
	const [custom, setCustom] = useState({ width: 800, height: 600 });

	return (
		<div className={styles.list}>
			{sizes.map((size) => (
				<button
					key={size.id}
					type="button"
					className={styles.size}
					aria-label={`New ${size.name} artboard, ${sizeWords(size)}`}
					onClick={() => startBlank(size)}
				>
					<SizeGlyph size={size} />

					<span className={styles.name}>{size.name}</span>

					<span className={styles.meta}>{sizeWords(size)}</span>
				</button>
			))}

			<div className={styles.custom}>
				<InlineNumber
					label="W"
					value={custom.width}
					min={1}
					max={MAX_SIDE}
					width="fill"
					suffix="px"
					onChange={(width) => setCustom({ ...custom, width: Math.round(width) })}
				/>

				<InlineNumber
					label="H"
					value={custom.height}
					min={1}
					max={MAX_SIDE}
					width="fill"
					suffix="px"
					onChange={(height) => setCustom({ ...custom, height: Math.round(height) })}
				/>

				<Button onClick={() => startBlank(custom)}>Create</Button>
			</div>
		</div>
	);
};
