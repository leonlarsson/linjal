import type { CSSProperties } from "react";

import type { IKeptDoc } from "#/editor/keeping/keptDocs";

import { DocThumbnail } from "../dialogs/DocThumbnail";

import styles from "./DocCover.module.css";

/** A kept document's picture across the whole of its place, whatever shape either has. */
export const DocCover = ({ kept }: { kept: IKeptDoc }) => {
	const { id, width, height, ground, changedAt } = kept;

	return (
		<span
			className={styles.place}
			style={{ "--ratio": width / height, background: ground ?? undefined } as CSSProperties}
		>
			<span className={styles.picture}>
				<DocThumbnail docId={id} changedAt={changedAt} />
			</span>
		</span>
	);
};
