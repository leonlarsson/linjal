import type { ReactNode } from "react";

import styles from "./ScreenMessage.module.css";

interface IMessageProps {
	title: string;
	/** A sentence or two on what happened and what to do. */
	children?: ReactNode;
	/** The ways on, the main one first. */
	actions?: ReactNode;
	/** Something broke: a screen reader says it at once. */
	isAlert?: boolean;
}

const Message = ({
	title,
	children,
	actions,
	isAlert,
	heading: Heading,
}: IMessageProps & { heading: "h1" | "h2" }) => (
	<div className={styles.message} role={isAlert ? "alert" : undefined}>
		<Heading className={styles.title}>{title}</Heading>

		{children && <p className={styles.text}>{children}</p>}

		{actions && <div className={styles.actions}>{actions}</div>}
	</div>
);

/** A page that's only a few plain words and the ways on: a link that's read, a page that broke. */
export const MessagePage = (props: IMessageProps) => (
	<main className={styles.page}>
		<Message {...props} heading="h1" />
	</main>
);

/** The same in the place of one part of a page, whose other parts go on working. */
export const MessageInPlace = (props: IMessageProps) => (
	<div className={styles.part}>
		<Message {...props} heading="h2" />
	</div>
);
