import type { CSSProperties } from "react";

import type { IKeptDoc } from "#/editor/keeping/persistence";

import { DocPicture } from "./DocPicture";

import styles from "./LastDocument.module.css";

interface ILastDocumentProps {
	kept: IKeptDoc;
	onOpen: () => void;
	/** It turns out it can't be read. */
	onUnreadable: () => void;
}

/** Someone's own document, large and alive, on ground of its own color. A press goes on with it. */
export const LastDocument = ({ kept, onOpen, onUnreadable }: ILastDocumentProps) => {
	return (
		// Continue again for a pointer: the keyboard and screen readers have the button.
		<button
			type="button"
			className={styles.last}
			tabIndex={-1}
			aria-hidden
			style={
				{
					"--ratio": kept.width / kept.height,
					background: kept.ground ?? undefined,
				} as CSSProperties
			}
			onClick={onOpen}
		>
			<span className={styles.picture}>
				<DocPicture docId={kept.id} onUnreadable={onUnreadable} />
			</span>
		</button>
	);
};
