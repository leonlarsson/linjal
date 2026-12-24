import type { ReactNode } from "react";

import { APP_NAME } from "#/lib/app";

import { Icon } from "./kit";

import styles from "./ViewNote.module.css";

/** When a shared link stops working, in the viewer's own time. */
const whenLinkEnds = (iso: string) =>
	new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

/** Where something opened by a share link is from, and until when the link works. */
export const sharedByLinkWords = (expiresAt: string | null) =>
	`Shared by link: made by someone else, not by ${APP_NAME}.${expiresAt ? ` The link works until ${whenLinkEnds(expiresAt)}.` : ""}`;

interface IViewNoteProps {
	/** Where it's from and what keeps it, said whole. */
	children: ReactNode;
	/** In a narrow window the name is here instead of in the bar, on a line of its own. */
	name?: string;
	/** At its end: the ways on to others like it. */
	steps?: ReactNode;
}

/**
 * The line under a link preview's top bar (a document's or a pattern's): that it's only being
 * looked at, where it's from, and what keeps it.
 */
export const ViewNote = ({ children, name, steps }: IViewNoteProps) => (
	<aside className={styles.note} aria-label="About this link">
		<Icon name="eye" size={14} />

		<div>
			{name && <h1 className={styles.name}>{name}</h1>}

			<p className={styles.words}>{children}</p>
		</div>

		{steps && <nav className={styles.steps}>{steps}</nav>}
	</aside>
);
